"use client";

import React, { useState } from 'react';
import { Avatar } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PaperclipIcon, FileIcon, FileTextIcon, ImageIcon } from "lucide-react";

interface ChatMessageProps {
  message: string;
  isBot: boolean;
  timestamp?: string;
  documentData?: {
    fileName: string;
    fileType: string;
    fileContent?: string;
    markdownContent?: string;
  }[];
}

export function ChatMessage({ message, isBot, timestamp, documentData }: ChatMessageProps) {
  const [showDocumentDialog, setShowDocumentDialog] = useState(false);
  const [currentDocumentIndex, setCurrentDocumentIndex] = useState(0);
  
  const getDocumentIcon = (doc: ChatMessageProps['documentData'][0]) => {
    if (!doc) return null;
    
    if (doc.fileType.startsWith('image/')) {
      return <ImageIcon className="h-4 w-4 text-blue-500" />;
    } else if (doc.fileType === 'application/pdf') {
      return <FileTextIcon className="h-4 w-4 text-red-500" />;
    } else {
      return <FileIcon className="h-4 w-4 text-gray-500" />;
    }
  };

  const openDocument = (index: number) => {
    setCurrentDocumentIndex(index);
    setShowDocumentDialog(true);
  };

  return (
    <div className={`flex w-full ${isBot ? 'justify-start' : 'justify-end'}`}>
      {isBot && (
        <div className="flex-shrink-0 mr-3">
          <div className="w-8 h-8 rounded-full bg-green-100/70 dark:bg-green-900/40 flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-5 h-5 text-green-500 dark:text-green-400"
            >
              <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
              <path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4" />
              <circle cx="20" cy="10" r="2" />
            </svg>
          </div>
        </div>
      )}
      <div className={`flex flex-col ${isBot ? 'items-start' : 'items-end'} max-w-[75%]`}>
        <div className={`${isBot ? 'frosted-bubble-green dark:frosted-bubble-green-dark' : 'frosted-bubble-blue dark:frosted-bubble-blue-dark'} shadow-sm ${documentData?.length ? 'pb-2' : ''}`}>
          <p className="text-sm">{message}</p>
          
          {/* Document attachment indicators */}
          {documentData && documentData.length > 0 && (
            <div className={`mt-2 pt-2 border-t ${
              isBot ? 'border-green-200/30 dark:border-green-800/30' : 'border-blue-200/30 dark:border-blue-800/30'
            }`}>
              {documentData.map((doc, index) => (
                <div 
                  key={index}
                  className="flex items-center gap-2 cursor-pointer hover:bg-white/10 dark:hover:bg-gray-900/20 p-1 rounded"
                  onClick={() => openDocument(index)}
                >
                  <PaperclipIcon className="h-3.5 w-3.5 text-gray-500" />
                  <div className="flex items-center gap-1.5">
                    {getDocumentIcon(doc)}
                    <span className="text-xs text-gray-600 dark:text-gray-400 truncate max-w-[180px]">
                      {doc.fileName}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        {timestamp && (
          <span className="text-xs text-gray-500 dark:text-gray-400 mt-1 px-1">
            {timestamp}
          </span>
        )}
      </div>
      {!isBot && (
        <div className="flex-shrink-0 ml-3">
          <div className="w-8 h-8 rounded-full bg-blue-100/70 dark:bg-blue-900/40 flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-5 h-5 text-blue-500 dark:text-blue-400"
            >
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </div>
        </div>
      )}

      {/* Document preview dialog */}
      {documentData && documentData.length > 0 && (
        <Dialog open={showDocumentDialog} onOpenChange={setShowDocumentDialog}>
          <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-hidden">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {getDocumentIcon(documentData[currentDocumentIndex])}
                {documentData[currentDocumentIndex].fileName}
              </DialogTitle>
            </DialogHeader>
            <div className="flex flex-col h-full">
              {documentData.length > 1 && (
                <div className="flex justify-between items-center mb-3">
                  <button
                    className="text-sm text-blue-500 hover:underline disabled:opacity-50 disabled:no-underline"
                    disabled={currentDocumentIndex === 0}
                    onClick={() => setCurrentDocumentIndex(prev => Math.max(0, prev - 1))}
                  >
                    Previous Document
                  </button>
                  <span className="text-sm text-gray-500">
                    {currentDocumentIndex + 1} of {documentData.length}
                  </span>
                  <button
                    className="text-sm text-blue-500 hover:underline disabled:opacity-50 disabled:no-underline"
                    disabled={currentDocumentIndex === documentData.length - 1}
                    onClick={() => setCurrentDocumentIndex(prev => Math.min(documentData.length - 1, prev + 1))}
                  >
                    Next Document
                  </button>
                </div>
              )}
              <div className="overflow-auto flex-grow border rounded-md p-4 bg-white dark:bg-gray-950 max-h-[60vh]">
                {documentData[currentDocumentIndex].fileType.startsWith('image/') && documentData[currentDocumentIndex].fileContent ? (
                  <div className="flex justify-center">
                    <img 
                      src={`data:${documentData[currentDocumentIndex].fileType};base64,${documentData[currentDocumentIndex].fileContent}`} 
                      alt={documentData[currentDocumentIndex].fileName}
                      className="max-w-full max-h-[50vh] object-contain"
                    />
                  </div>
                ) : (
                  <div className="prose dark:prose-invert max-w-none">
                    <p className="text-sm text-gray-500 dark:text-gray-400 italic">
                      Document content is being processed and analyzed by AI
                    </p>
                  </div>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
} 