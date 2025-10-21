# ZENAI Architecture

## Overview

ZENAI is a monorepo containing chatbots for multiple platforms (Slack, Discord, Telegram, WhatsApp, Twitch) that share a centralized database and AI processing logic.

## Project Structure

```
ZENAI/
├── src/
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── lib/
│   │   ├── database.ts
│   │   ├── gemini.ts
│   │   └── slashCommands.ts
│   └── types/
│       └── centralized-database.types.ts
├── supabase/
│   ├── functions/
│   │   ├── _shared/
│   │   ├── slack-events/
│   │   │   └── index.ts
│   │   ├── discord-events/
│   │   │   └── index.ts
│   │   ├── telegram-events/
│   │   │   └── index.ts
│   │   ├── whatsapp-events/
│   │   │   └── index.ts
│   │   └── twitch-events/
│   │       └── index.ts
│   ├── migrations/
│   └── config.toml
├── docs/
├── scripts/
├── package.json
└── tsconfig.json
```

## Platform Architecture

Each platform follows a similar architecture:
1. Platform-specific client (Slack Bolt, Discord.js, etc.)
2. Supabase Edge Function for processing all events and business logic
3. Shared database for storing conversations
4. Shared AI module for generating responses

## Data Flow

1. User sends message to platform bot
2. Platform sends webhook directly to Supabase Edge Function
3. Edge Function processes message, handles database operations, and generates AI responses
4. Response is sent back through platform client

## Code Organization

- **Supabase Edge Functions**: Contain the complete business logic for each platform including event handling, database operations, and AI processing
- **src/lib/**: Contains only shared TypeScript interfaces and minimal utilities
- **src/types/**: Contains additional shared TypeScript types
- **src/app/**: Contains frontend components for any dashboard or admin interface

## Dead Code Prevention

This architecture eliminates dead code and duplication by:
1. Placing all business logic directly in edge functions
2. Keeping only type definitions and minimal shared utilities in src/lib
3. Ensuring each platform's implementation is self-contained in its edge function

## Deployment

All platform bots are deployed as Supabase Edge Functions, with each platform having its own event handler that contains the complete business logic for that platform.