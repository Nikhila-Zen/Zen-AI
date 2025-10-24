#!/bin/bash

# Fix Telegram Connection - Update Webhook to Unified Chatbot
# This script updates your Telegram webhook to use the unified-chatbot endpoint

echo "🔧 Fixing Telegram Connection..."
echo ""

# Check if TELEGRAM_BOT_TOKEN is provided
if [ -z "$1" ]; then
  echo "❌ Error: Telegram bot token is required"
  echo "Usage: ./fix-telegram-connection.sh <TELEGRAM_BOT_TOKEN>"
  echo ""
  echo "Get your token from: https://t.me/BotFather"
  exit 1
fi

TELEGRAM_BOT_TOKEN="$1"
OLD_WEBHOOK_URL="https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/telegram-events"
NEW_WEBHOOK_URL="https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot"

echo "📋 Step 1: Checking current webhook configuration..."
echo ""
CURRENT_CONFIG=$(curl -s "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getWebhookInfo")
echo "$CURRENT_CONFIG" | jq '.'
echo ""

CURRENT_URL=$(echo "$CURRENT_CONFIG" | jq -r '.result.url')
echo "Current webhook URL: $CURRENT_URL"
echo ""

if [ "$CURRENT_URL" == "$NEW_WEBHOOK_URL" ]; then
  echo "✅ Webhook is already correctly configured!"
  echo ""
  echo "🔍 If you're still having issues, check:"
  echo "  1. Supabase logs: https://supabase.com/dashboard/project/ltrawmnvdrcetotvuhlf/logs"
  echo "  2. Try sending a test message to your bot"
  echo "  3. Check that TELEGRAM_BOT_TOKEN is set in Supabase secrets"
  exit 0
fi

echo "⚠️  Webhook needs to be updated!"
echo "   Old: $CURRENT_URL"
echo "   New: $NEW_WEBHOOK_URL"
echo ""

echo "📋 Step 2: Deleting old webhook..."
DELETE_RESPONSE=$(curl -s "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/deleteWebhook")
echo "$DELETE_RESPONSE" | jq '.'
echo ""

echo "📋 Step 3: Setting new webhook with reaction support..."
SET_RESPONSE=$(curl -s -X POST "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/setWebhook" \
  -H "Content-Type: application/json" \
  -d "{
    \"url\": \"${NEW_WEBHOOK_URL}\",
    \"allowed_updates\": [\"message\", \"message_reaction\", \"edited_message\", \"callback_query\"]
  }")

echo "$SET_RESPONSE" | jq '.'
echo ""

# Check if successful
if echo "$SET_RESPONSE" | grep -q '"ok":true'; then
  echo "✅ SUCCESS! Webhook updated to unified-chatbot!"
  echo ""
  echo "📡 Configuration:"
  echo "   Endpoint: unified-chatbot (all platforms in one)"
  echo "   URL: $NEW_WEBHOOK_URL"
  echo "   Enabled updates: message, message_reaction, edited_message, callback_query"
  echo ""
  echo "🧪 Test your bot now:"
  echo "   1. Send a message to your Telegram bot"
  echo "   2. You should see logs in Supabase for 'unified-chatbot'"
  echo "   3. React to the bot's response with 👍"
  echo "   4. Bot should respond to your reaction!"
  echo ""
  echo "📊 Check logs:"
  echo "   https://supabase.com/dashboard/project/ltrawmnvdrcetotvuhlf/logs/edge-functions"
else
  echo "❌ Failed to update webhook"
  echo "Please check your bot token and try again"
  exit 1
fi
