# GenAI

## Requirements
Backend dependencies are in rural-genai-backend/requirements.txt
Frontend dependencies are in rural-genai-frontend/package.json

## ⚠️ Security Note
Never commit .env files. Copy .env.example to .env and fill in your keys.
Your .env file should NEVER be pushed to GitHub.

## Voice Setup (ffmpeg)
Install ffmpeg before using voice transcription:
- Windows: winget install ffmpeg
- Mac: brew install ffmpeg
- Linux: sudo apt install ffmpeg

## Cleanup Note
MongoDB is used for chat history. Delete stale rural-genai-backend/chat_history.db if present.