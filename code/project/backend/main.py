
from fastapi import FastAPI
from api.scrape_endpoints.ScrapeMedFacts import scrape_conditions
from api.scrape_endpoints.scrape2 import scrape_conditions_second
from api.scrape_endpoints.scrape3 import scrape3
from api.scrape_endpoints.scrape4 import scrape4
from api.scrape_endpoints.scrape5 import scrape5
from api.scrape_endpoints.scrapeFinalGrok import scrapeFinalGrok

# Initialize FastAPI app
app = FastAPI()

@app.post("/scrape_conditions/")
async def ScrapeNSave():
    return await scrape_conditions()
    
@app.post("/scrap2/")
async def scrape_endpoint2():
    return await scrape_conditions_second()


@app.get("/scrape3/")
async def scrape_endpoint3():
    return await scrape3()

@app.get("/scrape4/")
async def scrape_endpoint4():
    return scrape4()

@app.get("/scrape5/")
async def scrape_endpoint4():
    return scrape5()

@app.get("/scrape6/")
async def scrape_endpoint5():
    return scrapeFinalGrok()