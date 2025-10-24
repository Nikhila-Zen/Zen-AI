#!/bin/bash

# Check Telegram Webhook Configuration
# This script shows you what webhook URL your Telegram bot is currently using

echo "🔍 Checking Telegram Webhook Configuration..."
echo ""

# Check if TELEGRAM_BOT_TOKEN is provided
if [ -z "$1" ]; then
  echo "❌ Error: Telegram bot token is required"
  echo "Usage: ./check-telegram-webhook.sh <TELEGRAM_BOT_TOKEN>"
  echo ""
  echo "Get your token from: https://t.me/BotFather"
  exit 1
fi

TELEGRAM_BOT_TOKEN="$1"

echo "📡 Fetching webhook info from Telegram API..."
echo ""

# Get webhook info
curl -s "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getWebhookInfo" | jq '.'

echo ""
echo "Expected webhook URL for unified-chatbot:"
echo "  https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot"
echo ""
echo "Old webhook URL (if you had it before):"
echo "  https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/telegram-events"
echo ""
