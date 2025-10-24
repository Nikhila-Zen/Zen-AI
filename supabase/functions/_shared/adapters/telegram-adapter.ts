/**
 * ============================================
 * TELEGRAM PLATFORM ADAPTER
 * ============================================
 */

// @ts-ignore - Deno types
declare const Deno: any;

import {
  BasePlatformAdapter,
  StandardizedMessage,
  StandardizedResponse
} from '../platform-adapter.ts';

export class TelegramAdapter extends BasePlatformAdapter {
  readonly platform = 'telegram' as const;
  
  private botToken: string;
  
  constructor() {
    super();
    this.botToken = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
  }
  
  parseIncomingWebhook(payload: any, headers?: Headers): StandardizedMessage | null {
    try {
      const message = payload.message;
      if (!message) {
        // Handle reactions
        if (payload.message_reaction) {
          return this.parseReaction(payload.message_reaction);
        }
        return null;
      }
      
      const from = message.from;
      const chat = message.chat;
      
      // Determine message type and content
      let messageType: StandardizedMessage['content']['type'] = 'text';
      let text = message.text || message.caption || '';
      let mediaUrl: string | undefined;
      
      if (message.photo) {
        messageType = 'photo';
        mediaUrl = message.photo[message.photo.length - 1]?.file_id;
      } else if (message.video) {
        messageType = 'video';
        mediaUrl = message.video.file_id;
      } else if (message.audio || message.voice) {
        messageType = 'audio';
        mediaUrl = message.audio?.file_id || message.voice?.file_id;
      } else if (message.document) {
        messageType = 'document';
        mediaUrl = message.document.file_id;
      } else if (message.location) {
        messageType = 'location';
        text = `Location: ${message.location.latitude}, ${message.location.longitude}`;
      }
      
      return {
        messageId: String(message.message_id),
        userId: String(from.id),
        userInfo: {
          username: from.username,
          displayName: [from.first_name, from.last_name].filter(Boolean).join(' '),
          languageCode: from.language_code || 'en',
          isBot: from.is_bot || false
        },
        conversationId: String(chat.id),
        conversationInfo: {
          isGroup: chat.type === 'group' || chat.type === 'supergroup',
          isDM: chat.type === 'private',
          channelId: String(chat.id),
          channelName: chat.title
        },
        content: {
          type: messageType,
          text,
          mediaUrl,
          caption: message.caption
        },
        timestamp: message.date * 1000,
        rawPayload: payload
      };
    } catch (error) {
      console.error('❌ Telegram parse error:', error);
      return null;
    }
  }
  
  private parseReaction(reaction: any): StandardizedMessage | null {
    try {
      return {
        messageId: String(reaction.message_id),
        userId: String(reaction.user.id),
        userInfo: {
          username: reaction.user.username,
          displayName: [reaction.user.first_name, reaction.user.last_name].filter(Boolean).join(' '),
          isBot: false
        },
        conversationId: String(reaction.chat.id),
        conversationInfo: {
          isGroup: reaction.chat.type !== 'private',
          isDM: reaction.chat.type === 'private',
          channelId: String(reaction.chat.id)
        },
        content: {
          type: 'reaction',
          text: reaction.new_reaction?.[0]?.emoji || ''
        },
        timestamp: Date.now(),
        rawPayload: reaction
      };
    } catch (error) {
      console.error('❌ Telegram reaction parse error:', error);
      return null;
    }
  }
  
  async sendMessage(
    conversationId: string,
    text: string,
    options?: { replyToMessageId?: string }
  ): Promise<StandardizedResponse> {
    try {
      const url = `https://api.telegram.org/bot${this.botToken}/sendMessage`;
      
      const body: any = {
        chat_id: conversationId,
        text,
        parse_mode: 'Markdown'
      };
      
      if (options?.replyToMessageId) {
        body.reply_to_message_id = options.replyToMessageId;
      }
      
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      
      const data = await response.json();
      
      if (response.ok && data.result?.message_id) {
        return {
          success: true,
          messageId: String(data.result.message_id)
        };
      }
      
      return {
        success: false,
        error: data.description || 'Failed to send Telegram message'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  async sendTypingIndicator(conversationId: string): Promise<void> {
    try {
      const url = `https://api.telegram.org/bot${this.botToken}/sendChatAction`;
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: conversationId,
          action: 'typing'
        })
      });
    } catch (error) {
      console.error('❌ Failed to send typing indicator:', error);
    }
  }
}

export const createTelegramAdapter = () => new TelegramAdapter();
