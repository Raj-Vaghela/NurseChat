"use client";

import React, { FormEvent, useState, useEffect, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PaperclipIcon, Mic, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000';

interface ChatInputProps {
  onSendMessage: (message: string, documentData?: { fileName: string, fileType: string, fileContent: string, markdownContent?: string }) => void;
  isLoading?: boolean;
  draftMessage?: string;
}

export function ChatInput({ onSendMessage, isLoading = false, draftMessage = '' }: ChatInputProps) {
  const [message, setMessage] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadingProgress, setUploadingProgress] = useState(0);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDictating, setIsDictating] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const prevLoadingState = useRef(isLoading);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Update message when draftMessage changes and focus the input
  useEffect(() => {
    if (draftMessage) {
      setMessage(draftMessage);
      // Focus the input field with a small delay to ensure the value is set
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          // Set cursor position at the end of the text
          const length = draftMessage.length;
          inputRef.current.setSelectionRange(length, length);
        }
      }, 50);
    }
  }, [draftMessage]);

  // Focus input field after AI response is received (when loading state changes from true to false)
  useEffect(() => {
    // If loading state changes from true to false (AI finished responding)
    if (prevLoadingState.current === true && isLoading === false) {
      // Set focus back to input field after a short delay
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
        }
      }, 100);
    }
    
    // Update ref for next render
    prevLoadingState.current = isLoading;
  }, [isLoading]);

  // Cleanup resources when component unmounts
  useEffect(() => {
    return () => {
      stopDictation();
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (message.trim() && !isLoading) {
      if (uploadedFile) {
        setIsUploading(true);
        setUploadingProgress(10);
        try {
          // Create FormData with the file
          const formData = new FormData();
          formData.append('file', uploadedFile);
          
          setUploadingProgress(30);
          // Send to backend API for OCR processing
          const response = await fetch('/api/ocr/mistral', {
            method: 'POST',
            body: formData,
          });
          
          setUploadingProgress(70);
          
          if (!response.ok) {
            throw new Error(`OCR request failed with status: ${response.status}`);
          }
          
          const data = await response.json();
          setUploadingProgress(90);
          
          // For images, also create a base64 representation to display in the UI
          let fileContent = '';
          let base64Content = '';
          
          if (uploadedFile.type.startsWith('image/')) {
            // Create base64 representation for image preview
            const reader = new FileReader();
            fileContent = await new Promise((resolve) => {
              reader.onloadend = () => {
                const result = reader.result as string;
                // Get the base64 part after the data:image/xxx;base64, prefix
                const base64 = result.split(',')[1];
                resolve(base64);
              };
              reader.readAsDataURL(uploadedFile);
            });
          }
          
          const documentData = {
            fileName: uploadedFile.name,
            fileType: uploadedFile.type,
            fileContent: fileContent, // Base64 content for images
            markdownContent: data.markdown || data.text || ''  // Separate field for OCR content
          };
          
          setUploadingProgress(100);
          onSendMessage(message, documentData);
        } catch (error) {
          console.error('Error processing document:', error);
          // Still send the message even if OCR fails
          onSendMessage(message);
        } finally {
          setIsUploading(false);
          setUploadingProgress(0);
          setUploadedFile(null);
          setFilePreview(null);
        }
      } else {
        onSendMessage(message);
      }
      setMessage('');
    }
  };

  const startDictation = async () => {
    if (isDictating || isLoading) return;
    
    try {
      setIsDictating(true);
      
      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Create media recorder
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      
      // Setup event handlers
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };
      
      mediaRecorder.onstop = async () => {
        // Process recorded audio
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        
        try {
          // Send to OpenAI Whisper for transcription
          const response = await fetch(`${BACKEND_URL}/voice/ai/stt`, {
            method: 'POST',
            body: audioBlob,
          });
          
          if (!response.ok) {
            throw new Error(`Speech-to-text request failed with status: ${response.status}`);
          }
          
          const data = await response.json();
          const transcriptText = data.text || '';
          
          // Append the transcript to the current message
          setMessage(prev => {
            const newMessage = prev.trim() ? `${prev} ${transcriptText}` : transcriptText;
            return newMessage;
          });
          
          // Focus the input field
          setTimeout(() => {
            if (inputRef.current) {
              inputRef.current.focus();
            }
          }, 100);
          
        } catch (error) {
          console.error('Error processing speech:', error);
        } finally {
          // Release microphone access
          stream.getTracks().forEach(track => track.stop());
          setIsDictating(false);
        }
      };
      
      // Start recording - limit to 10 seconds max
      mediaRecorder.start();
      
      // Automatically stop after 10 seconds
      setTimeout(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          stopDictation();
        }
      }, 10000);
      
    } catch (error) {
      console.error('Error accessing microphone:', error);
      setIsDictating(false);
    }
  };
  
  const stopDictation = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleFileSelect = (file: File) => {
    setFileError(null);
    if (file) {
      // Check file type
      if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
        setFileError('Please upload an image or PDF file only');
        return;
      }
      
      // Check file size (10MB limit)
      if (file.size > 10 * 1024 * 1024) {
        setFileError('File size must be less than 10MB');
        return;
      }
      
      setUploadedFile(file);
      
      // Create preview for images
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setFilePreview(reader.result as string);
        };
        reader.readAsDataURL(file);
      } else {
        // For PDFs, just show the file name
        setFilePreview(null);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelect(e.target.files[0]);
    }
  };

  // Drag and drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };
  
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="flex items-center w-full gap-2">
        <div className="relative flex-1">
          <Input
            placeholder={isLoading ? "Processing your question..." : uploadedFile ? `Message with attached ${uploadedFile.name}` : isDictating ? "Listening..." : "Type your medical question..."}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className={`pr-24 frosted-input focus:border-green-300/50 focus:ring-green-200/50 dark:focus:border-green-500/30 dark:focus:ring-green-500/20 ${isLoading ? 'text-gray-500 dark:text-gray-400' : ''} ${isDictating ? 'animate-pulse' : ''}`}
            disabled={isLoading || isUploading}
            autoFocus
            ref={inputRef}
          />
          
          {/* Dictation button */}
          <Button
            type="button"
            size="icon"
            variant={isDictating ? "default" : "ghost"}
            onClick={isDictating ? stopDictation : startDictation}
            className={`absolute right-16 top-1/2 transform -translate-y-1/2 h-8 w-8 ${
              isDictating 
                ? "text-white bg-green-500 hover:bg-green-600"
                : "text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
            }`}
            disabled={isLoading || isUploading}
            title={isDictating ? "Stop dictating" : "Start dictation"}
          >
            {isDictating ? (
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
              </span>
            ) : (
              <Mic className="h-5 w-5" />
            )}
          </Button>
          
          {/* Attachment button */}
          <Button
            type="button"
            size="icon"
            variant="ghost"
            onClick={() => setShowUploadModal(true)}
            className="absolute right-8 top-1/2 transform -translate-y-1/2 h-8 w-8 text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
            disabled={isLoading || isUploading || isDictating}
          >
            <PaperclipIcon className="h-5 w-5" />
            {uploadedFile && (
              <span className="absolute top-0 right-0 h-2 w-2 bg-green-500 rounded-full animate-pulse"></span>
            )}
          </Button>
          
          {/* Send button */}
          <Button
            type="submit"
            size="icon"
            variant="ghost"
            className="absolute right-0 top-1/2 transform -translate-y-1/2 h-8 w-8 text-gray-400 dark:text-gray-500"
            disabled={!message.trim() || isLoading || isUploading}
          >
            {isLoading || isUploading ? (
              <Loader2 className="h-5 w-5 animate-spin text-green-500 dark:text-green-400" />
            ) : (
              <svg 
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`w-5 h-5 ${message.trim() && !isLoading ? 'text-green-500 dark:text-green-400' : ''}`}
              >
                <path d="m22 2-7 20-4-9-9-4Z" />
                <path d="M22 2 11 13" />
              </svg>
            )}
          </Button>
        </div>
      </form>

      {/* File Upload Dialog */}
      <Dialog open={showUploadModal} onOpenChange={(open) => {
        if (!isUploading) {
          setShowUploadModal(open);
          if (!open) {
            setFileError(null);
          }
        }
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Document</DialogTitle>
          </DialogHeader>
          
          {isUploading ? (
            <div className="flex flex-col items-center justify-center py-8">
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5 mb-6">
                <div 
                  className="bg-green-500 h-2.5 rounded-full transition-all duration-300" 
                  style={{ width: `${uploadingProgress}%` }}
                ></div>
              </div>
              <p className="text-center text-sm text-gray-500 dark:text-gray-400">
                {uploadingProgress < 30 && "Preparing document..."}
                {uploadingProgress >= 30 && uploadingProgress < 70 && "Processing with OCR..."}
                {uploadingProgress >= 70 && uploadingProgress < 100 && "Extracting text content..."}
                {uploadingProgress === 100 && "Sending message..."}
              </p>
            </div>
          ) : (
            <div 
              className={`flex flex-col items-center justify-center border-2 border-dashed ${dragActive ? 'border-green-500 bg-green-50 dark:bg-green-900/20' : fileError ? 'border-red-500' : 'border-gray-300 dark:border-gray-700'} rounded-lg p-6 transition-colors`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              {fileError && (
                <div className="bg-red-100 dark:bg-red-900/20 text-red-800 dark:text-red-300 px-4 py-2 rounded-md mb-4 text-sm w-full text-center">
                  {fileError}
                </div>
              )}
              
              {filePreview ? (
                <div className="flex flex-col items-center">
                  {uploadedFile?.type.startsWith('image/') ? (
                    <img src={filePreview} alt="Preview" className="max-h-40 max-w-full mb-4 rounded-lg shadow-md" />
                  ) : (
                    <div className="flex items-center justify-center w-20 h-20 bg-gray-100 dark:bg-gray-800 rounded-lg mb-4">
                      <svg className="w-10 h-10 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
                      </svg>
                    </div>
                  )}
                  <p className="text-sm text-center text-gray-600 dark:text-gray-300 mt-2">{uploadedFile?.name}</p>
                  <Button 
                    variant="destructive" 
                    size="sm" 
                    className="mt-4"
                    onClick={() => {
                      setUploadedFile(null);
                      setFilePreview(null);
                    }}
                  >
                    Remove
                  </Button>
                </div>
              ) : (
                <>
                  <svg className="w-12 h-12 text-gray-400 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  <p className="text-lg font-medium mb-2">Drop file here or click to upload</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 text-center">
                    Upload a PDF or image file (JPG, PNG, etc.)
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-4 text-center">
                    Maximum file size: 10MB
                  </p>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*,.pdf"
                    className="hidden"
                  />
                  <Button 
                    variant="outline" 
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Select File
                  </Button>
                </>
              )}
            </div>
          )}
          
          <DialogFooter className="flex justify-between">
            <Button 
              variant="outline" 
              onClick={() => setShowUploadModal(false)}
              disabled={isUploading}
            >
              Cancel
            </Button>
            <Button 
              onClick={() => {
                setShowUploadModal(false);
              }}
              disabled={!uploadedFile || isUploading}
            >
              Use Document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
} 