#!/bin/bash

# Setup Telegram Webhook with Reaction Support
# This script configures the Telegram bot webhook to receive all update types including reactions

echo "🤖 Setting up Telegram Webhook with Reaction Support..."
echo ""

# Check if TELEGRAM_BOT_TOKEN is provided
if [ -z "$1" ]; then
  echo "❌ Error: Telegram bot token is required"
  echo "Usage: ./setup-telegram-webhook.sh <TELEGRAM_BOT_TOKEN>"
  echo ""
  echo "Get your token from: https://t.me/BotFather"
  exit 1
fi

TELEGRAM_BOT_TOKEN="$1"
WEBHOOK_URL="https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot"

echo "📡 Configuring webhook..."
echo "Webhook URL: $WEBHOOK_URL"
echo ""

# Set webhook with allowed_updates including message_reaction
RESPONSE=$(curl -s -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
  -H "Content-Type: application/json" \
  -d "{
    \"url\": \"${WEBHOOK_URL}\",
    \"allowed_updates\": [\"message\", \"message_reaction\", \"edited_message\", \"callback_query\"]
  }")

echo "Response: $RESPONSE"
echo ""

# Check if successful
if echo "$RESPONSE" | grep -q '"ok":true'; then
  echo "✅ Webhook configured successfully!"
  echo ""
  echo "Enabled updates:"
  echo "  - message (regular messages)"
  echo "  - message_reaction (reactions to messages) ⭐"
  echo "  - edited_message (message edits)"
  echo "  - callback_query (inline keyboard responses)"
  echo ""
  echo "Test your bot:"
  echo "  1. Send a message to your bot"
  echo "  2. React to the bot's response with an emoji 👍"
  echo "  3. The bot should respond to your reaction!"
else
  echo "❌ Failed to configure webhook"
  echo "Please check your bot token and try again"
fi
