"""
Rural GenAI Backend — FastAPI application entry-point.

Starts the server, initialises the database, and mounts all routers.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database.db import init_db
from routes import chat, voice, history


# ── Lifespan (startup / shutdown) ────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Run startup tasks before yielding, and cleanup after."""
    # Startup
    await init_db()
    _print_routes(app)
    yield
    # Shutdown (nothing to clean up for now)


# ── App Factory ──────────────────────────────────────────────────────────────

app = FastAPI(
    title="Rural GenAI Backend",
    description=(
        "Multilingual AI chatbot backend for rural Indian users. "
        "Supports Hindi, Gujarati, English, and Hinglish across "
        "agriculture, banking safety, and government welfare domains."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow all origins so any frontend can connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Routers ──────────────────────────────────────────────────────────────────

app.include_router(chat.router, prefix="/chat", tags=["Chat"])
app.include_router(voice.router, prefix="/voice", tags=["Voice"])
app.include_router(history.router, prefix="/history", tags=["History"])


# ── Health Check ─────────────────────────────────────────────────────────────

@app.get("/", tags=["Health"])
async def health_check():
    """Simple health-check endpoint."""
    return {
        "status": "running",
        "message": "Rural GenAI Backend is live 🌾",
    }


# ── Helpers ──────────────────────────────────────────────────────────────────

def _print_routes(application: FastAPI) -> None:
    """Print all registered routes at startup for quick reference."""
    print("\n🚀  Rural GenAI Backend is starting up!")
    print("=" * 52)
    for route in application.routes:
        methods = getattr(route, "methods", None)
        path = getattr(route, "path", None)
        if methods and path:
            for method in sorted(methods):
                print(f"   {method:7s}  {path}")
    print("=" * 52)
    print("📖  Swagger docs → http://localhost:8000/docs")
    print("📖  ReDoc        → http://localhost:8000/redoc\n")


# ── Direct Execution ─────────────────────────────────────────────────────────

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
