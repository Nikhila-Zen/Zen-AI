#!/bin/bash

# Deploy script for ZENAI monorepo

echo "Deploying ZENAI monorepo..."

# Deploy Supabase Edge Functions
echo "Deploying Supabase Edge Functions..."
cd supabase/functions
supabase functions deploy zenai-slack-events
supabase functions deploy slack-commands
supabase functions deploy telegram-events
supabase functions deploy discord-events
supabase functions deploy whatsapp-events
supabase functions deploy twitch-events

echo "All Edge Functions deployed successfully!"
echo "Note: Platform-specific IRC bots (like Twitch) require separate deployment."