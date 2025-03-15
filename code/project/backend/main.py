from fastapi import FastAPI
from api.scrape_endpoints.routes import scrape_router
# from api.scrape_endpoints.process_nhs_factsheet_to_markdown import process_nhs_factsheet_to_markdown  


#Extras-------------------------------------------
# from api.extras_notusing_old.scrape2 import scrape_conditions_second
# from api.extras_notusing_old.ScrapeMedFacts import scrape_conditions
# from api.extras_notusing_old.scrape3 import scrape3
# from api.extras_notusing_old.scrape4 import scrape4
# from api.extras_notusing_old.scrape5 import scrape5
# from api.extras_notusing_old.scrapeFinalGrok import scrapeFinalGrok
# from api.extras_notusing_old.scrape2md import scrape2md
# from api.extras_notusing_old.scrape2mdByClaude import scrape2mdByClaude
# from api.extras_notusing_old.abc import abc
# from api.extras_notusing_old.xyz import xyz
# from api.extras_notusing_old.xyz2 import xyz2
#-------------------------------------------------



# Initialize FastAPI app

version = "1.0.0"
app = FastAPI(
    title="rcv2",
    description="MMedical Screening Assistant - A Chatbot to Help Nurses",
    version=version
)

#Extras-------------------------------------------    
# @app.post("/scrap2/")
# async def scrape_endpoint2():
#     return await scrape_conditions_second()

# @app.get("/scrape3/")
# async def scrape_endpoint3():
#     return await scrape3()

# @app.get("/scrape4/")
# async def scrape_endpoint4():
#     return scrape4()

# @app.get("/scrape5/")
# async def scrape_endpoint4():
#     return scrape5()

# @app.post("/scrape_conditions/")
# async def ScrapeNSave():
#     return await scrape_conditions()

# @app.get("/scrape6/")
# async def scrape_endpoint5():
#     return scrapeFinalGrok()

# @app.get("/scrape2md")
# async def scrape2md_endpoint():
#     return scrape2md()

# @app.get("/scrape2mdByClaude")
# async def scrape2mdByClaude_endpoint():
#     return scrape2mdByClaude()

# @app.get("/abc")
# async def abc_endpoint():
#     return abc()

# @app.get("/xyz")
# async def xyz_endpoint():
#     return xyz()

# @app.get("/xyz2")
# async def xyz_endpoint():
#     return xyz2()

#-------------------------------------------------

# @app.post("/factsheets-nhs")
# async def process_nhs_factsheet_to_markdown_endpoint():
#     result = await asyncio.to_thread(process_nhs_factsheet_to_markdown)
#     return result 
#-------------------------------------------------


app.include_router(scrape_router, prefix=f"/get-factsheets")