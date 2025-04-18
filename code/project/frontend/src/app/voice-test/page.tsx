"use client";

import React, { useState, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface Word {
  word: string;
  start_time: number;
  end_time: number;
  confidence: number;
}

interface RecognitionResult {
  transcript: string;
  confidence: number;
  words: Word[];
}

export default function VoiceTestPage() {
  const [isRecording, setIsRecording] = useState(false);
  const [results, setResults] = useState<RecognitionResult[]>([]);
  const [ttsText, setTtsText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await sendAudioForTranscription(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error starting recording:', error);
      setError('Failed to start recording. Please check your microphone permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const sendAudioForTranscription = async (audioBlob: Blob) => {
    try {
      setError(null);
      const formData = new FormData();
      formData.append('audio_file', audioBlob, 'recording.webm');

      const response = await fetch('http://localhost:8000/voice/transcribe', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Transcription failed');
      }

      const data = await response.json();
      setResults(data.results);
    } catch (error) {
      console.error('Error transcribing audio:', error);
      setError(error instanceof Error ? error.message : 'Transcription failed');
    }
  };

  const playTTS = async () => {
    try {
      setError(null);
      
      // Validate input
      if (!ttsText || ttsText.trim().length === 0) {
        setError("Please enter some text to convert to speech");
        return;
      }

      const response = await fetch('http://localhost:8000/voice/synthesize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: ttsText }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        // Handle specific ElevenLabs API errors
        if (response.status === 429) {
          throw new Error("The speech synthesis service is currently busy. Please try again in a few moments.");
        }
        throw new Error(errorData.detail || 'TTS failed');
      }

      // Get the audio data
      const audioBlob = await response.blob();
      
      // Create a URL for the audio blob
      const audioUrl = URL.createObjectURL(audioBlob);
      
      // Create and configure the audio element
      const audio = new Audio(audioUrl);
      
      // Set up error handling for the audio element
      audio.onerror = (e) => {
        console.error('Audio playback error:', e);
        setError('Failed to play audio. Please try again.');
      };
      
      // Clean up the URL when the audio is done playing
      audio.onended = () => {
        URL.revokeObjectURL(audioUrl);
      };
      
      // Play the audio
      try {
        await audio.play();
      } catch (playError) {
        console.error('Error playing audio:', playError);
        setError('Failed to play audio. Please check your audio settings and try again.');
      }
    } catch (error) {
      console.error('Error playing TTS:', error);
      setError(error instanceof Error ? error.message : 'TTS failed');
    }
  };

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">Voice Test Page</h1>
      
      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Speech to Text Section */}
        <Card>
          <CardHeader>
            <CardTitle>Speech to Text Test</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex gap-2">
                <Button 
                  onClick={startRecording}
                  disabled={isRecording}
                >
                  Start Recording
                </Button>
                <Button 
                  onClick={stopRecording}
                  disabled={!isRecording}
                >
                  Stop Recording
                </Button>
              </div>
              {results.length > 0 && (
                <div className="space-y-4">
                  {results.map((result, index) => (
                    <div key={index} className="p-4 bg-gray-100 rounded">
                      <div className="mb-2">
                        <p className="font-semibold text-black">Transcript:</p>
                        <p className="text-black">{result.transcript}</p>
                        <p className="text-sm text-black">
                          Confidence: {(result.confidence * 100).toFixed(2)}%
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold mb-2 text-black">Word Details:</p>
                        <div className="grid grid-cols-3 gap-2 text-sm">
                          {result.words.map((word, wordIndex) => (
                            <div key={wordIndex} className="p-2 bg-white rounded border border-gray-200">
                              <p className="font-medium text-black">{word.word}</p>
                              <p className="text-black">
                                {(word.confidence * 100).toFixed(0)}%
                              </p>
                              <p className="text-xs text-gray-700">
                                {word.start_time.toFixed(2)}s - {word.end_time.toFixed(2)}s
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Text to Speech Section */}
        <Card>
          <CardHeader>
            <CardTitle>Text to Speech Test</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Input
                type="text"
                placeholder="Enter text to convert to speech"
                value={ttsText}
                onChange={(e) => setTtsText(e.target.value)}
              />
              <Button onClick={playTTS}>
                Play Speech
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
} 