# @zenai/platform-utils

Platform utilities for ZENAI chatbots.

## Overview
This package contains platform-specific utilities for the ZENAI chatbot platform, including Slack integration and slash command handling.

## Features
- Slack API integration (send, update, delete messages)
- Slash command handling (clear, delete, mute)
- Reaction processing
- User information retrieval
- Message validation

## Usage
```typescript
import { sendSlackMessage } from '@zenai/platform-utils';

const response = await sendSlackMessage(channelId, text, threadTs);
```

## API

### sendSlackMessage
Sends a message to a Slack channel.

### updateSlackMessage
Updates an existing Slack message.

### clearScreenMessages
Clears bot messages from a Slack channel.

### clearConversation
Soft deletes a conversation.

### deleteConversationData
Hard deletes a conversation and all related data.

## Dependencies
- Slack API