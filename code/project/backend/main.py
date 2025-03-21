from fastapi import FastAPI
from api.scrape_endpoints.routes import scrape_router


version = "1.0.0"
app = FastAPI(
    title="rcv2",
    description="MMedical Screening Assistant - A Chatbot to Help Nurses",
    version=version
)

app.include_router(scrape_router, prefix=f"/get-factsheets")