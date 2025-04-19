"use client";

import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';

const VoiceTestAI = () => {
  const [inputText, setInputText] = useState('');
  const [transcript, setTranscript] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessingAudio, setIsProcessingAudio] = useState(false);
  const [isProcessingTTS, setIsProcessingTTS] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useSSML, setUseSSML] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  // Example templates for medical scenarios with a nurse's tone
  const ssmlTemplates = [
    { 
      name: "Vital Signs Check", 
      ssml: "Hi there, I'm going to check your vital signs now. Could you please sit comfortably while I take your blood pressure and temperature? This will only take a moment." 
    },
    { 
      name: "Medication Instructions", 
      ssml: "I want to make sure you understand your medication schedule. Please take one tablet with food, twice daily - once in the morning and once in the evening. If you notice any unusual side effects, please don't hesitate to call us." 
    },
    { 
      name: "Pre-procedure Preparation", 
      ssml: "For your procedure tomorrow, remember that you'll need to fast after midnight tonight. No food or drinks, not even water. And please make sure you have someone to drive you home afterward, as you won't be able to drive yourself." 
    },
    { 
      name: "Pain Assessment", 
      ssml: "I'd like to understand your pain better. On a scale from 0 to 10, where 0 means no pain and 10 is the worst pain imaginable, how would you rate your pain right now? Can you also describe when it started and if anything makes it better or worse?" 
    },
    {
      name: "Discharge Instructions",
      ssml: "Before you head home today, I want to go over your discharge instructions. Change your dressing once a day and keep the area clean and dry. If you notice increased redness, swelling, or any discharge, please contact us immediately. Do you have any questions about your care at home?"
    },
    {
      name: "Reassurance",
      ssml: "I understand this can feel overwhelming, but we're going to take good care of you. The doctor will be in shortly to discuss your treatment plan, and I'll be checking on you regularly. Is there anything I can do to make you more comfortable right now?"
    }
  ];

  // Clean up any existing recording when the component unmounts
  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  // Start streaming STT connection
  const startStreamingSTT = async () => {
    try {
      // Create a new EventSource connection
      const sessionId = Date.now().toString();
      const evtSource = new EventSource(`${BACKEND_URL}/voice/ai/stt-stream?session_id=${sessionId}`);
      eventSourceRef.current = evtSource;
      
      // Handle incoming SSE events
      evtSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === 'transcription') {
            // Update transcript with latest results
            setTranscript(data.text);
          } else if (data.type === 'error') {
            console.error('SSE Error:', data.message);
            setError(`Transcription error: ${data.message}`);
          }
        } catch (error) {
          console.error('Error parsing SSE data:', error);
        }
      };
      
      evtSource.onerror = (error) => {
        console.error('SSE connection error:', error);
        setError('Error with SSE connection. Please try again.');
        
        // Close connection on error
        if (eventSourceRef.current) {
          eventSourceRef.current.close();
          eventSourceRef.current = null;
        }
        
        // Stop recording if we were recording
        if (isRecording) {
          stopRecording();
        }
      };
      
      console.log('SSE connection established');
      
    } catch (error) {
      console.error('Error setting up SSE:', error);
      setError(`Error setting up streaming: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  // Start recording audio
  const startRecording = async () => {
    try {
      setError(null);
      setTranscript('');
      
      // Get microphone access with specific constraints for better audio quality
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        } 
      });
      
      streamRef.current = stream;
      
      // Determine the best audio format to use
      let mimeType = 'audio/webm';
      
      // Try to find a better supported audio format
      const preferredTypes = [
        'audio/webm',
        'audio/mp3',
        'audio/mpeg',
        'audio/wav',
        'audio/ogg'
      ];
      
      // If browser supports one of our preferred formats, use it
      for (const type of preferredTypes) {
        if (MediaRecorder.isTypeSupported(type)) {
          mimeType = type;
          console.log(`Using audio format: ${mimeType}`);
          break;
        }
      }
      
      // Configure MediaRecorder with optimal settings
      const mediaRecorderOptions: MediaRecorderOptions = {
        audioBitsPerSecond: 128000 // 128 kbps is good quality for speech
      };
      
      // Only set mimeType if we found a supported one
      if (mimeType) {
        mediaRecorderOptions.mimeType = mimeType;
      }
      
      // Start SSE connection
      await startStreamingSTT();
      
      // Create the MediaRecorder
      const mediaRecorder = new MediaRecorder(stream, mediaRecorderOptions);
      mediaRecorderRef.current = mediaRecorder;
      
      // Clear previous chunks
      chunksRef.current = [];
      
      // Set up event handlers
      mediaRecorder.ondataavailable = async (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
          
          // Send audio chunk to backend
          await sendAudioChunk(event.data);
        }
      };
      
      // Start recording
      mediaRecorder.start(500); // Capture in 500ms chunks for real-time processing
      setIsRecording(true);
      
    } catch (error) {
      console.error('Error starting recording:', error);
      setError(`Error starting recording: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  // Stop recording
  const stopRecording = () => {
    // Stop the media recorder if it exists
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      
      // Clean up the media recorder
      mediaRecorderRef.current = null;
    }
    
    // Stop all audio tracks
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    
    // Close SSE connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    
    setIsRecording(false);
    setIsProcessingAudio(false);
    
    // Copy transcript to input text for TTS if we have a transcript
    if (transcript.trim()) {
      setInputText(transcript);
    }
  };

  // Send audio chunk to backend
  const sendAudioChunk = async (audioChunk: Blob) => {
    try {
      // Skip tiny audio chunks which might not contain speech
      if (audioChunk.size < 1000) {
        console.log(`Skipping tiny audio chunk (${audioChunk.size} bytes)`);
        return;
      }

      const response = await fetch(`${BACKEND_URL}/voice/ai/stt-stream-chunk`, {
        method: 'POST',
        body: audioChunk,
        headers: {
          'Content-Type': audioChunk.type || 'audio/webm'
        }
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Error sending audio chunk: ${response.status} - ${errorText}`);
      }
    } catch (error) {
      console.error('Error sending audio chunk:', error);
    }
  };

  // Process the recorded audio and get transcription - kept for non-streaming fallback
  const processAudio = async () => {
    if (chunksRef.current.length === 0) {
      console.log('No audio recorded');
      return;
    }
    
    try {
      setIsProcessingAudio(true);
      
      // Combine audio chunks into a single blob
      const audioBlob = new Blob(chunksRef.current, { type: chunksRef.current[0].type });
      console.log(`Processing audio: ${audioBlob.size} bytes, type: ${audioBlob.type}`);
      
      // Send to backend
      const response = await fetch(`${BACKEND_URL}/voice/ai/stt`, {
        method: 'POST',
        body: audioBlob,
        headers: {
          'Content-Type': audioBlob.type || 'audio/webm'
        }
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Server error: ${response.status} - ${errorText}`);
      }
      
      const result = await response.json();
      console.log('Transcription result:', result);
      
      if (result.text) {
        setTranscript(result.text);
        setInputText(result.text); // Automatically set the input text to the transcription
      } else {
        setTranscript('(No speech detected)');
      }
    } catch (error) {
      console.error('Error processing audio:', error);
      setError(`Error getting transcription: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsProcessingAudio(false);
    }
  };

  // Generate TTS from input text
  const playTTS = async () => {
    try {
      setError(null);
      setIsProcessingTTS(true);
      
      const textToProcess = inputText.trim();
      if (!textToProcess) {
        setError("Please enter some text to convert to speech");
        return;
      }
      
      console.log(`Sending text to TTS: ${textToProcess.substring(0, 50)}${textToProcess.length > 50 ? '...' : ''}`);
      
      const response = await fetch(`${BACKEND_URL}/voice/ai/tts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text: textToProcess,
          use_ssml: useSSML
        })
      });
      
      if (!response.ok) {
        const errorData = await response.text();
        throw new Error(`TTS error: ${response.status} - ${errorData}`);
      }
      
      // Get audio data as blob
      const audioBlob = await response.blob();
      
      // Create URL for the audio blob
      const audioUrl = URL.createObjectURL(audioBlob);
      
      // Set the audio source
      if (audioRef.current) {
        audioRef.current.src = audioUrl;
        audioRef.current.play();
      }
    } catch (error) {
      console.error('Error playing TTS:', error);
      setError(`Error generating speech: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsProcessingTTS(false);
    }
  };

  // Handle template selection
  const handleTemplateChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const template = event.target.value;
    setSelectedTemplate(template);
    
    // Find the selected template and update the input text
    if (template) {
      const selectedTemplate = ssmlTemplates.find(t => t.name === template);
      if (selectedTemplate) {
        setInputText(selectedTemplate.ssml);
        setUseSSML(true);
      }
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Voice Test - AI Components</h1>
      
      <div className="mb-6">
        <h2 className="text-xl font-semibold mb-2">Speech to Text</h2>
        <div className="flex space-x-4 mb-4">
          <Button 
            variant={isRecording ? "destructive" : "default"}
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isProcessingAudio}
          >
            {isRecording ? 'Stop Recording' : 'Start Recording'}
          </Button>
        </div>
        
        <div className="space-y-2">
          <Label htmlFor="transcript">Transcription Result</Label>
          <Textarea
            id="transcript"
            value={transcript}
            readOnly
            placeholder="Transcription will appear here..."
            className="min-h-[100px]"
          />
        </div>
      </div>
      
      <div className="mb-6">
        <h2 className="text-xl font-semibold mb-2">Text to Speech</h2>
        
        <div className="space-y-4">
          <div className="flex items-center space-x-2">
            <Switch 
              id="use-ssml"
              checked={useSSML}
              onCheckedChange={setUseSSML}
            />
            <Label htmlFor="use-ssml">Use SSML</Label>
          </div>
          
          {useSSML && (
            <div className="space-y-2">
              <Label>SSML Templates</Label>
              <select
                className="w-full p-2 border rounded-md bg-background"
                value={selectedTemplate}
                onChange={handleTemplateChange}
              >
                <option value="">Select a template</option>
                {ssmlTemplates.map(template => (
                  <option key={template.name} value={template.name}>{template.name}</option>
                ))}
              </select>
            </div>
          )}
          
          <div className="space-y-2">
            <Label htmlFor="inputText">{useSSML ? 'SSML Text' : 'Input Text'}</Label>
            <Textarea
              id="inputText"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={useSSML ? "Enter SSML..." : "Enter text to convert to speech..."}
              className="min-h-[100px]"
            />
          </div>
          
          <Button 
            onClick={playTTS}
            disabled={isProcessingTTS || !inputText.trim()}
          >
            Generate Speech
          </Button>
          
          <audio ref={audioRef} controls className="w-full mt-4" />
        </div>
      </div>
      
      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-4">
            <p className="text-red-500">{error}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default VoiceTestAI; 