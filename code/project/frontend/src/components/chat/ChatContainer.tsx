"use client";

import React, { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import { QuickAction } from './QuickAction';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { Button } from "@/components/ui/button";
import { Loader } from '@/components/ui/loader'
import { useTheme } from '@/components/theme-provider';

interface Message {
  id: string;
  content: string;
  isBot: boolean;
  timestamp: string;
}

// Setup axios with default config for backend API
const apiClient = axios.create({
  baseURL: '/api/ai',
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: false
});

// Setup direct connection to backend for debugging
const backendClient = axios.create({
  baseURL: 'http://localhost:8000/ai',
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: false
});

export function ChatContainer() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      content: "Hello! I'm your NurseChat assistant. How can I help with your medical needs today?",
      isBot: true,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [isConnected, setIsConnected] = useState(true); // Default to true to avoid initial red indicator
  const [showQuickActions, setShowQuickActions] = useState(true);
  const [draftMessage, setDraftMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { theme, setTheme } = useTheme();

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  useEffect(() => {
    // Generate a session ID when component mounts
    setSessionId(uuidv4());
  }, []);

  useEffect(() => {
    // Scroll to bottom of messages
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (content: string) => {
    // Add user message to chat
    const userMessage: Message = {
      id: uuidv4(),
      content,
      isBot: false,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    
    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);
    setShowQuickActions(false); // Hide quick actions when user sends a message

    try {
      // Try direct connection to backend first
      let response;
      try {
        response = await backendClient.post('/chat', {
          session_id: sessionId,
          message: content,
        });
        setIsConnected(true);
      } catch (directError) {
        // Fall back to Next.js API route if direct connection fails
        response = await apiClient.post('/chat', {
          session_id: sessionId,
          message: content,
        });
        setIsConnected(true);
      }
      
      // Add bot response to chat
      const botMessage: Message = {
        id: uuidv4(),
        content: response.data.response,
        isBot: true,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      
      setMessages((prev) => [...prev, botMessage]);
    } catch (error) {
      console.error('Error sending message:', error);
      setIsConnected(false);  // Update connection status on error
      
      // Add error message
      const errorMessage: Message = {
        id: uuidv4(),
        content: "I'm sorry, I couldn't process your request. The backend appears to be disconnected. Please try again later.",
        isBot: true,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickAction = (text: string) => {
    // Set the draft message instead of sending it directly
    setDraftMessage(text);
  };

  return (
    <div className="w-full max-w-3xl relative">
      <div className="absolute inset-0 bg-gradient-to-br from-green-500/30 via-amber-500/30 to-blue-500/30 dark:from-green-500/20 dark:via-amber-500/10 dark:to-blue-500/20 blur-xl opacity-70 rounded-2xl glow-pulse"></div>
      <Card className="w-full relative shadow-lg h-[calc(100vh-180px)] flex flex-col overflow-hidden bg-white/20 dark:bg-gray-900/20 backdrop-blur-md border-2 border-white/30 dark:border-gray-700/30 rounded-2xl chat-container-glow">
        <CardHeader className="py-2 px-4 bg-white/15 dark:bg-gray-800/15">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center">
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
              <div>
                <h3 className="font-bold text-gray-800 dark:text-gray-100">NurseChat</h3>
                <div className="flex items-center gap-1">
                  <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></span>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{isConnected ? 'Connected' : 'Disconnected'}</p>
                </div>
              </div>
            </div>
            
            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-full hover:bg-white/30 dark:hover:bg-gray-700/30 transition-colors"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <svg className="w-5 h-5 text-yellow-400" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="2" />
                  <path d="M12 2V4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M12 20V22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M4.93 4.93L6.34 6.34" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M17.66 17.66L19.07 19.07" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M2 12H4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M20 12H22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M6.34 17.66L4.93 19.07" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M19.07 4.93L17.66 6.34" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              ) : (
                <svg className="w-5 h-5 text-gray-700 dark:text-gray-400" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>
          </div>
        </CardHeader>
        <CardContent className="px-4 py-2 overflow-y-auto flex-grow">
          <div className="flex flex-col gap-2">
            {messages.map((message) => (
              <ChatMessage
                key={message.id}
                message={message.content}
                isBot={message.isBot}
                timestamp={message.timestamp}
              />
            ))}
            <div ref={messagesEndRef} />
          </div>
        </CardContent>
        {showQuickActions && (
          <div className="flex gap-3 overflow-x-auto px-3 py-2 border-t border-white/10 dark:border-gray-700/10 scrollbar-thin scrollbar-thumb-gray-300 dark:scrollbar-thumb-gray-600 scrollbar-track-transparent pb-3">
            <QuickAction
              icon={
                <svg 
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-4 h-4"
                >
                  <path d="M21 10H3M21 6H3M21 14H3M21 18H3" />
                </svg>
              }
              text="In the hospital, give me the information about ..."
              onClick={() => handleQuickAction("In the hospital, give me the information about ")}
            />
            <QuickAction
              icon={
                <svg 
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-4 h-4"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              }
              text="Help me! I think I have ..."
              onClick={() => handleQuickAction("Help me! I think I have ")}
            />
            <QuickAction
              icon={
                <svg 
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-4 h-4"
                >
                  <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
              }
              text="What should I do if I ..."
              onClick={() => handleQuickAction("What should I do if I ")}
            />
          </div>
        )}
        <CardFooter className="p-2 border-t border-white/10 dark:border-gray-700/10">
          <ChatInput 
            onSendMessage={handleSendMessage} 
            isLoading={isLoading} 
            draftMessage={draftMessage}
          />
        </CardFooter>
      </Card>
      {isLoading && (
        <div className="absolute inset-0 z-10 bg-white/30 backdrop-blur-sm dark:bg-gray-900/30 flex items-center justify-center">
          <Loader size="medium" color="primary" />
        </div>
      )}
    </div>
  );
} 