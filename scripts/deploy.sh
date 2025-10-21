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

# Deploy platform applications
echo "Deploying platform applications..."
cd ../../apps/slack
# Add Slack deployment commands

cd ../discord
# Add Discord deployment commands

cd ../telegram
# Add Telegram deployment commands

cd ../whatsapp
# Add WhatsApp deployment commands

cd ../twitch
# Add Twitch deployment commands

echo "Deployment complete!"