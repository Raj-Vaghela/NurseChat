import asyncio
from fastapi import APIRouter
from api.scrape_endpoints.process_nhs_factsheet_to_markdown import process_nhs_factsheet_to_markdown
from api.scrape_endpoints.smartwork import process_medlineplus_to_markdown

scrape_router = APIRouter()

@scrape_router.post("/nhs")
async def process_nhs_factsheet_to_markdown_endpoint():
    result = await asyncio.to_thread(process_nhs_factsheet_to_markdown)
    return result

@scrape_router.post("/smartypants")
async def medlineplus_to_markdown():
    result = await asyncio.to_thread(process_medlineplus_to_markdown)
    return result