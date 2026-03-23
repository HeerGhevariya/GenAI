# WhatsApp Integration - Quick Reference Cheat Sheet

## Environment Variables

```bash
# Add to .env file:
WHATSAPP_TOKEN=EAAM...your_token...
PHONE_NUMBER_ID=976378462232992
WHATSAPP_VERIFY_TOKEN=rural_genai_secret_2026
```

---

## API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/whatsapp/webhook` | Webhook verification (Meta setup) |
| POST | `/whatsapp/webhook` | Receive user messages |
| POST | `/whatsapp/send` | Send message manually |
| GET | `/whatsapp/send/health` | Check integration health |

---

## Essential Commands

### Start Backend
```bash
cd rural-genai-backend
python main.py
```

### Test Webhook
```bash
# Verification
curl "http://localhost:8000/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=rural_genai_secret_2026&hub.challenge=test123"

# Health check
curl http://localhost:8000/whatsapp/send/health

# Send message
curl -X POST http://localhost:8000/whatsapp/send \
  -H "Content-Type: application/json" \
  -d '{"to": "919876543210", "text": "Hi"}'
```

### Webhook Simulation
```bash
curl -X POST http://localhost:8000/whatsapp/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "entry": [{
      "changes": [{
        "value": {
          "messages": [{
            "from": "919876543210",
            "type": "text",
            "text": {"body": "Hello"}
          }]
        }
      }]
    }]
  }'
```

---

## Phone Number Format

| Valid | Invalid | Why |
|-------|---------|-----|
| 919876543210 | 9876543210 | Must include country code (91 for India) |
| 442071838750 | 2071838750 | Must include country code (44 for UK) |
| 12125551234 | 2125551234 | Must include country code (1 for USA) |

---

## User State Machine Reference

```
new
  → onboarding_welcome()
  → ask for district
  
awaiting_district
  → process_district(user_phone, district)
  → ask for language
  
awaiting_language
  → process_language_choice(user_phone, language_code)
  → show main menu
  
active (READY FOR CHAT)
  → process_active_message()
  → check for commands (menu/help/clear)
  → else: route to AI
```

---

## Key Files & Their Purpose

| File | Purpose | Status |
|------|---------|--------|
| webhook.py | API endpoints | ✅ Enhanced |
| handler.py | Parse & route messages | ✅ Enhanced |
| flows.py | User flows & AI integration | ✅ Enhanced |
| sender.py | Send to WhatsApp API | Already good |
| session.py | MongoDB state tracking | Already good |
| templates.py | Multi-language messages | Already good |
| voice.py | Audio transcription | Already good |

---

## Common Issues & Quick Fix

| Issue | Quick Fix |
|-------|-----------|
| Token 401 | Run: `curl "https://graph.facebook.com/v18.0/me?access_token=$WHATSAPP_TOKEN"` |
| Not receiving messages | Check ngrok URL in Meta Dashboard matches |
| Webhook verification fails | Verify `WHATSAPP_VERIFY_TOKEN` matches |
| Messages not sent | Check phone format: `919876543210` ✅ |
| AI not responding | Verify `NVIDIA_API_KEY` is set |
| State not saved | Check MongoDB running: `net start MongoDB` |

---

## Testing Checklist

```
☐ Start MongoDB: net start MongoDB
☐ Start backend: python main.py
☐ Start ngrok: ngrok http 8000
☐ Update Meta Dashboard with ngrok URL
☐ Test webhook: GET /webhook?...
☐ Test health: GET /health
☐ Send test message: POST /send
☐ Simulate incoming: POST /webhook
☐ Check MongoDB: db.whatsapp_sessions.find()
☐ View backend logs: Look for ✅ and 📨 indicators
```

---

## Webhook Payload Structures

### Text Message
```json
{
  "entry": [{
    "changes": [{
      "value": {
        "messages": [{
          "from": "919876543210",
          "type": "text",
          "text": {"body": "User message"}
        }]
      }
    }]
  }]
}
```

### Button Selection
```json
{
  "entry": [{
    "changes": [{
      "value": {
        "messages": [{
          "from": "919876543210",
          "type": "interactive",
          "interactive": {
            "type": "button_reply",
            "button_reply": {
              "id": "lang_hi",
              "title": "हिंदी"
            }
          }
        }]
      }
    }]
  }]
}
```

### Audio Message
```json
{
  "entry": [{
    "changes": [{
      "value": {
        "messages": [{
          "from": "919876543210",
          "type": "audio",
          "audio": {
            "id": "media_id_12345",
            "mime_type": "audio/ogg"
          }
        }]
      }
    }]
  }]
}
```

---

## Response Codes

| Code | Meaning | Action |
|------|---------|--------|
| 200 | OK | Success |
| 400 | Bad Request | Check format/phone number |
| 401 | Unauthorized | Token expired - get new one |
| 403 | Forbidden | Number not in test users |
| 429 | Rate Limited | Wait before retrying |
| 500 | Server Error | Refresh/restart token |

---

## Configuration Quick Reference

### For Development
```env
# Use temporary token (expires 24hrs)
# Add number to test users
# Use ngrok for HTTPS
# Keep MongoDB local
```

### For Production
```env
# Use system user token (long-lived)
# Deploy to production server
# Use real domain HTTPS
# Use production MongoDB
```

---

## Message Limits

```
Max 80 messages/second per account
Max 1000 messages/hour per conversation
Messages expire after 24 hours (can't reply after)
Max 4KB per message
Max 5GB per media file
```

---

## Useful MongoDB Queries

```javascript
// Check sessions
db.whatsapp_sessions.find()

// Find specific user
db.whatsapp_sessions.findOne({"user_phone": "919876543210"})

// Update user state
db.whatsapp_sessions.updateOne(
  {"user_phone": "919876543210"},
  {"$set": {"chat_state": "active"}}
)

// Delete old sessions (>30 days)
db.whatsapp_sessions.deleteMany({
  "last_seen": {"$lt": new Date(Date.now() - 30*24*60*60*1000)}
})

// Count active users
db.whatsapp_sessions.countDocuments({"chat_state": "active"})

// List all districts
db.whatsapp_sessions.distinct("district")

// Get languages distribution
db.whatsapp_sessions.aggregate([
  {$group: {_id: "$language", count: {$sum: 1}}}
])
```

---

## Status Indicators in Logs

| Indicator | Meaning |
|-----------|---------|
| 📨 | Message received |
| 💬 | Text message |
| 🎤 | Audio message |
| 🔘 | Button selection |
| 🤖 | AI request |
| ✅ | Success |
| ⚠️ | Warning |
| ❌ | Error |
| 🔄 | State change |
| 📍 | Location/district |
| 🌐 | Language |
| 🏥 | Health check |

---

## Performance Targets

```
Webhook processing    < 100ms
Message routing       < 50ms
DB query             < 200ms
AI response          10-15 seconds
Total response       < 30 seconds (WhatsApp timeout)
```

---

## Multi-Language Templates

Language codes:
- `hi` = Hindi
- `gu` = Gujarati
- `en` = English
- Others auto-detect

To add custom templates:
```python
# Edit whatsapp/templates.py
TEMPLATES = {
    "welcome": {
        "hi": "नमस्ते!",
        "gu": "નમસ્તે!",
        "en": "Hello!"
    }
}

# Use in code:
text = templates.get_template("welcome", language)
```

---

## Common Commands

```
User can type:
- menu / मेनू           → Show main menu
- help / मदद            → Show help
- language / भाषा      → Change language
- clear / क्लियर        → Clear history
```

---

## Debugging Commands

```bash
# Check token is valid
curl "https://graph.facebook.com/v18.0/me?access_token=$WHATSAPP_TOKEN"

# Test chat endpoint
curl http://localhost:8080/chat -X POST \
  -H "Content-Type: application/json" \
  -d '{"message":"hi","session_id":"test","language":"en"}'

# Check all routes
grep -r "@router" rural-genai-backend/whatsapp/

# View specific session
mongosh
use GenAI
db.whatsapp_sessions.findOne({"user_phone": "919876543210"})

# Test ngrok
curl https://YOUR_NGROK_URL/whatsapp/send/health
```

---

## First-Time Setup (Quick)

```bash
# 1. Update .env with credentials
vi rural-genai-backend/.env

# 2. Start services
net start MongoDB
cd rural-genai-backend && python main.py

# 3. In new terminal: Start ngrok
ngrok http 8000

# 4. Update Meta Dashboard:
# - Copy ngrok URL
# - Go to WhatsApp → Configuration → Webhook
# - Paste URL: https://your-ngrok-url/whatsapp/webhook
# - Set Verify Token: rural_genai_secret_2026
# - Save

# 5. Test
curl http://localhost:8000/whatsapp/send/health
```

---

## Production Deployment

```bash
# 1. Use system user token (not temporary)
# 2. Deploy backend to production server
# 3. Update webhook URL to production domain
# 4. Enable HTTPS (required)
# 5. Set up monitoring/alerts
# 6. Configure logging
# 7. Test all features (see testing guide)
# 8. Request Meta app approval (if needed)
```

---

## Useful Links

- [Meta Developers](https://developers.facebook.com)
- [WhatsApp Cloud API Docs](https://developers.facebook.com/docs/whatsapp/cloud-api)
- [WhatsApp Message Types](https://developers.facebook.com/docs/whatsapp/cloud-api/messages/message-types)
- [FastAPI Docs](https://fastapi.tiangolo.com/)
- [MongoDB Motor](https://motor.readthedocs.io/)
- [NVIDIA API](https://docs.nvidia.com/ai-enterprise/rag)

---

## Emergency Fixes

### If webhook not receiving:
```bash
# 1. Restart backend
# 2. Check ngrok still running
# 3. Verify URL in Meta Dashboard
# 4. Resend subscription: Meta → Configuration → Subscribe
```

### If messages can't send:
```bash
# 1. Check token: curl "https://graph.facebook.com/v18.0/me?access_token=$WHATSAPP_TOKEN"
# 2. Check number format: 919876543210 ✅
# 3. Check number is test user
# 4. Check health: curl http://localhost:8000/whatsapp/send/health
```

### If AI not responding:
```bash
# 1. Check API key: echo $NVIDIA_API_KEY
# 2. Test chat endpoint directly
# 3. Check backend logs for timeout
# 4. Increase timeout from 40s → 60s if needed
```

---

**For more details, see the full documentation files in the GenAI folder.**

