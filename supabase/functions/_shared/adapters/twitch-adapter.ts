/**
 * ============================================
 * TWITCH PLATFORM ADAPTER
 * ============================================
 */

// @ts-ignore - Deno types
declare const Deno: any;

import {
  BasePlatformAdapter,
  StandardizedMessage,
  StandardizedResponse
} from '../platform-adapter.ts';

export class TwitchAdapter extends BasePlatformAdapter {
  readonly platform = 'twitch' as const;
  
  private botToken: string;
  
  constructor() {
    super();
    this.botToken = Deno.env.get('TWITCH_BOT_TOKEN') || '';
  }
  
  parseIncomingWebhook(payload: any, headers?: Headers): StandardizedMessage | null {
    try {
      // Handle custom webhook format
      if (payload.platform === 'twitch' && payload.userId && payload.message) {
        const channelMeta = payload.channelMetadata || {};
        
        return {
          messageId: `twitch_${Date.now()}_${Math.random()}`,
          userId: payload.userId,
          userInfo: {
            username: channelMeta.username || payload.userId,
            displayName: channelMeta.displayName || channelMeta.username || payload.userId,
            isBot: false
          },
          conversationId: channelMeta.channel || payload.userId,
          conversationInfo: {
            isGroup: true,
            isDM: false,
            channelId: channelMeta.channel || payload.userId,
            channelName: channelMeta.channel
          },
          content: {
            type: 'text',
            text: payload.message
          },
          timestamp: Date.now(),
          rawPayload: payload
        };
      }
      
      // Handle Twitch EventSub format (if using official EventSub)
      if (payload.subscription && payload.event) {
        const event = payload.event;
        
        // Handle channel.chat.message event
        if (payload.subscription.type === 'channel.chat.message') {
          return {
            messageId: event.message_id || `twitch_${Date.now()}`,
            userId: event.chatter_user_id,
            userInfo: {
              username: event.chatter_user_login,
              displayName: event.chatter_user_name,
              isBot: false
            },
            conversationId: event.broadcaster_user_id,
            conversationInfo: {
              isGroup: true,
              isDM: false,
              channelId: event.broadcaster_user_id,
              channelName: event.broadcaster_user_login
            },
            content: {
              type: 'text',
              text: event.message?.text || ''
            },
            timestamp: new Date(payload.event.timestamp || Date.now()).getTime(),
            rawPayload: payload
          };
        }
      }
      
      return null;
    } catch (error) {
      console.error('❌ Twitch parse error:', error);
      return null;
    }
  }
  
  async sendMessage(
    conversationId: string,
    text: string,
    options?: any
  ): Promise<StandardizedResponse> {
    try {
      // For custom Twitch bot architecture:
      // The Twitch bot sends message to edge function and waits for response
      // The edge function just processes and returns - the bot will send the message in Twitch chat
      // So we don't actually need to send anything here, just return success
      
      console.log('📤 Twitch: Response prepared for bot to send');
      console.log(`   Channel: ${conversationId}`);
      console.log(`   Message: ${text.substring(0, 100)}...`);
      
      // Return success - the Twitch bot will handle actually sending the message
      return {
        success: true,
        messageId: `twitch_sent_${Date.now()}`
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  async sendTypingIndicator(conversationId: string): Promise<void> {
    // Twitch doesn't have typing indicators for chat
    console.log('ℹ️ Twitch: Typing indicators not supported');
  }
}

export const createTwitchAdapter = () => new TwitchAdapter();
