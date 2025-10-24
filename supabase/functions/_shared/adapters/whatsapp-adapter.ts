/**
 * ============================================
 * WHATSAPP PLATFORM ADAPTER
 * ============================================
 */

// @ts-ignore - Deno types
declare const Deno: any;

import {
  BasePlatformAdapter,
  StandardizedMessage,
  StandardizedResponse,
  WebhookVerification
} from '../platform-adapter.ts';

export class WhatsAppAdapter extends BasePlatformAdapter {
  readonly platform = 'whatsapp' as const;
  
  private accessToken: string;
  private phoneNumberId: string;
  private verifyToken: string;
  
  constructor() {
    super();
    this.accessToken = Deno.env.get('WHATSAPP_ACCESS_TOKEN') || '';
    this.phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID') || '';
    this.verifyToken = Deno.env.get('WHATSAPP_VERIFY_TOKEN') || '';
  }
  
  parseIncomingWebhook(payload: any, headers?: Headers): StandardizedMessage | null {
    try {
      const entry = payload.entry?.[0];
      const changes = entry?.changes?.[0];
      const value = changes?.value;
      
      // Handle message
      const message = value?.messages?.[0];
      if (message) {
        const contact = value.contacts?.[0];
        const from = message.from;
        
        // Determine message type and content
        let messageType: StandardizedMessage['content']['type'] = 'text';
        let text = '';
        let mediaUrl: string | undefined;
        let caption: string | undefined;
        
        if (message.type === 'text') {
          messageType = 'text';
          text = message.text?.body || '';
        } else if (message.type === 'image') {
          messageType = 'photo';
          caption = message.image?.caption;
          mediaUrl = message.image?.id;
        } else if (message.type === 'video') {
          messageType = 'video';
          caption = message.video?.caption;
          mediaUrl = message.video?.id;
        } else if (message.type === 'audio' || message.type === 'voice') {
          messageType = 'audio';
          mediaUrl = message.audio?.id || message.voice?.id;
        } else if (message.type === 'document') {
          messageType = 'document';
          caption = message.document?.caption;
          mediaUrl = message.document?.id;
        } else if (message.type === 'location') {
          messageType = 'location';
        } else if (message.type === 'reaction') {
          messageType = 'reaction';
          // Extract the emoji from the reaction object
          text = message.reaction?.emoji || '';
          console.log('👍 WhatsApp reaction detected:', text);
        }
        
        return {
          messageId: message.id,
          userId: from,
          userInfo: {
            username: contact?.profile?.name || from,
            displayName: contact?.profile?.name,
            isBot: false
          },
          conversationId: from, // WhatsApp uses phone number as conversation ID
          conversationInfo: {
            isGroup: false,
            isDM: true,
            channelId: from
          },
          content: {
            type: messageType,
            text: text || caption || '',
            mediaUrl,
            caption
          },
          timestamp: parseInt(message.timestamp) * 1000,
          rawPayload: payload
        };
      }
      
      return null;
    } catch (error) {
      console.error('❌ WhatsApp parse error:', error);
      return null;
    }
  }
  
  async sendMessage(
    conversationId: string,
    text: string,
    options?: { replyToMessageId?: string }
  ): Promise<StandardizedResponse> {
    try {
      const url = `https://graph.facebook.com/v17.0/${this.phoneNumberId}/messages`;
      
      const body: any = {
        messaging_product: 'whatsapp',
        to: conversationId,
        type: 'text',
        text: { body: text }
      };
      
      if (options?.replyToMessageId) {
        body.context = { message_id: options.replyToMessageId };
      }
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      
      const data = await response.json();
      
      if (response.ok && data.messages?.[0]?.id) {
        return {
          success: true,
          messageId: data.messages[0].id
        };
      }
      
      return {
        success: false,
        error: data.error?.message || 'Failed to send WhatsApp message'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  verifyWebhook(payload: any, headers?: Headers): WebhookVerification {
    // Check if this is a GET request with verification parameters
    if (payload.mode && payload.token && payload.challenge) {
      const isValid = payload.mode === 'subscribe' && payload.token === this.verifyToken;
      return {
        isVerificationRequest: true,
        isValid,
        challenge: payload.challenge
      };
    }
    
    return { isVerificationRequest: false };
  }
  
  isValidMessageType(message: StandardizedMessage): boolean {
    // WhatsApp: accept text, reactions, and media with captions
    return message.content.type === 'text' || 
           message.content.type === 'reaction' ||
           (message.content.caption !== undefined && message.content.caption.length > 0);
  }
  
  /**
   * Send typing indicator by sending a temporary emoji message
   */
  async sendTypingIndicator(conversationId: string): Promise<{ messageId?: string }> {
    try {
      const url = `https://graph.facebook.com/v17.0/${this.phoneNumberId}/messages`;
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: conversationId,
          type: 'text',
          text: { body: '💬..' }
        })
      });
      
      const data = await response.json();
      console.log('✅ WhatsApp typing indicator sent:', data);
      
      // Return the message ID so we can delete it later if needed
      return { messageId: data.messages?.[0]?.id };
    } catch (error) {
      console.error('❌ Failed to send WhatsApp typing indicator:', error);
      return {};
    }
  }
  
  /**
   * Mark message as read
   */
  async markAsRead(messageId: string): Promise<void> {
    try {
      const url = `https://graph.facebook.com/v17.0/${this.phoneNumberId}/messages`;
      
      await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          status: 'read',
          message_id: messageId
        })
      });
      
      console.log('✅ WhatsApp message marked as read');
    } catch (error) {
      console.error('❌ Failed to mark WhatsApp message as read:', error);
    }
  }
}

export const createWhatsAppAdapter = () => new WhatsAppAdapter();
