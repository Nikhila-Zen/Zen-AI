# ZENAI - Centralized Chatbot Platform

ZENAI is a unified, multi-platform chatbot solution that leverages a centralized database architecture to provide consistent AI-powered responses across Slack, Discord, Telegram, WhatsApp, and Twitch. Built with a monorepo structure, it uses Supabase Edge Functions for serverless backend processing and Google's Gemini AI for intelligent responses.

## Table of Contents
- [Architecture Overview](#architecture-overview)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Core Components](#core-components)
- [Database Schema](#database-schema)
- [Edge Functions](#edge-functions)
- [Packages](#packages)
- [Frontend Dashboard](#frontend-dashboard)
- [Development Workflow](#development-workflow)
- [Deployment](#deployment)
- [Environment Variables](#environment-variables)

## Architecture Overview

ZENAI follows a clean, centralized architecture with the following key principles:

1. **Single Source of Truth**: All platform bots share a unified PostgreSQL database for consistent conversation history and user data
2. **Serverless Edge Functions**: Each platform's business logic is implemented as Supabase Edge Functions (Deno-based)
3. **Shared Libraries**: Common functionality is abstracted into reusable packages
4. **No Intermediate Layers**: Platform events are processed directly by edge functions without middleware
5. **Centralized AI Processing**: Google's Gemini AI is used across all platforms with consistent behavior

## Technology Stack

- **Frontend**: React with TypeScript (Next.js-style app directory)
- **Backend**: Supabase Edge Functions (Deno-based serverless functions)
- **Database**: Supabase PostgreSQL with centralized schema
- **AI**: Google Gemini 2.5 Flash
- **Build Tool**: Turbo for task orchestration
- **Language**: TypeScript 5+
- **Package Manager**: npm/yarn/pnpm
- **Architecture**: Monorepo with shared libraries and platform-specific edge functions

## Project Structure

```
ZENAI/
├── packages/                    # Shared libraries as npm packages
│   ├── ai/                     # AI utilities (Gemini integration)
│   ├── database/               # Database utilities and centralized schema operations
│   ├── platform-utils/         # Platform-specific utilities (Slack, Discord, etc.)
│   └── shared-types/           # Shared TypeScript interfaces and types
├── src/                        # Frontend dashboard and shared libraries
│   ├── app/                    # Next.js-style frontend components
│   │   ├── globals.css         # Global CSS styles
│   │   ├── layout.tsx          # Root layout component
│   │   └── page.tsx            # Main page component
│   ├── lib/                    # Shared libraries (database, gemini, slashCommands)
│   └── types/                  # Centralized TypeScript types
├── supabase/
│   ├── functions/              # Platform-specific edge functions
│   │   ├── _shared/            # Reusable modules (CORS, DB access, AI wrapper)
│   │   ├── discord-events/     # Discord bot event handler
│   │   ├── slack-commands/     # Slack slash command handler
│   │   ├── telegram-events/    # Telegram bot event handler
│   │   ├── twitch-events/      # Twitch event handler
│   │   ├── whatsapp-events/    # WhatsApp event handler
│   │   ├── zenai-slack-commands/ # ZenAI-specific Slack commands
│   │   ├── zenai-slack-events/ # ZenAI-specific Slack events
│   │   └── import_map.json     # Module import mappings for edge functions
│   └── config.toml             # Supabase configuration
├── apps/                       # Platform-specific applications (deprecated - now using Edge Functions only)
│   ├── discord/
│   ├── slack/
│   ├── telegram/
│   ├── twitch/
│   └── whatsapp/
├── scripts/                    # Automation and deployment scripts
│   └── deploy.sh               # Deployment script for edge functions
├── docs/                       # Documentation files
├── package.json                # Root package configuration with workspaces
├── tsconfig.json               # TypeScript configuration
└── turbo.json                  # Turbo build configuration
```

## Core Components

### 1. Supabase Edge Functions
Each platform has dedicated edge functions that handle all business logic:
- **discord-events**: Processes Discord bot events
- **slack-commands**: Handles Slack slash commands
- **telegram-events**: Processes Telegram bot events
- **twitch-events**: Handles Twitch events
- **whatsapp-events**: Processes WhatsApp events
- **zenai-slack-commands**: Handles ZenAI-specific Slack commands
- **zenai-slack-events**: Processes ZenAI-specific Slack events

### 2. Shared Libraries (packages/)
Reusable functionality abstracted into npm-style packages:

#### @zenai/ai
AI utilities including Google Gemini integration for generating responses with:
- Multilingual support
- Conversation context awareness
- Reaction sentiment analysis
- Token usage tracking

#### @zenai/database
Database utilities for interacting with the centralized Supabase schema:
- User management
- Conversation handling
- Message storage
- Reaction tracking
- Platform configuration

#### @zenai/platform-utils
Platform-specific utilities:
- Slack API helpers
- Slash command processors
- Message formatting

#### @zenai/shared-types
Shared TypeScript types used across all packages and platforms:
- Database schema interfaces
- API response types
- Platform-specific metadata

### 3. Frontend Dashboard (src/app/)
A React-based dashboard for monitoring and managing the chatbot platform:
- Conversation history viewer
- User statistics
- Platform configuration
- Real-time monitoring

## Database Schema

The centralized database schema supports all platforms with these core tables:

### users
Stores user information across all platforms:
- Platform-specific user IDs
- Display names and metadata
- Language preferences
- Activity tracking

### conversations
Tracks conversation threads:
- Platform and user associations
- Channel and thread information
- Status management (active, archived, deleted)
- Metadata for platform-specific features

### user_queries
Records user messages:
- Content and attachments
- Platform message IDs
- Timestamps and status

### bot_responses
Stores AI-generated responses:
- Content and metadata
- AI model information
- Token usage and processing times
- Error tracking

### message_reactions
Tracks user reactions to bot responses:
- Reaction types and timestamps
- User associations
- Platform information

### platform_configs
Platform-specific configuration:
- API endpoints and credentials
- Rate limiting
- Feature support flags

## Edge Functions

### Slack Implementation (zenai-slack-events)
Fully implemented Slack bot with:
- Direct messages and channel mentions
- Threaded conversations
- Emoji reactions with sentiment analysis
- File attachment rejection
- Conversation context preservation
- Real-time response generation

Key features:
- URL verification for webhook setup
- Message processing with Gemini AI
- Reaction sentiment analysis
- Typing indicators
- Conversation threading
- Database integration for context

### Telegram Implementation (telegram-events)
Fully implemented Telegram bot with:
- Message processing with AI responses
- Slash commands (/start, /help, /about, /clear)
- Emoji reaction handling and sentiment tracking
- Typing indicators
- Conversation context preservation
- Database integration for all interactions

### Twitch Implementation (twitch-events)
Fully implemented Twitch IRC bot integration with:
- HTTP API for external IRC bot communication
- Message processing with Gemini AI responses
- User metadata storage (badges, subscriber status, moderator flags)
- Channel-based conversation tracking
- Platform-specific metadata handling
- Centralized database integration
- Error handling and logging

**Architecture**: Uses external IRC bot (separate deployment) that communicates via HTTP with the Edge Function, following the same pattern as other platforms but adapted for Twitch's IRC protocol.

### Other Platform Functions
Platform edge functions:
- **discord-events**: Discord message and interaction handling (stub)
- **whatsapp-events**: WhatsApp message handling (stub)
- **twitch-events**: Twitch IRC bot integration with HTTP API

## Packages

### @zenai/ai
Located in [packages/ai/](file:///c%3A/Users/manoj/Downloads/ZENAI/packages/ai/), this package provides:
- Gemini AI initialization and configuration
- Response generation with context awareness
- Language detection for multilingual support
- Reaction sentiment analysis
- Conversation title generation

### @zenai/database
Located in [packages/database/](file:///c%3A/Users/manoj/Downloads/ZENAI/packages/database/), this package provides:
- Supabase client initialization
- User management (upsert, get, update)
- Conversation handling (create, update, archive)
- Message storage (queries, responses)
- Reaction processing (add, remove)
- Conversation history retrieval
- Platform configuration management

### @zenai/platform-utils
Located in [packages/platform-utils/](file:///c%3A/Users/manoj/Downloads/ZENAI/packages/platform-utils/), this package provides:
- Slack API helpers (message sending, user info)
- Slash command processors (clear, mute, stats)
- Request verification utilities

### @zenai/shared-types
Located in [packages/shared-types/](file:///c%3A/Users/manoj/Downloads/ZENAI/packages/shared-types/), this package provides:
- TypeScript interfaces for all database tables
- Platform-specific metadata types
- API response types
- Migration-related types

## Frontend Dashboard

The dashboard in [src/app/](file:///c%3A/Users/manoj/Downloads/ZENAI/src/app/) provides:
- Real-time conversation monitoring
- User statistics and analytics
- Platform configuration management
- Conversation history browsing
- Reaction sentiment analysis

Components:
- **layout.tsx**: Root layout with metadata
- **page.tsx**: Main dashboard page
- **globals.css**: Global styling

## Development Workflow

The project uses Turbo for task orchestration:

```bash
# Install dependencies
npm install

# Development server
npm run dev

# Build all packages and apps
npm run build

# Run linting
npm run lint

# Run tests
npm run test

# Deploy edge functions
npm run deploy
```

## Deployment

Deployment is handled through:
- [scripts/deploy.sh](file:///c%3A/Users/manoj/Downloads/ZENAI/scripts/deploy.sh): Custom script to deploy edge functions to Supabase
- Supabase Edge Functions run in a Deno runtime environment
- Environment variables must be configured before deployment
- Some platforms (like Twitch) require additional external service deployment for protocol handling

To deploy:
```bash
# Make script executable
chmod +x scripts/deploy.sh

# Run deployment
./scripts/deploy.sh
```

**Note**: The monorepo now uses Edge Functions exclusively for all platform integrations. Platform-specific applications in the `apps/` folder are deprecated and no longer used.

## Environment Variables

Required environment variables:
- `SUPABASE_URL`: Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service role key
- `GEMINI_API_KEY`: Google Gemini API key
- `SLACK_BOT_TOKEN`: Slack bot token (for Slack functions)
- `SLACK_SIGNING_SECRET`: Slack signing secret (for request verification)

Platform-specific variables:
- `DISCORD_BOT_TOKEN`: Discord bot token
- `TELEGRAM_BOT_TOKEN`: Telegram bot token
- `WHATSAPP_API_KEY`: WhatsApp API key
- `TWITCH_CLIENT_ID`: Twitch client ID
- `TWITCH_CLIENT_SECRET`: Twitch client secret