# WhatsApp Integration - Troubleshooting & FAQ

## Frequently Asked Questions

### Q1: My token keeps expiring. What do I do?

**A:** There are two types of tokens:
- **Temporary tokens** (24hr expiry) - for testing, get from Meta dashboard quickly
- **System user tokens** (long-lived) - for production

**Solution for production:**
1. Go to Meta App Dashboard
2. Settings → Users and Permissions → System Users
3. Create a new System User
4. Grant "Admin" role
5. Generate access token (select `whatsapp_business_messaging`)
6. This token never expires

**For development:**
1. Use temporary tokens as they expire
2. Or create a dev system user

---

### Q2: Error 401 - Invalid OAuth token

**Causes:**
- Token expired (if temporary)
- Token is malformed
- Copied wrong token from dashboard
- Token for wrong app

**Fix:**
```bash
# Test if token is valid
curl "https://graph.facebook.com/v18.0/me?access_token=$WHATSAPP_TOKEN"

# If error → Get new token from Meta Dashboard
# If success → Token is valid

# Verify it's in .env correctly
cat .env | grep WHATSAPP_TOKEN
echo $WHATSAPP_TOKEN  # Should show token starting with EAAM...
```

---

### Q3: Error 403 - Access forbidden

**Causes:**
- Phone number not in test users list
- Number not formatted with country code
- Access token doesn't have `whatsapp_business_messaging` permission

**Fix:**
```bash
# 1. Verify number format
# ✅ 919876543210 (country code + number)
# ❌ 9876543210 (missing country code)

# 2. Add to test users
# Meta Dashboard → App Roles → Test Users → Add Number

# 3. Check token permissions
# Meta Dashboard → Settings → Users → System User → View Token
# Must have "whatsapp_business_messaging"

# 4. Test health check
curl http://localhost:8000/whatsapp/send/health
```

---

### Q4: Error 400 - Bad request / Invalid parameters

**Common causes:**
- Phone number format wrong
- Message text empty
- Invalid JSON in payload
- Special characters causing encoding issues

**Fix:**
```bash
# Correct phone format
"to": "919876543210"  # ✅

# Non-empty message
"text": "नमस्ते"  # ✅

# Valid JSON (properly escaped)
{
  "message": "He said \"Hello\""  # ✅ Escaped quotes
}
```

---

### Q5: I'm not receiving webhooks from WhatsApp

**Checklist:**
```
❌ Webhook URL using HTTP (not HTTPS)
   Fix: Use ngrok (provides HTTPS)
   
❌ Webhook URL not reachable
   Fix: Check firewall, check ngrok is running
   
❌ Verify token mismatch
   Fix: Ensure WHATSAPP_VERIFY_TOKEN in code matches Meta Dashboard
   
❌ Webhook not subscribed to "messages" event
   Fix: Meta Dashboard → Configuration → Subscribe to "messages" event
   
❌ Using old ngrok URL (urls change on restart)
   Fix: Update Meta Dashboard with new ngrok URL
```

**Test webhook manually:**
```bash
# 1. Start ngrok
ngrok http 8000

# 2. Update Meta Dashboard with ngrok URL
# URL: https://your-ngrok-url.ngrok.io/whatsapp/webhook

# 3. Test webhook subscription
curl "https://your-ngrok-url.ngrok.io/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=rural_genai_secret_2026&hub.challenge=test123"

# Should return: test123

# 4. Test message webhook
curl -X POST https://your-ngrok-url.ngrok.io/whatsapp/webhook \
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

# Check your backend logs for incoming message
```

---

### Q6: Messages sent but not received by user

**Checklist:**
```
❌ Phone number not in test users
   Fix: Add to Meta Dashboard → Test Users
   
❌ User hasn't added number to contacts
   Fix: Save the bot number in user's phone
   
❌ Message sent to wrong number
   Fix: Double-check "to" field has country code
   
❌ Session between backend and WhatsApp broken
   Fix: Restart backend, check API logs
```

**Debug steps:**
```bash
# 1. Send test message
curl -X POST http://localhost:8000/whatsapp/send \
  -H "Content-Type: application/json" \
  -d '{"to": "919876543210", "text": "Test message"}'

# 2. Check response has message ID
# Should see: "id": "wamid.XXXX=="

# 3. If error, check health
curl http://localhost:8000/whatsapp/send/health

# 4. Verify token isn't expired
curl "https://graph.facebook.com/v18.0/me?access_token=$WHATSAPP_TOKEN"

# 5. Verify number is test user
# Meta Dashboard → Test Users → should see the number
```

---

### Q7: User didn't receive welcome message after replying

**Causes:**
- Handler didn't process message
- Backend crashed
- Message routing failed
- State wasn't set correctly

**Debug:**
```bash
# 1. Check backend logs
# Look for: ✅ Received text from...
# Look for: 🔄 User state: ...

# 2. Simulate incoming message
curl -X POST http://localhost:8000/whatsapp/webhook \
  -H "Content-Type: application/json" \
  -d '{...webhook payload...}'

# Look for error in backend logs

# 3. Check MongoDB session was created
mongo
use GenAI
db.whatsapp_sessions.find({"user_phone": "919876543210"})

# Should show session created with chat_state: "awaiting_district"

# 4. Check sender works
curl -X POST http://localhost:8000/whatsapp/send \
  -H "Content-Type: application/json" \
  -d '{"to": "919876543210", "text": "Manual test"}'
```

---

### Q8: AI response is not being sent (stuck on thinking)

**Causes:**
- `/chat` endpoint not running
- NVIDIA API key invalid
- Response timeout (>30 seconds)
- AI service crashed

**Fix:**
```bash
# 1. Check chat endpoint
curl http://localhost:8080/chat -X POST \
  -H "Content-Type: application/json" \
  -d '{
    "message": "hello",
    "session_id": "test",
    "language": "en"
  }'

# If error → backend not running

# 2. Check NVIDIA API key
echo $NVIDIA_API_KEY
# Should start with "nvapi-"

# 3. Test NVIDIA API directly
curl "https://integrate.api.nvidia.com/v1/chat/completions" \
  -H "Authorization: Bearer $NVIDIA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "nvidia/nemotron-3-super-120b-a12b",
    "messages": [{"role": "user", "content": "Hello"}],
    "temperature": 0.7,
    "max_tokens": 500
  }'

# If timeout → API is slow (normal, can be 10-15 seconds)
# If error → API key is wrong

# 4. Check response timeout
# In flows.py, timeout is 40 seconds
# WhatsApp timeout is 30 seconds
# If both hit, user gets error

# 5. Check logs for:
# "🤖 Processing AI request" → started
# "✅ Reply sent" → completed
# "❌ AI request failed" → error
```

---

### Q9: How do I test with my own phone number instead of test users?

**Answer:** 
For development, WhatsApp requires test users. Once app is "Live", you can:

1. **During Development:**
   - Add your number as test user in Meta Dashboard
   - Messages free (won't count towards quota)
   - Good for testing

2. **For Production:**
   - Get app approved by Meta
   - Users can add your number directly
   - Start messaging
   - Each message costs money (usually $0.02-0.05 per message)

**To approve app:**
```
1. Meta Dashboard → Settings → Basic
2. Click "Ready for Live"
3. Submit for app approval
4. Meta reviews (usually 1-2 days)
5. Once live, any user can message
```

---

### Q10: How do I handle users sending me old/cached messages?

**Answer:**
WhatsApp only delivers messages if they were sent <24 hours ago. After that:
- User can still send messages
- Your bot should respond
- But you can't reply to messages older than 24 hours

**Solution:**
```python
# In your handler, track timestamp
import time
MESSAGE_TIMEOUT = 24 * 60 * 60  # 24 hours in seconds

timestamp = int(message.get("timestamp", 0))
current_time = int(time.time())

if current_time - timestamp > MESSAGE_TIMEOUT:
    # Message is old, don't bother user with duplicate responses
    return

# Otherwise process normally
```

---

## Common Errors & Solutions

### Error: "WHATSAPP_TOKEN is not set in environment"

```python
# Solution 1: Add to .env
WHATSAPP_TOKEN=EAAM98LjIZCZBEBQzwBpmNFT00rUi8ThKZCmHlFVtC3...
PHONE_NUMBER_ID=976378462232992

# Solution 2: Verify .env is loaded
from dotenv import load_dotenv
load_dotenv(override=True)  # override=True is important

# Solution 3: Check Python is reading .env
import os
print(os.getenv("WHATSAPP_TOKEN"))  # Must not be None

# Solution 4: Restart backend after editing .env
# Changes to .env only take effect on restart
```

---

### Error: "No module named 'whatsapp'"

```bash
# Solution: Make sure whatsapp folder has __init__.py
ls rural-genai-backend/whatsapp/__init__.py

# If missing:
touch rural-genai-backend/whatsapp/__init__.py

# Then restart backend
```

---

### Error: "webhook.py imports sender but sender has error"

```python
# This happens when sender.py raises error at import time
# sender.py checks for WHATSAPP_TOKEN at import:

# PROBLEM:
if not WHATSAPP_TOKEN:
    raise RuntimeError("WHATSAPP_TOKEN not set")

# SOLUTION:
# Make sure .env is loaded BEFORE importing
# In main.py:
from dotenv import load_dotenv
load_dotenv(override=True)  # Do this FIRST

# THEN:
from whatsapp.webhook import router  # Now it works
```

---

### Error: "phonenumber module not installed"

```bash
# Solution:
pip install phonenumbers

# Or add to requirements.txt:
echo "phonenumbers" >> requirements.txt
pip install -r requirements.txt
```

---

### Error: asyncio.TimeoutError in handler

```python
# This means AI request took >40 seconds
# Solutions:

# 1. Increase timeout limit (flows.py)
async with httpx.AsyncClient(timeout=60.0) as client:  # Was 40

# 2. Add retry logic
for attempt in range(3):
    try:
        response = await client.post(url, json=payload, timeout=40)
        break
    except asyncio.TimeoutError:
        if attempt == 2:
            raise  # Give up after 3 tries
        await asyncio.sleep(1)  # Wait before retry

# 3. Check NVIDIA API status (might be slow)
# Try during off-peak hours
```

---

## Performance Issues

### Problem: Slow Responses

**Debug steps:**
```bash
# 1. Measure each step
time curl http://localhost:8000/whatsapp/send/health
# Should be <1 second

time curl http://localhost:8080/chat ...
# Should be 5-15 seconds (AI thinking)

# 2. Profile the fast handler
# Add logging at each step of flows.py
# time.time() before and after each call

# 3. Check database performance
# Slow MongoDB queries can cause delays
# Run: db.whatsapp_sessions.createIndex({"user_phone": 1})
```

**Common causes:**
- Slow NVIDIA API (wait 10-15 seconds is normal)
- Slow MongoDB (add indexes)
- Slow network
- Slow request queue building up

---

### Problem: Memory Grows Over Time

**Causes:**
- Memory leaks in async functions
- Message queue building up
- Too much data in memory

**Solution:**
```python
# Restart backend periodically (e.g., hourly)
# Or implement cleanup:

async def cleanup_old_sessions():
    """Remove sessions older than 30 days"""
    from datetime import datetime, timedelta
    
    coll = db["whatsapp_sessions"]
    cutoff = datetime.utcnow() - timedelta(days=30)
    
    result = await coll.delete_many({
        "last_seen": {"$lt": cutoff.isoformat()}
    })
    print(f"Deleted {result.deleted_count} old sessions")

# Schedule weekly
from apscheduler.schedulers.asyncio import AsyncIOScheduler
scheduler = AsyncIOScheduler()
scheduler.add_job(cleanup_old_sessions, 'interval', days=7)
scheduler.start()
```

---

## Production Readiness Checklist

### ✅ Configuration
- [ ] Using system user token (not temporary)
- [ ] WHATSAPP_TOKEN in production env
- [ ] PHONE_NUMBER_ID correct
- [ ] WHATSAPP_VERIFY_TOKEN is strong (random string)
- [ ] NVIDIA_API_KEY is valid
- [ ] MongoDB on production server

### ✅ Error Handling
- [ ] All async functions have try-catch
- [ ] User-friendly error messages
- [ ] Server errors don't expose stack traces
- [ ] Timeouts handled gracefully
- [ ] Rate limits respected

### ✅ Logging
- [ ] All message sends logged (with ID)
- [ ] All errors logged (with context)
- [ ] No sensitive data in logs (tokens, personal info)
- [ ] Logs rotated (don't fill disk)

### ✅ Monitoring
- [ ] Webhook delivery monitored
- [ ] Error rate tracked
- [ ] Response time monitored
- [ ] Database connection monitored
- [ ] Alerts set for failures

### ✅ Security
- [ ] HTTPS only (no HTTP)
- [ ] WHATSAPP_VERIFY_TOKEN validated
- [ ] Request size limits set (prevent DoS)
- [ ] SQL injection protection (using Motor/PyMongo)
- [ ] Rate limit on failed attempts

---

## Getting Help

### Where to look for answers:
1. **This document** - FAQ and common errors
2. [WhatsApp Cloud API Docs](https://developers.facebook.com/docs/whatsapp/cloud-api) - Official reference
3. **Backend logs** - Backend shows detailed error messages
4. **MongoDB logs** - Database errors if it's a DB issue
5. **ngrok logs** - If it's a network issue

### When creating bug report, include:
```
1. Exact error message (full traceback)
2. Steps to reproduce
3. What you expected to happen
4. Environment (local/prod, OS, Python version)
5. Relevant logs from:
   - Backend console
   - MongoDB logs
   - ngrok logs (if local testing)
```

---

## Quick Fixes Reference

| Problem | Quick Fix |
|---------|-----------|
| Token expired | Get new system user token from Meta |
| 401 error | Run `echo $WHATSAPP_TOKEN`, verify it's set |
| 403 error | Add number to test users in Meta Dashboard |
| Webhook not received | Verify ngrok URL in Meta Dashboard matches |
| Messages not sent | Check phone format: 919876543210 (country code first) |
| AI not responding | Check NVIDIA_API_KEY is set: `echo $NVIDIA_API_KEY` |
| Memory leak | Restart backend: `Ctrl+C` then `python main.py` |
| Database error | Check MongoDB running: `net start MongoDB` |
| Timeout | Increase from 40s to 60s in flows.py |
| Import error | Ensure `whatsapp/__init__.py` exists, do `touch` if not |

