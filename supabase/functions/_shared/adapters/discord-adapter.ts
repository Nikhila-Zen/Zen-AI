/**
 * ============================================
 * DISCORD PLATFORM ADAPTER
 * ============================================
 */

// @ts-ignore - Deno types
declare const Deno: any;

import {
  BasePlatformAdapter,
  StandardizedMessage,
  StandardizedResponse
} from '../platform-adapter.ts';

export class DiscordAdapter extends BasePlatformAdapter {
  readonly platform = 'discord' as const;
  
  private botToken: string;
  private webhookUrl: string;
  
  constructor() {
    super();
    this.botToken = Deno.env.get('DISCORD_BOT_TOKEN') || '';
    this.webhookUrl = Deno.env.get('DISCORD_WEBHOOK_URL') || '';
  }
  
  parseIncomingWebhook(payload: any, headers?: Headers): StandardizedMessage | null {
    try {
      console.log('🔍 Discord adapter parsing payload:', JSON.stringify(payload).substring(0, 200));
      
      // Handle Discord reaction events
      if (payload.t === 'MESSAGE_REACTION_ADD' && payload.d) {
        console.log('👍 Discord reaction detected');
        const data = payload.d;
        
        // Convert Discord emoji format
        let emoji = data.emoji.name;
        if (data.emoji.id) {
          // Custom emoji - use name only
          emoji = `:${data.emoji.name}:`;
        }
        
        return {
          messageId: data.message_id,
          userId: data.user_id,
          userInfo: {
            username: undefined,
            isBot: false
          },
          conversationId: data.channel_id,
          conversationInfo: {
            isGroup: data.guild_id !== undefined,
            isDM: data.guild_id === undefined,
            channelId: data.channel_id
          },
          content: {
            type: 'reaction',
            text: emoji
          },
          timestamp: Date.now(),
          rawPayload: payload
        };
      }
      
      // Handle custom Discord bot structure (eventType format)
      if (payload.eventType && payload.userId && payload.channelId) {
        console.log(`✅ Detected custom Discord bot format: ${payload.eventType}`);
        
        // Handle different event types
        if (payload.eventType === 'reaction') {
          // Reaction event
          return {
            messageId: payload.botMessageId || String(Date.now()),
            userId: payload.userId,
            userInfo: {
              username: payload.username || payload.userId,
              displayName: payload.username || payload.userId,
              isBot: false
            },
            conversationId: payload.channelId,
            conversationInfo: {
              isGroup: payload.guildId !== undefined,
              isDM: payload.guildId === undefined,
              channelId: payload.channelId
            },
            content: {
              type: 'reaction',
              text: payload.emoji || '👍'
            },
            timestamp: payload.timestamp || Date.now(),
            rawPayload: payload
          };
        }
        
        if (payload.eventType === 'command' || payload.eventType === 'summarize') {
          // Slash command event
          return {
            messageId: payload.messageId || String(Date.now()),
            userId: payload.userId,
            userInfo: {
              username: payload.username || payload.userId,
              displayName: payload.username || payload.userId,
              isBot: false
            },
            conversationId: payload.channelId,
            conversationInfo: {
              isGroup: payload.guildId !== undefined,
              isDM: payload.guildId === undefined,
              channelId: payload.channelId
            },
            content: {
              type: 'text',
              text: payload.prompt || payload.eventType
            },
            timestamp: payload.timestamp || Date.now(),
            rawPayload: payload
          };
        }
        
        // Handle message event (regular text messages)
        // Check if message has attachments
        if (payload.hasAttachments || payload.attachments) {
          const attachmentTypes = payload.attachments || [];
          const fileTypes = attachmentTypes.map((type: string) => type).join(', ') || 'files';
          
          return {
            messageId: payload.messageId || String(Date.now()),
            userId: payload.userId,
            userInfo: {
              username: payload.username || payload.userId,
              displayName: payload.username || payload.userId,
              isBot: false
            },
            conversationId: payload.channelId,
            conversationInfo: {
              isGroup: payload.guildId !== undefined,
              isDM: payload.guildId === undefined,
              channelId: payload.channelId,
              channelName: payload.channelName
            },
            content: {
              type: 'document',
              text: `📎 File upload detected (${fileTypes})`
            },
            timestamp: payload.timestamp || Date.now(),
            rawPayload: payload
          };
        }
        
        // Check if message is empty
        const messageText = payload.prompt || payload.content || '';
        if (!messageText || messageText.trim().length === 0) {
          return {
            messageId: payload.messageId || String(Date.now()),
            userId: payload.userId,
            userInfo: {
              username: payload.username || payload.userId,
              displayName: payload.username || payload.userId,
              isBot: false
            },
            conversationId: payload.channelId,
            conversationInfo: {
              isGroup: payload.guildId !== undefined,
              isDM: payload.guildId === undefined,
              channelId: payload.channelId,
              channelName: payload.channelName
            },
            content: {
              type: 'other',
              text: ''
            },
            timestamp: payload.timestamp || Date.now(),
            rawPayload: payload
          };
        }
        
        // Regular text message
        return {
          messageId: payload.messageId || String(Date.now()),
          userId: payload.userId,
          userInfo: {
            username: payload.username || payload.userId,
            displayName: payload.username || payload.userId,
            isBot: false
          },
          conversationId: payload.channelId,
          conversationInfo: {
            isGroup: payload.guildId !== undefined,
            isDM: payload.guildId === undefined,
            channelId: payload.channelId,
            channelName: payload.channelName
          },
          content: {
            type: 'text',
            text: messageText
          },
          timestamp: payload.timestamp || Date.now(),
          rawPayload: payload
        };
      }
      
      // Handle standard Discord Gateway structure
      const message = payload;
      
      if (!message.author || !message.content) {
        console.log('❌ Discord: Missing author or content');
        return null;
      }
      
      // Skip bot messages
      if (message.author.bot) {
        console.log('🤖 Skipping bot message from Discord');
        return null;
      }
      
      console.log('✅ Detected standard Discord Gateway format');
      return {
        messageId: message.id,
        userId: message.author.id,
        userInfo: {
          username: message.author.username,
          displayName: message.author.global_name || message.author.username,
          isBot: message.author.bot || false
        },
        conversationId: message.channel_id,
        conversationInfo: {
          isGroup: message.guild_id !== undefined,
          isDM: message.guild_id === undefined,
          channelId: message.channel_id
        },
        content: {
          type: 'text',
          text: message.content
        },
        timestamp: new Date(message.timestamp).getTime(),
        rawPayload: payload
      };
    } catch (error) {
      console.error('❌ Discord parse error:', error);
      return null;
    }
  }
  
  async sendMessage(
    conversationId: string,
    text: string,
    options?: { replyToMessageId?: string; threadId?: string }
  ): Promise<StandardizedResponse> {
    try {
      // For custom Discord bot architecture:
      // The Discord bot (discord-bot.ts) sends "thinking..." message and waits for response
      // The edge function just processes and returns - the bot will edit the thinking message
      // So we don't actually need to send anything here, just return success
      
      console.log('� Discord: Response prepared for bot to send');
      console.log(`   Channel: ${conversationId}`);
      console.log(`   Message: ${text.substring(0, 100)}...`);
      
      // Return success - the discord-bot.ts will handle actually sending the message
      return {
        success: true,
        messageId: options?.replyToMessageId || String(Date.now())
      };
      
    } catch (error) {
      console.error('❌ Discord sendMessage error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  async sendTypingIndicator(conversationId: string): Promise<void> {
    try {
      const url = `https://discord.com/api/v10/channels/${conversationId}/typing`;
      await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bot ${this.botToken}`
        }
      });
    } catch (error) {
      console.error('❌ Failed to send typing indicator:', error);
    }
  }
}

export const createDiscordAdapter = () => new DiscordAdapter();
