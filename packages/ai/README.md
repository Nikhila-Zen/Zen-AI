# @zenai/ai

AI utilities for ZENAI chatbots.

## Overview
This package contains all AI-related functionality for the ZENAI chatbot platform, including integration with Google's Gemini AI model.

## Features
- Gemini AI response generation
- Conversation title generation
- Reaction-based response generation
- Language detection
- Context-aware responses

## Usage
```typescript
import { generateGeminiResponse } from '@zenai/ai';

const response = await generateGeminiResponse(
  prompt, 
  conversationId, 
  userId, 
  'gemini-2.5-flash'
);
```

## API

### generateGeminiResponse
Generates a response from the Gemini AI model.

### generateConversationTitle
Generates a title for a conversation based on the first message.

### generateReactionResponse
Generates a response based on user reactions to previous messages.

## Dependencies
- `@google/generative-ai`