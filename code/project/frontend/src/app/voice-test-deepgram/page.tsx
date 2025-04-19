'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';

const VoiceTestDeepgram = () => {
  const [transcript, setTranscript] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  
  // Clean up on component unmount
  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, []);

  // Start recording
  const startRecording = async () => {
    try {
      setError(null);
      setTranscript('');
      
      // Get microphone access with optimal settings for speech recognition
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: 16000 // 16kHz is ideal for speech recognition
        }
      });
      
      streamRef.current = stream;
      
      // Determine the audio format to use
      let mimeType = '';
      
      // Try to use audio formats in order of preference
      if (MediaRecorder.isTypeSupported('audio/webm')) {
        mimeType = 'audio/webm';
      } else if (MediaRecorder.isTypeSupported('audio/mp3')) {
        mimeType = 'audio/mp3';
      } else if (MediaRecorder.isTypeSupported('audio/ogg')) {
        mimeType = 'audio/ogg';
      } else if (MediaRecorder.isTypeSupported('audio/wav')) {
        mimeType = 'audio/wav';
      }
      
      console.log(`Using audio format: ${mimeType || 'browser default'}`);
      
      // Create MediaRecorder
      const mediaRecorderOptions: MediaRecorderOptions = {};
      if (mimeType) {
        mediaRecorderOptions.mimeType = mimeType;
      }
      
      const mediaRecorder = new MediaRecorder(stream, mediaRecorderOptions);
      mediaRecorderRef.current = mediaRecorder;
      
      // Reset chunks array
      chunksRef.current = [];
      
      // Handle audio data
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
          console.log(`Recorded chunk: ${event.data.size} bytes, type=${event.data.type}`);
        }
      };
      
      // Handle recording stop
      mediaRecorder.onstop = async () => {
        await processRecordedAudio();
      };
      
      // Start recording - create one audio chunk when stopped
      mediaRecorder.start();
      setIsRecording(true);
      
    } catch (error) {
      console.error('Error starting recording:', error);
      setError(`Error accessing microphone: ${error instanceof Error ? error.message : String(error)}`);
      cleanupResources();
    }
  };
  
  // Process the recorded audio and get transcription
  const processRecordedAudio = async () => {
    if (chunksRef.current.length === 0) {
      console.log('No audio recorded');
      return;
    }
    
    try {
      setIsProcessing(true);
      
      // Combine audio chunks into a single blob
      const audioBlob = new Blob(chunksRef.current, { type: chunksRef.current[0].type });
      console.log(`Processing audio: ${audioBlob.size} bytes, type: ${audioBlob.type}`);
      
      // Send to backend
      const response = await fetch(`${BACKEND_URL}/deepgram/transcribe-simple`, {
        method: 'POST',
        body: audioBlob,
        headers: {
          'Content-Type': audioBlob.type || 'audio/webm'
        }
      });
      
      const result = await response.json();
      console.log('Transcription result:', result);
      
      if (result.status === 'success' && result.text) {
        setTranscript(result.text);
      } else if (result.error) {
        console.error("Transcription error:", result.error);
        setError(`Transcription error: ${result.error}`);
      } else {
        setTranscript('(No speech detected)');
      }
    } catch (error) {
      console.error('Error processing audio:', error);
      setError(`Error getting transcription: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsProcessing(false);
    }
  };
  
  // Stop recording and clean up
  const stopRecording = () => {
    // Stop the MediaRecorder if it's recording
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    
    setIsRecording(false);
    cleanupResources();
  };
  
  // Cleanup all resources
  const cleanupResources = () => {
    // Stop the MediaRecorder
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {
        console.error("Error stopping media recorder:", e);
      }
    }
    
    // Stop the audio tracks
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };
  
  // Reset transcript
  const resetTranscript = () => {
    setTranscript('');
    setError(null);
  };
  
  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Voice Test - Deepgram STT</h1>
      <p className="mb-6 text-gray-600">Record your voice and get text transcription using Deepgram's API.</p>
      
      <div className="space-y-6">
        <Card>
          <CardContent className="p-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex space-x-4">
                  <Button
                    variant={isRecording ? "destructive" : "default"}
                    onClick={isRecording ? stopRecording : startRecording}
                    disabled={isProcessing}
                  >
                    {isRecording ? 'Stop Recording' : 'Start Recording'}
                  </Button>
                  
                  <Button
                    variant="outline"
                    onClick={resetTranscript}
                    disabled={isRecording || isProcessing}
                  >
                    Clear Transcript
                  </Button>
                </div>
                
                {isProcessing && (
                  <div className="flex items-center text-blue-600">
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    <span>Processing audio...</span>
                  </div>
                )}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="transcript">Transcript</Label>
                <Textarea
                  id="transcript"
                  value={transcript}
                  readOnly
                  placeholder="Record your voice and see the transcription here..."
                  className="min-h-[200px]"
                />
              </div>
            </div>
          </CardContent>
        </Card>
        
        {error && (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="p-4">
              <p className="text-red-500">{error}</p>
            </CardContent>
          </Card>
        )}
        
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold mb-2">About Deepgram STT</h3>
            <p className="text-gray-600">
              This implementation uses Deepgram's speech-to-text API to convert your voice recordings to text.
              Record your voice by clicking the "Start Recording" button, then click "Stop Recording" when you're done.
              The recorded audio will be sent to Deepgram for processing, and the transcription will appear in the text box.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default VoiceTestDeepgram; 