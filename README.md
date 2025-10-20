# ZENAI - Centralized Chatbot Monorepo

This repository contains the unified codebase for all chatbots (Slack, Discord, Telegram, WhatsApp, Twitch) using a centralized database architecture.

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

## Getting Started

1. Clone this repository
2. Install dependencies with `npm install`
3. Set up environment variables
4. Deploy edge functions to Supabase
5. Configure platform-specific webhooks

## Development

Each platform bot is implemented as a Supabase Edge Function that contains the complete business logic. The src/lib directory contains only shared TypeScript interfaces and minimal utilities.

## Architecture

This is a clean architecture with no dead code or duplication:

- **Supabase Edge Functions**: Contain all business logic for each platform
- **src/lib/**: Contains only shared TypeScript interfaces
- **src/app/**: Contains frontend components for dashboard/admin interface

All platform events are handled directly by edge functions without any intermediary layers.