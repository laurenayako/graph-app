from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import init_db
from routers import files, folders, conversations, graphs

app = FastAPI(title="GraphApp")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    init_db()


app.include_router(files.router)
app.include_router(folders.router)
app.include_router(conversations.router)
app.include_router(graphs.router)


@app.get("/health")
def health():
    return {"status": "ok"}
