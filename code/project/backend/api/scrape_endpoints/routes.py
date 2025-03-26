import asyncio
from fastapi import APIRouter
from .vector_creation import vectorMain
from .process_nhs_factsheet_to_markdown import process_nhs_factsheet_to_markdown
from .test_retrieval import test_retrieval
from .test2 import test_retrieval_pure_rag


scrape_router = APIRouter()

@scrape_router.post("/get-health-content")
async def scrape_health_content():  
    result = await asyncio.to_thread(process_nhs_factsheet_to_markdown)
    return result   

@scrape_router.post("/vector-creation")
async def createVectorStore():  
    result = await asyncio.to_thread(vectorMain)
    return result

@scrape_router.post("/test-retrieval")
def test_retrieval_endpoint():  
    return test_retrieval()


@scrape_router.post("/test-retrieval-nofilters")
def test_2_endpoint():  
    return test_retrieval_pure_rag()



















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