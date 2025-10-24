# Unified Chatbot Webhook URLs

## Base URL
```
https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot
```

## Platform-Specific Webhook URLs

### 🟢 WhatsApp
**Callback URL for Meta App:**
```
https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=whatsapp
```

**Configuration Steps:**
1. Go to Meta Developer Portal → Your App → WhatsApp → Configuration
2. Set Callback URL to the URL above
3. Set Verify Token: `<your WHATSAPP_VERIFY_TOKEN>`
4. Subscribe to webhook fields: `messages`, `message_reactions`

### 🔵 Telegram
**Webhook URL:**
```
https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=telegram
```

**Setup Command:**
```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=telegram"}'
```

### 💼 Slack
**Request URL:**
```
https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=slack
```

**Configuration Steps:**
1. Go to Slack API → Your App → Event Subscriptions
2. Enable Events
3. Set Request URL to the URL above
4. Subscribe to bot events:
   - `message.im` (Direct messages)
   - `app_mention` (Mentions in channels)

### 🎮 Discord
**Interactions Endpoint URL:**
```
https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=discord
```

**Configuration Steps:**
1. Go to Discord Developer Portal → Your App → General Information
2. Set Interactions Endpoint URL to the URL above

### 🟣 Twitch
**Webhook URL:**
```
https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=twitch
```

**For Custom Integration:**
Send POST requests with this format:
```json
{
  "platform": "twitch",
  "userId": "user_id",
  "message": "Hello ZENAI!",
  "channelMetadata": {
    "channel": "#channelname",
    "username": "username",
    "displayName": "Display Name"
  }
}
```

## Testing Webhooks

### Test WhatsApp
```bash
curl -X POST "https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=whatsapp" \
  -H "Content-Type: application/json" \
  -d '{
    "entry": [{
      "changes": [{
        "value": {
          "messages": [{
            "from": "1234567890",
            "id": "msg123",
            "timestamp": "1234567890",
            "text": {"body": "Hello"},
            "type": "text"
          }],
          "contacts": [{
            "profile": {"name": "Test User"}
          }]
        }
      }]
    }]
  }'
```

### Test Telegram
```bash
curl -X POST "https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=telegram" \
  -H "Content-Type: application/json" \
  -d '{
    "message": {
      "message_id": 1,
      "from": {
        "id": 123456,
        "first_name": "Test",
        "username": "testuser"
      },
      "chat": {
        "id": 123456,
        "type": "private"
      },
      "text": "Hello",
      "date": 1234567890
    }
  }'
```

### Test Slack
```bash
curl -X POST "https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=slack" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "event_callback",
    "event": {
      "type": "message",
      "user": "U123",
      "text": "Hello",
      "channel": "C123",
      "ts": "1234567890.123",
      "channel_type": "im"
    }
  }'
```

### Test Twitch
```bash
curl -X POST "https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=twitch" \
  -H "Content-Type: application/json" \
  -d '{
    "platform": "twitch",
    "userId": "testuser123",
    "message": "Hello ZENAI!",
    "channelMetadata": {
      "channel": "#testchannel",
      "username": "testuser",
      "displayName": "Test User"
    }
  }'
```

## Webhook Verification

### WhatsApp Verification (GET)
Meta will send a GET request to verify your webhook:
```
GET https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=whatsapp&hub.mode=subscribe&hub.verify_token=YOUR_TOKEN&hub.challenge=CHALLENGE_STRING
```

### Slack Verification (POST)
Slack will send a POST request with `type: "url_verification"`:
```json
{
  "type": "url_verification",
  "challenge": "challenge_string"
}
```
Response: `{"challenge": "challenge_string"}`

## Environment Variables Required

Make sure these are set in Supabase:
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_VERIFY_TOKEN`
- `TELEGRAM_BOT_TOKEN`
- `SLACK_BOT_TOKEN`
- `DISCORD_BOT_TOKEN`
- `TWITCH_BOT_TOKEN` (optional)
- `GEMINI_API_KEY`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

## Troubleshooting

### 400 Bad Request
- Check if `?platform=<platform>` query parameter is included
- Verify the payload structure matches expected format

### 401 Unauthorized
- Function should have `verify_jwt: false` in `function.json`
- Check webhook is calling the correct URL

### 404 Not Found
- Verify the function is deployed: `npx supabase functions list`
- Check the URL is correct

### Bot responding to itself (Slack)
- Fixed: Bot messages are now filtered by `bot_id`, `bot_profile`, and missing `user` field

### Gemini 404 Error
- Fixed: Using `gemini-2.0-flash-thinking-exp-1219` model
- Alternative: Use `gemini-1.5-flash` for stable version
