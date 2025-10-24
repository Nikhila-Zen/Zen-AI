/**
 * ============================================
 * UNIFIED MESSAGE PROCESSOR
 * ============================================
 * Platform-agnostic message processing logic
 */

// @ts-ignore - Deno types
declare const Deno: any;

import { StandardizedMessage, PlatformAdapter } from './platform-adapter.ts';
import { CentralizedDB } from './centralized-database.ts';
import { generateGeminiResponse, generateConversationTitle } from './gemini.ts';

export interface ProcessingOptions {
  skipAIResponse?: boolean;
  updateMessageId?: string; // For platforms that support message updates (Slack)
}

export interface ProcessingResult {
  success: boolean;
  response?: string;
  error?: string;
  messageId?: string;
}

export class UnifiedMessageProcessor {
  /**
   * Process a standardized message from any platform
   */
  static async processMessage(
    message: StandardizedMessage,
    adapter: PlatformAdapter,
    options: ProcessingOptions = {}
  ): Promise<ProcessingResult> {
    try {
      console.log(`📨 Processing ${adapter.platform} message from user ${message.userId}`);
      
      // Mark message as read if supported
      if (adapter.markAsRead && message.messageId) {
        await adapter.markAsRead(message.messageId);
      }
      
      // Handle reactions separately
      if (message.content.type === 'reaction') {
        return await this.handleReaction(message, adapter);
      }
      
      // Handle empty messages
      if (!message.content.text || message.content.text.trim().length === 0) {
        console.log(`📝 Empty message detected from user ${message.userId}`);
        const emptyMsg = `📝 Please send a text message so I can help you! 😊`;
        
        await adapter.sendMessage(message.conversationId, emptyMsg, {
          threadId: message.conversationInfo.threadId,
          replyToMessageId: message.messageId
        });
        return { success: true, response: emptyMsg };
      }
      
      // Validate message type - reject non-text messages with friendly error
      if (!adapter.isValidMessageType(message)) {
        console.log(`🚫 Rejecting ${message.content.type} message`);
        
        let errorMsg = '';
        switch (message.content.type) {
          case 'photo':
            errorMsg = `📷 Sorry, I can only recognize and process text messages right now!\n\nI'd love to see your images, but I'm currently focused on text-based conversations. Please describe what you wanted to show me, and I'll do my best to help! 😊`;
            break;
          case 'video':
            errorMsg = `🎥 Sorry, I can only recognize and process text messages right now!\n\nVideo processing isn't available yet, but I'd be happy to help if you describe what's in the video or what you need assistance with! 😊`;
            break;
          case 'audio':
            errorMsg = `🎵 Sorry, I can only recognize and process text messages right now!\n\nI can't listen to audio files yet, but feel free to type out what you wanted to say and I'll be here to help! 😊`;
            break;
          case 'document':
            errorMsg = `📄 Sorry, I can only recognize and process text messages right now!\n\nDocument analysis isn't available yet, but if you can share the key points or questions about the document, I'd be happy to assist! 😊`;
            break;
          case 'location':
            errorMsg = `📍 Sorry, I can only recognize and process text messages right now!\n\nLocation-based features aren't available yet, but if you tell me about the place, I can try to help with information! 😊`;
            break;
          default:
            errorMsg = `❌ Sorry, I can only recognize and process text messages right now!\n\nPlease send me a text message and I'll be happy to help! 😊`;
        }
        
        await adapter.sendMessage(message.conversationId, errorMsg, {
          threadId: message.conversationInfo.threadId,
          replyToMessageId: message.messageId
        });
        return { success: true, response: errorMsg };
      }
      
      // Handle slash commands
      if (message.content.text?.startsWith('/')) {
        return await this.handleSlashCommand(message, adapter);
      }
      
      // Upsert user in centralized database
      const userResult = await CentralizedDB.upsertUser(
        adapter.platform,
        message.userId,
        {
          username: message.userInfo.username || null,
          display_name: message.userInfo.displayName || null,
          email: message.userInfo.email || null,
          language_code: message.userInfo.languageCode || 'en',
          is_bot: message.userInfo.isBot || false,
          platform_metadata: {
            conversationId: message.conversationId,
            channelId: message.conversationInfo.channelId,
            channelName: message.conversationInfo.channelName,
            threadId: message.conversationInfo.threadId
          }
        }
      );
      
      if (!userResult.success || !userResult.user) {
        console.error('❌ Failed to upsert user:', userResult.error);
        return { success: false, error: 'Failed to save user data' };
      }
      
      const dbUser = userResult.user;
      console.log('✅ User upserted:', dbUser.id);
      
      // Get or create conversation
      const conversationResult = await CentralizedDB.getOrCreateConversation(
        adapter.platform,
        dbUser.id,
        message.conversationInfo.channelId || message.conversationId,
        message.conversationInfo.threadId
      );
      
      if (!conversationResult.success || !conversationResult.conversation) {
        console.error('❌ Failed to get/create conversation:', conversationResult.error);
        return { success: false, error: 'Failed to create conversation' };
      }
      
      const conversation = conversationResult.conversation;
      console.log('🔄 Processing conversation:', conversation.id);
      
      // Save user query to database
      const queryResult = await CentralizedDB.saveUserQuery(
        conversation.id,
        dbUser.id,
        message.content.text || '',
        message.messageId,
        {
          platformMetadata: {
            channelId: message.conversationInfo.channelId,
            threadId: message.conversationInfo.threadId,
            messageType: message.content.type
          }
        }
      );
      
      if (!queryResult.success || !queryResult.query) {
        console.error('❌ Failed to save user query:', queryResult.error);
        return { success: false, error: 'Failed to save query' };
      }
      
      console.log('📝 User query saved to database');
      
      // Mark message as read if supported (WhatsApp)
      if ((adapter as any).markAsRead && message.messageId) {
        await (adapter as any).markAsRead(message.messageId);
      }
      
      // Send typing indicator if supported
      if (adapter.sendTypingIndicator) {
        await adapter.sendTypingIndicator(
          message.conversationId,
          message.conversationInfo.threadId
        );
      }
      
      // Send status message for platforms that support updates (Slack)
      let statusMessageId: string | undefined;
      if (adapter.updateMessage) {
        const statusResult = await adapter.sendMessage(
          message.conversationId,
          '⚡ Generating response...',
          { threadId: message.conversationInfo.threadId }
        );
        if (statusResult.success) {
          statusMessageId = statusResult.messageId;
        }
      }
      
      // Get conversation history for context
      const historyResult = await CentralizedDB.getConversationHistory(conversation.id, 10);
      let conversationContext = '';
      
      if (historyResult.success && historyResult.messages && historyResult.messages.length > 0) {
        conversationContext = historyResult.messages
          .map((msg: any) => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
          .join('\n');
        console.log('📚 Retrieved conversation context with', historyResult.messages.length, 'messages');
      }
      
      // Generate AI response
      const fullPrompt = conversationContext
        ? `Previous conversation:\n${conversationContext}\n\nUser: ${message.content.text}`
        : message.content.text || '';
      
      console.log('🤖 Generating AI response...');
      const aiResponse = await generateGeminiResponse(
        fullPrompt,
        conversation.id,
        message.userId,
        'gemini-2.5-flash',
        message.content.text || ''
      );
      
      if (!aiResponse.success || !aiResponse.response || aiResponse.response.trim() === '') {
        console.error('❌ AI response generation failed:', aiResponse.error);
        
        // Send user-friendly error message
        const errorMsg = aiResponse.error?.includes('overloaded') || aiResponse.error?.includes('503')
          ? '⚠️ Sorry, our AI service is experiencing high demand right now. Please try again in a few moments! 🔄'
          : aiResponse.error?.includes('quota') || aiResponse.error?.includes('429')
          ? '⚠️ We\'ve hit our API limit. Please try again in a minute! ⏳'
          : '❌ Sorry, I encountered an error generating a response. Please try again! 🔄';
        
        await adapter.sendMessage(
          message.conversationId,
          errorMsg,
          {
            threadId: message.conversationInfo.threadId,
            replyToMessageId: message.messageId
          }
        );
        
        return { 
          success: false, 
          error: aiResponse.error || 'Failed to generate AI response',
          response: errorMsg
        };
      }
      
      console.log('✅ AI response generated');
      
      // Send or update the response
      let finalMessageId: string | undefined;
      if (statusMessageId && adapter.updateMessage) {
        // Update existing status message
        const updateResult = await adapter.updateMessage(
          message.conversationId,
          statusMessageId,
          aiResponse.response
        );
        if (updateResult.success) {
          finalMessageId = statusMessageId;
        }
      }
      
      // Fallback: send new message if update failed or not supported
      if (!finalMessageId) {
        const sendResult = await adapter.sendMessage(
          message.conversationId,
          aiResponse.response,
          {
            threadId: message.conversationInfo.threadId,
            replyToMessageId: message.messageId
          }
        );
        if (sendResult.success) {
          finalMessageId = sendResult.messageId;
        }
      }
      
      // Save bot response to database
      if (finalMessageId) {
        await CentralizedDB.saveBotResponse(
          queryResult.query.id,
          conversation.id,
          aiResponse.response,
          {
            platformMessageId: finalMessageId,
            tokensUsed: aiResponse.tokensUsed,
            modelUsed: 'gemini-2.5-flash',
            processingTimeMs: aiResponse.processingTime,
            platformMetadata: {
              channelId: message.conversationInfo.channelId,
              threadId: message.conversationInfo.threadId
            }
          }
        );
        console.log('💾 Bot response saved to database');
      }
      
      // Update conversation title if it doesn't have one
      if (!conversation.title) {
        try {
          const title = await generateConversationTitle(message.content.text || '');
          if (title && title.trim()) {
            await CentralizedDB.updateConversation(conversation.id, { title: title.trim() });
            console.log('📝 Conversation title updated:', title.trim());
          }
        } catch (error) {
          console.error('⚠️ Failed to generate conversation title:', error);
        }
      }
      
      return {
        success: true,
        response: aiResponse.response,
        messageId: finalMessageId
      };
      
    } catch (error) {
      console.error('❌ Error processing message:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
  
  /**
   * Handle slash commands
   */
  private static async handleSlashCommand(
    message: StandardizedMessage,
    adapter: PlatformAdapter
  ): Promise<ProcessingResult> {
    const command = message.content.text?.split(' ')[0] || '';
    
    console.log(`🎯 Processing slash command: ${command}`);
    
    // Upsert user first to get database user ID
    const userResult = await CentralizedDB.upsertUser(
      adapter.platform,
      message.userId,
      {
        username: message.userInfo.username || null,
        display_name: message.userInfo.displayName || null,
        email: message.userInfo.email || null,
        language_code: message.userInfo.languageCode || 'en',
        is_bot: message.userInfo.isBot || false,
        platform_metadata: {
          conversationId: message.conversationId,
          channelId: message.conversationInfo.channelId,
          channelName: message.conversationInfo.channelName,
          threadId: message.conversationInfo.threadId
        }
      }
    );
    
    if (!userResult.success || !userResult.user) {
      console.error('❌ Failed to upsert user for slash command:', userResult.error);
      return { 
        success: false, 
        error: 'Failed to process command - user lookup failed' 
      };
    }
    
    const dbUser = userResult.user;
    console.log(`✅ User upserted for slash command: ${dbUser.id}`);
    
    // Mark message as read if supported (WhatsApp)
    if ((adapter as any).markAsRead && message.messageId) {
      await (adapter as any).markAsRead(message.messageId);
    }
    
    // Send typing indicator for slash commands
    if (adapter.sendTypingIndicator) {
      await adapter.sendTypingIndicator(
        message.conversationId,
        message.conversationInfo.threadId
      );
    }
    
    let responseText = '';
    
    switch (command.toLowerCase()) {
      case '/start':
      case '/help':
        responseText = `👋 *Welcome to ZENAI!*\n\nI'm your AI assistant powered by Google Gemini. Just send me a message and I'll help you out!\n\n*Available Commands:*\n\n/info - Learn what I can do\n/help - Show this message\n/new_chat - Start a new conversation\n/clear_chat - Clear current chat history\n/delete_chat - Delete current chat from database\n/delete_account - Delete your account and all data\n\nJust type your message to get started! 🚀`;
        break;
        
      case '/info':
        responseText = `ℹ️ *About ZENAI*\n\n*What I can do:*\n• Answer questions on any topic\n• Help with coding and technical problems\n• Provide creative writing assistance\n• Explain complex concepts\n• Have natural conversations\n• Remember context from our conversation\n\n*Available Commands:*\n/info - Show this information\n/help - Get help and see commands\n/new_chat - Start fresh conversation\n/clear_chat - Clear chat history\n/delete_chat - Delete current chat\n/delete_account - Delete your account\n\n*Supported Platforms:*\n✅ WhatsApp\n✅ Telegram\n✅ Slack\n✅ Discord\n✅ Twitch\n\n*Powered by:* Google Gemini 2.5 Flash`;
        break;
        
      case '/new_chat':
        // Create a new conversation by archiving the current one
        try {
          // Get current conversation
          const conversationResult = await CentralizedDB.getOrCreateConversation(
            adapter.platform,
            dbUser.id,  // Use database user ID
            message.conversationInfo.channelId || message.conversationId,
            message.conversationInfo.threadId
          );
          
          if (conversationResult.success && conversationResult.conversation) {
            // Archive the current conversation
            await CentralizedDB.archiveConversation(conversationResult.conversation.id);
            
            responseText = `✨ *New conversation started!*\n\nYour previous conversation has been archived. All your data is saved in the database.\n\nWhat would you like to talk about?`;
          } else {
            responseText = `❌ Failed to start new conversation. Please try again.`;
          }
        } catch (error) {
          console.error('❌ Error creating new conversation:', error);
          responseText = `❌ Error starting new conversation: ${error instanceof Error ? error.message : 'Unknown error'}`;
        }
        break;
        
      case '/clear_chat':
        // Clear conversation messages
        try {
          // Get current conversation
          const conversationResult = await CentralizedDB.getOrCreateConversation(
            adapter.platform,
            dbUser.id,  // Use database user ID
            message.conversationInfo.channelId || message.conversationId,
            message.conversationInfo.threadId
          );
          
          if (conversationResult.success && conversationResult.conversation) {
            const clearResult = await CentralizedDB.clearConversation(conversationResult.conversation.id);
            
            if (clearResult.success) {
              if (adapter.platform === 'whatsapp') {
                responseText = `🗑️ *Chat history cleared!*\n\nAll messages have been removed from the database, but they remain visible here.\n\n*To clear WhatsApp chat locally:*\n1. Open this chat\n2. Tap on my name at the top\n3. Scroll down and tap "Clear Chat"\n4. Confirm deletion\n\nYour conversation starts fresh now! 🎉`;
              } else {
                responseText = `🗑️ *Chat history cleared!*\n\nAll messages have been removed from the database.\n\nYou can start a fresh conversation now! 🎉`;
              }
            } else {
              responseText = `❌ Failed to clear chat: ${clearResult.error}`;
            }
          } else {
            responseText = `❌ Failed to find conversation. Please try again.`;
          }
        } catch (error) {
          console.error('❌ Error clearing conversation:', error);
          responseText = `❌ Error clearing chat: ${error instanceof Error ? error.message : 'Unknown error'}`;
        }
        break;
        
      case '/delete_chat':
        // Delete entire conversation
        try {
          // Get current conversation
          const conversationResult = await CentralizedDB.getOrCreateConversation(
            adapter.platform,
            dbUser.id,  // Use database user ID
            message.conversationInfo.channelId || message.conversationId,
            message.conversationInfo.threadId
          );
          
          if (conversationResult.success && conversationResult.conversation) {
            const deleteResult = await CentralizedDB.deleteConversation(conversationResult.conversation.id);
            
            if (deleteResult.success) {
              responseText = `🗑️ *Chat deleted successfully!*\n\nThis conversation and all its messages have been permanently deleted from the database.\n\nYou can start a new conversation anytime! 👋`;
            } else {
              responseText = `❌ Failed to delete chat: ${deleteResult.error}`;
            }
          } else {
            responseText = `❌ Failed to find conversation. Please try again.`;
          }
        } catch (error) {
          console.error('❌ Error deleting conversation:', error);
          responseText = `❌ Error deleting chat: ${error instanceof Error ? error.message : 'Unknown error'}`;
        }
        break;
        
      case '/delete_account':
        // Delete user account and all data
        try {
          // Use the already upserted user
          const deleteResult = await CentralizedDB.deleteUser(dbUser.id);
          
          if (deleteResult.success) {
            responseText = `⚠️ *Account deleted successfully!*\n\nYour account and ALL associated data have been permanently deleted:\n✓ User profile\n✓ All conversations\n✓ All messages\n✓ All preferences\n\nThis action cannot be undone.\n\nIf you message me again, a new account will be created. Goodbye! 👋`;
          } else {
            responseText = `❌ Failed to delete account: ${deleteResult.error}`;
          }
        } catch (error) {
          console.error('❌ Error deleting user account:', error);
          responseText = `❌ Error deleting account: ${error instanceof Error ? error.message : 'Unknown error'}`;
        }
        break;
        
      default:
        // Process unknown commands as regular messages
        responseText = `❓ *Unknown command:* ${command}\n\nUse /help to see available commands.`;
        break;
    }
    
    // Send the response
    console.log(`📤 Sending slash command response: ${responseText.substring(0, 50)}...`);
    const sendResult = await adapter.sendMessage(message.conversationId, responseText, {
      threadId: message.conversationInfo.threadId,
      replyToMessageId: message.messageId
    });
    
    if (!sendResult.success) {
      console.error('❌ Failed to send slash command response:', sendResult.error);
      return { 
        success: false, 
        error: `Failed to send command response: ${sendResult.error}` 
      };
    }
    
    console.log('✅ Slash command response sent successfully');
    return { 
      success: true, 
      response: responseText,
      messageId: sendResult.messageId
    };
  }

  /**
   * Handle emoji reactions to messages
   */
  private static async handleReaction(
    message: StandardizedMessage,
    adapter: PlatformAdapter
  ): Promise<ProcessingResult> {
    try {
      console.log(`😊 Processing reaction from user ${message.userId}`);
      
      // Get the reaction emoji
      const reactionEmoji = message.content.text || '👍';
      
      // Note: Reactions are saved in the conversation history automatically
      // We just need to acknowledge and respond to them
      console.log(`😊 Reaction detected: ${reactionEmoji}`);
      
      // Analyze the sentiment of the reaction
      const sentiment = this.analyzeReactionSentiment([reactionEmoji]);
      
      // Generate a contextual response based on the reaction
      let responseText = '';
      
      if (sentiment === 'positive') {
        const responses = [
          `I'm glad that was helpful! 😊 Anything else you'd like to know?`,
          `Happy to help! 🎉 Feel free to ask me anything else!`,
          `Awesome! 🌟 Let me know if you need more assistance!`,
          `Thanks for the feedback! 💙 I'm here if you need anything else!`,
          `That's great! 👍 How else can I assist you?`,
          `So pleased to help! ✨ What else would you like to explore?`
        ];
        responseText = responses[Math.floor(Math.random() * responses.length)];
      } else if (sentiment === 'laughing') {
        const responses = [
          `Haha, glad I could make you smile! 😄 What else can I help with?`,
          `😂 Love the reaction! Need anything else?`,
          `Glad you enjoyed that! 🤣 What's next?`,
          `😆 Happy to entertain! What else would you like to know?`
        ];
        responseText = responses[Math.floor(Math.random() * responses.length)];
      } else if (sentiment === 'surprised') {
        const responses = [
          `Wow, surprising right? 😮 Want to know more?`,
          `🤯 Thought that might surprise you! Any questions?`,
          `Interesting stuff! 😲 Should I elaborate?`,
          `😱 Wild, isn't it? What else would you like to explore?`
        ];
        responseText = responses[Math.floor(Math.random() * responses.length)];
      } else if (sentiment === 'negative') {
        const responses = [
          `I'm sorry that wasn't quite right. 😔 Let me try to help better - what specifically would you like me to clarify?`,
          `Oops, looks like I missed the mark! 😕 Could you tell me more about what you need?`,
          `I apologize if that wasn't helpful. 🙏 How can I improve my response?`,
          `Sorry about that! 😔 Let me know how I can do better!`,
          `I see you're not satisfied. 😞 Please tell me what went wrong so I can help properly!`
        ];
        responseText = responses[Math.floor(Math.random() * responses.length)];
      } else if (sentiment === 'curious') {
        const responses = [
          `Interesting! 🤔 Want to explore this topic more?`,
          `Got a question about that? 💭 I'm here to help!`,
          `Need more details? 📚 Just ask!`,
          `Thinking it over? 🤓 Let me know if you need clarification!`,
          `👀 Caught your attention? What would you like to know?`
        ];
        responseText = responses[Math.floor(Math.random() * responses.length)];
      } else {
        // Mixed or unclear sentiment - acknowledge without commitment
        const responses = [
          `Thanks for the reaction! 😊 Let me know if you need anything else!`,
          `Got it! 👌 What else can I help you with?`,
          `Noted! 📝 Feel free to ask me anything!`
        ];
        responseText = responses[Math.floor(Math.random() * responses.length)];
      }
      
      // Send typing indicator
      if (adapter.sendTypingIndicator) {
        await adapter.sendTypingIndicator(message.conversationId, message.conversationInfo.threadId);
      }
      
      // Send the contextual response
      const sendResult = await adapter.sendMessage(message.conversationId, responseText, {
        threadId: message.conversationInfo.threadId
      });
      
      if (!sendResult.success) {
        console.error('❌ Failed to send reaction response:', sendResult.error);
        return { success: false, error: `Failed to send reaction response: ${sendResult.error}` };
      }
      
      console.log('✅ Reaction processed and response sent');
      return { 
        success: true, 
        response: responseText,
        messageId: sendResult.messageId
      };
      
    } catch (error) {
      console.error('❌ Error handling reaction:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Analyze sentiment from emoji reactions
   */
  private static analyzeReactionSentiment(reactions: string[]): string {
    if (reactions.length === 0) return 'neutral';

    // Define emoji sentiment categories with more specific mappings
    const positive = ['👍', '❤️', '😍', '🔥', '⭐', '👏', '🙌', '💯', '✅', '👌', '💪', '✨', '🎉', '♥️', '💙', '💚', '💛', '🧡', '💜', '😊', '😃', '😄', '🥰', '😘'];
    const negative = ['👎', '❌', '😠', '😡', '😞', '😔', '😕', '💔', '😢', '😭', '😤'];
    const curious = ['👀', '🤔', '🧐', '💭', '❓', '🤷', '🤨'];
    const neutral = ['😐', '😶', '🙃'];
    const laughing = ['😂', '🤣', '😆', '😅'];
    const surprised = ['😮', '😲', '🤯', '😱'];

    // Check each reaction category
    const positiveCount = reactions.filter(r => 
      positive.some(p => r.includes(p) || p.includes(r))
    ).length;
    
    const negativeCount = reactions.filter(r => 
      negative.some(n => r.includes(n) || n.includes(r))
    ).length;
    
    const curiousCount = reactions.filter(r => 
      curious.some(c => r.includes(c) || c.includes(r))
    ).length;
    
    const laughingCount = reactions.filter(r => 
      laughing.some(l => r.includes(l) || l.includes(r))
    ).length;
    
    const surprisedCount = reactions.filter(r => 
      surprised.some(s => r.includes(s) || s.includes(r))
    ).length;

    // Return most dominant sentiment
    if (laughingCount > 0) {
      return 'laughing';
    } else if (surprisedCount > 0) {
      return 'surprised';
    } else if (positiveCount > negativeCount && positiveCount > curiousCount) {
      return 'positive';
    } else if (negativeCount > positiveCount) {
      return 'negative';
    } else if (curiousCount > 0) {
      return 'curious';
    } else if (reactions.some(r => neutral.some(n => r.includes(n)))) {
      return 'neutral';
    }
    
    return 'mixed';
  }
}
