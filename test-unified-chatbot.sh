#!/bin/bash

# ============================================
# UNIFIED CHATBOT TEST SCRIPT
# ============================================
# Tests all platform endpoints

BASE_URL="https://ltrawmnvdrcetotvuhlf.supabase.co/functions/v1/unified-chatbot"

echo "🧪 Testing Unified Chatbot Edge Function"
echo "=========================================="
echo ""

# Test 1: WhatsApp
echo "📱 Testing WhatsApp..."
curl -X POST "${BASE_URL}?platform=whatsapp" \
  -H "Content-Type: application/json" \
  -d '{
    "entry": [{
      "changes": [{
        "value": {
          "messages": [{
            "from": "1234567890",
            "id": "test_msg_001",
            "timestamp": "1234567890",
            "text": {"body": "Hello from WhatsApp test"},
            "type": "text"
          }],
          "contacts": [{
            "profile": {"name": "Test User"}
          }]
        }
      }]
    }]
  }' \
  2>&1 | head -5
echo -e "\n"

# Test 2: Telegram
echo "✈️ Testing Telegram..."
curl -X POST "${BASE_URL}?platform=telegram" \
  -H "Content-Type: application/json" \
  -d '{
    "message": {
      "message_id": 123,
      "from": {
        "id": 123456789,
        "first_name": "Test",
        "last_name": "User",
        "username": "testuser"
      },
      "chat": {
        "id": 123456789,
        "type": "private"
      },
      "text": "Hello from Telegram test",
      "date": 1234567890
    }
  }' \
  2>&1 | head -5
echo -e "\n"

# Test 3: Slack
echo "💼 Testing Slack..."
curl -X POST "${BASE_URL}?platform=slack" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "event_callback",
    "event": {
      "type": "message",
      "user": "U123TEST",
      "text": "Hello from Slack test",
      "channel": "C123TEST",
      "ts": "1234567890.123456",
      "channel_type": "im"
    }
  }' \
  2>&1 | head -5
echo -e "\n"

# Test 4: Discord
echo "🎮 Testing Discord..."
curl -X POST "${BASE_URL}?platform=discord" \
  -H "Content-Type: application/json" \
  -d '{
    "id": "123456789",
    "channel_id": "987654321",
    "author": {
      "id": "111222333",
      "username": "testuser",
      "global_name": "Test User"
    },
    "content": "Hello from Discord test",
    "timestamp": "2025-10-22T10:00:00.000Z"
  }' \
  2>&1 | head -5
echo -e "\n"

# Test 5: Twitch
echo "🟣 Testing Twitch..."
curl -X POST "${BASE_URL}?platform=twitch" \
  -H "Content-Type: application/json" \
  -d '{
    "platform": "twitch",
    "userId": "testuser123",
    "message": "Hello from Twitch test",
    "channelMetadata": {
      "channel": "#testchannel",
      "username": "testuser",
      "displayName": "Test User"
    }
  }' \
  2>&1 | head -5
echo -e "\n"

# Test 6: WhatsApp Verification
echo "🔐 Testing WhatsApp Verification..."
curl -X GET "${BASE_URL}?platform=whatsapp&hub.mode=subscribe&hub.verify_token=test&hub.challenge=test123" \
  2>&1 | head -5
echo -e "\n"

# Test 7: Slack Verification
echo "🔐 Testing Slack Verification..."
curl -X POST "${BASE_URL}?platform=slack" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "url_verification",
    "challenge": "test_challenge_string"
  }' \
  2>&1 | head -5
echo -e "\n"

echo "=========================================="
echo "✅ All tests completed!"
echo ""
echo "Check the Supabase logs for detailed processing information:"
echo "https://supabase.com/dashboard/project/ltrawmnvdrcetotvuhlf/functions"
