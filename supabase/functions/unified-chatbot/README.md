# Unified Chatbot Edge Function

## Overview

A single, unified edge function that handles all chatbot platforms (WhatsApp, Telegram, Slack, Discord) with clean architecture, platform adapters, and centralized processing.

## Architecture

```
unified-chatbot/
├── index.ts                      # Main edge function entry point
├── function.json                 # Function configuration (JWT disabled)
├── deno.json                     # Deno configuration
└── _shared/                      # Shared modules
    ├── platform-adapter.ts       # Platform adapter interface
    ├── unified-message-processor.ts  # Core message processing logic
    ├── centralized-database.ts   # Database operations
    ├── gemini.ts                 # AI response generation
    └── adapters/
        ├── adapter-factory.ts    # Adapter factory & platform detection
        ├── whatsapp-adapter.ts   # WhatsApp implementation
        ├── telegram-adapter.ts   # Telegram implementation
        ├── slack-adapter.ts      # Slack implementation
        └── discord-adapter.ts    # Discord implementation
```

## Features

### ✅ Multi-Platform Support
- **WhatsApp**: Full webhook handling, message sending, verification
- **Telegram**: Message processing, reactions, typing indicators
- **Slack**: App mentions, DMs, message updates, typing indicators
- **Discord**: Basic message handling (extensible)

### ✅ Clean Architecture
- **Adapter Pattern**: Each platform has its own adapter implementing a standard interface
- **Standardized Messages**: All platforms convert to a common message format
- **Factory Pattern**: Automatic platform detection and adapter selection
- **Separation of Concerns**: Processing logic separated from platform-specific code

### ✅ Core Features
- **Centralized Database**: All platforms use the same database schema
- **AI Responses**: Powered by Google Gemini with conversation context
- **Conversation History**: Maintains context across messages
- **Slash Commands**: `/help`, `/start`, `/clear` supported across all platforms
- **Typing Indicators**: Shows when the bot is typing (platform-dependent)
- **Message Updates**: Updates status messages with responses (Slack)

## Webhook URLs

### Base URL
```
https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot
```

### Platform-Specific Endpoints
Use query parameter or URL path to specify platform:

**WhatsApp:**
```
https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=whatsapp
```

**Telegram:**
```
https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=telegram
```

**Slack:**
```
https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=slack
```

**Discord:**
```
https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=discord
```

## Environment Variables

Required environment variables (already configured in Supabase):
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY`
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_VERIFY_TOKEN`
- `TELEGRAM_BOT_TOKEN`
- `SLACK_BOT_TOKEN`
- `DISCORD_BOT_TOKEN` (optional)

## Platform Adapter Interface

All adapters implement this standard interface:

```typescript
interface PlatformAdapter {
  platform: PlatformType;
  parseIncomingWebhook(payload: any): StandardizedMessage | null;
  sendMessage(conversationId: string, text: string): Promise<StandardizedResponse>;
  updateMessage?(conversationId: string, messageId: string, text: string): Promise<StandardizedResponse>;
  verifyWebhook?(payload: any): WebhookVerification;
  sendTypingIndicator?(conversationId: string): Promise<void>;
  isValidMessageType(message: StandardizedMessage): boolean;
}
```

## Standardized Message Format

All platforms convert to this format:

```typescript
interface StandardizedMessage {
  messageId: string;
  userId: string;
  userInfo: {
    username?: string;
    displayName?: string;
    email?: string;
    languageCode?: string;
    isBot?: boolean;
  };
  conversationId: string;
  conversationInfo: {
    isGroup: boolean;
    isDM: boolean;
    channelId?: string;
    channelName?: string;
    threadId?: string;
  };
  content: {
    text?: string;
    type: 'text' | 'photo' | 'video' | 'audio' | 'document' | 'location' | 'reaction' | 'other';
    mediaUrl?: string;
    caption?: string;
  };
  timestamp: number;
  rawPayload: any;
}
```

## Message Processing Flow

1. **Webhook Received** → Platform detection
2. **Parse Message** → Convert to standardized format
3. **Validate** → Check message type
4. **Database** → Upsert user & conversation
5. **Context** → Get conversation history
6. **AI Generation** → Generate response with Gemini
7. **Send Response** → Send message back to platform
8. **Save** → Store response in database

## Adding New Platforms

To add a new platform:

1. Create adapter in `_shared/adapters/your-platform-adapter.ts`
2. Implement `PlatformAdapter` interface
3. Add to `AdapterFactory.createAdapter()`
4. Add platform detection logic to `AdapterFactory.detectPlatform()`

## Testing

Test each platform:

```bash
# WhatsApp
curl -X POST "https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=whatsapp" \
  -H "Content-Type: application/json" \
  -d '{"entry":[{"changes":[{"value":{"messages":[{"from":"1234567890","text":{"body":"Hello"}}]}}]}]}'

# Telegram
curl -X POST "https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=telegram" \
  -H "Content-Type: application/json" \
  -d '{"message":{"message_id":1,"from":{"id":123,"first_name":"Test"},"chat":{"id":123,"type":"private"},"text":"Hello"}}'

# Slack
curl -X POST "https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot?platform=slack" \
  -H "Content-Type: application/json" \
  -d '{"event":{"type":"message","user":"U123","channel":"C123","text":"Hello","ts":"1234567890.123"}}'
```

## Benefits

### Before (Multiple Functions)
- ❌ Duplicate code across functions
- ❌ Inconsistent patterns
- ❌ Hard to maintain
- ❌ Platform-specific bugs
- ❌ Repeated database logic

### After (Unified Function)
- ✅ Single source of truth
- ✅ Consistent patterns
- ✅ Easy to maintain
- ✅ Platform-agnostic core
- ✅ Shared database logic
- ✅ Easy to add new platforms
- ✅ Better testing
- ✅ Reduced deployment complexity

## Deployment

Deploy the unified function:

```bash
npx supabase functions deploy unified-chatbot --no-verify-jwt
```

## Migration Path

1. Deploy unified-chatbot
2. Test all platforms
3. Update webhook URLs
4. Verify functionality
5. Delete old individual functions

## Future Enhancements

- [ ] Twitch support
- [ ] Media handling (images, videos, files)
- [ ] Rich message formatting per platform
- [ ] Rate limiting
- [ ] Analytics dashboard
- [ ] Multi-language support
- [ ] Custom slash commands per platform
- [ ] Message queuing for high traffic
