from fastapi import APIRouter, Depends, HTTPException, Request, Header
from pydantic import BaseModel
from typing import Dict, Optional, List
import os
from supabase import create_client
from dotenv import load_dotenv
import jwt
import logging

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("admin_endpoints")

# Load environment variables
load_dotenv()
supabase_url = os.getenv("SUPABASE_URL")
supabase_key = os.getenv("SUPABASE_API_KEY")
jwt_secret = os.getenv("JWT_SECRET")

# Initialize Supabase client
supabase = create_client(supabase_url, supabase_key)

admin_router = APIRouter()

class AdminResponse(BaseModel):
    message: str
    status: str = "success"

class UserData(BaseModel):
    user_id: str
    email: str
    metadata: Optional[Dict] = None

class ErrorResponse(BaseModel):
    message: str
    status: str = "error"

# Helper function to verify admin status
async def verify_admin(authorization: Optional[str] = Header(None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Invalid authorization header")
    
    token = authorization.split(" ")[1]
    
    try:
        # Verify the JWT token
        user_data = supabase.auth.get_user(token)
        
        logger.info(f"User data: {user_data}")
        
        if not user_data.user:
            raise HTTPException(status_code=401, detail="Invalid token - no user found")
        
        # Check if user has admin role in metadata (check multiple locations)
        user_metadata = user_data.user.user_metadata
        app_metadata = getattr(user_data.user, 'app_metadata', None)
        raw_user_metadata = getattr(user_data.user, 'raw_user_meta_data', None)
        
        logger.info(f"User metadata: {user_metadata}")
        logger.info(f"App metadata: {app_metadata}")
        logger.info(f"Raw user metadata: {raw_user_metadata}")
        
        is_admin = (
            (user_metadata and user_metadata.get("isAdmin")) or
            (app_metadata and app_metadata.get("isAdmin")) or
            (raw_user_metadata and raw_user_metadata.get("isAdmin"))
        )
        
        if not is_admin:
            raise HTTPException(status_code=403, detail="Access denied: User is not an admin")
        
        return user_data.user
    except Exception as e:
        logger.error(f"Error verifying admin status: {str(e)}")
        raise HTTPException(status_code=401, detail=f"Invalid token: {str(e)}")

@admin_router.get("/dashboard", response_model=AdminResponse)
async def admin_dashboard(user = Depends(verify_admin)):
    """
    Admin dashboard endpoint that checks if the user has admin privileges.
    """
    return AdminResponse(message=f"Welcome to the admin dashboard, {user.email}!")

@admin_router.get("/users", response_model=List[UserData])
async def get_users(user = Depends(verify_admin)):
    """
    Get all users from the database. Only accessible by admins.
    """
    try:
        response = supabase.table("users").select("*").execute()
        users = [
            UserData(
                user_id=user["id"], 
                email=user["email"], 
                metadata=user.get("metadata")
            ) 
            for user in response.data
        ]
        return users
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch users: {str(e)}")

@admin_router.post("/update-admin-status")
async def update_admin_status(user_id: str, is_admin: bool, user = Depends(verify_admin)):
    """
    Update the admin status of a user. Only accessible by existing admins.
    """
    try:
        # Update user metadata in Supabase
        response = supabase.auth.admin.update_user_by_id(
            user_id,
            {"user_metadata": {"isAdmin": is_admin}}
        )
        
        return AdminResponse(
            message=f"Updated admin status for user {user_id} to {is_admin}"
        )
    except Exception as e:
        raise HTTPException(
            status_code=500, 
            detail=f"Failed to update admin status: {str(e)}"
        )
