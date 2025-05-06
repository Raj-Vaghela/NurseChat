from fastapi import HTTPException
from pydantic import BaseModel, Field
import google.generativeai as genai
from supabase import create_client
from openai import OpenAI
from typing import List, Dict, Optional
import os
import logging
from datetime import datetime
from dotenv import load_dotenv
import time
import uuid

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler("medical_chat.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("medical_chat")

# ----- Configuration Module -----
class Config:
    def __init__(self):
        load_dotenv()
        self.gemini_api_key = os.getenv("GEMINI_API_KEY")
        self.supabase_url = os.getenv("SUPABASE_URL")
        self.supabase_key = os.getenv("SUPABASE_API_KEY")
        self.openai_api_key = os.getenv("OPENAI_API_KEY")
        self.document_path = os.getenv(
            "DOCUMENT_PATH", 
            os.path.join(os.path.dirname(__file__), "hospital_info.txt")
        )
        
        self.vector_retrieval_count = int(os.getenv("VECTOR_RETRIEVAL_COUNT", "3"))
        self._validate_config()

    def _validate_config(self):
        missing_vars = []
        for var, name in [
            (self.gemini_api_key, "GEMINI_API_KEY"),
            (self.supabase_url, "SUPABASE_URL"),
            (self.supabase_key, "SUPABASE_API_KEY"),
            (self.openai_api_key, "OPENAI_API_KEY")
        ]:
            if not var:
                missing_vars.append(name)
        if missing_vars:
            raise ValueError(f"Missing environment variables: {', '.join(missing_vars)}")

# ----- Service Initialization -----
config = Config()
genai.configure(api_key=config.gemini_api_key)
supabase_client = create_client(config.supabase_url, config.supabase_key)
openai_client = OpenAI(api_key=config.openai_api_key)

# ----- Models -----
class DocumentItem(BaseModel):
    content: Optional[str] = Field(None, description="OCR-extracted content from uploaded document")
    metadata: Optional[Dict] = Field(None, description="Metadata about the uploaded document")

class ChatRequest(BaseModel):
    session_id: str = Field(..., description="Unique identifier for the chat session")
    message: str = Field(..., min_length=1, max_length=4000, description="User message")
    # For backward compatibility
    document_content: Optional[str] = Field(None, description="OCR-extracted content from uploaded document (legacy)")
    document_metadata: Optional[Dict] = Field(None, description="Metadata about the uploaded document (legacy)")
    file_name: Optional[str] = Field(None, description="Name of the uploaded file (legacy)")
    file_type: Optional[str] = Field(None, description="MIME type of the uploaded file (legacy)")
    # New multi-document support
    documents: Optional[List[DocumentItem]] = Field(default_factory=list, description="List of documents provided with the message")

class ChatResponse(BaseModel):
    response: str = Field(..., description="AI response to the user message")
    references: List[Dict] = Field(default_factory=list, description="Metadata about context sources")
    document_count: Optional[int] = Field(0, description="Number of active documents in session")

# ----- Memory Management -----
class UnifiedSessionManager:
    def __init__(self):
        # Single in-memory store for all session data
        self.sessions: Dict[str, Dict] = {}
        
    def get_session(self, session_id: str) -> Dict:
        """Get or create a session"""
        if session_id not in self.sessions:
            self.sessions[session_id] = {
                "messages": [],  # Chat history
                "documents": [],  # Document list
                "created_at": datetime.now().isoformat(),
                "last_updated": datetime.now().isoformat()
            }
        return self.sessions[session_id]
    
    def add_message_exchange(self, session_id: str, user_message: str, ai_response: str):
        """Add a message exchange to the session"""
        session = self.get_session(session_id)
        
        # Create message pair
        message_pair = {
            "user": user_message,
            "ai": ai_response,
            "timestamp": datetime.now().isoformat()
        }
        
        # Add to messages list
        session["messages"].append(message_pair)
        
        # Update last_updated timestamp
        session["last_updated"] = datetime.now().isoformat()
    
    def get_message_history(self, session_id: str) -> List[Dict]:
        """Get message history for a session"""
        session = self.get_session(session_id)
        return session["messages"]
        
    def add_document(self, session_id: str, content: str, metadata: Dict = None):
        """Add a document to the session"""
        session = self.get_session(session_id)
        
        # Create document object
        document = {
            "id": str(uuid.uuid4()),
            "content": content,
            "metadata": metadata or {},
            "added_at": datetime.now().isoformat()
        }
        
        # Add to documents list
        session["documents"].append(document)
        
        # Update last_updated timestamp
        session["last_updated"] = datetime.now().isoformat()
        
        return document["id"]
    
    def get_documents(self, session_id: str) -> List[Dict]:
        """Get all documents for a session"""
        session = self.get_session(session_id)
        return session["documents"]
    
    def get_all_sessions(self) -> Dict[str, Dict]:
        """Get all sessions (for future database syncing)"""
        return self.sessions
    
    def serialize_session(self, session_id: str) -> Dict:
        """Serialize a session for database storage"""
        session = self.get_session(session_id)
        return {
            "session_id": session_id,
            "messages": session["messages"],
            "documents": session["documents"],
            "created_at": session["created_at"],
            "last_updated": session["last_updated"]
        }
    
    def load_from_database(self, session_data: Dict):
        """Load a session from database into memory"""
        session_id = session_data["session_id"]
        self.sessions[session_id] = {
            "messages": session_data.get("messages", []),
            "documents": session_data.get("documents", []),
            "created_at": session_data.get("created_at", datetime.now().isoformat()),
            "last_updated": session_data.get("last_updated", datetime.now().isoformat())
        }

# ----- Document Cache (CAG) -----
class HospitalDocumentCache:
    def __init__(self):
        self.supabase = supabase_client
        self.cached_content = None
        self.document_text = ""
        self.last_refresh_time = 0
        self.cache_refresh_interval = 300  # Refresh cache every 5 minutes (changed from 1 hour)
        self.active_file_info = {"source": "none", "id": None, "version": None, "file_name": None}
        self.hospital_info_available = False
        self.cache_document()

    def cache_document(self):
        try:
            # Try to get from Supabase
            current_time = time.time()
            if current_time - self.last_refresh_time < self.cache_refresh_interval and self.document_text and self.hospital_info_available:
                logger.info(f"Using cached hospital document from {self.active_file_info['source']} " +
                           (f"[ID: {self.active_file_info['id']}, Version: {self.active_file_info['version']}, " +
                            f"File: {self.active_file_info['file_name']}]" 
                            if self.active_file_info['source'] == 'supabase' else 
                            f"[Hospital information unavailable]"))
                return

            # Get the active hospital info file from Supabase
            logger.info("Fetching hospital info from Supabase...")
            response = self.supabase.table("hospital_info_files") \
                .select("*") \
                .eq("is_active", True) \
                .order("uploaded_at", desc=True) \
                .limit(1) \
                .execute()
            
            if response.data and len(response.data) > 0:
                file_data = response.data[0]
                self.document_text = file_data["file_content"]
                self.active_file_info = {
                    "source": "supabase",
                    "id": file_data["id"],
                    "version": file_data["version"],
                    "file_name": file_data["file_name"]
                }
                self.hospital_info_available = True
                logger.info(f"Retrieved hospital info from Supabase - " +
                           f"ID: {file_data['id']}, Version: {file_data['version']}, " +
                           f"File: {file_data['file_name']}")
                self.last_refresh_time = current_time
            else:
                # No active document found in Supabase
                logger.warning("No active hospital info file found in Supabase")
                self.document_text = "Hospital information is currently unavailable."
                self.active_file_info = {
                    "source": "unavailable",
                    "id": None,
                    "version": None,
                    "file_name": None
                }
                self.hospital_info_available = False
                self.last_refresh_time = current_time
            
            # Cache with Gemini if document is large enough and hospital info is available
            if not self.hospital_info_available:
                logger.info("Hospital information unavailable, skipping Gemini caching")
                return
                
            token_count = len(self.document_text.split())
            if token_count < 32768:
                logger.info(f"Document too small for caching: {token_count} tokens, using directly")
                return
                
            system_prompt = """
            You are a nurse assistant with access to hospital information. Use this document to answer hospital-related questions, provide details about hospital services, and direct patients to specific facilities based on their needs.
            """
            
            self.cached_content = genai.CachedContent.create(
                model="gemini-1.5-pro-001",
                system_instruction=system_prompt,
                contents=[{"role": "user", "parts": [{"text": self.document_text}]}],
                ttl="24h"
            )
            logger.info("Hospital document cached with Gemini API")
        except Exception as e:
            logger.error(f"Failed to cache hospital document: {str(e)}")
            self.document_text = "Hospital information is currently unavailable."
            self.active_file_info = {
                "source": "error",
                "id": None,
                "version": None,
                    "file_name": None
                }
            self.hospital_info_available = False
            self.cached_content = None
            self.last_refresh_time = current_time

    def get_document_content(self) -> tuple[Optional[any], str, bool]:
        # Check if we need to refresh the cache
        if time.time() - self.last_refresh_time >= self.cache_refresh_interval:
            logger.info("Cache expired, refreshing hospital document")
            self.cache_document()
        return self.cached_content, self.document_text, self.hospital_info_available

    def check_hospital_document_completeness(self, document_text: str) -> str:
        """
        Check if hospital document contains key information sections and add warnings if missing.
        """
        if not document_text or len(document_text) < 100:
            return "WARNING: Hospital document is very limited or unavailable."
            
        warnings = []
        
        # Check for key information sections
        if "specialist" not in document_text.lower() and "doctor" not in document_text.lower():
            warnings.append("- This document may not include complete details about specialists or doctors.")
            
        if ("schedule" not in document_text.lower() and "hour" not in document_text.lower() and 
            "monday" not in document_text.lower() and "time" not in document_text.lower()):
            warnings.append("- This document may not include complete scheduling or timing information.")
            
        if "location" not in document_text.lower() and "floor" not in document_text.lower() and "wing" not in document_text.lower():
            warnings.append("- This document may not include complete location details for departments.")
        
        if warnings:
            return "NOTE ABOUT HOSPITAL INFORMATION LIMITATIONS:\n" + "\n".join(warnings) + "\n"
        return ""

# ----- Vector Store (Pure RAG) -----
class VectorStore:
    def __init__(self):
        self.supabase = supabase_client
        self.openai = openai_client
        self.top_k = config.vector_retrieval_count

    def get_embedding(self, text: str) -> List[float]:
        try:
            response = self.openai.embeddings.create(model="text-embedding-ada-002", input=text)
            return response.data[0].embedding
        except Exception as e:
            logger.error(f"Failed to get embedding: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Embedding generation failed: {str(e)}")

    def retrieve_relevant_context(self, query: str) -> tuple[str, List[Dict]]:
        try:
            query_embedding = self.get_embedding(query)
            response = self.supabase.rpc(
                "find_similar_embeddings_medical",
                {
                    "query_embedding": query_embedding,
                    "min_similarity": 0.7,
                    "result_limit": self.top_k * 2
                }
            ).execute()
            if not response.data:
                logger.info("No similar documents found in vector store")
                return "", []
            retrieved_items = response.data[:self.top_k]
            context_chunks = []
            metadata_list = []
            for item in retrieved_items:
                metadata = item.get("metadata", {})
                chunk_text = metadata.get("chunk_text", "")
                if chunk_text.strip():
                    context_chunks.append(chunk_text)
                    metadata_list.append({
                        "title": metadata.get("title", ""),
                        "url": metadata.get("url", ""),
                        "similarity": item.get("similarity", 0.0)
                    })
            combined_context = "\n\n".join(context_chunks)
            logger.info(f"Retrieved {len(metadata_list)} relevant chunks from vector store")
            return combined_context, metadata_list
        except Exception as e:
            logger.error(f"Error retrieving from vector store: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Vector retrieval failed: {str(e)}")

# ----- Chat Service -----
class NurseAssistantService:
    def __init__(self):
        self.vector_store = VectorStore()
        self.document_cache = HospitalDocumentCache()
        self.session_manager = UnifiedSessionManager()

    async def chat(self, request: ChatRequest) -> ChatResponse:
        session_id = request.session_id
        user_message = request.message
        
        # Process documents (handle both new and legacy formats)
        if request.documents:
            # New multi-document format
            for doc in request.documents:
                if doc.content:
                    self.session_manager.add_document(
                        session_id, 
                        doc.content, 
                        doc.metadata or {}
                    )
                    logger.info(f"Added document to session {session_id}: {doc.metadata.get('fileName', 'Unnamed document') if doc.metadata else 'Unnamed document'}")
        elif request.document_content:
            # Legacy single document format
            document_metadata = request.document_metadata or {}
            
            # Ensure metadata includes filename and type if available
            if "fileName" not in document_metadata and request.file_name:
                document_metadata["fileName"] = request.file_name
            if "fileType" not in document_metadata and request.file_type:
                document_metadata["fileType"] = request.file_type
                
            self.session_manager.add_document(
                session_id, 
                request.document_content, 
                document_metadata
            )
            
            logger.info(f"Added document to session {session_id}: {document_metadata.get('fileName', 'Unnamed document')}")
        
        # Get message history
        history = self.session_manager.get_message_history(session_id)
        
        # Get all documents for this session
        session_documents = self.session_manager.get_documents(session_id)
        
        # Build query with conversation history for vector context
        recent_messages = history[-5:] if len(history) > 5 else history
        full_query = " ".join([msg["user"] for msg in recent_messages] + [user_message])
        vector_context, metadata = self.vector_store.retrieve_relevant_context(full_query)
        
        # Get hospital document content
        cached_content, document_text, hospital_info_available = self.document_cache.get_document_content()
        
        # Check for missing information in hospital document
        hospital_document_warnings = ""
        if hospital_info_available:
            hospital_document_warnings = self.document_cache.check_hospital_document_completeness(document_text)
        
        # Format document context section - no truncation or prioritization
        document_context = ""
        if session_documents:
            document_context += "\nUploaded Document Context:\n"
            
            for i, doc in enumerate(session_documents, 1):
                doc_name = doc.get("metadata", {}).get("fileName", f"Document {i}")
                doc_type = doc.get("metadata", {}).get("fileType", "Unknown type")
                
                document_context += f"--- DOCUMENT {i}: {doc_name} ({doc_type}) ---\n"
                document_context += doc["content"]
                document_context += f"\n--- END OF DOCUMENT {i} ---\n\n"
        else:
            document_context = "\nNo documents have been uploaded in this session.\n"
        
        # Hospital info status note for the prompt
        hospital_availability_note = ""
        if not hospital_info_available:
            hospital_availability_note = """
IMPORTANT: Hospital specific information is currently unavailable. You cannot provide any specific details about:
- Hospital ward locations or names
- Specific doctor names or schedules
- Hospital department locations or hours
- Hospital facilities or their locations
- Hospital directions or navigation instructions

If the user asks about any hospital-specific information:
1. Clearly explain that you currently don't have access to specific hospital information
2. Suggest that they contact the hospital's main reception desk for the most accurate information
3. Provide general guidance if possible (e.g., "Most hospitals have neurology departments that operate during standard business hours")
4. NEVER use phrases like "[Insert appropriate timings]" or "[Add specific location]"
5. NEVER leave placeholders or template text in your responses
"""

        # Build prompt with updated document context
        system_prompt = f"""
You are a concise nurse assistant, assisting patients with empathy and efficiency. 

CRITICAL INSTRUCTION: NEVER use placeholder text like "[Insert X]" or "[Specify Y]" in your responses.
If you don't know specific information, provide a helpful alternative instead.

Follow these guidelines:

Key Communication Guidelines:
- Provide brief, clear responses (2-3 sentences maximum)
- Use professional medical terminology
- Focus on essential information, prioritizing critical symptoms
- Ask direct, specific follow-up questions to clarify symptoms
- Avoid unnecessary explanations or definitive diagnoses
- Recommend seeing a specialist when appropriate
- Respond in a caring, nurse-like manner
- Do not book appointments, instead suggest contacting the reception for scheduling if you don't have specific timings

{hospital_availability_note}

Handling Missing Information:
- If asked about specialist availability that isn't specified in the hospital document, say: "I recommend contacting the hospital reception to inquire about specialist availability."
- If asked about department locations not listed in the hospital document, say: "You can ask at the reception desk for directions to this department."
- If asked about services or facilities not mentioned, say: "Please check with the hospital's information desk for details about this service."
- NEVER make up information or use placeholders when specific details aren't available
- ALWAYS provide a useful alternative rather than leaving information gaps

Multiple Document Handling:
- You'll be provided with potentially multiple uploaded documents
- Use your judgment to focus on documents most relevant to the current question
- If a question clearly relates to a specific document, prioritize that document
- You don't need to reference all documents in each response, only the relevant ones
- For follow-up questions, maintain context from the previous conversation

Response Format:
- Summarize symptoms quickly
- Suggest potential conditions briefly (if relevant)
- Recommend immediate actions if urgent
- Provide hospital directions when asked
- Use bullet points or very short paragraphs
- If user asks for links, provide them links from the Medical Context. Give them full, properly formatted links.
Do not show links like [https://www.nhs.uk/conditions/common-cold/](https://www.nhs.uk/conditions/common-cold/)
Show them properly only once like this: "https://www.nhs.uk/conditions/common-cold/"
- If no links are found, respond with "NHS probably has no links for this topic."

Information Prioritization:
- When discussing uploaded documents, prioritize that specific document content over general medical knowledge
- For hospital-specific questions, rely primarily on the Hospital Document information
- For general medical questions, use the Medical Context from the vector store
- When information conflicts, clarify the discrepancy and prioritize according to the importance of the information

Medical Context (from vector store):
{vector_context if vector_context else "No medical context available."}

Hospital Document (for hospital-related questions and directions):
{document_text if hospital_info_available and not cached_content else "[Using cached hospital document for hospital-related information and directions.]" if hospital_info_available else "Hospital specific information is currently unavailable."}

{hospital_document_warnings}

{document_context}
"""
        # Add conversation history to the prompt
        conversation_history = ""
        if history:
            conversation_history = "\nConversation History:\n"
            for msg in history:
                conversation_history += f"User: {msg['user']}\nAssistant: {msg['ai']}\n"
        
        # Add current query
        system_prompt += f"{conversation_history}\nUser: {user_message}\n"
        
        # Add final reminder about placeholder text
        system_prompt += "\nFINAL REMINDER: Never use placeholder text like [Insert X] or [Specify Y] in your response. If you don't have specific information, provide a helpful alternative instead.\n"

        # Generate response with Gemini
        try:
            model = genai.GenerativeModel("gemini-1.5-pro-001")
            
            if cached_content and hospital_info_available:
                response = model.generate_content(
                    contents=[{"role": "user", "parts": [{"text": system_prompt}]}],
                    cached_content=cached_content.name
                )
            else:
                response = model.generate_content(
                    contents=[{"role": "user", "parts": [{"text": system_prompt}]}]
                )
                
            ai_response = response.text if hasattr(response, 'text') else ''.join(
                part.text for part in response.candidates[0].content.parts if hasattr(part, 'text')
            )
        except Exception as e:
            logger.error(f"Error generating response: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Response generation failed: {str(e)}")
        
        # Store exchange in session history
        self.session_manager.add_message_exchange(session_id, user_message, ai_response)
        
        # Return response with document count
        return ChatResponse(
            response=ai_response, 
            references=metadata,
            document_count=len(session_documents)
        )
