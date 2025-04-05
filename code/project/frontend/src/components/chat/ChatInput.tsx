"use client";

import React, { FormEvent, useState, useEffect, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ChatInputProps {
  onSendMessage: (message: string) => void;
  isLoading?: boolean;
  draftMessage?: string;
}

export function ChatInput({ onSendMessage, isLoading = false, draftMessage = '' }: ChatInputProps) {
  const [message, setMessage] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (message.trim() && !isLoading) {
      onSendMessage(message);
      setMessage('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-center w-full gap-2">
      <div className="relative flex-1">
        <Input
          placeholder={isLoading ? "Processing your question..." : "Type your medical question..."}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className={`pr-10 frosted-input focus:border-green-300 focus:ring-green-200 dark:focus:border-green-700 dark:focus:ring-green-800 dark:placeholder-gray-400 ${isLoading ? 'text-gray-500 dark:text-gray-400' : ''}`}
          disabled={isLoading}
          autoFocus
          ref={inputRef}
        />
        <Button
          type="submit"
          size="icon"
          variant="ghost"
          className="absolute right-2 top-1/2 transform -translate-y-1/2 h-8 w-8 text-gray-400 dark:text-gray-500"
          disabled={!message.trim() || isLoading}
        >
          {isLoading ? (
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
  );
} 