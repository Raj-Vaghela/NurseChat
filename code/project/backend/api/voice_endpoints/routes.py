from fastapi import APIRouter, HTTPException, UploadFile, File
from pydantic import BaseModel
import os
from google.cloud import speech_v1
from google.cloud.speech_v1 import types
from google.cloud import texttospeech
import io
import requests
from dotenv import load_dotenv
import json
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("voice_endpoints")

load_dotenv()

voice_router = APIRouter()

class TextToSpeechRequest(BaseModel):
    text: str

@voice_router.post("/transcribe")
async def transcribe_audio(audio_file: UploadFile = File(...)):
    try:
        logger.info("Starting transcription process...")
        
        # Check if credentials file exists
        credentials_path = os.getenv("GOOGLE_CLOUD_CREDENTIALS_PATH")
        if not credentials_path:
            logger.error("GOOGLE_CLOUD_CREDENTIALS_PATH environment variable not set")
            raise HTTPException(
                status_code=500,
                detail="Google Cloud credentials path not configured. Please set GOOGLE_CLOUD_CREDENTIALS_PATH in your .env file."
            )
            
        if not os.path.exists(credentials_path):
            logger.error(f"Credentials file not found at: {credentials_path}")
            raise HTTPException(
                status_code=500,
                detail=f"Google Cloud credentials file not found at {credentials_path}. Please ensure the file exists and the path is correct."
            )
            
        # Set the GOOGLE_APPLICATION_CREDENTIALS environment variable
        os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = credentials_path
        logger.info(f"Set GOOGLE_APPLICATION_CREDENTIALS to {credentials_path}")

        # Initialize Google Cloud Speech client
        logger.info("Initializing Google Cloud Speech client...")
        try:
            client = speech_v1.SpeechClient()
        except Exception as e:
            logger.error(f"Failed to initialize SpeechClient: {str(e)}")
            raise HTTPException(
                status_code=500,
                detail=f"Failed to initialize Google Cloud Speech client: {str(e)}. Please check your credentials and ensure they are valid."
            )
        
        # Read the audio file
        logger.info("Reading audio file...")
        content = await audio_file.read()
        
        # Configure the audio
        logger.info("Configuring audio settings...")
        audio = types.RecognitionAudio(content=content)
        
        # Enhanced configuration for medical conversations
        config = types.RecognitionConfig(
            encoding=speech_v1.RecognitionConfig.AudioEncoding.WEBM_OPUS,
            sample_rate_hertz=48000,
            language_code="en-US",
            enable_automatic_punctuation=True,
            enable_word_time_offsets=True,
            enable_word_confidence=True,
            model="medical_conversation",
            use_enhanced=True,
            speech_contexts=[
                {
                    "phrases": [
                        "patient", "doctor", "nurse", "hospital", "medical", "symptoms",
                        "pain", "treatment", "medication", "prescription", "diagnosis",
                        "appointment", "emergency", "clinic", "health", "care",
                        "blood pressure", "temperature", "heart rate", "respiratory rate",
                        "oxygen saturation", "blood sugar", "allergy", "infection",
                        "injury", "surgery", "recovery", "discharge", "admission",
                        "vital signs", "medical history", "family history", "medication",
                        "dose", "frequency", "side effects", "allergic reaction",
                        "emergency contact", "insurance", "primary care", "specialist",
                        "follow-up", "referral", "test results", "lab work", "imaging",
                        "x-ray", "MRI", "CT scan", "ultrasound", "blood work",
                        "urine test", "stool sample", "biopsy", "vaccination",
                        "immunization", "chronic condition", "acute condition",
                        "palliative care", "hospice", "rehabilitation", "physical therapy",
                        "occupational therapy", "mental health", "counseling",
                        "psychiatric", "depression", "anxiety", "stress", "sleep",
                        "nutrition", "diet", "exercise", "lifestyle", "smoking",
                        "alcohol", "substance abuse", "addiction", "recovery",
                        "support group", "counseling", "therapy", "medication",
                        "prescription", "over-the-counter", "supplement", "vitamin",
                        "mineral", "herbal", "alternative", "complementary", "medicine",
                        "treatment", "procedure", "surgery", "operation", "recovery",
                        "rehabilitation", "physical therapy", "occupational therapy",
                        "speech therapy", "cognitive therapy", "behavioral therapy",
                        "group therapy", "individual therapy", "family therapy",
                        "couples therapy", "marriage counseling", "child therapy",
                        "adolescent therapy", "geriatric therapy", "palliative care",
                        "hospice care", "end-of-life care", "bereavement", "grief",
                        "loss", "trauma", "PTSD", "anxiety disorder", "mood disorder",
                        "personality disorder", "eating disorder", "sleep disorder",
                        "substance use disorder", "addiction", "recovery", "relapse",
                        "prevention", "intervention", "treatment", "rehabilitation",
                        "aftercare", "support", "resources", "referral", "follow-up",
                        "monitoring", "assessment", "evaluation", "diagnosis",
                        "prognosis", "treatment plan", "care plan", "discharge plan",
                        "follow-up care", "home care", "nursing home", "assisted living",
                        "rehabilitation center", "mental health facility", "hospital",
                        "clinic", "doctor's office", "urgent care", "emergency room",
                        "ambulance", "paramedic", "EMT", "first responder", "911",
                        "emergency", "crisis", "intervention", "stabilization",
                        "transport", "admission", "discharge", "transfer", "referral",
                        "consultation", "second opinion", "specialist", "primary care",
                        "family medicine", "internal medicine", "pediatrics",
                        "geriatrics", "obstetrics", "gynecology", "cardiology",
                        "neurology", "oncology", "orthopedics", "dermatology",
                        "endocrinology", "gastroenterology", "nephrology",
                        "pulmonology", "rheumatology", "urology", "ophthalmology",
                        "otolaryngology", "psychiatry", "psychology", "counseling",
                        "social work", "case management", "care coordination",
                        "patient advocacy", "health education", "prevention",
                        "screening", "early detection", "diagnosis", "treatment",
                        "management", "monitoring", "follow-up", "support",
                        "resources", "referral", "coordination", "collaboration",
                        "team", "multidisciplinary", "interdisciplinary",
                        "comprehensive", "holistic", "patient-centered", "family-centered",
                        "community-based", "population health", "public health",
                        "epidemiology", "prevention", "intervention", "treatment",
                        "recovery", "rehabilitation", "maintenance", "support",
                        "resources", "education", "training", "certification",
                        "licensure", "accreditation", "regulation", "policy",
                        "procedure", "protocol", "guideline", "standard", "best practice",
                        "evidence-based", "research", "study", "trial", "experiment",
                        "observation", "analysis", "evaluation", "assessment",
                        "measurement", "monitoring", "tracking", "reporting",
                        "documentation", "record", "chart", "file", "database",
                        "information", "data", "statistics", "analysis", "interpretation",
                        "presentation", "communication", "education", "training",
                        "certification", "licensure", "accreditation", "regulation",
                        "policy", "procedure", "protocol", "guideline", "standard",
                        "best practice", "evidence-based", "research", "study",
                        "trial", "experiment", "observation", "analysis",
                        "evaluation", "assessment", "measurement", "monitoring",
                        "tracking", "reporting", "documentation", "record", "chart",
                        "file", "database", "information", "data", "statistics",
                        "analysis", "interpretation", "presentation", "communication",
                        "education", "training", "certification", "licensure",
                        "accreditation", "regulation", "policy", "procedure",
                        "protocol", "guideline", "standard", "best practice",
                        "evidence-based", "research", "study", "trial", "experiment",
                        "observation", "analysis", "evaluation", "assessment",
                        "measurement", "monitoring", "tracking", "reporting",
                        "documentation", "record", "chart", "file", "database",
                        "information", "data", "statistics", "analysis",
                        "interpretation", "presentation", "communication"
                    ],
                    "boost": 20.0
                }
            ]
        )
        
        # Perform the transcription
        logger.info("Performing transcription...")
        try:
            response = client.recognize(config=config, audio=audio)
        except Exception as e:
            logger.error(f"Failed to perform transcription: {str(e)}")
            raise HTTPException(
                status_code=500,
                detail=f"Failed to perform transcription: {str(e)}. Please check your Google Cloud credentials and ensure the Speech-to-Text API is enabled."
            )
        
        # Extract the transcript with confidence scores
        results = []
        for result in response.results:
            alternative = result.alternatives[0]
            results.append({
                "transcript": alternative.transcript,
                "confidence": alternative.confidence,
                "words": [
                    {
                        "word": word.word,
                        "start_time": word.start_time.total_seconds(),
                        "end_time": word.end_time.total_seconds(),
                        "confidence": word.confidence
                    }
                    for word in alternative.words
                ]
            })
            
        logger.info("Transcription completed successfully")
        return {"results": results}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in transcription: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")

@voice_router.post("/synthesize")
async def synthesize_speech(request: TextToSpeechRequest):
    try:
        logger.info("Starting speech synthesis...")
        
        # Check if credentials file exists
        credentials_path = os.getenv("GOOGLE_CLOUD_CREDENTIALS_PATH")
        if not credentials_path:
            logger.error("GOOGLE_CLOUD_CREDENTIALS_PATH environment variable not set")
            raise HTTPException(
                status_code=500,
                detail="Google Cloud credentials path not configured. Please set GOOGLE_CLOUD_CREDENTIALS_PATH in your .env file."
            )
            
        if not os.path.exists(credentials_path):
            logger.error(f"Credentials file not found at: {credentials_path}")
            raise HTTPException(
                status_code=500,
                detail=f"Google Cloud credentials file not found at {credentials_path}. Please ensure the file exists and the path is correct."
            )
            
        # Set the GOOGLE_APPLICATION_CREDENTIALS environment variable
        os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = credentials_path
        logger.info(f"Set GOOGLE_APPLICATION_CREDENTIALS to {credentials_path}")

        # Validate input text
        if not request.text or len(request.text.strip()) == 0:
            logger.error("Empty text provided for synthesis")
            raise HTTPException(
                status_code=400,
                detail="Text cannot be empty"
            )

        # Initialize the client
        try:
            client = texttospeech.TextToSpeechClient()
        except Exception as e:
            logger.error(f"Failed to initialize TextToSpeechClient: {str(e)}")
            raise HTTPException(
                status_code=500,
                detail=f"Failed to initialize Google Cloud Text-to-Speech client: {str(e)}"
            )

        # Set the text input to be synthesized
        synthesis_input = texttospeech.SynthesisInput(text=request.text)

        # Build the voice request
        voice = texttospeech.VoiceSelectionParams(
            language_code="en-US",
            name="en-US-Neural2-F",  # Changed to a female neural voice
            ssml_gender=texttospeech.SsmlVoiceGender.FEMALE,
        )

        # Select the type of audio file you want returned
        audio_config = texttospeech.AudioConfig(
            audio_encoding=texttospeech.AudioEncoding.MP3,
            speaking_rate=1.0,  # Normal speed
            pitch=0.0,  # Normal pitch
        )

        # Perform the text-to-speech request
        try:
            response = client.synthesize_speech(
                input=synthesis_input,
                voice=voice,
                audio_config=audio_config
            )
        except Exception as e:
            logger.error(f"Failed to synthesize speech: {str(e)}")
            raise HTTPException(
                status_code=500,
                detail=f"Failed to synthesize speech: {str(e)}"
            )

        # Return the audio content
        return {"audio": response.audio_content}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in speech synthesis: {str(e)}")
        raise HTTPException(status_code=500, detail=f"TTS failed: {str(e)}") 