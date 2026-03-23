from dotenv import load_dotenv
load_dotenv(override=True)

import os
_key = os.getenv("NVIDIA_API_KEY", "")
_gemini_key = os.getenv("GEMINI_API_KEY", "")
print(f"\n{'='*60}")
print(f"🚀 Gramin Sahayak Backend Starting...")
print(f"🔑 NVIDIA_API_KEY: {'✅ ' + _key[:10] + '...' if _key else '❌ NOT FOUND'}")
print(f"🔑 GEMINI_API_KEY: {'✅ ' + _gemini_key[:10] + '...' if _gemini_key else '⚠️ Not set (using current configured model)'}")
print(f"🍃 MongoDB: {os.getenv('DATABASE_URL', 'mongodb://localhost:27017/')}")
print(f"🌤️  Weather: {'✅ Set' if os.getenv('OPENWEATHER_API_KEY') else '⚠️ Not set'}")
print(f"{'='*60}\n")

"""
Rural GenAI Backend — FastAPI application entry-point.

Starts the server, initialises the database, and mounts all routers.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database.db import init_db, close_db
from routes import chat, voice, history
from routes.image import router as image_router
from routes.prices import router as prices_router
from whatsapp import session as whatsapp_session
from whatsapp.webhook import router as whatsapp_router


# ── App Factory ──────────────────────────────────────────────────────────────

app = FastAPI(
    title="Rural GenAI Backend",
    description=(
        "Multilingual AI chatbot backend for rural Indian users. "
        "Supports Hindi, Gujarati, English, and Hinglish across "
        "agriculture, banking safety, and government welfare domains."
    ),
    version="1.0.0",
)


@app.on_event("startup")
async def startup():
    await init_db()
    await whatsapp_session.ensure_session_store_ready()
    print("✅ WhatsApp webhook ready at /whatsapp/webhook")


@app.on_event("shutdown")
async def shutdown():
    await close_db()

# CORS — allow all origins so any frontend can connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)


# ── Routers ──────────────────────────────────────────────────────────────────

app.include_router(chat.router, prefix="/chat", tags=["Chat"])
app.include_router(voice.router, prefix="/voice", tags=["Voice"])
app.include_router(history.router, prefix="/history", tags=["History"])
app.include_router(image_router, prefix="/image", tags=["Image Analysis"])
app.include_router(prices_router, prefix="/prices", tags=["Crop Prices"])
app.include_router(whatsapp_router, prefix="/whatsapp", tags=["WhatsApp"])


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
    print("\n🚀 Rural GenAI Backend running — NVIDIA Chat API")
    print("=" * 52)
    for route in application.routes:
        methods = getattr(route, "methods", None)
        path = getattr(route, "path", None)
        if methods and path:
            for method in sorted(methods):
                print(f"   {method:7s}  {path}")
    print("=" * 52)
    print("📖  Swagger docs → http://localhost:8080/docs")
    print("📖  ReDoc        → http://localhost:8080/redoc\n")


# ── Direct Execution ─────────────────────────────────────────────────────────

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8080, reload=True)
