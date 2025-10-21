# @zenai/shared-types

Shared types for ZENAI chatbots.

## Overview
This package contains shared TypeScript types used across the ZENAI chatbot platform, providing type safety and consistency across all packages and platforms.

## Features
- Centralized database schema types
- Platform enum types
- Message and conversation interfaces
- User and reaction interfaces
- Configuration interfaces

## Usage
```typescript
import { User, Conversation, UserQuery, BotResponse } from '@zenai/shared-types';

const user: User = {
  id: 'user-id',
  platform: 'slack',
  platform_user_id: 'slack-user-id',
  // ...
};
```

## Types

### User
Represents a user across any supported platform.

### Conversation
Represents a conversation session.

### UserQuery
Represents a user's message/query.

### BotResponse
Represents the bot's response to a query.

### MessageReaction
Represents a user's reaction to a bot response.

### PlatformConfig
Represents configuration for a specific platform.

## Platform Support
- Slack
- Discord
- WhatsApp
- Telegram
- Twitch