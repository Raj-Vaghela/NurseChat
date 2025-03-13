import asyncio
from fastapi import APIRouter
from .process_nhs_factsheet_to_markdown import process_nhs_factsheet_to_markdown
from .process_medlineplus_factsheet_to_markdown import process_medline_factsheet_to_markdown
from .smartwork import process_medlineplus_to_markdown

scrape_router = APIRouter()

@scrape_router.post("/NHS")
async def nhs_to_markdown_endpoint():
    result = await asyncio.to_thread(process_nhs_factsheet_to_markdown)
    return result 

@scrape_router.post("/MedlinePlus")
async def medlineplus_to_markdown_endpoint():
    result = await asyncio.to_thread(process_medline_factsheet_to_markdown)
    return result 

@scrape_router.post("/smartypants")
async def nhs_to_markdown_endpoint():
    # result = await asyncio.to_thread(process_nhs_factsheet_to_markdown)
    # return result 
    result = process_medlineplus_to_markdown()
    print(result)
    return result