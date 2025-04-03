from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api.scrape_endpoints.routes import scrape_router
from api.chat_endpoints.routes import chat_router
from api.admin_endpoints.routes import admin_router

# from api.chat_endpoints.chat import cache_document
# from contextlib import asynccontextmanager

# @asynccontextmanager
# async def lifespan(app: FastAPI):
#     # Startup: Cache the document
#     try:
#         cache_document()
#     except Exception as e:
#         print(f"Failed to cache document at startup: {e}")
#     print("Document cached at startup.")
    
#     yield  # Application runs here      
    
#     # Shutdown: Optional cleanup (e.g., clear memory, close connections)
#     print("Application shutting down.")

version = "1.0.0"
app = FastAPI(
    title="rcv2",
    description="Medical Screening Assistant - A Chatbot to Help Nurses",
    version=version
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)

app.include_router(scrape_router, prefix=f"/get-factsheets")
app.include_router(chat_router, prefix=f"/ai")
app.include_router(admin_router, prefix=f"/admin")

