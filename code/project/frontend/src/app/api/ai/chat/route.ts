import { NextResponse } from 'next/server';
import axios from 'axios';

export async function POST(request: Request) {
  try {
    // Extract the request body
    const body = await request.json();
    
    // Log document content for debugging
    console.log("Chat API received document content:", 
      body.document_content ? `${body.document_content.substring(0, 200)}...` : "None");
    
    // Make a direct POST request to the backend
    // The body already contains the document_content field from ChatContainer
    const response = await axios.post('http://localhost:8000/ai/chat', body, {
      headers: {
        'Content-Type': 'application/json',
      },
      // Prevent credentials which trigger OPTIONS preflight requests
      withCredentials: false
    });
    
    // Return the response data with CORS headers
    return NextResponse.json(response.data, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      }
    });
  } catch (error: any) {
    console.error('Error forwarding request to backend:', error);
    
    // Return appropriate error message
    let status = 500;
    let message = 'Internal server error';
    
    if (error.response) {
      status = error.response.status;
      message = error.response.data?.detail || 'Error from backend service';
    } else if (error.request) {
      status = 503;
      message = 'Backend service unavailable';
    }
    
    // Return error with CORS headers
    return NextResponse.json({ error: message }, { 
      status,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      }
    });
  }
}

// Handle OPTIONS requests to prevent CORS errors
export async function OPTIONS(request: Request) {
  return NextResponse.json({}, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }
  });
} 