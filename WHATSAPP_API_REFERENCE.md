# WhatsApp API - Code Reference

## WhatsApp Cloud API Endpoints

### Base URL
```
https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/messages
```

### Authentication
All requests require:
```
Authorization: Bearer {WHATSAPP_TOKEN}
Content-Type: application/json
```

---

## Message Types

### 1. Send Text Message

**Request:**
```json
{
  "messaging_product": "whatsapp",
  "to": "919876543210",
  "type": "text",
  "text": {
    "body": "Hello! This is a test message.",
    "preview_url": false
  }
}
```

**Python Code:**
```python
import httpx

async def send_text(user_phone: str, message_text: str):
    payload = {
        "messaging_product": "whatsapp",
        "to": user_phone,
        "type": "text",
        "text": {
            "body": message_text,
            "preview_url": False
        }
    }
    
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/messages",
            json=payload,
            headers={"Authorization": f"Bearer {WHATSAPP_TOKEN}"}
        )
        return response.json()
```

---

### 2. Send Button Message (Interactive)

**Request:**
```json
{
  "messaging_product": "whatsapp",
  "to": "919876543210",
  "type": "interactive",
  "interactive": {
    "type": "button",
    "body": {
      "text": "Choose your language:"
    },
    "action": {
      "buttons": [
        {
          "type": "reply",
          "reply": {
            "id": "lang_hi",
            "title": "हिंदी"
          }
        },
        {
          "type": "reply",
          "reply": {
            "id": "lang_en",
            "title": "English"
          }
        }
      ]
    }
  }
}
```

**Python Code:**
```python
async def send_buttons(
    user_phone: str,
    body_text: str,
    buttons: list[dict]
) -> dict:
    """
    Send button choices to user.
    
    buttons = [
        {"id": "lang_hi", "title": "हिंदी"},
        {"id": "lang_en", "title": "English"}
    ]
    """
    payload = {
        "messaging_product": "whatsapp",
        "to": user_phone,
        "type": "interactive",
        "interactive": {
            "type": "button",
            "body": {"text": body_text},
            "action": {
                "buttons": [
                    {
                        "type": "reply",
                        "reply": {
                            "id": btn["id"],
                            "title": btn["title"]
                        }
                    }
                    for btn in buttons[:3]  # Max 3 buttons
                ]
            }
        }
    }
    
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/messages",
            json=payload,
            headers={"Authorization": f"Bearer {WHATSAPP_TOKEN}"}
        )
        return response.json()
```

---

### 3. Send List Selection

**Request:**
```json
{
  "messaging_product": "whatsapp",
  "to": "919876543210",
  "type": "interactive",
  "interactive": {
    "type": "list",
    "header": {
      "type": "text",
      "text": "Category Selection"
    },
    "body": {
      "text": "Choose a category:"
    },
    "footer": {
      "text": "Rural GenAI"
    },
    "action": {
      "button": "View Options",
      "sections": [
        {
          "title": "Agriculture",
          "rows": [
            {
              "id": "btn_crops",
              "title": "Crop Advice"
            },
            {
              "id": "btn_pest",
              "title": "Pest Control"
            }
          ]
        },
        {
          "title": "Banking",
          "rows": [
            {
              "id": "btn_fraud",
              "title": "Fraud Prevention"
            }
          ]
        }
      ]
    }
  }
}
```

**Python Code:**
```python
async def send_list(
    user_phone: str,
    header: str,
    body: str,
    sections: list[dict]
) -> dict:
    """
    Send list with multiple sections.
    
    sections = [{
        "title": "Agriculture",
        "rows": [
            {"id": "crop_advice", "title": "Crop Advice"},
            {"id": "pest_info", "title": "Pest Control"}
        ]
    }]
    """
    payload = {
        "messaging_product": "whatsapp",
        "to": user_phone,
        "type": "interactive",
        "interactive": {
            "type": "list",
            "header": {"type": "text", "text": header},
            "body": {"text": body},
            "footer": {"text": "Rural GenAI"},
            "action": {
                "button": "Select Option",
                "sections": sections
            }
        }
    }
    
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/messages",
            json=payload,
            headers={"Authorization": f"Bearer {WHATSAPP_TOKEN}"}
        )
        return response.json()
```

---

### 4. Send Media (Image/Audio/Document)

**Request (for audio):**
```json
{
  "messaging_product": "whatsapp",
  "to": "919876543210",
  "type": "audio",
  "audio": {
    "id": "media_id_from_upload"
  }
}
```

**Step 1: Upload Media**
```python
async def upload_media(file_path: str, media_type: str) -> str:
    """Upload file and return media ID"""
    
    with open(file_path, "rb") as f:
        files = {
            "file": (os.path.basename(file_path), f, f"audio/mpeg"),
            "messaging_product": (None, "whatsapp"),
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/media",
                files=files,
                headers={"Authorization": f"Bearer {WHATSAPP_TOKEN}"}
            )
            data = response.json()
            return data.get("id")
```

**Step 2: Send Media**
```python
async def send_audio(user_phone: str, audio_path: str) -> dict:
    """Upload and send audio message"""
    
    # Upload
    media_id = await upload_media(audio_path, "audio/mpeg")
    
    # Send
    payload = {
        "messaging_product": "whatsapp",
        "to": user_phone,
        "type": "audio",
        "audio": {"id": media_id}
    }
    
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/messages",
            json=payload,
            headers={"Authorization": f"Bearer {WHATSAPP_TOKEN}"}
        )
        return response.json()
```

---

### 5. Send Document/Image

```python
async def send_document(
    user_phone: str,
    file_url: str,
    filename: str,
    caption: str = ""
) -> dict:
    """Send document via URL or file"""
    
    payload = {
        "messaging_product": "whatsapp",
        "to": user_phone,
        "type": "document",
        "document": {
            "link": file_url,
            "filename": filename,
            "caption": caption
        }
    }
    
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/messages",
            json=payload,
            headers={"Authorization": f"Bearer {WHATSAPP_TOKEN}"}
        )
        return response.json()
```

---

## Incoming Webhook Messages

### Text Message Structure
```json
{
  "entry": [{
    "id": "123456789",
    "changes": [{
      "value": {
        "messaging_product": "whatsapp",
        "messages": [{
          "from": "919876543210",
          "id": "wamid.XXXX==",
          "timestamp": "1705318020",
          "type": "text",
          "text": {
            "body": "User's message here"
          }
        }],
        "contacts": [{
          "profile": {
            "name": "John Doe"
          },
          "wa_id": "919876543210"
        }]
      }
    }]
  }]
}
```

### Audio Message Structure
```json
{
  "entry": [{
    "changes": [{
      "value": {
        "messages": [{
          "from": "919876543210",
          "id": "wamid.audio==",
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

### Document Message Structure
```json
{
  "entry": [{
    "changes": [{
      "value": {
        "messages": [{
          "from": "919876543210",
          "type": "document",
          "document": {
            "id": "media_id_file",
            "mime_type": "application/pdf",
            "filename": "document.pdf",
            "size": 1024000
          }
        }]
      }
    }]
  }]
}
```

### Button Reply Structure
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

### List Selection Structure
```json
{
  "entry": [{
    "changes": [{
      "value": {
        "messages": [{
          "from": "919876543210",
          "type": "interactive",
          "interactive": {
            "type": "list_reply",
            "list_reply": {
              "id": "btn_agriculture",
              "title": "कृषि",
              "description": "Agricultural advice"
            }
          }
        }]
      }
    }]
  }]
}
```

---

## Download Media from WhatsApp

```python
async def download_media(media_id: str) -> bytes:
    """Download media (audio, image, etc.) from WhatsApp"""
    
    # Step 1: Get media URL
    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"https://graph.facebook.com/v18.0/{media_id}",
            headers={"Authorization": f"Bearer {WHATSAPP_TOKEN}"}
        )
        data = response.json()
        media_url = data.get("url")
    
    # Step 2: Download media
    async with httpx.AsyncClient() as client:
        response = await client.get(
            media_url,
            headers={"Authorization": f"Bearer {WHATSAPP_TOKEN}"}
        )
        return response.content
```

---

## Message Status Webhook

WhatsApp also sends status updates:

```json
{
  "entry": [{
    "changes": [{
      "value": {
        "statuses": [{
          "id": "wamid.XXXX==",
          "status": "delivered",
          "timestamp": "1705318020",
          "recipient_id": "919876543210"
        }]
      }
    }]
  }]
}
```

**Status values:**
- `sent`: Message sent to WhatsApp
- `delivered`: Message delivered to phone
- `read`: User opened message
- `failed`: Delivery failed

---

## Error Handling

### Common HTTP Error Codes

```python
async def send_with_error_handling(user_phone: str, text: str):
    try:
        payload = {
            "messaging_product": "whatsapp",
            "to": user_phone,
            "type": "text",
            "text": {"body": text}
        }
        
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"https://graph.facebook.com/v18.0/{PHONE_NUMBER_ID}/messages",
                json=payload,
                headers={"Authorization": f"Bearer {WHATSAPP_TOKEN}"}
            )
            response.raise_for_status()
            return response.json()
    
    except httpx.HTTPStatusError as e:
        status = e.response.status_code
        
        if status == 400:
            # Bad request - invalid phone format or content
            return {"error": "Invalid phone number or message content"}
        
        elif status == 401:
            # Unauthorized - token expired or invalid
            return {"error": "WhatsApp token expired - refresh needed"}
        
        elif status == 403:
            # Forbidden - no permission for this number
            return {"error": "Cannot send to this number"}
        
        elif status == 429:
            # Rate limit exceeded
            return {"error": "Too many requests - wait before retrying"}
        
        elif status == 500:
            # Server error - retry later
            return {"error": "WhatsApp server error - retry later"}
        
        else:
            return {"error": f"HTTP {status}: {e.response.text}"}
```

---

## Complete Example: Full Conversation Flow

```python
from fastapi import FastAPI, Request, BackgroundTasks
import httpx

app = FastAPI()

async def handle_message(data: dict):
    # Extract user info
    message = data["entry"][0]["changes"][0]["value"]["messages"][0]
    user_phone = message["from"]
    msg_type = message["type"]
    
    # Check user state (new, language selection, active)
    user_state = await db.get_user_state(user_phone)
    
    if msg_type == "text":
        text = message["text"]["body"]
        
        if user_state == "new":
            # Send welcome + ask for district
            await send_text(
                user_phone,
                "नमस्ते! अपना जिला दें (जैसे: Surat)"
            )
            await db.set_user_state(user_phone, "awaiting_district")
        
        elif user_state == "awaiting_district":
            # Save district + ask language
            await db.set_user_district(user_phone, text)
            
            await send_buttons(
                user_phone,
                "भाषा चुनें:",
                [
                    {"id": "hi", "title": "हिंदी"},
                    {"id": "en", "title": "English"}
                ]
            )
            await db.set_user_state(user_phone, "awaiting_language")
        
        elif user_state == "active":
            # Send to AI and get response
            ai_response = await ask_ai(text)
            await send_text(user_phone, ai_response)
    
    elif msg_type == "interactive":
        button_id = message["interactive"]["button_reply"]["id"]
        
        if button_id in ("hi", "en"):
            # Language selected
            await db.set_user_language(user_phone, button_id)
            await db.set_user_state(user_phone, "active")
            
            await send_list(
                user_phone,
                "कृषि या बैंकिंग?",
                sections=[...]
            )

@app.post("/whatsapp/webhook")
async def webhook(request: Request, bg_tasks: BackgroundTasks):
    data = await request.json()
    bg_tasks.add_task(handle_message, data)
    return {"status": "ok"}
```

---

## Rate Limiting Strategy

```python
from time import time
import asyncio

class MessageQueue:
    def __init__(self, rate_limit: int = 80):
        self.rate_limit = rate_limit  # messages per second
        self.queue = asyncio.Queue()
        self.last_send_time = time()
    
    async def send_message(self, user_phone: str, text: str):
        """Queue message with rate limiting"""
        
        # Calculate delay
        time_since_last = time() - self.last_send_time
        delay_needed = 1.0 / self.rate_limit - time_since_last
        
        if delay_needed > 0:
            await asyncio.sleep(delay_needed)
        
        # Send
        result = await send_text(user_phone, text)
        self.last_send_time = time()
        return result

# Usage
queue = MessageQueue()
await queue.send_message("919876543210", "Hello!")  # Automatically rate-limited
```

