<<<<<<< HEAD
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
=======
# GenAI (Rural GenAI Chatbot with WhatsApp Integration)

## Project Overview

Rural GenAI is a multilingual chat assistant targeting rural Indian users, providing advice on:
- Agriculture
- Banking safety
- Government schemes
- Weather

The backend is in Python FastAPI and the frontend is React + TypeScript.

## Existing Features

- /chat endpoint with language & domain classification
- Session history in MongoDB
- Speech transcription and TTS support
- Voice and text chat UI

## WhatsApp Integration Setup

1. Obtain WhatsApp API credentials
   - Visit Facebook Developers, create app + WhatsApp product
   - Get `WHATSAPP_TOKEN` and `PHONE_NUMBER_ID`
   - Set verify token to `rural_genai_secret_2026` (or custom)

2. Update environment variables in `rural-genai-backend/.env`:
   - `WHATSAPP_TOKEN=...`
   - `PHONE_NUMBER_ID=...`
   - `WHATSAPP_VERIFY_TOKEN=rural_genai_secret_2026`
   - `KIMI_API_KEY=...`
   - `OPENWEATHER_API_KEY=...` (optional)

3. Install backend packages
   ```bash
   cd rural-genai-backend
   pip install -r requirements.txt
   ```

4. Run MongoDB and backend
   ```bash
   mongod --dbpath /path/to/data
   python main.py
   ```

5. Expose with ngrok or deploy
   ```bash
   ngrok http 8080
   ```

6. Configure webhook on WhatsApp app dashboard:
   - URL: `https://<ngrok-id>.ngrok.io/whatsapp/webhook`
   - Verify token: `rural_genai_secret_2026`
   - Subscribe to messages

7. Test on WhatsApp by sending messages to linked number.

## Local frontend start

```bash
cd rural-genai-frontend
npm install
npm start
```

### Common issues

- `npm run dev` may fail if script missing: run `npm start` or add script in package.json.
- Chat boots at `http://localhost:3000`, backend at `http://localhost:8080`.

## WhatsApp-specific routes

- `GET /whatsapp/webhook` (verification)
- `POST /whatsapp/webhook` (incoming messages)

## WhatsApp simulator

Open `rural-genai-backend/whatsapp/demo.html` to preview conversation flow.
>>>>>>> 388a9e6acdf08c209660a6137fca7d0312046125
