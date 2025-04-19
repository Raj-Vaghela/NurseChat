# Medical Screening Assistant

A chatbot application to help nurses with medical screening using AI and voice technologies.

## Voice Test Features

The application now includes two voice test options:

1. **Google Cloud Platform (GCP)** - Using Google's Speech-to-Text and Text-to-Speech APIs
2. **AI Options** - Using OpenAI Whisper for Speech-to-Text and ElevenLabs for Text-to-Speech with streaming support

## Setup

### Backend

1. Navigate to the backend directory:
   ```
   cd backend
   ```

2. Create a virtual environment:
   ```
   python -m venv venv
   ```

3. Activate the virtual environment:
   - Windows: `venv\Scripts\activate`
   - Mac/Linux: `source venv/bin/activate`

4. Install dependencies:
   ```
   pip install -r requirements.txt
   ```

5. Create a `.env` file with the following variables:
   ```
   # Google Cloud Credentials
   GOOGLE_CLOUD_CREDENTIALS_PATH=path/to/your/service-account.json

   # AI Service APIs
   OPENAI_API_KEY=your_openai_api_key
   ELEVEN_LABS_API_KEY=your_elevenlabs_api_key

   # Database
   DATABASE_URL=postgresql://user:password@localhost:5432/dbname
   ```

6. Run the backend server:
   ```
   python main.py
   ```

### Frontend

1. Navigate to the frontend directory:
   ```
   cd frontend
   ```

2. Install dependencies:
   ```
   npm install
   ```

3. Create a `.env.local` file with:
   ```
   NEXT_PUBLIC_BACKEND_URL=http://localhost:8000
   ```

4. Run the development server:
   ```
   npm run dev
   ```

## API Keys

### Getting API Keys

1. **OpenAI API Key**
   - Sign up at https://platform.openai.com/signup
   - Navigate to API Keys and create a new API key
   - Add to `.env` as `OPENAI_API_KEY`

2. **ElevenLabs API Key**
   - Sign up at https://elevenlabs.io/sign-up
   - Go to your profile settings and copy your API key
   - Add to `.env` as `ELEVEN_LABS_API_KEY`
   - Note: ElevenLabs has a free tier with limited characters

3. **Google Cloud Platform**
   - Create a GCP account: https://cloud.google.com
   - Create a new project
   - Enable the Speech-to-Text and Text-to-Speech APIs
   - Create a service account and download the JSON key file
   - Set the file path in `.env` as `GOOGLE_CLOUD_CREDENTIALS_PATH`

## Voice Test Pages

### GCP Voice Test
- Use the `/voice-test` page to test Google Cloud Platform's STT and TTS APIs
- Features include SSML support for enhanced speech synthesis

### AI Voice Test
- Use the `/voice-test-ai` page to test OpenAI Whisper and ElevenLabs
- Implements real-time streaming for the TTS functionality for immediate audio feedback
- Designed for medical contexts with useful templates 