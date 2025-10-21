# @zenai/database

Database utilities for ZENAI chatbots.

## Overview
This package contains all database-related functionality for the ZENAI chatbot platform, including operations for users, conversations, messages, and reactions using a centralized multi-platform schema.

## Features
- User management (upsert, get, update)
- Conversation management (create, get, update, archive)
- Message handling (save queries and responses)
- Reaction handling (add, remove)
- Conversation history retrieval
- Platform configuration management

## Usage
```typescript
import { CentralizedDB } from '@zenai/database';

const userResult = await CentralizedDB.upsertUser('slack', userId);
const conversationResult = await CentralizedDB.getOrCreateConversation('slack', userId, channelId);
```

## API

### CentralizedDB.upsertUser
Creates or updates a user in the database.

### CentralizedDB.getOrCreateConversation
Gets an existing conversation or creates a new one.

### CentralizedDB.saveUserQuery
Saves a user's message to the database.

### CentralizedDB.saveBotResponse
Saves the bot's response to the database.

### CentralizedDB.getConversationHistory
Retrieves the conversation history for context-aware responses.

## Dependencies
- `@supabase/supabase-js`