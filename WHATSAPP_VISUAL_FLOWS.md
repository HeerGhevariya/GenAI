# WhatsApp Integration - Visual Guides & Flows

## Message Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            USER SENDS MESSAGE                               │
│                         via WhatsApp App                                    │
└────────────────────────────────┬────────────────────────────────────────────┘
                                 │
                                 │ User sends: "नमस्ते"
                                 │
┌────────────────────────────────▼────────────────────────────────────────────┐
│                    WHATSAPP CLOUD API RECEIVES                              │
│              Routes to your webhook URL (HTTPS)                            │
│                   POST /whatsapp/webhook                                    │
└────────────────────────────────┬────────────────────────────────────────────┘
                                 │
                    ┌────────────────────────────┐
                    │    Your Backend (FastAPI)   │
                    │    webhook.py               │
                    │ @router.post("/webhook")    │
                    └────────────┬─────────────────┘
                                 │
                    ┌────────────▼──────────────┐
                    │  Parse JSON Payload       │
                    │ • Extract user phone      │
                    │ • Get message body        │
                    │ • Identify message type   │
                    └────────────┬──────────────┘
                                 │
                    ┌────────────▼──────────────┐
                    │  handler.py               │
                    │ handle_incoming_message() │
                    └────────────┬──────────────┘
                                 │
                    ┌────────────▼──────────────┐
                    │  Message Type Check       │
                    └────────────┬──────────────┘
                                 │
        ┌────────────────┬───────┴────────┬──────────────────┐
        │                │                │                  │
        ▼                ▼                ▼                  ▼
    ┌────────┐    ┌──────────┐    ┌─────────┐    ┌──────────────┐
    │ TEXT   │    │ AUDIO    │    │BUTTON/  │    │ DOCUMENT/    │
    │        │    │          │    │LIST     │    │ IMAGE/MEDIA  │
    └───┬────┘    └────┬─────┘    └────┬────┘    └──────┬───────┘
        │              │               │                │
        │         route_text_message   route_button_tap │
        │         (after transcribe)                     │
        └──────────────┬───────────────┬────────────────┘
                       │               │
                  ┌────▼───────────────▼────┐
                  │  session.py              │
                  │  Get user state from DB  │
                  │  Fetch: chat_state,      │
                  │        language,         │
                  │        district          │
                  └────┬──────────────────────┘
                       │
        ┌──────────────┴──────────────┐
        │                             │
        ▼                             ▼
    ┌─────────────┐          ┌───────────────┐
    │ State Check │          │ flows.py      │
    └──────┬──────┘          │ Route handler │
           │                 └───────────────┘
           │
    ┌──────┴─────────┬──────────────┬──────────────┐
    │                │              │              │
    ▼                ▼              ▼              ▼
  ┌──────┐    ┌──────────────┐  ┌──────────┐  ┌──────────┐
  │ NEW  │    │ AWAITING_    │  │AWAITING_ │  │ ACTIVE   │
  │      │    │ DISTRICT     │  │LANGUAGE  │  │          │
  └──┬───┘    └──────┬───────┘  └────┬─────┘  └────┬─────┘
     │               │               │             │
     │ Show          │ Save district  │ Save lang   │ Route to AI
     │ welcome       │ Ask language   │ Send menu   │ or command
     │ Ask district  │               │             │
     │               │               │             │
     └───────┬───────┴───────┬───────┴───────┬─────┘
             │               │               │
             └─────────┬─────┴───────┬───────┘
                       │             │
        ┌──────────────▼─┐  ┌────────▼─────────┐
        │ sender.py      │  │ flows.py         │
        │ send_text()    │  │ process_active   │
        │ send_buttons() │  │ _message()       │
        │ send_list()    │  │                  │
        │ send_audio()   │  │ Check commands   │
        └────────┬───────┘  │ (menu/help/etc)  │
                 │          │                  │
                 │          │ If not command:  │
                 │          │ Send to AI       │
                 │          └────────┬─────────┘
                 │                   │
                 │          ┌────────▼──────────┐
                 │          │ kimi_service.py   │
                 │          │ ask_kimi()        │
                 │          └────────┬──────────┘
                 │                   │
                 │          ┌────────▼──────────┐
                 │          │ NVIDIA API        │
                 │          │ (LLM model)       │
                 │          │ Response gen      │
                 │          └────────┬──────────┘
                 │                   │
                 │          ┌────────▼──────────┐
                 │          │ Get AI Response   │
                 │          │ Save to MongoDB   │
                 │          └────────┬──────────┘
                 │                   │
                 └───────────┬───────┘
                             │
                    ┌────────▼──────────┐
                    │ sender.py         │
                    │ send_text()       │
                    │ (send response)   │
                    └────────┬──────────┘
                             │
                    ┌────────▼──────────────┐
                    │ WhatsApp Cloud API    │
                    │ POST /messages        │
                    │ Send to user          │
                    └────────┬───────────────┘
                             │
                    ┌────────▼──────────────┐
                    │ User receives message │
                    │ in WhatsApp App       │
                    └──────────────────────┘
```

---

## User State Machine

```
                    ┌─────────────────┐
                    │   NEW USER      │
                    │  (First time)   │
                    └────────┬────────┘
                             │
                      Welcome message
                      "Please enter district"
                             │
                    ┌────────▼────────────────┐
                    │ AWAITING_DISTRICT       │
                    │ (waiting for location)  │
                    └────────┬─────────────────┘
                             │
                    User sends: "Surat"
                             │
                    ┌────────▼──────────────────┐
                    │ AWAITING_LANGUAGE        │
                    │ (waiting for language)   │
                    │                          │
                    │ Show 3 buttons:          │
                    │ • 🇮🇳 हिंदी             │
                    │ • 🇮🇳 ગુજરાતી          │
                    │ • 🇮🇳 English           │
                    └────────┬─────────────────┘
                             │
              User taps: "🇮🇳 हिंदी"
                             │
                    ┌────────▼───────────┐
                    │ ACTIVE             │
                    │ (Ready to chat)    │
                    │                    │
                    │ Show main menu:    │
                    │ 🌾 Agriculture     │
                    │ 🏦 Banking         │
                    │ 🏛️ Government     │
                    │ ☁️ Weather        │
                    └────────┬───────────┘
                             │
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
    Ask question          Send command         Select domain
    "कृषि सलाह"            "MENU/HELP/etc"      Press button
        │                     │                     │
    ┌───▼──────────────┐  ┌───▼────────┐    ┌──────▼────────┐
    │ Route to AI      │  │ Process    │    │ Route to AI   │
    │ Get response     │  │ command    │    │ with domain   │
    │ Send answer      │  │ Execute    │    │ context       │
    └────────┬─────────┘  │ (show menu)│    │ Send response │
             │            └────────────┘    └───────────────┘
             │
        Continue in ACTIVE
        state for follow-up
        questions
```

---

## Request/Response Examples

### Example 1: New User Registration Flow

**Step 1: User sends first message**
```
Input: User phone 919876543210 sends "नमस्ते"

Webhook receives:
{
  "entry": [{
    "changes": [{
      "value": {
        "messages": [{
          "from": "919876543210",
          "type": "text",
          "text": {"body": "नमस्ते"}
        }]
      }
    }]
  }]
}

Backend processes:
1. Extract: user_phone = "919876543210"
2. Check session → NOT FOUND
3. Create new session with chat_state = "new"
4. Call flows.onboarding_welcome()
5. Send welcome message "नमस्ते! Rural GenAI में आप का स्वागत है..."
```

**Step 2: User sends district**
```
Input: User sends "Surat"

Session fetched from DB:
{
  "user_phone": "919876543210",
  "chat_state": "new" → should be "awaiting_district"
}

Process:
1. Route to process_district()
2. Save district: {"district": "Surat", "chat_state": "awaiting_language"}
3. Send language buttons
```

**Step 3: User selects language**
```
Input: User taps button "हिंदी"

Webhook receives:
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

Process:
1. Extract button_id = "lang_hi"
2. Route to process_language_choice()
3. Save language: {"language": "hi", "chat_state": "active"}
4. Send registration complete message + main menu
```

**Step 4: User asks question (now ACTIVE)**
```
Input: User sends "कृषि सलाह दो"

Session data:
{
  "user_phone": "919876543210",
  "district": "Surat",
  "language": "hi",
  "chat_state": "active"
}

Process:
1. Not a command (menu/help/clear) → route to AI
2. Call ask_kimi() with:
   - message: "कृषि सलाह दो"
   - session_id: "919876543210"
   - language: "hi"
   - location: "Surat"
3. NVIDIA API returns Hindi farming advice
4. Send response back to WhatsApp
5. If response > 300 chars, also send audio
```

---

## Database Schema (MongoDB)

### whatsapp_sessions Collection
```javascript
{
  "_id": ObjectId("..."),
  
  // User identification
  "user_phone": "919876543210",          // Unique ID for user
  "name": null,                           // Optional: user name
  
  // User preferences
  "district": "Surat",                   // Their location
  "language": "hi",                      // Selected language
  "domain": "general",                   // Current context
  
  // State tracking
  "chat_state": "active",                // new/awaiting_district/awaiting_language/active
  "registered": true,                    // Completed onboarding?
  
  // Engagement metrics
  "message_count": 12,                   // Total messages received
  "created_at": "2024-01-15T10:30:00Z",  // Registration timestamp
  "last_seen": "2024-01-15T14:45:00Z",   // Last activity timestamp
  
  // Optional: conversation context
  "current_topic": "agriculture",
  "session_start_time": "2024-01-15T14:30:00Z"
}
```

### chat_messages Collection (if enabled)
```javascript
{
  "_id": ObjectId("..."),
  "session_id": "919876543210",          // Links to user
  "role": "user",                        // "user" or "assistant"
  "content": "कृषि सलाह दो",
  "language": "hi",
  "domain": "agriculture",
  "timestamp": "2024-01-15T14:35:00Z",
  "message_id": "wamid.HBEUIJFHo=="      // WhatsApp message ID
}
```

---

## API Endpoint Reference

### Receive Messages
```
POST /whatsapp/webhook
┌─────────────────────────────────────────┐
│ From: WhatsApp Cloud API                │
│ Contains: User message JSON              │
│ Returns: 200 OK (immediate)              │
│ Then: Process in background              │
└─────────────────────────────────────────┘
```

### Verify Webhook (Initial Setup)
```
GET /whatsapp/webhook?hub.mode=subscribe&hub.verify_token=TOKEN&hub.challenge=CHALLENGE
┌──────────────────────────────────────────┐
│ From: Meta API during setup               │
│ Response: Echo back the challenge         │
│ Success: "CHALLENGE_STRING"               │
│ Failure: 403 Forbidden                    │
└──────────────────────────────────────────┘
```

### Send Manual Message
```
POST /whatsapp/send
Content-Type: application/json

{
  "to": "919876543210",
  "text": "नमस्ते"
}

Response:
{
  "status": "sent",
  "result": {
    "messaging_product": "whatsapp",
    "contacts": [{"wa_id": "919876543210"}],
    "messages": [{"id": "wamid.XXXX=="}]
  }
}
```

### Health Check
```
GET /whatsapp/send/health

Response (success):
{
  "status": "ok",
  "phone_id": "976378462232992",
  "details": {
    "id": "976378462232992",
    "name": "Your Business Name"
  }
}

Response (error):
{
  "detail": "Invalid OAuth token / Access forbidden / etc."
}
```

---

## Command Flow Examples

### Command: MENU
```
User sends: "menu"
↓
Recognized as command
↓
Call flows.send_main_menu()
↓
Generate list with sections:
  🌾 Agriculture
  🏦 Banking
  🏛️ Government
↓
Send interactive list message
↓
User taps option → Button reply webhook
```

### Command: HELP
```
User sends: "help"
↓
Recognized as command
↓
Fetch template: templates.get_template("help_text", language)
↓
Send help message with instructions:
  - "TYPE MENU TO..."
  - "TYPE LANGUAGE TO..."
↓
User stays in ACTIVE state
```

### Command: CLEAR
```
User sends: "clear"
↓
Recognized as command
↓
Send confirmation: "Chat history cleared ✅"
↓
Call internal: DELETE /history/{user_phone}
↓
MongoDB: Remove old messages
↓
User can start fresh
```

### Command: LANGUAGE
```
User sends: "language"
↓
Recognized as command
↓
Set state: "awaiting_language"
↓
Send language buttons again:
  🇮🇳 हिंदी
  🇮🇳 ગુજરાતી
  🇮🇳 English
↓
User taps new language
↓
Update chat_state to "active"
```

---

## Error Handling Flow

```
Request comes in
    ↓
Try: Parse JSON
    │
    ├─ Success → Continue processing
    │
    └─ Error → Log error, return 200 OK
       (Don't let WhatsApp retry)
    ↓
Try: Extract user phone
    │
    ├─ Success → Continue
    │
    └─ Error → Log error, return 200 OK
    ↓
Try: Get user session
    │
    ├─ Success → Use session
    │
    └─ Error (DB down) → Create new session
    ↓
Try: Route message
    │
    ├─ Success → Send response
    │
    └─ Error → Log error, send to user:
       "क्षमा करें, कोई त्रुटि हुई। बाद में कोशيश करें।"
    ↓
Try: Send response
    │
    ├─ Success → Done
    │
    └─ Error → Log extensively,
       don't retry (user already waited)
```

---

## Performance Metrics

### Response Time Breakdown (typical)
```
Receive webhook     → 0.1s   (FastAPI)
Parse message       → 0.05s  (JSON)
Check DB session    → 0.2s   (MongoDB)
User state logic    → 0.1s   (Python)
    ├─ If simple reply → Send (0.5s total) ✅
    │
    └─ If AI needed → Ask NVIDIA (10-15s)
                      Return response (0.5s)
                      Send to user (0.5s)

TOTAL: 0.5-15 seconds (depends on AI)
```

### WhatsApp Constraints
```
✓ Max 30 seconds to respond to webhook
✓ Max 80 messages/second per account
✓ Messages expire after 24 hours (can't reply after)
✓ Rate limited on tokens after quota exceeded
```

### Optimization Tips
```
✓ Cache frequently asked questions
✓ Use simple replies for commands (no AI)
✓ Batch similar requests
✓ Index MongoDB on user_phone
✓ Use connection pooling for NVIDIA API
✓ Implement message queue for heavy load
```

