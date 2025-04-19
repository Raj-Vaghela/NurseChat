"use client";

import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Mic, MicOff, Volume2, User, Circle, MessageSquare, Stethoscope } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import { v4 as uuidv4 } from 'uuid';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';

export default function VoiceInterface() {
  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Audio processing
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  
  // Transcript and response
  const [transcript, setTranscript] = useState('');
  const [responseText, setResponseText] = useState('');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [messages, setMessages] = useState<Array<{text: string, isUser: boolean}>>([]);
  const [pendingResponse, setPendingResponse] = useState<string | null>(null);
  
  // Focus scrolling state
  const [currentFocusIndex, setCurrentFocusIndex] = useState(0);
  const [listTranslateY, setListTranslateY] = useState(0);
  const isThrottled = useRef(false);
  const throttleDelay = 200;
  
  // Session management
  const sessionIdRef = useRef<string>(uuidv4());
  
  // Initialize with welcome message
  useEffect(() => {
    if (messages.length === 0) {
      setMessages([{
        text: "Hello! I'm NurseChat. How are you feeling today?",
        isUser: false
      }]);
    }
  }, []);
  
  // Visualizer references
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const recordingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Message scrolling references
  const chatContainerRef = useRef<HTMLDivElement | null>(null);
  const messageListRef = useRef<HTMLDivElement | null>(null);
  const messageRefs = useRef<Array<HTMLDivElement | null>>([]);
  
  // Clean up resources when component unmounts
  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (recordingTimeoutRef.current) {
        clearTimeout(recordingTimeoutRef.current);
      }
    };
  }, [audioUrl]);
  
  // Scroll to the bottom of messages
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
    
    // Set focus to the newest message when messages are updated
    if (messages.length > 0) {
      setCurrentFocusIndex(messages.length - 1);
    }
  }, [messages]);
  
  // Update playing state when audio ends
  useEffect(() => {
    const audioElement = audioRef.current;
    
    const handleEnded = () => {
      setIsPlaying(false);
    };
    
    const handlePlay = () => {
      setIsPlaying(true);
      // When audio starts playing, show the response text
      if (pendingResponse) {
        setMessages(prev => [...prev, { text: pendingResponse, isUser: false }]);
        setPendingResponse(null);
      }
    };
    
    const handlePause = () => {
      setIsPlaying(false);
    };
    
    if (audioElement) {
      audioElement.addEventListener('ended', handleEnded);
      audioElement.addEventListener('play', handlePlay);
      audioElement.addEventListener('pause', handlePause);
    }
    
    return () => {
      if (audioElement) {
        audioElement.removeEventListener('ended', handleEnded);
        audioElement.removeEventListener('play', handlePlay);
        audioElement.removeEventListener('pause', handlePause);
      }
    };
  }, [audioRef.current, pendingResponse]);
  
  // Set up audio visualizer
  const setupVisualizer = (stream: MediaStream) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const audioContext = new AudioContext();
    const analyser = audioContext.createAnalyser();
    const source = audioContext.createMediaStreamSource(stream);
    
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.7;
    source.connect(analyser);
    analyserRef.current = analyser;
    
    const canvasCtx = canvas.getContext('2d');
    if (!canvasCtx) return;
    
    const draw = () => {
      if (!canvas || !analyser) return;
      
      const width = canvas.width;
      const height = canvas.height;
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      
      analyser.getByteFrequencyData(dataArray);
      canvasCtx.clearRect(0, 0, width, height);
      
      // Only draw if we're recording
      if (isRecording) {
        canvasCtx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        canvasCtx.fillRect(0, 0, width, height);
        
        // Create circular visualizer
        const centerX = width / 2;
        const centerY = height / 2;
        const radius = Math.min(width, height) / 3;
        
        for (let i = 0; i < bufferLength; i++) {
          const value = dataArray[i] / 255;
          const angle = (i / bufferLength) * Math.PI * 2;
          
          // Draw lines from center outward
          const x1 = centerX + Math.cos(angle) * radius;
          const y1 = centerY + Math.sin(angle) * radius;
          const x2 = centerX + Math.cos(angle) * (radius + value * radius);
          const y2 = centerY + Math.sin(angle) * (radius + value * radius);
          
          canvasCtx.beginPath();
          canvasCtx.moveTo(x1, y1);
          canvasCtx.lineTo(x2, y2);
          
          // Medical theme colors - use teal/blue gradient
          const gradient = canvasCtx.createLinearGradient(x1, y1, x2, y2);
          gradient.addColorStop(0, 'rgba(16, 185, 129, 0.8)'); // Teal
          gradient.addColorStop(1, 'rgba(59, 130, 246, 0.8)'); // Blue
          
          canvasCtx.strokeStyle = gradient;
          canvasCtx.lineWidth = 2;
          canvasCtx.stroke();
        }
        
        // Draw pulsing circle in center
        const pulseSize = 1 + 0.2 * Math.sin(Date.now() / 200);
        canvasCtx.beginPath();
        canvasCtx.arc(centerX, centerY, radius * 0.2 * pulseSize, 0, Math.PI * 2);
        canvasCtx.fillStyle = 'rgba(16, 185, 129, 0.7)'; // Teal
        canvasCtx.fill();
      }
      
      animationRef.current = requestAnimationFrame(draw);
    };
    
    draw();
  };
  
  // Clean up visualizer
  const cleanupVisualizer = () => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    
    analyserRef.current = null;
    
    const canvas = canvasRef.current;
    if (canvas) {
      const canvasCtx = canvas.getContext('2d');
      if (canvasCtx) {
        canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  };
  
  // Start recording
  const startRecording = async () => {
    try {
      setError(null);
      setTranscript('');
      setResponseText('');
      
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
        setAudioUrl(null);
      }
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };
      
      mediaRecorder.onstop = async () => {
        // Stop visualizer
        cleanupVisualizer();
        
        // Process recorded audio
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        
        // Only process if there's actual audio data
        if (audioBlob.size > 0) {
          await processAudio(audioBlob);
        }
        
        // Release microphone access
        stream.getTracks().forEach(track => track.stop());
      };
      
      // Set up visualizer before starting
      setupVisualizer(stream);
      
      mediaRecorder.start();
      setIsRecording(true);
      
      // Set a max recording time (30 seconds)
      recordingTimeoutRef.current = setTimeout(() => {
        if (mediaRecorderRef.current && isRecording) {
          stopRecording();
        }
      }, 30000);
    } catch (error) {
      console.error('Error accessing microphone:', error);
      setError('Unable to access microphone. Please check permissions.');
    }
  };
  
  // Stop recording
  const stopRecording = () => {
    if (recordingTimeoutRef.current) {
      clearTimeout(recordingTimeoutRef.current);
      recordingTimeoutRef.current = null;
    }
    
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };
  
  // Process the recorded audio with Whisper
  const processAudio = async (audioBlob: Blob) => {
    setIsProcessing(true);
    try {
      // Send to OpenAI Whisper for transcription
      const response = await fetch(`${BACKEND_URL}/voice/ai/stt`, {
        method: 'POST',
        body: audioBlob,
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      const transcriptText = data.text;
      setTranscript(transcriptText);
      
      // Add user message to chat
      setMessages(prev => [...prev, { text: transcriptText, isUser: true }]);
      
      // Send the transcribed text to the AI chat endpoint
      const aiResponse = await getAIResponse(transcriptText);
      setResponseText(aiResponse);
      
      // Store response but don't show it yet
      setPendingResponse(aiResponse);
      
      // Generate speech from the response text
      // Message will be displayed when audio starts playing
      await generateSpeech(aiResponse);
    } catch (error) {
      console.error('Error processing audio:', error);
      setError(String(error));
      // If there's an error, still show the message
      if (pendingResponse) {
        setMessages(prev => [...prev, { text: pendingResponse, isUser: false }]);
        setPendingResponse(null);
      }
    } finally {
      setIsProcessing(false);
    }
  };
  
  // Get AI response from the chat endpoint
  const getAIResponse = async (userMessage: string): Promise<string> => {
    try {
      const response = await fetch(`${BACKEND_URL}/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          session_id: sessionIdRef.current,
          message: userMessage
        }),
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      return data.response || "I'm sorry, I couldn't generate a response.";
    } catch (error) {
      console.error('Error getting AI response:', error);
      setError(`Failed to get AI response: ${error}`);
      return "I'm having trouble connecting to my knowledge base. Please try again.";
    }
  };
  
  // Generate speech from text using ElevenLabs
  const generateSpeech = async (text: string) => {
    try {
      // Clean up previous audio if any
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
        setAudioUrl(null);
      }
      
      const response = await fetch(`${BACKEND_URL}/voice/ai/tts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text }),
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      // Create MediaSource with appropriate MIME types
      const mediaSource = new MediaSource();
      const url = URL.createObjectURL(mediaSource);
      setAudioUrl(url);
      
      if (audioRef.current) {
        audioRef.current.src = url;
      }
      
      // Set up MediaSource buffer when opened
      mediaSource.addEventListener('sourceopen', async () => {
        try {
          // Create SourceBuffer with MP3 MIME type
          const sourceBuffer = mediaSource.addSourceBuffer('audio/mpeg');
          
          // Queue to handle sourceBuffer updates
          const bufferQueue: ArrayBuffer[] = [];
          let updating = false;
          
          const processQueue = () => {
            if (bufferQueue.length > 0 && !updating && mediaSource.readyState !== 'ended') {
              updating = true;
              const buffer = bufferQueue.shift();
              if (buffer) {
                try {
                  sourceBuffer.appendBuffer(buffer);
                } catch (e) {
                  console.error("Error appending buffer:", e);
                }
              }
            }
          };
          
          sourceBuffer.addEventListener('updateend', () => {
            updating = false;
            processQueue();
          });
          
          // Get reader for streaming
          const reader = response.body?.getReader();
          if (!reader) {
            throw new Error("Response body is not readable");
          }
          
          let receivedLength = 0;
          let segments = 0;
          let firstSegment = true;
          
          // Auto-play first segment
          const startPlayback = () => {
            if (audioRef.current && firstSegment) {
              audioRef.current.play().catch(e => {
                console.error("Error playing audio:", e);
                setError(`Error playing audio: ${e.message}`);
                // If audio fails to play, still show the message
                if (pendingResponse) {
                  setMessages(prev => [...prev, { text: pendingResponse, isUser: false }]);
                  setPendingResponse(null);
                }
              });
              firstSegment = false;
            }
          };
          
          // Process the stream
          while (true) {
            const { done, value } = await reader.read();
            
            if (done) {
              // Ensure sourceBuffer is not updating before ending the stream
              if (sourceBuffer.updating) {
                sourceBuffer.addEventListener('updateend', () => {
                  if (mediaSource.readyState !== 'ended') {
                    mediaSource.endOfStream();
                  }
                }, { once: true });
              } else {
                mediaSource.endOfStream();
              }
              break;
            }
            
            if (value) {
              segments++;
              receivedLength += value.length;
              
              // Add chunk to buffer queue
              bufferQueue.push(value.buffer);
              processQueue();
              
              // Start playback when first segment arrives
              startPlayback();
            }
          }
        } catch (error) {
          console.error("MediaSource error:", error);
          setError(String(error));
          // If there's an error, still show the message
          if (pendingResponse) {
            setMessages(prev => [...prev, { text: pendingResponse, isUser: false }]);
            setPendingResponse(null);
          }
        }
      });
    } catch (error) {
      console.error('Error generating speech:', error);
      setError(String(error));
      // If there's an error, still show the message
      if (pendingResponse) {
        setMessages(prev => [...prev, { text: pendingResponse, isUser: false }]);
        setPendingResponse(null);
      }
    }
  };
  
  // Ensure messageRefs array has the correct size
  useEffect(() => {
    messageRefs.current = messageRefs.current.slice(0, messages.length);
  }, [messages]);

  // Calculate and update positions for focused scrolling
  useLayoutEffect(() => {
    if (messages.length === 0 || !chatContainerRef.current || !messageListRef.current) return;

    const containerCenterY = chatContainerRef.current.clientHeight / 2;
    let focusedElement = messageRefs.current[currentFocusIndex];

    if (!focusedElement) {
      const firstElement = messageRefs.current[0];
      if (!firstElement) return;
      focusedElement = firstElement;
    }

    if (focusedElement) {
      const focusedElementRect = focusedElement.getBoundingClientRect();
      const messageListRect = messageListRef.current.getBoundingClientRect();
      const focusedElementCenterY_relative = (focusedElementRect.top - messageListRect.top) + (focusedElementRect.height / 2);
      const targetTranslateY = containerCenterY - focusedElementCenterY_relative;
      setListTranslateY(targetTranslateY);
    }
  }, [currentFocusIndex, messages.length]);

  // Scroll event handler for focused scrolling
  const handleScroll = useCallback((event) => {
    event.preventDefault();
    if (isThrottled.current || messages.length === 0) {
      return;
    }
    
    isThrottled.current = true;
    setTimeout(() => {
      isThrottled.current = false;
    }, throttleDelay);

    const delta = Math.sign(event.deltaY);
    setCurrentFocusIndex(prevIndex => {
      let nextIndex = prevIndex;
      if (delta > 0) {
        nextIndex = Math.min(prevIndex + 1, messages.length - 1);
      } else if (delta < 0) {
        nextIndex = Math.max(prevIndex - 1, 0);
      }
      return nextIndex;
    });
  }, [messages.length]);

  // Attach scroll listener for focused scrolling
  useEffect(() => {
    const container = chatContainerRef.current;
    if (container) {
      container.addEventListener('wheel', handleScroll, { passive: false });
    }
    return () => {
      if (container) {
        container.removeEventListener('wheel', handleScroll);
      }
    };
  }, [handleScroll]);
  
  return (
    <div className="flex flex-col justify-center items-center min-h-screen overflow-auto text-gray-800 dark:text-white">
      {/* Main frosted glass container - similar to chat interface */}
      <div className="w-full max-w-6xl mx-auto my-8 rounded-2xl overflow-hidden backdrop-blur-lg bg-white/60 dark:bg-gray-900/60 border border-white/20 dark:border-gray-800/30 shadow-xl">
        {/* Centered content with frosted glass effect */}
        <div 
          className="w-full mx-auto flex flex-col items-center justify-center relative p-8"
          style={{
            minHeight: "80vh"
          }}
        >
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute top-8 left-0 right-0 mx-auto w-full max-w-md p-3 bg-red-100/80 backdrop-blur-sm border border-red-400 text-red-700 rounded-md dark:bg-red-900/30 dark:text-red-400 dark:border-red-800"
            >
              {error}
            </motion.div>
          )}
          
          {/* Logo and Title */}
          <motion.div
            className="flex items-center gap-2 mb-10"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="text-[#00c853]">
              <Stethoscope className="h-9 w-9" strokeWidth={2} />
            </div>
            <h1 className="text-4xl font-bold text-black dark:text-white">
              NurseChat
            </h1>
          </motion.div>
          
          <div className="flex flex-col items-center justify-center flex-1 w-full max-w-2xl">
            {/* Messages display with focused scrolling */}
            <div 
              ref={chatContainerRef}
              className="w-full mb-auto overflow-hidden px-4 relative cursor-ns-resize"
              style={{ height: '300px' }}
            >
              <div 
                ref={messageListRef}
                className="absolute left-0 w-full transition-transform duration-700 ease-out"
                style={{ transform: `translateY(${listTranslateY}px)` }}
              >
                {/* Placeholder message when loading (before welcome message is added) */}
                {messages.length === 0 && (
                  <div className="flex justify-center py-10">
                    <div className="animate-pulse flex space-x-4">
                      <div className="rounded-full bg-teal-200/30 dark:bg-teal-900/30 h-10 w-10"></div>
                      <div className="flex-1 space-y-2 py-1 max-w-[70%]">
                        <div className="h-2 bg-teal-200/30 dark:bg-teal-900/30 rounded"></div>
                        <div className="h-2 bg-teal-200/30 dark:bg-teal-900/30 rounded w-3/4"></div>
                      </div>
                    </div>
                  </div>
                )}
                
                {/* All conversation messages with focused effect */}
                {messages.length > 0 && messages.map((message, index) => {
                  const isFocused = index === currentFocusIndex;
                  const scale = isFocused ? 1 : 0.85;
                  const opacity = isFocused ? 1 : 0.4;
                  
                  // Calculate distance from focus to adjust blur and opacity
                  const distance = Math.abs(index - currentFocusIndex);
                  const blurAmount = distance * 1; // px of blur per message away from focus
                  const extraOpacity = Math.max(0, 1 - (distance * 0.25)); // More fade for farther messages
                  
                  return (
                    <div
                      key={index}
                      ref={el => messageRefs.current[index] = el}
                      className="my-4"
                    >
                      <div 
                        className={`flex ${message.isUser ? 'justify-end' : 'justify-start'} ${isFocused ? 'z-10' : 'z-0'}`}
                        style={{
                          transform: `scale(${scale})`,
                          opacity: isFocused ? 1 : (opacity * extraOpacity),
                          transition: 'transform 700ms ease-out, opacity 700ms ease-out, filter 700ms ease-out',
                          transformOrigin: message.isUser ? 'right center' : 'left center',
                          filter: isFocused ? 'none' : `blur(${blurAmount}px)`
                        }}
                      >
                        {!message.isUser && (
                          <div className={`
                            max-w-[80%] rounded-xl py-3 px-5 shadow-md
                            ${isFocused ? 
                              'bg-white/90 dark:bg-gray-800/90 border-2 border-teal-200/50 dark:border-teal-900/50' : 
                              'bg-white/60 dark:bg-gray-800/60 border border-gray-200/30 dark:border-gray-700/30'}
                            backdrop-blur-sm
                          `}>
                            <div className="flex items-center gap-3 mb-1">
                              <div className="flex-shrink-0 h-6 w-6 bg-teal-100 dark:bg-teal-900 rounded-full flex items-center justify-center">
                                <MessageSquare size={12} className="text-teal-600 dark:text-teal-400" />
                              </div>
                              <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                                NurseChat
                              </p>
                            </div>
                            <p className={`text-sm ${isFocused ? 'text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-300'}`}>
                              {message.text}
                            </p>
                          </div>
                        )}
                        
                        {message.isUser && (
                          <div className={`
                            max-w-[80%] rounded-xl py-3 px-5 shadow-md
                            ${isFocused ? 
                              'bg-blue-500/90 dark:bg-blue-600/90 border-2 border-blue-300/50 dark:border-blue-900/50' : 
                              'bg-blue-500/70 dark:bg-blue-600/70 border border-blue-400/30 dark:border-blue-700/30'}
                            backdrop-blur-sm
                          `}>
                            <div className="flex items-center gap-3 mb-1 justify-end">
                              <p className="text-xs font-medium text-blue-100">
                                You
                              </p>
                              <div className="flex-shrink-0 h-6 w-6 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                                <User size={12} className="text-blue-600 dark:text-blue-400" />
                              </div>
                            </div>
                            <p className="text-sm text-white">
                              {message.text}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} className="h-0" />
              </div>
            </div>
            
            {/* Visual separator */}
            <div className="w-full h-px bg-gradient-to-r from-transparent via-teal-500/50 dark:via-teal-400/40 to-transparent my-8 shadow-sm"></div>
            
            {/* Center section with mic button */}
            <div className="flex-1 flex flex-col items-center justify-center mt-auto">
              {/* Subtitle when not recording */}
              {!isRecording && !isProcessing && !isPlaying && (
                <motion.h2 
                  className="text-2xl text-gray-600 dark:text-blue-200 mb-16 drop-shadow"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.2 }}
                >
                  Press and hold to speak
                </motion.h2>
              )}
              
              {/* Status text when recording/processing */}
              {(isRecording || isProcessing || isPlaying) && (
                <motion.div 
                  className="text-xl text-teal-600 dark:text-teal-300 mb-16 flex items-center drop-shadow"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                >
                  {isRecording && (
                    <>
                      <Circle className="h-3 w-3 fill-red-500 text-red-500 mr-2 animate-pulse" />
                      Recording...
                    </>
                  )}
                  {isProcessing && "Processing..."}
                  {isPlaying && (
                    <>
                      <Volume2 className="h-4 w-4 mr-2 text-teal-500 animate-pulse" />
                      Speaking...
                    </>
                  )}
                </motion.div>
              )}
              
              {/* Frosted glass background for button */}
              <div className="rounded-full p-1 bg-white/30 dark:bg-gray-900/30 backdrop-blur-md">
                {/* Large centered microphone button */}
                <motion.div
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Button
                    onMouseDown={!isProcessing ? startRecording : undefined}
                    onMouseUp={!isProcessing ? stopRecording : undefined}
                    onMouseLeave={isRecording ? stopRecording : undefined}
                    onTouchStart={!isProcessing ? startRecording : undefined}
                    onTouchEnd={!isProcessing ? stopRecording : undefined}
                    disabled={isProcessing}
                    className={`rounded-full p-12 ${
                      isRecording 
                        ? 'bg-red-500/90 hover:bg-red-600/90' 
                        : 'bg-teal-500/90 hover:bg-teal-600/90 dark:bg-teal-600/90 dark:hover:bg-teal-700/90'
                    } shadow-lg shadow-teal-500/30 flex items-center justify-center backdrop-blur-sm select-none touch-none`}
                    style={{ width: '120px', height: '120px' }}
                  >
                    <AnimatePresence mode="wait">
                      {isRecording ? (
                        <motion.div
                          key="recording"
                          initial={{ scale: 0 }}
                          animate={{ scale: 1, rotate: 0 }}
                          exit={{ scale: 0, rotate: 360 }}
                          transition={{ duration: 0.2 }}
                        >
                          <Mic className="animate-pulse" size={40} />
                        </motion.div>
                      ) : (
                        <motion.div
                          key="idle"
                          initial={{ scale: 0 }}
                          animate={{ scale: 1, rotate: 0 }}
                          exit={{ scale: 0, rotate: -360 }}
                          transition={{ duration: 0.2 }}
                        >
                          <Mic size={40} />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </Button>
                </motion.div>
              </div>
              
              {/* Audio visualizer (only visible when recording) */}
              {isRecording && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="w-80 h-80 absolute -z-10"
                  style={{ 
                    top: '50%', 
                    left: '50%', 
                    transform: 'translate(-50%, -50%)' 
                  }}
                >
                  <canvas 
                    ref={canvasRef} 
                    className="w-full h-full" 
                    width={400} 
                    height={400}
                  />
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </div>
      
      {/* Hidden Audio Element */}
      <audio ref={audioRef} className="hidden" />
    </div>
  );
} 