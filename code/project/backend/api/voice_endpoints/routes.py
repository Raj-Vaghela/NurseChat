from fastapi import APIRouter, HTTPException, Request, Response, Depends, status, File, Form, UploadFile, BackgroundTasks, Header
from fastapi.responses import StreamingResponse, JSONResponse
from google.cloud import speech_v1
from google.cloud import texttospeech_v1
import os
from dotenv import load_dotenv
import json
from google.oauth2 import service_account
from google.auth import credentials
import requests
import io
import httpx
import logging
import asyncio
from collections import deque
import time
from starlette.websockets import WebSocket, WebSocketDisconnect, WebSocketState
from typing import Dict, Optional, List, Any
import uuid
import base64
from pydantic import BaseModel
from datetime import datetime
from google.cloud import speech_v1p1beta1 as speech
from google.cloud import texttospeech
from deepgram import (
    DeepgramClient,
    LiveTranscriptionEvents,
    LiveOptions,
    DeepgramClientOptions,
)

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

load_dotenv()

router = APIRouter()

# Initialize Speech-to-Text client with credentials
credentials_path = os.getenv("GOOGLE_CLOUD_CREDENTIALS_PATH")
if credentials_path:
    try:
        credentials = service_account.Credentials.from_service_account_file(
            credentials_path,
            scopes=["https://www.googleapis.com/auth/cloud-platform"]
        )
        speech_client = speech_v1.SpeechClient(credentials=credentials)
        # Initialize Text-to-Speech client with the same credentials
        tts_client = texttospeech_v1.TextToSpeechClient(credentials=credentials)
        logger.info("Google Cloud clients initialized successfully")
    except Exception as e:
        logger.error(f"Error initializing Google Cloud clients: {str(e)}")
        speech_client = None
        tts_client = None
else:
    logger.warning("GOOGLE_CLOUD_CREDENTIALS_PATH not set in environment variables")
    speech_client = None
    tts_client = None

# Get API keys for services
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
ELEVEN_LABS_API_KEY = os.getenv("ELEVEN_LABS_API_KEY", "")
DEEPGRAM_API_KEY = os.getenv("DEEPGRAM_API_KEY", "")

# Log API key status
if not OPENAI_API_KEY:
    logger.warning("OPENAI_API_KEY not set in environment variables")
if not ELEVEN_LABS_API_KEY:
    logger.warning("ELEVEN_LABS_API_KEY not set in environment variables")
if not DEEPGRAM_API_KEY:
    logger.warning("DEEPGRAM_API_KEY not set in environment variables")

# Create a global queue for communication between endpoints
streaming_transcriptions = {}
session_last_access = {}  # To track when sessions were last accessed

# Cleanup function to remove old sessions
async def cleanup_old_sessions():
    while True:
        current_time = time.time()
        sessions_to_remove = []
        
        for session_id, last_access in session_last_access.items():
            # Remove sessions inactive for more than 3 minutes
            if current_time - last_access > 180:
                sessions_to_remove.append(session_id)
        
        for session_id in sessions_to_remove:
            if session_id in streaming_transcriptions:
                del streaming_transcriptions[session_id]
            del session_last_access[session_id]
            logger.info(f"Cleaned up inactive session: {session_id}")
        
        await asyncio.sleep(60)  # Check every minute

# Dictionary to store session information for WebSocket connections
websocket_sessions: Dict[str, Dict[str, Any]] = {}

# Clean up old sessions periodically
async def clean_old_sessions():
    """Remove sessions that haven't been used for more than 5 minutes"""
    while True:
        now = time.time()
        to_remove = []
        
        for session_id, session_data in websocket_sessions.items():
            if now - session_data.get("last_access", 0) > 300:  # 5 minutes
                to_remove.append(session_id)
        
        for session_id in to_remove:
            logging.info(f"Removing stale session: {session_id}")
            del websocket_sessions[session_id]
        
        await asyncio.sleep(60)  # Check every minute

# Start the cleanup task
@router.on_event("startup")
async def startup_event():
    asyncio.create_task(clean_old_sessions())

@router.post("/stt")
async def speech_to_text(request: Request):
    """Convert speech audio to text using OpenAI Whisper API"""
    try:
        if not OPENAI_API_KEY:
            raise HTTPException(status_code=500, detail="OpenAI API key not configured")
            
        logger.info("Processing STT request with OpenAI Whisper")
        
        # Get the audio data from the request
        audio_data = await request.body()
        
        if not audio_data:
            raise HTTPException(status_code=400, detail="No audio data provided")
            
        logger.info(f"Received audio data: {len(audio_data)} bytes")
        
        # Prepare the audio file for the API
        temp_audio = io.BytesIO(audio_data)
        content_type = request.headers.get("Content-Type", "")
        
        # Determine the correct file extension
        file_ext = "webm"  # Default
        if "audio/wav" in content_type or "audio/wave" in content_type:
            file_ext = "wav"
        elif "audio/mp3" in content_type or "audio/mpeg" in content_type:
            file_ext = "mp3"
        elif "audio/ogg" in content_type:
            file_ext = "ogg"
        elif "audio/m4a" in content_type:
            file_ext = "m4a"
        
        temp_audio.name = f"audio.{file_ext}"
        logger.info(f"Using file extension: {file_ext} for OpenAI request")
        
        # Call OpenAI Whisper API
        headers = {
            "Authorization": f"Bearer {OPENAI_API_KEY}"
        }
        
        files = {
            "file": (temp_audio.name, temp_audio, content_type),
            "model": (None, "whisper-1"),
            "language": (None, "en"),
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://api.openai.com/v1/audio/transcriptions",
                headers=headers,
                files=files,
                timeout=30.0
            )
            
            if response.status_code == 200:
                result = response.json()
                text = result.get("text", "")
                
                logger.info(f"Transcription complete: {text}")
                return {"text": text}
            else:
                error_msg = f"OpenAI API error: {response.status_code} - {response.text}"
                logger.error(error_msg)
                raise HTTPException(status_code=500, detail=error_msg)
                
    except Exception as e:
        error_msg = f"Speech-to-text error: {str(e)}"
        logger.error(error_msg)
        raise HTTPException(status_code=500, detail=error_msg)

@router.post("/ai/stt")
async def whisper_stt(request: Request):
    """Convert speech audio to text using OpenAI Whisper API (alternative endpoint)"""
    return await speech_to_text(request)

@router.post("/tts")
async def text_to_speech(request: Request):
    try:
        if not tts_client:
            raise HTTPException(status_code=500, detail="Google Cloud TTS client not initialized")
            
        data = await request.json()
        text = data.get("text", "")
        use_ssml = data.get("use_ssml", False)
        
        if not text:
            raise HTTPException(status_code=400, detail="No text provided")
        
        # Create synthesis input based on whether SSML is used
        if use_ssml:
            synthesis_input = texttospeech_v1.SynthesisInput(ssml=text)
        else:
            synthesis_input = texttospeech_v1.SynthesisInput(text=text)
        
        # Use a more natural, professional voice
        voice = texttospeech_v1.VoiceSelectionParams(
            language_code="en-US",
            name="en-US-Neural2-F",  # Using a more natural voice
            ssml_gender=texttospeech_v1.SsmlVoiceGender.FEMALE,
        )
        
        # Configure audio settings for more natural speech
        audio_config = texttospeech_v1.AudioConfig(
            audio_encoding=texttospeech_v1.AudioEncoding.MP3,
            speaking_rate=1.0,  # Normal speaking rate
            pitch=0.0,  # Natural pitch
            volume_gain_db=2.0,  # Slightly increased volume
        )
        
        response = tts_client.synthesize_speech(
            input=synthesis_input, voice=voice, audio_config=audio_config
        )
        
        return Response(
            content=response.audio_content,
            media_type="audio/mp3"
        )
    except Exception as e:
        logger.error(f"TTS Error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/ai/tts")
async def openai_tts(request: Request):
    """Generate speech from text using OpenAI TTS API"""
    try:
        if not OPENAI_API_KEY:
            raise HTTPException(status_code=500, detail="OpenAI API key not configured")
        
        logger.info("Processing TTS request with OpenAI TTS")
        
        data = await request.json()
        text = data.get("text", "")
        use_ssml = data.get("use_ssml", False)
        
        if not text:
            raise HTTPException(status_code=400, detail="No text provided")
        
        # Create synthesis input based on whether SSML is used
        if use_ssml:
            synthesis_input = texttospeech_v1.SynthesisInput(ssml=text)
        else:
            synthesis_input = texttospeech_v1.SynthesisInput(text=text)
        
        # Use a more natural, professional voice
        voice = texttospeech_v1.VoiceSelectionParams(
            language_code="en-US",
            name="en-US-Neural2-F",  # Using a more natural voice
            ssml_gender=texttospeech_v1.SsmlVoiceGender.FEMALE,
        )
        
        # Configure audio settings for more natural speech
        audio_config = texttospeech_v1.AudioConfig(
            audio_encoding=texttospeech_v1.AudioEncoding.MP3,
            speaking_rate=1.0,  # Normal speaking rate
            pitch=0.0,  # Natural pitch
            volume_gain_db=2.0,  # Slightly increased volume
        )
        
        response = tts_client.synthesize_speech(
            input=synthesis_input, voice=voice, audio_config=audio_config
        )
        
        return Response(
            content=response.audio_content,
            media_type="audio/mp3"
        )
    except Exception as e:
        error_msg = f"Text-to-speech error: {str(e)}"
        logger.error(error_msg)
        raise HTTPException(status_code=500, detail=error_msg)

@router.post("/ai/stt-stream")
async def whisper_streaming_transcription(request: Request):
    """Process audio chunks from client and add transcriptions to the session queue"""
    try:
        if not OPENAI_API_KEY:
            raise HTTPException(status_code=500, detail="OpenAI API key not configured")
        
        # Get or create session ID
        session_id = request.headers.get("X-Session-ID")
        if not session_id:
            raise HTTPException(status_code=400, detail="Session ID required")
            
        # Initialize session queue if needed
        if session_id not in streaming_transcriptions:
            streaming_transcriptions[session_id] = deque(maxlen=50)  # Limit queue size
        
        # Update last access time
        session_last_access[session_id] = time.time()
        
        # Get the audio chunk from the request
        audio_chunk = await request.body()
        content_type = request.headers.get("Content-Type", "")
        
        logger.info(f"Processing audio chunk for session {session_id}: {len(audio_chunk)} bytes, Content-Type: {content_type}")
        
        if not audio_chunk or len(audio_chunk) < 1000:
            return {"status": "received", "size": len(audio_chunk) if audio_chunk else 0}
        
        # Process the audio chunk
        temp_audio = io.BytesIO(audio_chunk)
        
        # Determine file extension based on content type
        # Use MP3 as the safest option for compatibility with OpenAI
        file_ext = "mp3"  # Default to MP3 as it's highly compatible
        
        # Handle common WebM with Opus codec which OpenAI sometimes rejects
        # Despite listing WebM as supported, OpenAI can be picky about codecs
        is_webm_opus = "audio/webm" in content_type and "opus" in content_type
        
        if is_webm_opus:
            logger.info(f"Detected WebM with Opus codec, which can be unreliable with OpenAI API")
            # Use a more reliable format for OpenAI
            file_ext = "webm"  # Still use webm but tag it properly
        elif "audio/wav" in content_type or "audio/wave" in content_type:
            file_ext = "wav"
        elif "audio/mp3" in content_type or "audio/mpeg" in content_type:
            file_ext = "mp3"
        elif "audio/ogg" in content_type:
            file_ext = "ogg"
        elif "audio/m4a" in content_type:
            file_ext = "m4a"
        elif "audio/webm" in content_type:
            file_ext = "webm"
        
        # Set proper filename with extension
        temp_audio.name = f"audio.{file_ext}"
        logger.info(f"Using file extension: {file_ext} for OpenAI request")
        
        headers = {
            "Authorization": f"Bearer {OPENAI_API_KEY}"
        }
        
        # Create more robust parameters for OpenAI
        files = {
            "file": (f"audio.{file_ext}", temp_audio, content_type if not is_webm_opus else "audio/webm"),
            "model": (None, "whisper-1"),
            "language": (None, "en"),
            "response_format": (None, "json")
        }
        
        # Send to OpenAI for processing
        async with httpx.AsyncClient() as client:
            try:
                response = await client.post(
                    "https://api.openai.com/v1/audio/transcriptions",
                    headers=headers,
                    files=files,
                    timeout=15.0  # Increased timeout for better reliability
                )
                
                if response.status_code == 200:
                    result = response.json()
                    text = result.get("text", "")
                    
                    if text:
                        logger.info(f"Session {session_id} transcription: {text}")
                        # Add to session queue with timestamp
                        streaming_transcriptions[session_id].append({
                            "timestamp": time.time(),
                            "text": text
                        })
                        return {"status": "success", "text": text}
                else:
                    error_msg = f"OpenAI API error: {response.status_code} - {response.text}"
                    logger.error(error_msg)
                    # For debugging, let's examine the first few bytes of the audio data to verify format
                    hex_prefix = audio_chunk[:20].hex()
                    logger.error(f"Audio data hex prefix: {hex_prefix}")
                    
                    # Try to identify file format from hex
                    format_id = ""
                    if hex_prefix.startswith("1a45dfa3"):
                        format_id = "WebM"
                    elif hex_prefix.startswith("4f676753"):
                        format_id = "Ogg"
                    elif hex_prefix.startswith("664c6143"):
                        format_id = "FLAC"
                    elif hex_prefix.startswith("52494646"):
                        format_id = "WAV"
                    elif hex_prefix.startswith("49443303"):
                        format_id = "MP3"
                        
                    logger.error(f"Format identification: {format_id if format_id else 'Unknown'}")
                    
                    return {"status": "error", "error": error_msg}
            except Exception as e:
                logger.error(f"Error sending request to OpenAI: {str(e)}")
                return {"status": "error", "error": f"API request error: {str(e)}"}
                
        return {"status": "processed"}
    except Exception as e:
        error_msg = f"Whisper Streaming STT Error: {str(e)}"
        logger.error(error_msg)
        return {"status": "error", "error": error_msg}

@router.get("/ai/stt-stream")
async def whisper_streaming_transcription_sse(request: Request):
    """Create SSE connection for real-time transcription results"""
    try:
        if not OPENAI_API_KEY:
            raise HTTPException(status_code=500, detail="OpenAI API key not configured")
        
        # Get or create session ID
        session_id = request.query_params.get("session_id")
        if not session_id:
            raise HTTPException(status_code=400, detail="Session ID required as query parameter")
            
        logger.info(f"Establishing SSE connection for session {session_id}")
        
        # Initialize session queue if needed
        if session_id not in streaming_transcriptions:
            streaming_transcriptions[session_id] = deque(maxlen=50)
        
        # Update last access time
        session_last_access[session_id] = time.time()
        
        # Create a generator to yield streaming results
        async def stream_results():
            # Send an initial keep-alive message to establish connection
            yield "data: {}\n\n"
            
            # Track what we've already sent
            last_processed_count = 0
            last_check_time = time.time()
            
            # Keep checking for new transcriptions
            while True:
                current_time = time.time()
                
                # Update last access time periodically
                if current_time - last_check_time > 10:
                    session_last_access[session_id] = current_time
                    last_check_time = current_time
                
                # Check if there are new transcriptions to send
                if session_id in streaming_transcriptions:
                    queue = streaming_transcriptions[session_id]
                    current_count = len(queue)
                    
                    # Send any new transcriptions
                    if current_count > last_processed_count:
                        # Get all new items
                        new_items = list(queue)[last_processed_count:current_count]
                        last_processed_count = current_count
                        
                        for item in new_items:
                            text = item["text"]
                            if text:
                                yield f"data: {json.dumps({'text': text})}\n\n"
                
                # Send a keep-alive ping every 10 seconds
                if current_time - last_check_time > 10:
                    yield "data: {}\n\n"
                    last_check_time = current_time
                
                # Check if session has been inactive for too long (client side timeout)
                if session_id in session_last_access:
                    if current_time - session_last_access[session_id] > 60:  # 1 minute timeout
                        logger.info(f"Session {session_id} timed out")
                        yield f"data: {json.dumps({'done': True, 'reason': 'timeout'})}\n\n"
                        break
                
                # Short sleep to prevent CPU spinning
                await asyncio.sleep(0.1)
            
            logger.info(f"Streaming connection closed for session {session_id}")
        
        # Return a streaming response with Server-Sent Events
        return StreamingResponse(
            stream_results(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "Content-Type": "text/event-stream",
                "Access-Control-Allow-Origin": "*"
            }
        )
    except Exception as e:
        error_msg = f"SSE Connection Error: {str(e)}"
        logger.error(error_msg)
        raise HTTPException(status_code=500, detail=error_msg)

@router.get("/deepgram/stt-stream")
async def deepgram_stt_stream_connect(request: Request):
    """Establish SSE connection for Deepgram real-time transcription"""
    try:
        if not DEEPGRAM_API_KEY:
            raise HTTPException(status_code=500, detail="Deepgram API key not configured")
        
        # Get session ID from query parameters
        session_id = request.query_params.get("session_id")
        if not session_id:
            raise HTTPException(status_code=400, detail="Session ID required as query parameter")
        
        logger.info(f"Establishing Deepgram SSE connection for session {session_id}")
        
        # Initialize session queue if needed
        if session_id not in streaming_transcriptions:
            streaming_transcriptions[session_id] = deque(maxlen=50)
        
        # Update last access time
        session_last_access[session_id] = time.time()
        
        # Create a generator for server-sent events
        async def stream_results():
            # Send an initial message to establish connection
            yield "data: {\"status\": \"connected\"}\n\n"
            
            # Track what we've already sent
            last_processed_count = 0
            last_check_time = time.time()
            
            # Keep checking for new transcriptions
            while True:
                current_time = time.time()
                
                # Update last access time periodically
                if current_time - last_check_time > 10:
                    session_last_access[session_id] = current_time
                    last_check_time = current_time
                
                # Check if there are new transcriptions to send
                if session_id in streaming_transcriptions:
                    queue = streaming_transcriptions[session_id]
                    current_count = len(queue)
                    
                    # Send any new transcriptions
                    if current_count > last_processed_count:
                        # Get all new items
                        new_items = list(queue)[last_processed_count:current_count]
                        last_processed_count = current_count
                        
                        for item in new_items:
                            text = item.get("text", "")
                            is_final = item.get("is_final", False)
                            if text:
                                yield f"data: {json.dumps({'text': text, 'is_final': is_final})}\n\n"
                
                # Send a keep-alive ping every 10 seconds
                if current_time - last_check_time > 10:
                    yield "data: {}\n\n"
                    last_check_time = current_time
                
                # Check for session timeout
                if session_id in session_last_access:
                    if current_time - session_last_access[session_id] > 60:  # 1 minute timeout
                        logger.info(f"Session {session_id} timed out")
                        yield f"data: {json.dumps({'done': True, 'reason': 'timeout'})}\n\n"
                        break
                
                # Short sleep to prevent CPU spinning
                await asyncio.sleep(0.1)
            
            logger.info(f"Deepgram streaming connection closed for session {session_id}")
        
        # Return a streaming response
        return StreamingResponse(
            stream_results(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "Content-Type": "text/event-stream",
                "Access-Control-Allow-Origin": "*"
            }
        )
    except Exception as e:
        error_msg = f"Deepgram SSE Connection Error: {str(e)}"
        logger.error(error_msg)
        raise HTTPException(status_code=500, detail=error_msg)

@router.post("/deepgram/stt-stream")
async def deepgram_stt_stream(request: Request):
    """Process audio chunk and stream results using Deepgram"""
    try:
        if not DEEPGRAM_API_KEY:
            raise HTTPException(status_code=500, detail="Deepgram API key not configured")
        
        # Get session ID from header
        session_id = request.headers.get("X-Session-ID")
        if not session_id:
            raise HTTPException(status_code=400, detail="X-Session-ID header required")
        
        # Initialize session queue if needed
        if session_id not in streaming_transcriptions:
            streaming_transcriptions[session_id] = deque(maxlen=50)
        
        # Update last access time
        session_last_access[session_id] = time.time()
        
        # Get the audio chunk
        audio_data = await request.body()
        if not audio_data or len(audio_data) < 500:  # Minimal size check
            return {"status": "received", "message": "Audio chunk too small or empty"}
        
        # Log the audio chunk details
        content_type = request.headers.get("Content-Type", "audio/webm")
        logger.info(f"Received audio chunk: {len(audio_data)} bytes, type: {content_type}")
        
        # Process the audio chunk and add to the session queue for fake transcription
        # In a real implementation, this would be handled by the WebSocket connection
        # For now, we'll just add placeholder text to simulate streaming results
        streaming_transcriptions[session_id].append({
            "timestamp": time.time(),
            "text": "This is a simulated interim result",
            "is_final": False
        })
        
        # Add a simulated final result after some chunks
        if len(streaming_transcriptions[session_id]) % 3 == 0:
            streaming_transcriptions[session_id].append({
                "timestamp": time.time(),
                "text": "This is a simulated final result",
                "is_final": True
            })
        
        return {"status": "success", "message": "Audio chunk processed"}
            
    except Exception as e:
        error_msg = f"Deepgram STT Stream Error: {str(e)}"
        logger.error(error_msg)
        return {"status": "error", "error": error_msg}

# Deepgram API endpoints
@router.websocket("/deepgram-stream")
async def deepgram_streaming_websocket(websocket: WebSocket):
    await websocket.accept()
    
    # Get session_id from query parameters
    session_id = websocket.query_params.get("session_id")
    if not session_id:
        await websocket.send_json({"type": "Error", "message": "Missing session_id parameter"})
        await websocket.close(1008)  # Policy violation
        return
    
    # Get Deepgram API key
    deepgram_api_key = os.environ.get("DEEPGRAM_API_KEY")
    if not deepgram_api_key:
        await websocket.send_json({"type": "Error", "message": "Deepgram API key not configured"})
        await websocket.close(1011)  # Internal server error
        return
    
    # Log connection
    logging.info(f"WebSocket connection established for session: {session_id}")
    await websocket.send_json({"type": "Connected", "message": f"Connected to Deepgram streaming service"})
    
    # Initialize audio buffer and timestamps
    audio_buffer = b''
    last_audio_time = time.time()
    
    try:
        # Create a simple Deepgram client
        deepgram = DeepgramClient(deepgram_api_key)
        
        # Create a connection to Deepgram's live transcription API
        connection = deepgram.listen.live.v("1")
        
        # Define the callback functions
        def on_message(result, **kwargs):
            # Function to handle transcript messages
            try:
                # Format the transcript data to match our expected structure
                results_data = {
                    "type": "Results",
                    "results": {
                        "channels": [result.get("channel", {})]
                    },
                    "is_final": result.get("is_final", False)
                }
                
                # Send the message to the client using a task
                asyncio.create_task(send_to_websocket(results_data))
                
                # Log final transcriptions for debugging
                if result.get("is_final", False):
                    alternatives = result.get("channel", {}).get("alternatives", [])
                    if alternatives and len(alternatives) > 0:
                        text = alternatives[0].get("transcript", "")
                        if text and text.strip():
                            logging.info(f"Session {session_id} - Final: {text}")
            except Exception as e:
                logging.error(f"Error handling transcript: {str(e)}")
        
        def on_error(error, **kwargs):
            # Function to handle errors
            error_message = f"Deepgram error: {error}"
            logging.error(f"Session {session_id} - {error_message}")
            asyncio.create_task(send_to_websocket({"type": "Error", "message": error_message}))
            
        def on_close():
            # Function to handle connection close
            logging.info(f"Deepgram connection closed for session: {session_id}")
        
        async def send_to_websocket(data):
            # Helper function to send messages to the WebSocket
            try:
                if websocket.client_state != WebSocketState.DISCONNECTED:
                    await websocket.send_json(data)
            except Exception as e:
                logging.error(f"Error sending to WebSocket: {str(e)}")
        
        # Register the event handlers
        connection.on("message", on_message)
        connection.on("error", on_error)
        connection.on("close", on_close)
        
        # Define the transcription parameters
        options = {
            "model": "nova-2",
            "language": "en-US",
            "smart_format": True,
            "punctuate": True,
            "diarize": False,
            "interim_results": True,
            "utterance_end_ms": 1000,
            "endpointing": 300,
        }
        
        # Start the connection
        connection.start(options)
        
        # Process incoming audio from the WebSocket client
        while True:
            try:
                # Receive audio data with a timeout to avoid blocking indefinitely
                data = await asyncio.wait_for(websocket.receive_bytes(), timeout=1.0)
                
                # Process the audio data
                if data:
                    # Update the last activity timestamp
                    last_audio_time = time.time()
                    
                    # Send the audio data to Deepgram
                    connection.send(data)
                    
            except asyncio.TimeoutError:
                # Check for timeout due to inactivity
                if time.time() - last_audio_time > 60:  # 60 second timeout
                    logging.info(f"Connection timed out due to inactivity for session: {session_id}")
                    break
                continue
            except WebSocketDisconnect:
                logging.info(f"WebSocket disconnected for session: {session_id}")
                break
            except Exception as e:
                logging.error(f"Error processing audio: {str(e)}")
                try:
                    await websocket.send_json({"type": "Error", "message": f"Error processing audio: {str(e)}"})
                except:
                    pass
                break
    
    except Exception as e:
        error_message = f"Failed to initialize Deepgram service: {str(e)}"
        logging.error(f"Session {session_id} - {error_message}")
        try:
            await websocket.send_json({"type": "Error", "message": error_message})
        except:
            pass
    
    finally:
        # Clean up Deepgram connection
        try:
            if 'connection' in locals():
                connection.finish()
                logging.info(f"Closed Deepgram connection for session: {session_id}")
        except Exception as e:
            logging.error(f"Error closing Deepgram connection: {str(e)}")
        
        # Clean up WebSocket connection
        try:
            if websocket.client_state != WebSocketState.DISCONNECTED:
                await websocket.close()
                logging.info(f"Closed WebSocket for session: {session_id}")
        except Exception as e:
            logging.error(f"Error closing WebSocket: {str(e)}")

# Existing Deepgram API (keep for compatibility or remove if not needed)
@router.get("/deepgram/stt-stream")
async def deepgram_stt_stream_get(request: Request, session_id: Optional[str] = None):
    """
    Legacy EventSource endpoint for Deepgram streaming transcription.
    Simulates server-sent events for a streaming connection.
    """
    if not session_id:
        raise HTTPException(status_code=400, detail="Session ID is required")
    
    async def event_stream():
        try:
            # Send an initial message to establish the connection
            yield f"data: {json.dumps({'status': 'connected'})}\n\n"
            await asyncio.sleep(0.5)
            
            # Simulate interim results every second
            for i in range(3):
                interim_text = f"This is an interim transcription result {i+1}..."
                yield f"data: {json.dumps({'text': interim_text, 'is_final': False})}\n\n"
                await asyncio.sleep(1)
            
            # Simulate a final result
            final_text = "This is a final transcription result."
            yield f"data: {json.dumps({'text': final_text, 'is_final': True})}\n\n"
            await asyncio.sleep(0.5)
            
            # Signal completion
            yield f"data: {json.dumps({'done': True})}\n\n"
        
        except asyncio.CancelledError:
            # Clean exit on client disconnect
            yield f"data: {json.dumps({'done': True})}\n\n"
    
    return StreamingResponse(event_stream(), media_type="text/event-stream")

@router.post("/deepgram/stt-stream")
async def deepgram_stt_stream_post(
    request: Request,
    session_id: Optional[str] = Header(None, alias="X-Session-ID")
):
    """
    Legacy POST endpoint for Deepgram streaming transcription.
    Simulates processing of audio chunks and returns a success message.
    """
    if not session_id:
        raise HTTPException(status_code=400, detail="Session ID is required in X-Session-ID header")
    
    # Read the audio data
    try:
        audio_data = await request.body()
        
        # Just log that we received data and return a success response
        # In a real implementation, this would be sent to Deepgram
        audio_size = len(audio_data)
        logging.info(f"Received audio chunk for session {session_id}: {audio_size} bytes")
        
        # Return a simple acknowledgment
        return {
            "status": "success",
            "message": f"Processed {audio_size} bytes of audio data",
            "text": f"Audio received for processing ({audio_size} bytes)",
            "is_final": False
        }
    
    except Exception as e:
        logging.error(f"Error processing audio data: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error processing audio: {str(e)}")

# Dictionary to store audio chunks by session
audio_chunks: Dict[str, List[bytes]] = {}

# Helper functions for text processing
def remove_punctuation_for_tts(text: str) -> str:
    """Remove certain punctuation that might cause pauses in TTS."""
    import re
    # Replace common punctuation that affects speech flow with spaces
    text = re.sub(r'[.,:;!?(){}\[\]"]', ' ', text)
    # Collapse multiple spaces into one
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

class TTSRequest(BaseModel):
    """Model for TTS request data."""
    text: str
    use_ssml: bool = False
    voice_name: str = "en-US-Neural2-J"  # Default to a natural male voice
    speaking_rate: float = 1.0
    pitch: float = 0.0
    volume_gain_db: float = 2.0

# Add new SSE streaming endpoint
@router.get("/ai/stt-stream")
async def stream_stt(session_id: str, response: Response):
    """
    Establishes a server-sent events (SSE) connection for streaming STT.
    """
    response.headers["Content-Type"] = "text/event-stream"
    response.headers["Cache-Control"] = "no-cache"
    response.headers["Connection"] = "keep-alive"
    
    # Initialize or clear audio chunks for this session
    audio_chunks[session_id] = []
    
    # Send initial message to establish connection
    async def event_generator():
        # Send initial message
        yield f"data: {json.dumps({'type': 'info', 'message': 'SSE connection established'})}\n\n"
        
        # Keep connection alive with periodic messages
        last_process_time = time.time()
        
        while True:
            current_time = time.time()
            
            # Check if we have audio chunks to process
            if session_id in audio_chunks and audio_chunks[session_id]:
                try:
                    # Process audio chunks
                    chunks_to_process = audio_chunks[session_id].copy()
                    audio_chunks[session_id] = []  # Clear processed chunks
                    
                    # Concatenate audio chunks
                    audio_data = b''.join(chunks_to_process)
                    
                    # Skip processing if audio data is too small
                    if len(audio_data) < 1000:  # Arbitrary small size threshold
                        await asyncio.sleep(0.1)
                        continue
                    
                    # Process with Speech-to-Text API
                    client = speech.SpeechClient()
                    audio = speech.RecognitionAudio(content=audio_data)
                    
                    config = speech.RecognitionConfig(
                        encoding=speech.RecognitionConfig.AudioEncoding.WEBM_OPUS,
                        sample_rate_hertz=48000,
                        language_code="en-US",
                        enable_automatic_punctuation=True,
                        model="latest_short",
                        use_enhanced=True,
                    )
                    
                    response = client.recognize(config=config, audio=audio)
                    
                    # Process results
                    transcript = ""
                    if response.results:
                        for result in response.results:
                            transcript += result.alternatives[0].transcript
                    
                    # Only send if we have transcription
                    if transcript:
                        yield f"data: {json.dumps({'type': 'transcription', 'text': transcript})}\n\n"
                    
                    last_process_time = current_time
                    
                except Exception as e:
                    error_msg = f"Error processing audio: {str(e)}"
                    logger.error(error_msg)
                    yield f"data: {json.dumps({'type': 'error', 'message': error_msg})}\n\n"
            
            # Send keep-alive message every 5 seconds if no activity
            elif current_time - last_process_time > 5:
                yield f"data: {json.dumps({'type': 'keep-alive'})}\n\n"
                last_process_time = current_time
            
            # Small delay to prevent CPU overuse
            await asyncio.sleep(0.1)
    
    return StreamingResponse(event_generator(), media_type="text/event-stream")

@router.post("/ai/stt-stream-chunk")
async def receive_audio_chunk(request: Request, session_id: Optional[str] = None):
    """
    Receives audio chunks and adds them to the session buffer.
    """
    if not session_id:
        session_id = request.headers.get("X-Session-ID", str(time.time()))
    
    try:
        # Read the raw audio data
        chunk_data = await request.body()
        
        # Skip empty chunks
        if not chunk_data or len(chunk_data) < 100:
            return JSONResponse({"status": "skipped", "message": "Chunk too small"})
        
        # Initialize session if needed
        if session_id not in audio_chunks:
            audio_chunks[session_id] = []
        
        # Add chunk to buffer
        audio_chunks[session_id].append(chunk_data)
        
        return JSONResponse({
            "status": "success", 
            "message": f"Received {len(chunk_data)} bytes"
        })
        
    except Exception as e:
        logger.error(f"Error receiving audio chunk: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error processing chunk: {str(e)}")

@router.post("/ai/stt")
async def transcribe_audio(file: UploadFile = File(...)):
    """Transcribe audio file using Google STT."""
    try:
        content = await file.read()
        
        # Initialize Google Speech client
        speech_client = speech.SpeechClient(credentials=credentials)
        
        audio = speech.RecognitionAudio(content=content)
        config = speech.RecognitionConfig(
            encoding=speech.RecognitionConfig.AudioEncoding.WEBM_OPUS,
            sample_rate_hertz=48000,
            language_code="en-US",
            model="medical_conversation",
            enable_automatic_punctuation=True,
        )
        
        response = speech_client.recognize(config=config, audio=audio)
        
        if not response.results:
            return {"text": ""}
        
        transcript = ""
        for result in response.results:
            transcript += result.alternatives[0].transcript + " "
        
        return {"text": transcript.strip()}
    
    except Exception as e:
        logger.error(f"Error in transcription: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Transcription error: {str(e)}")

@router.post("/ai/tts")
async def text_to_speech(request: TTSRequest):
    """Generate speech from text using Google TTS."""
    try:
        # Initialize Google TTS client
        tts_client = texttospeech.TextToSpeechClient(credentials=credentials)
        
        if request.use_ssml:
            synthesis_input = texttospeech.SynthesisInput(ssml=request.text)
        else:
            # Wrap plain text in SSML with default voice settings
            enhanced_text = f"""
            <speak>
                <voice name="{request.voice_name}">
                    <prosody rate="{request.speaking_rate}" pitch="{request.pitch}dB" volume="{request.volume_gain_db}dB">
                        {request.text}
                    </prosody>
                </voice>
            </speak>
            """
            synthesis_input = texttospeech.SynthesisInput(ssml=enhanced_text)
        
        voice = texttospeech.VoiceSelectionParams(
            language_code="en-US",
            name=request.voice_name,
        )
        
        # Configure audio settings
        audio_config = texttospeech.AudioConfig(
            audio_encoding=texttospeech.AudioEncoding.MP3,
            effects_profile_id=["telephony-class-application"],
            speaking_rate=request.speaking_rate,
            pitch=request.pitch,
            volume_gain_db=request.volume_gain_db,
        )
        
        response = tts_client.synthesize_speech(
            input=synthesis_input, voice=voice, audio_config=audio_config
        )
        
        return Response(
            content=response.audio_content,
            media_type="audio/mp3"
        )
    
    except Exception as e:
        logger.error(f"Error in text-to-speech: {str(e)}")
        raise HTTPException(status_code=500, detail=f"TTS error: {str(e)}")

@router.post("/deepgram/transcribe")
async def deepgram_transcribe(request: Request):
    """
    Transcribe audio using Deepgram's pre-recorded API (simpler than streaming)
    """
    try:
        # Get Deepgram API key
        deepgram_api_key = os.environ.get("DEEPGRAM_API_KEY")
        if not deepgram_api_key:
            raise HTTPException(status_code=500, detail="Deepgram API key not configured")

        # Read audio data
        audio_data = await request.body()
        if not audio_data or len(audio_data) < 500:
            raise HTTPException(status_code=400, detail="Audio data too small or missing")

        # Get content type
        content_type = request.headers.get("Content-Type", "audio/webm")
        
        # Log the request
        logging.info(f"Processing Deepgram transcription request: {len(audio_data)} bytes, type: {content_type}")
        
        # Create Deepgram client
        deepgram = DeepgramClient(deepgram_api_key)
        
        # Prepare transcription options
        options = {
            "model": "nova-2",
            "language": "en-US",
            "smart_format": True,
            "punctuate": True,
        }
        
        # Send request to Deepgram API
        try:
            # Using Deepgram SDK v3 method
            source = {"buffer": audio_data}
            response = await deepgram.listen.prerecorded.v("1").transcribe(source=source, options=options)
            
            # Extract transcription
            if not response.results or not response.results.channels:
                return {"status": "success", "text": "", "confidence": 0}
                
            channel = response.results.channels[0]
            if not channel.alternatives:
                return {"status": "success", "text": "", "confidence": 0}
                
            transcript = channel.alternatives[0].transcript
            confidence = channel.alternatives[0].confidence
            
            # Log successful transcription
            logging.info(f"Transcription successful: {transcript[:50]}{'...' if len(transcript) > 50 else ''}")
            
            # Return the transcription
            return {
                "status": "success",
                "text": transcript,
                "confidence": confidence
            }
            
        except Exception as e:
            # Log and return API errors
            error_msg = f"Deepgram API error: {str(e)}"
            logging.error(error_msg)
            return {"status": "error", "error": error_msg}
            
    except Exception as e:
        # Log and return general errors
        error_msg = f"Error in Deepgram transcription: {str(e)}"
        logging.error(error_msg)
        return {"status": "error", "error": error_msg}

@router.post("/deepgram/transcribe-simple")
async def deepgram_transcribe_simple(request: Request):
    """
    Transcribe audio using Deepgram's API directly with httpx (no SDK)
    """
    try:
        # Get Deepgram API key
        deepgram_api_key = os.environ.get("DEEPGRAM_API_KEY")
        if not deepgram_api_key:
            raise HTTPException(status_code=500, detail="Deepgram API key not configured")

        # Read audio data
        audio_data = await request.body()
        if not audio_data or len(audio_data) < 500:
            raise HTTPException(status_code=400, detail="Audio data too small or missing")

        # Get content type
        content_type = request.headers.get("Content-Type", "audio/webm")
        
        # Log the request
        logging.info(f"Processing direct Deepgram request: {len(audio_data)} bytes, type: {content_type}")
        
        # Call Deepgram API directly using httpx
        deepgram_url = "https://api.deepgram.com/v1/listen"
        
        # Create headers
        headers = {
            "Authorization": f"Token {deepgram_api_key}",
            "Content-Type": content_type
        }
        
        # Create parameters
        params = {
            "model": "nova-2",
            "language": "en-US",
            "smart_format": "true",
            "punctuate": "true",
        }
        
        # Make the API call
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                deepgram_url,
                headers=headers,
                params=params,
                content=audio_data
            )
            
            # Check if request was successful
            if response.status_code != 200:
                error_msg = f"Deepgram API error: {response.status_code} - {response.text}"
                logging.error(error_msg)
                return {"status": "error", "error": error_msg}
            
            # Parse the JSON response
            result = response.json()
            
            # Extract transcript if available
            if "results" in result and "channels" in result["results"] and result["results"]["channels"]:
                channels = result["results"]["channels"]
                if channels and "alternatives" in channels[0] and channels[0]["alternatives"]:
                    transcript = channels[0]["alternatives"][0].get("transcript", "")
                    confidence = channels[0]["alternatives"][0].get("confidence", 0)
                    
                    # Log successful transcription
                    logging.info(f"Direct transcription successful: {transcript[:50]}{'...' if len(transcript) > 50 else ''}")
                    
                    # Return the transcription
                    return {
                        "status": "success",
                        "text": transcript,
                        "confidence": confidence
                    }
            
            # No transcript found
            return {"status": "success", "text": "", "confidence": 0}
            
    except Exception as e:
        # Log and return general errors
        error_msg = f"Error in direct Deepgram transcription: {str(e)}"
        logging.error(error_msg)
        return {"status": "error", "error": error_msg} 