/**
 * ============================================
 * SLACK PLATFORM ADAPTER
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

export class SlackAdapter extends BasePlatformAdapter {
  readonly platform = 'slack' as const;
  
  private botToken: string;
  
  constructor() {
    super();
    this.botToken = Deno.env.get('SLACK_BOT_TOKEN') || '';
  }
  
  parseIncomingWebhook(payload: any, headers?: Headers): StandardizedMessage | null {
    try {
      // Handle Slack Slash Commands (registered commands like /help)
      if (payload.command && payload.user_id && payload.channel_id) {
        console.log('⚡ Slack slash command detected:', payload.command);
        return {
          messageId: payload.trigger_id || String(Date.now()),
          userId: payload.user_id,
          userInfo: {
            username: payload.user_name,
            isBot: false
          },
          conversationId: payload.channel_id,
          conversationInfo: {
            isGroup: payload.channel_name !== 'directmessage',
            isDM: payload.channel_name === 'directmessage',
            channelId: payload.channel_id,
            threadId: undefined // Slash commands don't have threads
          },
          content: {
            type: 'text',
            text: payload.command + (payload.text ? ' ' + payload.text : '') // e.g., "/help" or "/info something"
          },
          timestamp: Date.now(),
          rawPayload: payload
        };
      }
      
      const event = payload.event;
      if (!event) return null;
      
      // Handle app mentions and direct messages
      if (event.type === 'app_mention' || event.type === 'message') {
        // Skip bot messages - check multiple fields
        if (event.bot_id || event.subtype === 'bot_message' || event.bot_profile) {
          console.log('🚫 Skipping bot message');
          return null;
        }
        
        // Skip messages without a user (system messages)
        if (!event.user) {
          console.log('🚫 Skipping message without user');
          return null;
        }
        
        // Skip file upload events (handle them separately)
        if (event.subtype === 'file_share') {
          console.log('📎 File upload detected');
          return {
            messageId: event.ts || event.client_msg_id,
            userId: event.user,
            userInfo: {
              username: event.username,
              isBot: false
            },
            conversationId: event.channel,
            conversationInfo: {
              isGroup: event.channel_type !== 'im',
              isDM: event.channel_type === 'im',
              channelId: event.channel,
              threadId: event.thread_ts // Only set if actually in a thread
            },
            content: {
              type: event.files?.[0]?.mimetype?.startsWith('image/') ? 'photo' : 'document',
              text: event.text || '',
              mediaUrl: event.files?.[0]?.url_private
            },
            timestamp: parseFloat(event.ts) * 1000,
            rawPayload: payload
          };
        }
        
        // Extract text and remove bot mention
        let text = event.text || '';
        if (event.type === 'app_mention') {
          // Remove <@BOTID> mention from text
          text = text.replace(/<@[A-Z0-9]+>/g, '').trim();
        }
        
        return {
          messageId: event.ts || event.client_msg_id,
          userId: event.user,
          userInfo: {
            username: event.username,
            isBot: false
          },
          conversationId: event.channel,
          conversationInfo: {
            isGroup: event.channel_type !== 'im',
            isDM: event.channel_type === 'im',
            channelId: event.channel,
            threadId: event.thread_ts // Only set if actually in a thread, NOT event.ts
          },
          content: {
            type: 'text',
            text
          },
          timestamp: parseFloat(event.ts) * 1000,
          rawPayload: payload
        };
      }
      
      // Handle reaction_added events
      if (event.type === 'reaction_added' && event.user && event.reaction) {
        console.log('👍 Slack reaction detected:', event.reaction);
        
        // Convert Slack reaction names to emojis
        const emojiMap: Record<string, string> = {
          '+1': '👍', 'thumbsup': '👍',
          '-1': '👎', 'thumbsdown': '👎',
          'heart': '❤️', 'red_heart': '❤️',
          'fire': '🔥',
          'star': '⭐',
          'clap': '👏',
          'raised_hands': '🙌',
          '100': '💯',
          'white_check_mark': '✅',
          'ok_hand': '👌',
          'muscle': '💪',
          'sparkles': '✨',
          'tada': '🎉',
          'x': '❌',
          'thinking_face': '🤔',
          'confused': '😕',
          'broken_heart': '💔',
          'eyes': '👀',
          'question': '❓',
          'blue_heart': '💙',
          'green_heart': '💚',
          'yellow_heart': '💛',
          'orange_heart': '🧡',
          'purple_heart': '💜',
          'angry': '😠',
          'rage': '😡',
          'disappointed': '😞',
          'pensive': '😔',
          'neutral_face': '😐',
          'upside_down_face': '🙃'
        };
        
        const emoji = emojiMap[event.reaction] || event.reaction;
        
        return {
          messageId: event.item.ts, // The message being reacted to
          userId: event.user,
          userInfo: {
            username: undefined,
            isBot: false
          },
          conversationId: event.item.channel,
          conversationInfo: {
            isGroup: true, // We don't have channel_type here
            isDM: false,
            channelId: event.item.channel,
            threadId: undefined
          },
          content: {
            type: 'reaction',
            text: emoji
          },
          timestamp: parseFloat(event.event_ts) * 1000,
          rawPayload: payload
        };
      }
      
      return null;
    } catch (error) {
      console.error('❌ Slack parse error:', error);
      return null;
    }
  }
  
  async sendMessage(
    conversationId: string,
    text: string,
    options?: { threadId?: string; messageId?: string }
  ): Promise<StandardizedResponse> {
    try {
      const url = 'https://slack.com/api/chat.postMessage';
      
      const body: any = {
        channel: conversationId,
        text
      };
      
      if (options?.threadId) {
        body.thread_ts = options.threadId;
      }
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.botToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      
      const data = await response.json();
      
      if (data.ok && data.ts) {
        return {
          success: true,
          messageId: data.ts
        };
      }
      
      return {
        success: false,
        error: data.error || 'Failed to send Slack message'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  async updateMessage(
    conversationId: string,
    messageId: string,
    newText: string
  ): Promise<StandardizedResponse> {
    try {
      const url = 'https://slack.com/api/chat.update';
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.botToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          channel: conversationId,
          ts: messageId,
          text: newText
        })
      });
      
      const data = await response.json();
      
      if (data.ok) {
        return {
          success: true,
          messageId: data.ts
        };
      }
      
      return {
        success: false,
        error: data.error || 'Failed to update Slack message'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  async sendTypingIndicator(conversationId: string, threadId?: string): Promise<void> {
    // Slack doesn't have a direct typing indicator API in the same way
    // We can send a temporary message that will be updated later
  }
  
  verifyWebhook(payload: any, headers?: Headers): WebhookVerification {
    // Handle URL verification challenge
    if (payload.type === 'url_verification') {
      return {
        isVerificationRequest: true,
        isValid: true,
        challenge: payload.challenge
      };
    }
    
    return { isVerificationRequest: false };
  }
}

export const createSlackAdapter = () => new SlackAdapter();
