"""
Pydantic request / response schemas for the Rural GenAI Backend.
"""

from typing import Optional
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    """Incoming chat message from the user."""
    message: str = Field(..., min_length=1, description="User's message text")
    session_id: str = Field(..., min_length=1, description="Unique session identifier")
    language: Optional[str] = Field(
        default="auto",
        description="Language code (hi, gu, en, hinglish) or 'auto' for detection",
    )
    location: Optional[str] = Field(
        default=None,
        description="User's location for weather context (e.g. 'Valsad')",
    )
    whatsapp_mode: Optional[bool] = Field(
        default=False,
        description="Set true for WhatsApp flow to prefer faster, shorter responses.",
    )


class ChatResponse(BaseModel):
    """Response returned to the user after LLM processing."""
    reply: str
    language: str
    domain: str
    session_id: str


class VoiceResponse(BaseModel):
    """Result of speech-to-text transcription."""
    transcribed_text: str
    language: str


class TTSRequest(BaseModel):
    """Request body for text-to-speech generation."""
    text: str = Field(..., min_length=1, description="Text to convert to speech")
    language: str = Field(
        default="hi",
        description="Language code for speech synthesis (hi, gu, en, hinglish)",
    )
