# WhatsApp Integration - Testing Guide

## Local Testing Setup

### Prerequisites
- Backend running on `localhost:8000`
- MongoDB running on `localhost:27017`
- ngrok installed (for HTTPS tunnel)

### Step 1: Start ngrok Tunnel

```bash
# In a new terminal
ngrok http 8000
```

You'll see output like:
```
Forwarding                    https://abc123de.ngrok.io -> localhost:8000
```

Copy this URL - it's your public webhook address.

### Step 2: Update Meta Dashboard

1. Go to Meta App Dashboard → WhatsApp → Configuration
2. Set Webhook URL to: `https://abc123de.ngrok.io/whatsapp/webhook`
3. Verify the token (your `WHATSAPP_VERIFY_TOKEN`)

### Step 3: Test Webhook Verification

```bash
# Test webhook subscription
curl "http://localhost:8000/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=rural_genai_secret_2026&hub.challenge=test_challenge_123"
```

Expected output:
```
test_challenge_123
```

---

## Testing Messages

### Test 1: Send a Message Manually

```bash
curl -X POST http://localhost:8000/whatsapp/send \
  -H "Content-Type: application/json" \
  -d '{
    "to": "919876543210",
    "text": "नमस्ते! यह एक परीक्षण संदेश है।"
  }'
```

Expected response:
```json
{
  "status": "sent",
  "result": {
    "messaging_product": "whatsapp",
    "contacts": [{"input": "919876543210", "wa_id": "919876543210"}],
    "messages": [{"id": "wamid.HBEUIJFIHEFHo=="}]
  }
}
```

### Test 2: Simulate Incoming Text Message

```bash
curl -X POST http://localhost:8000/whatsapp/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "entry": [{
      "id": "123456789",
      "changes": [{
        "value": {
          "messaging_product": "whatsapp",
          "messages": [{
            "from": "919876543210",
            "id": "wamid.test001",
            "timestamp": "1234567890",
            "type": "text",
            "text": {
              "body": "नमस्ते"
            }
          }],
          "contacts": [{
            "profile": {
              "name": "John Doe"
            },
            "wa_id": "919876543210"
          }]
        },
        "field": "messages"
      }]
    }]
  }'
```

Expected: Backend logs show message processing, AI generates response

### Test 3: Simulate Interactive Button Selection

```bash
curl -X POST http://localhost:8000/whatsapp/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "entry": [{
      "changes": [{
        "value": {
          "messages": [{
            "from": "919876543210",
            "id": "wamid.test002",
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
  }'
```

### Test 4: Simulate Voice Message

```bash
curl -X POST http://localhost:8000/whatsapp/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "entry": [{
      "changes": [{
        "value": {
          "messages": [{
            "from": "919876543210",
            "id": "wamid.test003",
            "type": "audio",
            "audio": {
              "id": "123456789abcdef",
              "mime_type": "audio/ogg"
            }
          }]
        }
      }]
    }]
  }'
```

---

## Test Conversations

### New User Onboarding Flow

```
1. User sends: "नमस्ते"
   Bot responds: Welcome message + ask for district
   
2. User sends: "Surat"
   Bot responds: Language selection buttons
   
3. User taps: "हिंदी" button
   Bot responds: Registration complete + Main menu
   
4. User sends: "कृषि की सलाह दो"
   Bot: Routes to AI → Gets response → Sends it back
```

### Test Commands

Once user is in "active" state:

```bash
# Test MENU command
curl -X POST http://localhost:8000/whatsapp/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "entry": [{
      "changes": [{
        "value": {
          "messages": [{
            "from": "919876543210",
            "type": "text",
            "text": {"body": "menu"}
          }]
        }
      }]
    }]
  }'

# Test HELP command
# ... same structure but text: {"body": "help"}

# Test CLEAR command
# ... same structure but text: {"body": "clear"}

# Test LANGUAGE command
# ... same structure but text: {"body": "language"}
```

---

## Health Checks

### Check WhatsApp Configuration

```bash
curl http://localhost:8000/whatsapp/send/health
```

Expected response:
```json
{
  "status": "ok",
  "phone_id": "976378462232992",
  "details": {
    "id": "976378462232992",
    "name": "Your Phone Number"
  }
}
```

### Error Response (token expired):
```json
{
  "detail": "WhatsApp API error (401): Invalid OAuth token"
}
```

---

## Debugging

### View Backend Logs

```bash
# Terminal where backend is running
# Look for lines like:
# 📨 Received text from 919876543210 (ID: wamid.xxx)
# 💬 Text: 'नमस्ते'
# 🔄 User state: new | Language: hi
# 🤖 Processing AI request from 919876543210
# ✅ Reply sent to 919876543210
```

### Check MongoDB Sessions

```bash
# In MongoDB shell or MongoDB Compass
use GenAI
db.whatsapp_sessions.find({"user_phone": "919876543210"})
```

Expected output shows user's session state:
```json
{
  "_id": ObjectId("..."),
  "user_phone": "919876543210",
  "name": null,
  "district": "Surat",
  "language": "hi",
  "chat_state": "active",
  "registered": true,
  "created_at": "2024-01-15T10:30:00.000Z",
  "last_seen": "2024-01-15T10:35:00.000Z",
  "message_count": 5
}
```

### Common Issues

#### Issue: "WHATSAPP_TOKEN is not set"
```bash
# Check .env file
cat .env | grep WHATSAPP_TOKEN

# Verify token format (should start with EAAM...)
echo $WHATSAPP_TOKEN
```

#### Issue: Webhook Not Receiving Messages
```bash
# 1. Check ngrok tunnel is running
# 2. Verify Meta dashboard URL matches ngrok URL
# 3. Test webhook subscription
curl "https://YOUR_NGROK_URL/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=YOUR_TOKEN&hub.challenge=test123"

# 4. Check logs for incoming requests
```

#### Issue: Messages Sent But Not Received
```bash
# Check phone number format (must include country code)
# Valid: 919876543210 (91 = India)
# Invalid: 9876543210 (missing country code)

# Test with health check
curl http://localhost:8000/whatsapp/send/health

# Look for 401 (token expired) or 403 (not test user)
```

#### Issue: AI Response Not Generated
```bash
# 1. Verify chat endpoint is running
curl http://localhost:8080/chat -X POST \
  -H "Content-Type: application/json" \
  -d '{"message": "hello", "session_id": "test", "language": "en"}'

# 2. Check NVIDIA_API_KEY in .env
echo $NVIDIA_API_KEY | head -c 20

# 3. Look for timeout or LLM service errors in logs
```

---

## Production Testing Checklist

- [ ] Token is system user token (not temporary)
- [ ] Webhook URL is HTTPS
- [ ] Database is production MongoDB (not local)
- [ ] Logging is configured for production
- [ ] Error messages are user-friendly
- [ ] Message delivery status is tracked
- [ ] Rate limit handling is implemented
- [ ] Timeout handling for AI requests
- [ ] Graceful degradation (text if audio fails)
- [ ] Message validation before sending
- [ ] Session persistence works across restarts

---

## Quick Test Recipe

1. **Start everything:**
   ```bash
   # Terminal 1: MongoDB
   net start MongoDB
   
   # Terminal 2: Backend
   cd rural-genai-backend
   python main.py
   
   # Terminal 3: ngrok
   ngrok http 8000
   ```

2. **Test webhook:**
   ```bash
   curl "http://localhost:8000/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=rural_genai_secret_2026&hub.challenge=abc123"
   ```

3. **Send test message:**
   ```bash
   curl -X POST http://localhost:8000/whatsapp/send \
     -H "Content-Type: application/json" \
     -d '{"to": "919876543210", "text": "नमस्ते"}'
   ```

4. **Simulate incoming:**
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
               "text": {"body": "कृषि सलाह दो"}
             }]
           }
         }]
       }]
     }'
   ```

5. **Check logs** for success indicators like ✅ and 📨

