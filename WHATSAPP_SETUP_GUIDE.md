# WhatsApp Cloud API Integration Guide

## Part 1: Meta Dashboard Setup

### Step 1: Create Business Account
1. Go to [developers.facebook.com](https://developers.facebook.com)
2. Click "My Apps" → "Create App"
3. Choose "Business" as app type
4. Fill in app details and click "Create App"

### Step 2: Add WhatsApp Product
1. In app dashboard, click "Add Products"
2. Find "WhatsApp" and click "Set Up"
3. Choose "WhatsApp Business Platform"
4. Click "Get Started"

### Step 3: Get API Credentials
1. Navigate to **Settings → API Credentials**
2. Copy your **Temporary Access Token** (expires in ~24 hours - for testing)
3. For production, get a **System User Access Token**:
   - Go to Settings → Users and Permissions → System Users
   - Create new System User → Grant Admin role
   - Generate access token with `whatsapp_business_messaging` permission

### Step 4: Find Your Business Phone Number ID
1. Go to **WhatsApp → Getting Started**
2. Under "Send messages to your customers", you'll see:
   ```
   Recipient phone number's company: YOUR_PHONE_NUMBER_ID
   ```
3. Copy this ID

### Step 5: Set Webhook
1. Go to **Configuration** or **Webhooks**
2. Enter your webhook URL (your backend's webhook endpoint):
   ```
   https://yourdomain.com/whatsapp/webhook
   ```
3. Create and set your "Verify Token" (random string, e.g., `rural_genai_secret_2026`)
4. Subscribe to `messages` and `message_status` events
5. Copy the token you created

### Step 6: Add Test Users (for development)
1. Go to **App Roles → Test Users**
2. Click "Add Test User"
3. Assign a phone number (can be any number in test mode)
4. Get the test user's access token

---

## Part 2: Environment Configuration

### .env File Setup

```env
# WhatsApp Cloud API
WHATSAPP_TOKEN=EAAX...your_token_here...
PHONE_NUMBER_ID=976378462232992
WHATSAPP_VERIFY_TOKEN=rural_genai_secret_2026

# AI Model (NVIDIA/Kimi)
NVIDIA_API_KEY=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
NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
NVIDIA_MODEL=nvidia/nemotron-3-super-120b-a12b

# Database
DATABASE_URL=mongodb://localhost:27017/

# Other APIs
GEMINI_API_KEY=your_gemini_key_here
OPENWEATHER_API_KEY=your_openweather_key_here
```

### Important: Getting Production Token
```bash
# Using curl (replace with your credentials)
curl -X GET "https://graph.facebook.com/v18.0/oauth/access_token" \
  -d client_id=YOUR_CLIENT_ID \
  -d client_secret=YOUR_CLIENT_SECRET \
  -d grant_type=client_credentials
```

---

## Part 3: API Flow Diagram

```
User sends message on WhatsApp
        ↓
WhatsApp Server → Your Webhook (POST /whatsapp/webhook)
        ↓
Handler receives message JSON
        ↓
Parse user_phone, message_type (text/audio/interactive)
        ↓
Route to appropriate handler:
   - text → route_text_message()
   - audio → transcribe → route_text_message()
   - interactive → route_button_tap()
        ↓
Check user session state:
   - new → onboarding
   - awaiting_district → process_district()
   - awaiting_language → process_language_choice()
   - active → process_active_message()
        ↓
SEND TO AI MODEL (if general question)
        ↓
Get AI response
        ↓
Send response back via sender.send_text(user_phone, ai_response)
        ↓
WhatsApp API returns message ID
        ↓
Update message status in database
```

---

## Part 4: Message Structure Reference

### Incoming Message JSON Structure
```json
{
  "entry": [{
    "changes": [{
      "value": {
        "messages": [{
          "from": "919876543210",
          "id": "wamid.XXXX",
          "timestamp": "1234567890",
          "type": "text",
          "text": {
            "body": "User message here"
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

### Sending Text Message
```json
{
  "messaging_product": "whatsapp",
  "to": "919876543210",
  "type": "text",
  "text": {
    "body": "Your message here"
  }
}
```

---

## Part 5: Common Issues & Solutions

### Issue 1: "WHATSAPP_TOKEN is not set"
- **Cause**: Token not in .env file
- **Fix**: Add `WHATSAPP_TOKEN=EAAX...` to .env
- **Note**: Tokens expire! Get a system user token for production

### Issue 2: Webhook Verification Fails
- **Cause**: Verify token mismatch
- **Check**: 
  ```
  curl "http://localhost:8000/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=rural_genai_secret_2026&hub.challenge=test123"
  ```
- **Fix**: Ensure `WHATSAPP_VERIFY_TOKEN` matches Meta dashboard

### Issue 3: Messages Not Being Received
- **Cause**: Webhook URL not HTTPS or not reachable
- **Fix**: 
  - Use ngrok for local testing: `ngrok http 8000`
  - Update webhook URL to: `https://your-ngrok-url.ngrok.io/whatsapp/webhook`
  - Test with: `curl -X POST https://your-url/whatsapp/webhook -H "Content-Type: application/json" -d '{...}'`

### Issue 4: 401 Unauthorized
- **Cause**: Invalid token
- **Fix**: 
  - Check if token is expired (temp tokens expire in 24h)
  - Generate new system user token
  - Run health check: `curl http://localhost:8000/whatsapp/send/health`

### Issue 5: Test Users Not Receiving Messages
- **Cause**: Number not added to test app
- **Fix**: 
  - Add number in Meta dashboard under "Test Users"
  - Use the exact test number in requests
  - Wait a few seconds before sending next message

### Issue 6: Message Rate Limiting
- **Cause**: Too many messages too fast
- **Fix**: Implement message queue with delays
- **Limit**: ~80 messages per second per account

---

## Part 6: Testing with curl

### Test Webhook Subscription
```bash
curl "http://localhost:8000/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=rural_genai_secret_2026&hub.challenge=test_challenge_123"
```

### Test Webhook Reception (POST)
```bash
curl -X POST http://localhost:8000/whatsapp/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "entry": [{
      "changes": [{
        "value": {
          "messages": [{
            "from": "919876543210",
            "id": "wamid.test",
            "timestamp": "1234567890",
            "type": "text",
            "text": {"body": "Hello bot"}
          }]
        }
      }]
    }]
  }'
```

### Test Send Message
```bash
curl -X POST http://localhost:8000/whatsapp/send \
  -H "Content-Type: application/json" \
  -d '{
    "to": "919876543210",
    "text": "Hello from Rural GenAI!"
  }'
```

---

## Part 7: Production Checklist

- [ ] **Token Management**: Use system user token (not temporary)
- [ ] **HTTPS**: Webhook must be HTTPS
- [ ] **Error Handling**: All functions wrapped in try-catch
- [ ] **Logging**: Log all incoming/outgoing messages
- [ ] **Rate Limiting**: Implement message queue
- [ ] **Response Time**: Keep under 30 seconds (WhatsApp timeout)
- [ ] **Message Validation**: Check phone number format
- [ ] **Database**: Regular backups
- [ ] **Monitoring**: Alert on failed deliveries
- [ ] **Status Codes**: Return proper HTTP status

---

## Part 8: Quick Reference

| Task | Command/Code |
|------|--------------|
| Test webhook | `curl http://localhost:8000/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=rural_genai_secret_2026&hub.challenge=test` |
| Send message | `curl -X POST http://localhost:8000/whatsapp/send -d '{"to":"919876543210","text":"Hi"}'` |
| Check health | `curl http://localhost:8000/whatsapp/send/health` |
| View token | `echo $WHATSAPP_TOKEN` |
| View logs | `tail -f terminal output` |

