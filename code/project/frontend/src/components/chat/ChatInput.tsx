"use client";

import React, { FormEvent, useState, useEffect, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PaperclipIcon, XIcon, FileIcon, FileTextIcon, ImageIcon, MaximizeIcon, MinimizeIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

interface ChatInputProps {
  onSendMessage: (message: string, documentData?: { fileName: string, fileType: string, fileContent: string }) => void;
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
  const [isFullScreen, setIsFullScreen] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const prevLoadingState = useRef(isLoading);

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
      
      // Create preview for images and PDFs
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setFilePreview(reader.result as string);
        };
        reader.readAsDataURL(file);
      } else if (file.type === 'application/pdf') {
        // For PDFs, create a data URL to use in the PDF viewer
        const reader = new FileReader();
        reader.onloadend = () => {
          setFilePreview(reader.result as string);
        };
        reader.readAsDataURL(file);
      } else {
        // For other files, just show the file name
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

  // Get appropriate icon for file type
  const getFileIcon = () => {
    if (!uploadedFile) return null;
    
    if (uploadedFile.type.startsWith('image/')) {
      return <ImageIcon className="h-3 w-3 text-blue-500 flex-shrink-0" />;
    } else if (uploadedFile.type === 'application/pdf') {
      return <FileTextIcon className="h-3 w-3 text-red-500 flex-shrink-0" />;
    } else {
      return <FileIcon className="h-3 w-3 text-gray-500 flex-shrink-0" />;
    }
  };
  
  // Get truncated filename
  const getTruncatedFileName = () => {
    if (!uploadedFile) return '';
    
    const maxLength = 15;
    const fileName = uploadedFile.name;
    
    if (fileName.length <= maxLength) return fileName;
    
    const extension = fileName.split('.').pop() || '';
    const nameWithoutExt = fileName.substring(0, fileName.length - extension.length - 1);
    
    if (nameWithoutExt.length <= maxLength - 3 - extension.length) {
      return fileName;
    }
    
    const truncatedName = nameWithoutExt.substring(0, maxLength - 3 - extension.length) + '...';
    return truncatedName + '.' + extension;
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="flex items-center w-full gap-2">
        <div className="relative flex-1">
          {/* Attachment button - moved to left */}
          <Button
            type="button"
            size="icon"
            variant="ghost"
            onClick={() => setShowUploadModal(true)}
            className="absolute left-2 top-1/2 transform -translate-y-1/2 h-8 w-8 text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 z-10"
            disabled={isLoading || isUploading}
          >
            <PaperclipIcon className="h-5 w-5" />
            {uploadedFile && (
              <span className="absolute top-0 right-0 h-2 w-2 bg-green-500 rounded-full animate-pulse"></span>
            )}
          </Button>
          
          <div className="relative">
            {/* Inline file indicator - moved above input */}
            {uploadedFile && (
              <div 
                className="absolute left-0 -top-9 flex items-center max-w-[200px] bg-blue-100/80 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded-full py-1 px-2.5 text-xs border border-blue-200 dark:border-blue-800 z-20 shadow-sm cursor-pointer hover:bg-blue-200/80 dark:hover:bg-blue-800/40 transition-colors"
                onClick={() => setShowUploadModal(true)}
              >
                <div className="flex items-center gap-1.5 truncate">
                  {getFileIcon()}
                  <span className="truncate">{getTruncatedFileName()}</span>
                </div>
                <button 
                  type="button"
                  className="ml-1.5 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setUploadedFile(null);
                    setFilePreview(null);
                  }}
                >
                  <XIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            
            <Input
              placeholder={isLoading ? "Processing your question..." : "Type your medical question..."}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={`pl-10 pr-10 frosted-input focus:border-green-300/50 focus:ring-green-200/50 dark:focus:border-green-500/30 dark:focus:ring-green-500/20 ${isLoading ? 'text-gray-500 dark:text-gray-400' : ''}`}
              disabled={isLoading || isUploading}
              autoFocus
              ref={inputRef}
            />
          </div>
          
          {/* Send button */}
          <Button
            type="submit"
            size="icon"
            variant="ghost"
            className="absolute right-2 top-1/2 transform -translate-y-1/2 h-8 w-8 text-gray-400 dark:text-gray-500"
            disabled={!message.trim() || isLoading || isUploading}
          >
            {isLoading || isUploading ? (
              <svg 
                className="animate-spin w-5 h-5 text-green-500 dark:text-green-400" 
                xmlns="http://www.w3.org/2000/svg" 
                fill="none" 
                viewBox="0 0 24 24"
              >
                <circle 
                  className="opacity-25" 
                  cx="12" 
                  cy="12" 
                  r="10" 
                  stroke="currentColor" 
                  strokeWidth="4"
                ></circle>
                <path 
                  className="opacity-75" 
                  fill="currentColor" 
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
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
          if (!open && isFullScreen) {
            // If closing when in fullscreen, just exit fullscreen instead
            setIsFullScreen(false);
            return;
          }
          
          setShowUploadModal(open);
          if (!open) {
            // Always clear file and preview when dialog is closed in small screen mode
            // This includes clicking the X/close button
            setFileError(null);
            setIsFullScreen(false);
            setUploadedFile(null);
            setFilePreview(null);
          }
        }
      }}>
        <DialogContent className={isFullScreen ? "sm:max-w-[95vw] h-[90vh] max-h-[90vh]" : "sm:max-w-md"}>
          <DialogHeader className="flex flex-row justify-between items-center">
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
              className={`flex flex-col items-center justify-center border-2 border-dashed ${dragActive ? 'border-green-500 bg-green-50 dark:bg-green-900/20' : fileError ? 'border-red-500' : 'border-gray-300 dark:border-gray-700'} rounded-lg p-6 transition-colors ${isFullScreen ? 'h-full overflow-y-auto' : ''}`}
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
                <div className={`flex flex-col items-center ${isFullScreen ? 'h-full w-full' : ''}`}>
                  {uploadedFile?.type.startsWith('image/') ? (
                    <div className="relative w-full">
                      <img src={filePreview} alt="Preview" className={`${isFullScreen ? 'max-h-[65vh] max-w-full object-contain' : 'max-h-40 max-w-full'} mb-4 rounded-lg shadow-md mx-auto`} />
                      {(uploadedFile?.type.startsWith('image/') || uploadedFile?.type === 'application/pdf') && (
                        <Button 
                          variant="secondary" 
                          size="icon"
                          onClick={() => setIsFullScreen(!isFullScreen)}
                          className="absolute top-2 right-2 h-7 w-7 bg-gray-800/70 hover:bg-gray-700/80 text-white shadow-md rounded-full"
                        >
                          {isFullScreen ? <MinimizeIcon className="h-3.5 w-3.5" /> : <MaximizeIcon className="h-3.5 w-3.5" />}
                        </Button>
                      )}
                    </div>
                  ) : uploadedFile?.type === 'application/pdf' ? (
                    <div className={`relative mb-4 rounded-lg shadow-md overflow-hidden ${isFullScreen ? 'h-[65vh] w-full' : 'h-[200px] w-full max-w-[300px]'}`}>
                      <object 
                        data={filePreview} 
                        type="application/pdf" 
                        className="w-full h-full"
                      >
                        <div className="flex items-center justify-center w-full h-full bg-gray-100 dark:bg-gray-800 p-4 text-center">
                          <div>
                            <FileTextIcon className="w-10 h-10 text-red-500 mx-auto mb-2" />
                            <p className="text-sm text-gray-600 dark:text-gray-300">PDF preview not available</p>
                          </div>
                        </div>
                      </object>
                      {!isFullScreen && (uploadedFile?.type.startsWith('image/') || uploadedFile?.type === 'application/pdf') && (
                        <Button 
                          variant="secondary" 
                          size="icon"
                          onClick={() => setIsFullScreen(!isFullScreen)}
                          className="absolute top-2 right-2 h-7 w-7 bg-gray-800/70 hover:bg-gray-700/80 text-white shadow-md rounded-full"
                        >
                          <MaximizeIcon className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center w-20 h-20 bg-gray-100 dark:bg-gray-800 rounded-lg mb-4">
                      <svg className="w-10 h-10 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd" />
                      </svg>
                    </div>
                  )}
                  {!isFullScreen && (
                    <>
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
                    </>
                  )}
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
          
          <DialogFooter className="flex justify-between items-center gap-2 mt-4 px-2">
            <Button 
              variant="outline" 
              onClick={() => {
                setShowUploadModal(false);
                setUploadedFile(null);
                setFilePreview(null);
              }}
              disabled={isUploading}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button 
              onClick={() => {
                setShowUploadModal(false);
              }}
              disabled={!uploadedFile || isUploading}
              className="flex-1"
            >
              Use Document
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
} 