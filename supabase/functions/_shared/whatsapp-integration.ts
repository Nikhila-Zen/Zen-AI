// WhatsApp Integration Hub
// This file brings together all WhatsApp functionality for easy import

// @ts-ignore - Deno types
declare const Deno: any;

// Core WhatsApp functionality
import { whatsappMessageProcessor } from './whatsapp-message-processor.ts';
import { whatsappCentralizedData } from './whatsapp-centralized-adapter.ts';
import { whatsappGeminiService } from './gemini.ts';
import { createWhatsAppProvider, formatPhoneNumber, isTargetNumber } from './whatsapp.ts';

export { whatsappMessageProcessor, whatsappCentralizedData, whatsappGeminiService, createWhatsAppProvider, formatPhoneNumber, isTargetNumber };

// Utilities
export { 
  generateReactionResponse, 
  shouldGenerateAIResponse, 
  prepareReactionContext 
} from './whatsapp-reaction-handler.ts';

// Supabase clients - using centralized connection
export { supabase } from './centralized-database.ts';

// Types
export type { 
  WhatsAppMessage, 
  WhatsAppProvider, 
  WhatsAppUserMetadata,
  WhatsAppConversationMetadata,
  User,
  Conversation,
  UserQuery,
  BotResponse,
  Message,
  ChatSession
} from './centralized-database.ts';

// Main processing function for WhatsApp webhooks
export async function processWhatsAppMessage(payload: Record<string, unknown>): Promise<string> {
  try {
    console.log('🔄 Processing WhatsApp webhook payload...');
    
    // Create WhatsApp provider
    const provider = createWhatsAppProvider();
    
    // Parse incoming message
    const message = provider.parseIncomingMessage(payload);
    if (!message) {
      console.log('❌ No valid message found in payload');
      return 'No valid message found';
    }
    
    console.log('✅ Message parsed successfully:', message.messageId);
    
    // Process the message
    const response = await whatsappMessageProcessor.processIncomingMessage(message);
    
    console.log('✅ Message processed successfully');
    return response;
    
  } catch (error) {
    console.error('❌ Error processing WhatsApp message:', error);
    return 'Error processing message';
  }
}

// Helper to validate webhook
export function validateWhatsAppWebhook(payload: Record<string, unknown>, signature?: string): boolean {
  const provider = createWhatsAppProvider();
  return provider.validateWebhook(payload, signature);
}

// Export main processor for direct use
export const whatsappProcessor = whatsappMessageProcessor;