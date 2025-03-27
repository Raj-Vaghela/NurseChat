import asyncio
from fastapi import APIRouter
# from .chat import chat_endpoint, ChatRequest, ChatResponse
from .chat import NurseAssistantService, ChatRequest, ChatResponse
chat_router = APIRouter()

# @chat_router.post("/chat", response_model=ChatResponse)
# async def chat(request: ChatRequest):
#     return await chat_endpoint(request)

chat_service = NurseAssistantService()

@chat_router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    return await chat_service.chat(request)



















# async def scrape_health_content():
    
    # start_time = time.time()
    
    # # Run both scraping functions in parallel
    # nhs_task = asyncio.create_task(asyncio.to_thread(process_nhs_factsheet_to_markdown))
    # medlineplus_task = asyncio.create_task(asyncio.to_thread(process_medlineplus_to_markdown))
    
    # # Wait for both tasks to complete
    # nhs_result, medlineplus_result = await asyncio.gather(nhs_task, medlineplus_task)
    
    # elapsed_time = round(time.time() - start_time, 2)
    
    # return {
    #     "nhs_content": nhs_result,
    #     "medlineplus_content": medlineplus_result,
    #     "execution_time_seconds": elapsed_time
    # }