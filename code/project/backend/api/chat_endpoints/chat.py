from fastapi import HTTPException, Depends
from pydantic import BaseModel, Field, validator
import google.generativeai as genai
from supabase import create_client
from openai import OpenAI
from typing import List, Dict, Optional, Tuple, Any
import os
import time
import logging
from functools import lru_cache
from datetime import datetime, timedelta
from dotenv import load_dotenv
import re

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler("chat_api.log"),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger("chat_api")

# ----- Configuration Module -----

class Config:
    """Configuration settings for the chat API"""
    
    def __init__(self):
        # Load environment variables
        load_dotenv()
        
        # API Keys and endpoints
        self.gemini_api_key = os.getenv("GEMINI_API_KEY")
        self.supabase_url = os.getenv("SUPABASE_URL")
        self.supabase_key = os.getenv("SUPABASE_API_KEY")
        self.openai_api_key = os.getenv("OPENAI_API_KEY")
        
        # Default document path - use a relative path as fallback
        self.document_path = os.getenv(
            "DOCUMENT_PATH", 
            os.path.join(os.path.dirname(__file__), "default_document.txt")
        )
        
        # Memory management settings
        self.max_session_count = int(os.getenv("MAX_SESSION_COUNT", "1000"))
        self.session_ttl_hours = int(os.getenv("SESSION_TTL_HOURS", "24"))
        self.max_history_per_session = int(os.getenv("MAX_HISTORY_PER_SESSION", "20"))
        
        # API rate limiting
        self.rate_limit_per_minute = int(os.getenv("RATE_LIMIT_PER_MINUTE", "60"))
        
        # Cache settings
        self.document_cache_ttl = os.getenv("DOCUMENT_CACHE_TTL", "24h")
        self.vector_retrieval_count = int(os.getenv("VECTOR_RETRIEVAL_COUNT", "3"))
        
        # Validate required configuration
        self._validate_config()
    
    def _validate_config(self) -> None:
        """Validate that all required configuration values are present"""
        missing_vars = []
        
        if not self.gemini_api_key:
            missing_vars.append("GEMINI_API_KEY")
        if not self.supabase_url:
            missing_vars.append("SUPABASE_URL")
        if not self.supabase_key:
            missing_vars.append("SUPABASE_API_KEY")
        if not self.openai_api_key:
            missing_vars.append("OPENAI_API_KEY")
            
        if missing_vars:
            error_msg = f"Missing required environment variables: {', '.join(missing_vars)}"
            logger.error(error_msg)
            raise ValueError(error_msg)


# ----- Service Initialization ----- 

@lru_cache()
def get_config() -> Config:
    """Get the application configuration (cached)"""
    return Config()


def init_clients(config: Config = Depends(get_config)):
    """Initialize API clients"""
    try:
        # Initialize Gemini client
        genai.configure(api_key=config.gemini_api_key)
        
        # Initialize Supabase client
        supabase_client = create_client(config.supabase_url, config.supabase_key)
        
        # Initialize OpenAI client
        openai_client = OpenAI(api_key=config.openai_api_key)
        
        return {
            "supabase": supabase_client,
            "openai": openai_client
        }
    except Exception as e:
        logger.error(f"Error initializing clients: {e}")
        raise RuntimeError(f"Failed to initialize API clients: {str(e)}")


# ----- Models ----- 

class ChatRequest(BaseModel):
    """Request model for chat interactions"""
    session_id: str = Field(..., description="Unique identifier for the chat session")
    message: str = Field(..., min_length=1, max_length=4000, description="User message")
    
    @validator('message')
    def sanitize_message(cls, v):
        """Sanitize the message content"""
        # Remove any potentially harmful HTML/script tags
        sanitized = re.sub(r'<[^>]*>', '', v)
        # Trim whitespace
        sanitized = sanitized.strip()
        return sanitized


class ChatResponse(BaseModel):
    """Response model for chat interactions"""
    response: str = Field(..., description="AI response to the user message")
    metadata: List[Dict] = Field(default_factory=list, description="Metadata about context sources")
    session_stats: Dict = Field(default_factory=dict, description="Statistics about the session")


# ----- Memory Management -----

class SessionManager:
    """Manage chat sessions and their lifetimes"""
    
    def __init__(self, config: Config):
        self.max_session_count = config.max_session_count
        self.session_ttl_hours = config.session_ttl_hours
        self.max_history_per_session = config.max_history_per_session
        self.sessions: Dict[str, Dict] = {}
    
    def get_session(self, session_id: str) -> Dict:
        """
        Get an existing session or create a new one
        
        Args:
            session_id: Unique identifier for the session
            
        Returns:
            Dict containing session data
        """
        # Create new session if it doesn't exist
        if session_id not in self.sessions:
            self.sessions[session_id] = {
                "history": [],
                "created_at": datetime.now(),
                "last_active": datetime.now()
            }
            
            # Clean up old sessions if max count reached
            if len(self.sessions) > self.max_session_count:
                self._cleanup_old_sessions()
                
            logger.info(f"Created new session: {session_id}")
            return self.sessions[session_id]
        
        # Update last active time for existing session
        self.sessions[session_id]["last_active"] = datetime.now()
        return self.sessions[session_id]
    
    def add_exchange(self, session_id: str, user_message: str, ai_response: str) -> None:
        """
        Add a message exchange to the session history
        
        Args:
            session_id: Unique identifier for the session
            user_message: The user's message
            ai_response: The AI's response
        """
        session = self.get_session(session_id)
        
        # Add the exchange
        session["history"].append({
            "user": user_message,
            "ai": ai_response,
            "timestamp": datetime.now().isoformat()
        })
        
        # Limit history length
        if len(session["history"]) > self.max_history_per_session:
            session["history"] = session["history"][-self.max_history_per_session:]
    
    def get_history(self, session_id: str, max_items: Optional[int] = None) -> List[Dict]:
        """
        Get the conversation history for a session
        
        Args:
            session_id: Unique identifier for the session
            max_items: Maximum number of history items to return (from most recent)
            
        Returns:
            List of conversation exchanges
        """
        session = self.get_session(session_id)
        history = session["history"]
        
        if max_items and max_items > 0:
            return history[-max_items:]
        return history
    
    def get_session_stats(self, session_id: str) -> Dict:
        """
        Get statistics about the session
        
        Args:
            session_id: Unique identifier for the session
            
        Returns:
            Dict containing session statistics
        """
        session = self.get_session(session_id)
        return {
            "created_at": session["created_at"].isoformat(),
            "last_active": session["last_active"].isoformat(),
            "exchange_count": len(session["history"]),
            "active_time_seconds": (session["last_active"] - session["created_at"]).total_seconds()
        }
    
    def _cleanup_old_sessions(self) -> None:
        """Remove the oldest sessions to stay within limits"""
        # Remove expired sessions
        current_time = datetime.now()
        expired_cutoff = current_time - timedelta(hours=self.session_ttl_hours)
        
        expired_sessions = [
            sid for sid, session in self.sessions.items()
            if session["last_active"] < expired_cutoff
        ]
        
        for sid in expired_sessions:
            del self.sessions[sid]
            logger.info(f"Removed expired session: {sid}")
        
        # If still over limit, remove oldest by last_active time
        if len(self.sessions) > self.max_session_count:
            sessions_by_age = sorted(
                self.sessions.items(),
                key=lambda x: x[1]["last_active"]
            )
            
            # Remove oldest sessions until under the limit
            sessions_to_remove = len(self.sessions) - self.max_session_count
            for i in range(sessions_to_remove):
                if i < len(sessions_by_age):
                    sid = sessions_by_age[i][0]
                    del self.sessions[sid]
                    logger.info(f"Removed oldest session: {sid}")


# ----- Document Cache -----

class DocumentCache:
    """Cache and manage document content for AI context"""
    
    def __init__(self, config: Config):
        self.document_path = config.document_path
        self.cache_ttl = config.document_cache_ttl
        self.cached_content = None
        self.document_text = ""
        self.last_cached_time = None
    
    def cache_document(self) -> None:
        """
        Cache the document for efficient retrieval and context setting
        """
        try:
            # Check if cache is still valid
            if (self.cached_content is not None and self.last_cached_time is not None and
                    (datetime.now() - self.last_cached_time) < timedelta(hours=1)):
                logger.info("Using existing document cache")
                return
            
            # Load document text
            with open(self.document_path, "r", encoding="utf-8") as f:
                self.document_text = f.read()
            
            # Calculate approximate token count
            # More accurate than char/4, but still an approximation
            token_count = len(self.document_text.split())
            logger.info(f"Document loaded with approximately {token_count} tokens")
            
            # Check if document is large enough for caching
            if token_count < 32768:
                logger.warning(f"Document too small for caching: {token_count} tokens (minimum 32,768 tokens required)")
                logger.info("Will use document directly in prompts instead")
                self.cached_content = None
                return
            
            # Create cached content using Gemini's Caching API
            system_prompt = self._get_system_prompt()
            cached_content_obj = genai.CachedContent.create(
                model="gemini-1.5-pro-001",
                system_instruction=system_prompt,
                contents=[{"role": "user", "parts": [{"text": self.document_text}]}],
                ttl=self.cache_ttl
            )
            
            self.cached_content = cached_content_obj
            self.last_cached_time = datetime.now()
            logger.info(f"Document cached with Gemini API (TTL: {self.cache_ttl})")
            
        except FileNotFoundError:
            logger.error(f"Document file not found: {self.document_path}")
            self.document_text = ""
            self.cached_content = None
            
        except Exception as e:
            logger.error(f"Failed to cache document: {str(e)}")
            self.cached_content = None
            if not self.document_text:
                self.document_text = ""  # Fallback to empty string if loading fails
    
    def _get_system_prompt(self) -> str:
        """Get the system prompt for document caching"""
        return """
        You are a helpful assistant with expertise in medical information. You have access to a cached document and a vector store of medical data. Use the provided context to answer user queries accurately and concisely. If the query is unrelated to the context, respond based on your general knowledge, but prioritize the cached document and vector store data when relevant. Always provide clear, professional responses.
        """

    def get_document_content(self) -> Tuple[Optional[Any], str]:
        """
        Get the cached document content and/or text
        
        Returns:
            Tuple of (cached_content_object, document_text)
        """
        # Ensure document is cached
        if self.cached_content is None and not self.document_text:
            self.cache_document()
            
        return self.cached_content, self.document_text


# ----- Vector Store -----

class VectorStore:
    """Interface with vector store for semantic search and retrieval"""
    
    def __init__(self, clients: Dict[str, Any], config: Config):
        self.supabase = clients["supabase"]
        self.openai = clients["openai"]
        self.top_k = config.vector_retrieval_count
        self.rate_limit_tokens = int(config.rate_limit_per_minute / 2)  # Half for embeddings
        self.last_request_time = 0
    
    def get_embedding(self, text: str) -> List[float]:
        """
        Generate an embedding vector for the given text
        
        Args:
            text: The text to embed
            
        Returns:
            List of floats representing the embedding vector
            
        Raises:
            HTTPException: If the embedding process fails
        """
        # Apply rate limiting
        self._apply_rate_limit()
        
        try:
            response = self.openai.embeddings.create(
                model="text-embedding-ada-002",
                input=text
            )
            return response.data[0].embedding
            
        except Exception as e:
            logger.error(f"Failed to get embedding: {str(e)}")
            raise HTTPException(
                status_code=500, 
                detail=f"Embedding generation failed: {str(e)}"
            )
    
    def retrieve_relevant_context(self, query: str) -> Tuple[str, List[Dict]]:
        """
        Retrieve relevant content chunks from the vector store
        
        Args:
            query: The user's query to search against
            
        Returns:
            Tuple of (combined_context_text, metadata_list)
            
        Raises:
            HTTPException: If retrieval fails
        """
        try:
            # Generate embedding for the query
            query_embedding = self.get_embedding(query)
            
            # Search the vector store
            response = self.supabase.rpc(
                "find_similar_embeddings", 
                {
                    "query_embedding": query_embedding,
                    "limit_count": self.top_k * 2  # Fetch more to filter
                }
            ).execute()
    
            # Handle empty results
            if not response.data:
                logger.info("No similar documents found in vector store")
                return "", []
    
            # Process results
            retrieved_items = response.data[:self.top_k]
            context_chunks = []
            metadata_list = []
            
            for item in retrieved_items:
                try:
                    metadata = item.get("metadata", {})
                    chunk_text = metadata.get("chunk_text", "")
                    
                    # Validate and clean chunk text
                    if not isinstance(chunk_text, str):
                        chunk_text = str(chunk_text)
                    
                    # Only add if there's actual content
                    if chunk_text.strip():
                        context_chunks.append(chunk_text)
                        metadata_list.append(metadata)
                        
                except Exception as e:
                    logger.warning(f"Error processing vector store item: {str(e)}")
                    continue
            
            # Combine context chunks
            combined_context = "\n\n".join(context_chunks)
            logger.info(f"Retrieved {len(metadata_list)} relevant chunks from vector store")
            
            return combined_context, metadata_list
            
        except HTTPException:
            # Re-raise HTTP exceptions from get_embedding
            raise
            
        except Exception as e:
            logger.error(f"Error retrieving from vector store: {str(e)}")
            raise HTTPException(
                status_code=500,
                detail=f"Vector retrieval failed: {str(e)}"
            )
    
    def _apply_rate_limit(self) -> None:
        """Apply rate limiting to API calls"""
        current_time = time.time()
        elapsed = current_time - self.last_request_time
        
        # If less than the rate limit, sleep to respect the limit
        min_interval = 60.0 / float(self.rate_limit_tokens)
        if elapsed < min_interval:
            time.sleep(min_interval - elapsed)
        
        self.last_request_time = time.time()


# ----- Chat Service -----

class ChatService:
    """Handle chat interactions and AI responses"""
    
    def __init__(self, clients: Dict[str, Any], config: Config):
        self.config = config
        self.vector_store = VectorStore(clients, config)
        self.document_cache = DocumentCache(config)
        self.session_manager = SessionManager(config)
        self.rate_limit_tokens = int(config.rate_limit_per_minute / 2)  # Half for chat
        self.last_request_time = 0
    
    async def process_chat(self, request: ChatRequest) -> ChatResponse:
        """
        Process a chat request and generate a response
        
        Args:
            request: The chat request with session_id and message
            
        Returns:
            ChatResponse with AI response and metadata
            
        Raises:
            HTTPException: If processing fails
        """
        try:
            session_id = request.session_id
            user_message = request.message

            # Retrieve conversation history
            history = self.session_manager.get_history(
                session_id, 
                self.config.max_history_per_session
            )
            
            # Retrieve relevant context from vector store
            vector_context, retrieved_metadata = self.vector_store.retrieve_relevant_context(user_message)
            
            # Get cached document content
            cached_content, document_text = self.document_cache.get_document_content()
            
            # Build the prompt
            prompt = self._build_prompt(
                user_message=user_message,
                history=history,
                vector_context=vector_context,
                document_text=document_text,
                cached_content=cached_content
            )
            
            # Generate AI response
            ai_response = self._generate_response(prompt, cached_content)
            
            # Update session with new exchange
            self.session_manager.add_exchange(session_id, user_message, ai_response)
            
            # Get session statistics
            session_stats = self.session_manager.get_session_stats(session_id)
            
            # Return the response
            return ChatResponse(
                response=ai_response,
                metadata=retrieved_metadata,
                session_stats=session_stats
            )
            
        except HTTPException:
            # Re-raise HTTP exceptions
            raise
            
        except Exception as e:
            logger.error(f"Error processing chat request: {str(e)}")
            raise HTTPException(
                status_code=500,
                detail=f"Chat processing failed: {str(e)}"
            )
    
    def _build_prompt(
        self, 
        user_message: str,
        history: List[Dict],
        vector_context: str,
        document_text: str,
        cached_content: Optional[Any]
    ) -> str:
        """
        Build a prompt for the AI with all relevant context
        
        Args:
            user_message: The user's message
            history: Previous conversation history
            vector_context: Retrieved content from vector store
            document_text: Document text (if not using cached content)
            cached_content: Cached document content object
            
        Returns:
            Complete prompt string for the AI
        """
        # Start with system prompt
        prompt_parts = [self._get_system_prompt()]
        
        # Add document context if not using cached content
        if not cached_content and document_text:
            prompt_parts.append(f"Cached Document Context:\n{document_text}\n")
        elif not cached_content:
            prompt_parts.append("No cached document available.\n")
        
        # Add vector store context if available
        if vector_context:
            prompt_parts.append(f"Relevant Vector Store Context:\n{vector_context}\n")
        
        # Add conversation history (limited to prevent prompt size issues)
        if history:
            prompt_parts.append("Previous Conversation:\n")
            for msg in history[-5:]:  # Last 5 exchanges
                prompt_parts.append(f"User: {msg['user']}\nAI: {msg['ai']}\n")
        
        # Add current user message
        prompt_parts.append(f"User: {user_message}\n")
        
        return "".join(prompt_parts)
    
    def _generate_response(self, prompt: str, cached_content: Optional[Any]) -> str:
        """
        Generate an AI response using Gemini
        
        Args:
            prompt: The full prompt with context
            cached_content: Optional cached document content
            
        Returns:
            AI response text
            
        Raises:
            Exception: If generation fails
        """
        # Apply rate limiting
        self._apply_rate_limit()
        
        try:
            # Initialize the model
            model = genai.GenerativeModel("gemini-1.5-pro-001")
            
            # Generate with or without cached content
            if cached_content:
                response = model.generate_content(
                    contents=[{"role": "user", "parts": [{"text": prompt}]}],
                    cached_content=cached_content.name
                )
            else:
                response = model.generate_content(
                    contents=[{"role": "user", "parts": [{"text": prompt}]}]
                )

            # Extract and return the text
            if hasattr(response, 'text'):
                return response.text

            # Fallback for other response formats
            parts = response.candidates[0].content.parts
            return ''.join(part.text for part in parts if hasattr(part, 'text'))

        except Exception as e:
            logger.error(f"Error generating response: {str(e)}")
            raise Exception(f"AI response generation failed: {str(e)}")
    
    def _get_system_prompt(self) -> str:
        """Get the system prompt for chat interactions"""
        return """
        You are a helpful assistant with expertise in medical information. You have access to a cached document and a vector store of medical data. Use the provided context to answer user queries accurately and concisely. If the query is unrelated to the context, respond based on your general knowledge, but prioritize the cached document and vector store data when relevant. Always provide clear, professional responses.
        """
    
    def _apply_rate_limit(self) -> None:
        """Apply rate limiting to API calls"""
        current_time = time.time()
        elapsed = current_time - self.last_request_time
        
        # If less than the rate limit, sleep to respect the limit
        min_interval = 60.0 / float(self.rate_limit_tokens)
        if elapsed < min_interval:
            time.sleep(min_interval - elapsed)
        
        self.last_request_time = time.time()


# ----- FastAPI Endpoints -----

# Create service instances
config = get_config()
clients = init_clients(config)
chat_service = ChatService(clients, config)

# Endpoint implementation
async def chat_endpoint(request: ChatRequest) -> ChatResponse:
    """
    Process a chat request and generate a response
    
    Args:
        request: The ChatRequest containing session_id and message
        
    Returns:
        ChatResponse with AI response and metadata
        
    Raises:
        HTTPException: If processing fails
    """
    return await chat_service.process_chat(request)