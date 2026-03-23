# WhatsApp Cloud API Integration - Complete Guide Summary

## Quick Overview

Your Rural GenAI chatbot is now fully integrated with WhatsApp Cloud API! Here's what has been set up:

### Architecture
```
WhatsApp User
    ↓
WhatsApp API (endpoints.cloudapiofficially.com)
    ↓
Your Backend Webhook (POST /whatsapp/webhook)
    ↓
Message Handler (parse & route)
    ↓
State Machine (new → language → active)
    ↓
AI Model (NVIDIA/Kimi)
    ↓
Response Generation
    ↓
Sender (send_text, send_buttons, send_list, send_audio)
    ↓
WhatsApp API
    ↓
WhatsApp User
```

---

## 5-Minute Quick Start

### 1. **Set Up .env File**
```bash
# Copy your credentials from Meta Dashboard
WHATSAPP_TOKEN=EAAX...your_token...
PHONE_NUMBER_ID=976378462232992
WHATSAPP_VERIFY_TOKEN=rural_genai_secret_2026
```

### 2. **Start Services**
```bash
# Terminal 1: MongoDB
net start MongoDB

# Terminal 2: Backend
cd rural-genai-backend
python main.py

# Terminal 3: ngrok (for local testing)
ngrok http 8000
```

### 3. **Update Meta Dashboard**
- Go to [Meta App Dashboard](https://developers.facebook.com)
- WhatsApp → Configuration → Webhook URL
- Set to: `https://your-ngrok-url.ngrok.io/whatsapp/webhook`
- Set Verify Token: `rural_genai_secret_2026`

### 4. **Test Health Check**
```bash
curl http://localhost:8000/whatsapp/send/health
```

If you see `"status": "ok"` → **You're ready!**

---

## File Structure

```
rural-genai-backend/whatsapp/
├── webhook.py          # FastAPI endpoints (GET/POST webhook, /send, /health)
├── handler.py          # Message parsing & routing logic
├── flows.py            # User onboarding & AI integration
├── sender.py           # WhatsApp API calls (text, buttons, list, audio)
├── session.py          # User state management (MongoDB)
├── templates.py        # Message templates (hi/gu/en)
├── voice.py            # Audio transcription
└── demo.html           # Demo page
```

---

## Key Features Implemented

### ✅ Message Types Supported
- **Text Messages** - Simple text replies
- **Audio Messages** - Voice transcription + reply
- **Interactive Buttons** - Language/category selection
- **List Selection** - Multi-section menus
- **Media** - Audio/image sending

### ✅ User States
1. **new** - First-time user → show welcome
2. **awaiting_district** - Collect location
3. **awaiting_language** - Collect language preference
4. **active** - Can chat with AI

### ✅ Commands (when in "active" state)
- `menu` - Show main menu
- `help` / `madad` - Show help
- `language` / `bhasha` - Change language
- `clear` - Clear chat history

### ✅ AI Integration
- Direct integration with `/chat` endpoint
- Domain detection (agriculture/banking/government)
- Language-aware responses (Hindi/Gujarati/English)
- Weather context for location
- Voice response for long answers
- Message persistence

---

## Testing Scenarios

### Scenario 1: New User Onboarding
```bash
# User sends: "नमस्ते"
# Bot: Shows welcome + asks for district
# User sends: "Surat"
# Bot: Shows language buttons
# User: Taps "हिंदी"
# Bot: Shows main menu + registration complete
```

### Scenario 2: Asking for Advice
```bash
# User: "कृषि की सलाह दो"
# Backend: Sends to AI with context (language=hi, location=Surat)
# AI: Generates Hindi farming advice
# Bot: Sends text reply + audio (if >300 chars)
```

### Scenario 3: Button Selection
```bash
# User: Taps "🌾 Agriculture" button
# Bot: Processes as domain context
# Sends to AI with domain="agriculture"
# Returns relevant advice
```

---

## Common Configurations

### Test Users (Development)
```bash
# Add in Meta Dashboard: App Roles → Test Users
# Each test user needs a test phone number
# Test tokens expire after ~24 hours
```

### Production Users (Real Sender)
```bash
# Once app is live, real users can send messages
# Use System User token (doesn't expire)
# Ensure number is added to WhatsApp Business Account
```

### Rate Limits
```
- Max 80 messages/second per account
- Max 1000 messages/hour per conversation
- Messages older than 24hrs can't be replied to
```

---

## Monitoring & Debugging

### View Logs
```bash
# Terminal where backend is running shows all activity:
# 📨 Received text from 919876543210
# 💬 Text: 'कृषि सलाह दो'
# 🔄 User state: active
# 🤖 Processing AI request
# ✅ Reply sent
```

### Check Database
```bash
# MongoDB Compass or mongo shell
db.whatsapp_sessions.find()
db.chat_messages.find()
```

### Verify Webhook
```bash
# Test if webhook is callable
curl "http://localhost:8000/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=rural_genai_secret_2026&hub.challenge=test123"

# Should return: test123
```

---

## Advanced Configuration

### Custom Greeting Messages
Edit `templates.py`:
```python
TEMPLATES = {
    "welcome": {
        "hi": "Your custom greeting in Hindi",
        "gu": "Your custom greeting in Gujarati",
        "en": "Your custom greeting in English"
    }
}
```

### Add New Domains
Edit `services/domain_service.py`:
```python
def detect_domain(message: str) -> str:
    if "livestock" in message.lower():
        return "livestock"
    # ...
```

### Custom AI System Prompt
Edit `services/domain_service.py`:
```python
def get_domain_system_prompt(domain: str, language: str):
    prompts = {
        "agriculture": "You are a farming expert...",
        "banking": "You are a banking security expert...",
    }
```

---

## Troubleshooting

### Token Issues
```bash
# Check if token is set
echo $WHATSAPP_TOKEN

# Check if token is expired
curl "https://graph.facebook.com/v18.0/me?access_token=$WHATSAPP_TOKEN"
# Error? → Get new system user token from Meta Dashboard

# Verify phone number ID
curl "https://graph.facebook.com/v18.0/$PHONE_NUMBER_ID?access_token=$WHATSAPP_TOKEN"
```

### Webhook Not Receiving
```bash
# 1. Check ngrok is running
# 2. Check URL in Meta Dashboard matches ngrok URL
# 3. Test webhook manually:
curl -X POST http://localhost:8000/whatsapp/webhook \
  -H "Content-Type: application/json" \
  -d '{"entry":[{"changes":[{"value":{"messages":[{"from":"919876543210","type":"text","text":{"body":"test"}}]}}]}]}'
```

### Messages Not Sending
```bash
# Check phone number format
# Must include country code: 919876543210 ✅
# Without: 9876543210 ❌

# Check if number is test user
# If error 403, number isn't authorized

# See full error
curl http://localhost:8000/whatsapp/send/health
```

### AI Not Responding
```bash
# Backend health check
curl http://localhost:8080/chat -X POST \
  -H "Content-Type: application/json" \
  -d '{"message": "test", "session_id": "test", "language": "en"}'

# Check NVIDIA API key
echo $NVIDIA_API_KEY | head -c 30

# Check backend logs for LLM errors
# Look for messages about token or model access
```

---

## Production Deployment

### Before Going Live

**Infrastructure:**
- [ ] Backend deployed to production server (not localhost)
- [ ] HTTPS certificate for domain
- [ ] MongoDB on production server
- [ ] Proper logging configured

**Configuration:**
- [ ] System user token (not temporary)
- [ ] Phone number verified with Meta
- [ ] Webhook URL pointing to production
- [ ] Error messages are helpful but not exposing internals

**Testing:**
- [ ] Test all message types (text, audio, buttons, list)
- [ ] Test all commands (menu, help, clear, language)
- [ ] Test error cases (timeout, invalid input, etc.)
- [ ] Load test with 100+ concurrent users

**Monitoring:**
- [ ] Log all messages with IDs
- [ ] Track delivery status
- [ ] Alert on errors
- [ ] Monitor response times

---

## Next Steps

1. **Customize templates** → Edit `templates.py` for your use case
2. **Add domain expertise** → Update system prompts in `domain_service.py`
3. **Add analytics** → Track user interactions in MongoDB
4. **Multi-language support** → Add translations to templates
5. **Admin dashboard** → Create UI for managing templates/users
6. **API analytics** → Track response times, error rates
7. **A/B testing** → Test different message wordings

---

## Support & Further Reading

### Documentation Links
- [WhatsApp Cloud API Docs](https://developers.facebook.com/docs/whatsapp/cloud-api)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [MongoDB Motor (Async Driver)](https://motor.readthedocs.io/)

### Important Files to Review
- [WHATSAPP_SETUP_GUIDE.md](./WHATSAPP_SETUP_GUIDE.md) - Detailed setup with Meta dashboard steps
- [WHATSAPP_TESTING_GUIDE.md](./WHATSAPP_TESTING_GUIDE.md) - Complete testing procedures
- [WHATSAPP_API_REFERENCE.md](./WHATSAPP_API_REFERENCE.md) - Code examples for each API call

### Key Endpoints Summary
```
GET  /whatsapp/webhook                    - Webhook verification
POST /whatsapp/webhook                    - Receive messages
POST /whatsapp/send                       - Send manual message
GET  /whatsapp/send/health                - Check integration health
```

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        WHATSAPP USER                            │
│                    WhatsApp Application                         │
└──────────────────────────┬──────────────────────────────────────┘
                           │
        ┌──────────────────┴──────────────────┐
        │                                     │
┌───────▼──────────────────────────┐    ┌────▼──────────────────┐
│    WHATSAPP CLOUD API SERVER     │    │  WHATSAPP TEMPLATE   │
│  (graph.facebook.com/v18.0)      │    │  (manages flows)     │
│                                  │    │                      │
│ • Send messages                  │    │ • Button templates   │
│ • Receive webhooks               │    │ • List templates     │
│ • Upload/download media          │    │ • Message templates  │
│ • Get account info               │    │                      │
└───────┬──────────────────────────┘    └────────────────────┘
        │
        │ (HTTPS)
        │ POST /whatsapp/webhook
        │ Authorization: Bearer TOKEN
        │
┌───────▼──────────────────────────────────────────────────────────┐
│               YOUR BACKEND (FastAPI)                             │
│                                                                  │
│  ┌─────────────────┐      ┌──────────────────────────────────┐ │
│  │ webhook.py      │      │ handler.py (Message routing)     │ │
│  │ • GET /webhook  │──────│ • Parse type (text/audio/etc)    │ │
│  │ • POST /webhook │      │ • Extract user phone             │ │
│  │ • POST /send    │      │ • Route to appropriate handler   │ │
│  │ • GET /health   │      └────────┬─────────────────────────┘ │
│  └─────────────────┘               │                           │
│                           ┌────────▼────────────┐              │
│                           │ flows.py (State ops)│              │
│                           │ • onboarding        │              │
│                           │ • language select   │              │
│                           │ • process_active    │              │
│                           │ • send to AI        │              │
│                           └────────┬────────────┘              │
│                           ┌────────▼────────────┐              │
│                           │ sender.py (API calls)              │
│                           │ • send_text()       │              │
│                           │ • send_buttons()    │              │
│                           │ • send_list()       │              │
│                           │ • send_audio()      │              │
│                           └────────┬────────────┘              │
│                                    │                           │
│  ┌─────────────────────────────────┼──────────────────────┐   │
│  │ session.py (State mongoDB)      │ templates.py (Messages)  │
│  │ • get_session()                 │ • Multi-language text    │
│  │ • set_chat_state()              │ • Error templates        │
│  │ • update_session()              │                          │
│  └─────────────────────────────────┼──────────────────────┘   │
│                                    │                          │
│                           ┌────────▼────────────┐             │
│                           │ kimi_service.py     │             │
│                           │ (AI/LLM)            │             │
│                           │ • ask_kimi()        │             │
│                           │ • language aware    │             │
│                           │ • domain context    │             │
│                           │ • weather lookup    │             │
│                           └────────┬────────────┘             │
│                                    │                          │
│                           ┌────────▼────────────┐             │
│                           │ NVIDIA API          │             │
│                           │ (Nemotron 120B)     │             │
│                           └─────────────────────┘             │
│                                    │                          │
│                           ┌────────▼────────────┐             │
│                           │ MongoDB             │             │
│                           │ • Sessions          │             │
│                           │ • Chat history      │             │
│                           │ • User preferences  │             │
│                           └─────────────────────┘             │
└──────────────────────────────────────────────────────────────┘
        │
        │ (HTTPS)
        │ Message response
        │
┌───────▼──────────────────────────────────────────────────────────┐
│              WhatsApp Cloud API Server                           │
└───────┬──────────────────────────────────────────────────────────┘
        │
        │ (Push notification)
        │
┌───────▼──────────────────────────────────────────────────────────┐
│                      WhatsApp User                               │
│              (Receives message in chat)                          │
└──────────────────────────────────────────────────────────────────┘
```

---

## Success Indicators

### When Everything Works:
✅ Webhook verification succeeds  
✅ Messages received in backend logs  
✅ User session created in MongoDB  
✅ Messages routed to correct state handler  
✅ AI responds with context-aware answers  
✅ Responses delivered to WhatsApp  
✅ User receives message + audio (if long)  
✅ Follow-up messages continue conversation  

### Verify with:
```bash
# Check backend logs (all endpoints logged)
# Check MongoDB (sessions tracking user state)
# Check WhatsApp (messages arriving)
# Send test commands (menu, help, clear)
# Test AI responses (ask different questions)
```

---

## Congratulations! 🎉

Your WhatsApp chatbot is now fully integrated with:
- ✅ Message receiving and parsing
- ✅ User state management
- ✅ Multi-language support (Hindi/Gujarati/English)
- ✅ AI-powered responses (NVIDIA/Kimi)
- ✅ Voice transcription
- ✅ Interactive buttons and lists
- ✅ Session persistence
- ✅ Production-ready error handling

**Next: Deploy to production and watch your chatbot help rural users!**

