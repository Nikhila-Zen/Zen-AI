# Telegram Events Handler - ZENAI

## Overview
This Supabase Edge Function handles all Telegram bot events for the ZENAI multi-platform chatbot ecosystem. It integrates seamlessly with the centralized database and shared AI modules.

## Features

✅ **Message Processing**
- Text message handling with AI responses
- Conversation context (uses last 5-10 messages)
- Typing indicators during processing
- Message validation (rejects non-text messages)

✅ **Slash Commands**
- `/start` - Welcome message and bot introduction
- `/help` - Display all available commands
- `/about` - Bot information and version
- `/clear` - Archive conversation history

✅ **Reaction Handling**
- Tracks emoji reactions to bot messages
- Stores reactions in centralized database
- Sends acknowledgment messages

✅ **Database Integration**
- User upsert with platform metadata
- Conversation management (active/archived)
- Query and response logging
- Reaction tracking

✅ **AI Integration**
- Google Gemini 2.5 Flash for responses
- Multilingual support (auto-detects language)
- Context-aware responses
- Token usage tracking

## Architecture

### Workflow
1. Telegram webhook → Edge Function
2. Parse and validate message
3. Upsert user in `users` table
4. Get/create conversation
5. Save user query
6. Generate AI response (with typing indicator)
7. Send response to user
8. Save bot response with metadata

### Shared Dependencies
- `_shared/cors.ts` - CORS headers
- `_shared/centralized-database.ts` - Database operations
- `_shared/gemini.ts` - AI response generation

## Environment Variables

Required secrets (set via `supabase secrets set`):
- `TELEGRAM_BOT_TOKEN` - From @BotFather
- `SUPABASE_URL` - Centralized database URL
- `SUPABASE_SERVICE_ROLE_KEY` - Database access key
- `GEMINI_API_KEY` - Google Gemini API key

## Deployment

```bash
# Deploy function
supabase functions deploy telegram-events

# Set secrets
supabase secrets set TELEGRAM_BOT_TOKEN=your_token_here
supabase secrets set GEMINI_API_KEY=your_key_here
```

## Webhook Setup

Set the Telegram webhook to point to your deployed function:
```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://<PROJECT_REF>.supabase.co/functions/v1/telegram-events"}'
```

## Message Types Supported

| Type | Status | Notes |
|------|--------|-------|
| Text | ✅ Supported | Full AI response |
| Images | ❌ Rejected | User notified |
| Documents | ❌ Rejected | User notified |
| Audio/Voice | ❌ Rejected | User notified |
| Video | ❌ Rejected | User notified |
| Stickers | ❌ Rejected | User notified |
| Location | ❌ Rejected | User notified |

## Database Schema

Uses the centralized multi-platform schema:
- `users` - Platform-agnostic user profiles
- `conversations` - Cross-platform conversation tracking
- `user_queries` - All incoming messages
- `bot_responses` - AI-generated replies
- `message_reactions` - User reactions

## Error Handling

- Invalid messages → User receives error message
- Database failures → Logged, user notified
- AI failures → Fallback error message
- Typing indicator → Always cleared on completion/error

## Code Quality

- **Zero dead code** - All functions are used
- **Zero duplication** - Leverages shared modules
- **TypeScript interfaces** - Type-safe implementation
- **Error boundaries** - Comprehensive error handling
- **Logging** - Detailed console logs for debugging

## Integration Notes

- **Slack code**: Completely untouched ✅
- **Shared modules**: Reused from `_shared/` ✅
- **Database schema**: Same centralized schema ✅
- **AI engine**: Same Gemini integration ✅

## Version
- Version: 2.0
- Last Updated: 2025-10-21
- Platform: Telegram (part of ZENAI ecosystem)
