// @ts-ignore - Deno types
declare const Deno: any;

import { whatsappCentralizedData } from './whatsapp-centralized-adapter.ts';
import { whatsappGeminiService } from './gemini.ts';
import { generateReactionResponse, shouldGenerateAIResponse } from './whatsapp-reaction-handler.ts';
import { createWhatsAppProvider, formatPhoneNumber } from './whatsapp.ts';
import type { WhatsAppMessage, User } from './centralized-database.ts';

export class WhatsAppMessageProcessor {
  private whatsappProvider = createWhatsAppProvider();
  private currentUser: User | null = null;

  async processIncomingMessage(message: WhatsAppMessage): Promise<string> {
    try {
      console.log('🔄 Starting message processing...');
      console.log('- From:', message.from);
      console.log('- To:', message.to);
      console.log('- Body length:', message.body.length);
      console.log('- Message ID:', message.messageId);
      console.log('- Message Type:', message.messageType || 'text');

      // Format phone numbers consistently
      const formattedFrom = formatPhoneNumber(message.from);
      const formattedTo = formatPhoneNumber(message.to);
      
      const processedMessage: WhatsAppMessage = {
        ...message,
        from: formattedFrom,
        to: formattedTo
      };

      // Mark the incoming message as read immediately
      console.log('📖 Marking message as read...');
      await this.whatsappProvider.markAsRead(processedMessage.messageId);

      // Handle reactions
      if (processedMessage.messageType === 'reaction' && processedMessage.reaction) {
        return await this.handleReaction(processedMessage);
      }

      // Handle media messages (already processed by WhatsApp parser with error messages)
      if (processedMessage.messageType && processedMessage.messageType !== 'text') {
        console.log(`📎 Processing ${processedMessage.messageType} message...`);
        
        // Show typing indicator for media response
        console.log('⌨️ Sending typing indicator for media message...');
        await this.whatsappProvider.sendTypingIndicator(processedMessage.from);

        // Find or create user for media message tracking
        this.currentUser = await whatsappCentralizedData.findOrCreateUser(
          processedMessage.from, 
          processedMessage.contactProfile
        );

        const conversation = await whatsappCentralizedData.findOrCreateConversation(
          this.currentUser.id!,
          processedMessage.from
        );

        // Store the media interaction
        await whatsappCentralizedData.processMessageFlow(
          this.currentUser.id!,
          conversation.id!,
          `[Sent ${processedMessage.messageType}]`,
          processedMessage.body,
          processedMessage.messageId,
          `media_${Date.now()}`,
          'media-handler',
          0
        );

        // Send the media error response to the user via WhatsApp
        console.log('📤 Sending media response to user...');
        await this.whatsappProvider.sendMessage(processedMessage.from, processedMessage.body);
        
        // Media messages already have descriptive error messages in the body
        return processedMessage.body;
      }

      // Check if this is a command (with or without forward slash)
      const messageText = processedMessage.body.toLowerCase().trim();
      const isCommand = messageText.startsWith('/') || 
                       messageText === 'delete chat' || 
                       messageText === 'clear chat' || 
                       messageText === 'delete account' || 
                       messageText === 'new chat' || 
                       messageText === 'info' || 
                       messageText === 'help' || 
                       messageText === 'commands' ||
                       messageText === 'how to clear' ||
                       messageText === 'clear help';
      
      if (isCommand) {
        return await this.handleCommand(processedMessage);
      }
      
      // Show typing indicator while processing regular messages
      console.log('⌨️ Sending typing indicator...');
      await this.whatsappProvider.sendTypingIndicator(processedMessage.from);
      
      console.log('👤 Finding or creating user in centralized database...');
      // Find or create user in centralized database
      this.currentUser = await whatsappCentralizedData.findOrCreateUser(
        processedMessage.from, 
        processedMessage.contactProfile
      );
      console.log('- User ID:', this.currentUser.id);
      
      console.log('💬 Managing conversation...');
      // Find or create conversation
      const conversation = await whatsappCentralizedData.findOrCreateConversation(
        this.currentUser.id!,
        processedMessage.from
      );
      console.log('- Conversation ID:', conversation.id);
      
      console.log('📜 Getting conversation context...');
      // Get conversation context from centralized database
      const context = await this.getConversationContextFromCentralized(this.currentUser.id!);
      console.log('- Previous messages:', context.previousMessages.length);
      
      // Check if this is a new user for welcome message
      const isNewUser = await whatsappCentralizedData.isNewUser(processedMessage.from);
      
      console.log('🤖 Generating AI response with Gemini...');
      // Start timing for AI response
      const startTime = Date.now();
      
      // Generate response using Gemini AI
      const response = await whatsappGeminiService.generateContextualResponse(
        processedMessage.body,
        { ...context, isNewUser }
      );
      
      // Calculate processing time
      const processingTime = Date.now() - startTime;
      console.log('- Response length:', response.length);
      console.log('- Processing time:', processingTime + 'ms');
      
      console.log('💾 Storing complete message flow in centralized database...');
      // Store both user query and bot response in one operation
      await whatsappCentralizedData.processMessageFlow(
        this.currentUser.id!,
        conversation.id!,
        processedMessage.body,
        response,
        processedMessage.messageId,
        `out_${Date.now()}`,
        'gemini-2.0-flash',
        processingTime
      );
      
      // Send the response to the user
      console.log('📤 Sending response to user...');
      await this.whatsappProvider.sendMessage(processedMessage.from, response);
      
      return response;
    } catch (error) {
      console.error('Error processing WhatsApp message:', error);
      return '⚠️ Sorry, I encountered an error while processing your message. Please try again in a moment! 🤖';
    }
  }

  private async getConversationContextFromCentralized(userId: string): Promise<any> {
    try {
      const previousMessages = await whatsappCentralizedData.getConversationHistory(userId, 10);
      
      return {
        phoneNumber: userId,
        previousMessages: previousMessages,
        conversationLength: previousMessages.length
      };
    } catch (error) {
      console.error('Error getting conversation context:', error);
      return {
        phoneNumber: userId,
        previousMessages: [],
        conversationLength: 0
      };
    }
  }

  // Command handler methods
  private async handleCommand(message: WhatsAppMessage): Promise<string> {
    const command = message.body.toLowerCase().trim();
    console.log(`🎯 Processing command: ${command}`);

    // Show typing indicator for command processing
    console.log('⌨️ Sending typing indicator for command...');
    await this.whatsappProvider.sendTypingIndicator(message.from);

    // Find or create user in centralized database
    this.currentUser = await whatsappCentralizedData.findOrCreateUser(
      message.from, 
      message.contactProfile
    );

    if (!this.currentUser || !this.currentUser.id) {
      console.error('❌ Failed to create/find user');
      return '⚠️ Sorry, I encountered a database error. Please try again later! 🔄';
    }

    // Find or create conversation
    let conversation;
    try {
      conversation = await whatsappCentralizedData.findOrCreateConversation(
        this.currentUser.id,
        message.from
      );
      
      if (!conversation || !conversation.id) {
        console.error('❌ Failed to create/find conversation');
        return '⚠️ Sorry, I encountered a database error. Please try again later! 🔄';
      }
    } catch (error) {
      console.error('❌ Error creating conversation:', error);
      return '⚠️ Sorry, I encountered a database error. Please try again later! 🔄';
    }

    let response = '';
    const startTime = Date.now();
    
    try {
      switch (command) {
        case '/delete_chat':
        case 'delete chat':
          response = await this.handleDeleteChat(message.from);
          break;
          
        case '/clear_chat':
        case 'clear chat':
          response = await this.handleClearChat(message.from);
          break;
          
        case '/delete_account':
        case 'delete account':
          response = await this.handleDeleteAccount(message.from);
          break;
          
        case '/new_chat':
        case 'new chat':
          response = await this.handleNewChat(message.from);
          break;
          
        case '/info':
        case 'info':
        case '/help':
        case 'help':
        case 'commands':
          response = await this.handleInfo();
          break;
          
        case '/how_to_clear':
        case 'how to clear':
        case 'clear help':
          response = await this.handleClearHelp();
          break;
          
        default:
          response = "❓ I don't recognize that command. Type 'help' or 'info' to see available commands! 💡";
          break;
      }

      // Store command and response
      const processingTime = Date.now() - startTime;
      
      try {
        await whatsappCentralizedData.processMessageFlow(
          this.currentUser.id,
          conversation.id,
          message.body,
          response,
          message.messageId,
          `cmd_${Date.now()}`,
          'command-handler',
          processingTime
        );
      } catch (dbError) {
        console.error('❌ Error storing command in database:', dbError);
        // Continue to send response even if database storage fails
      }

      // Send the response to the user via WhatsApp
      console.log('📤 Sending command response to user...');
      await this.whatsappProvider.sendMessage(message.from, response);

      return response;
    } catch (error) {
      console.error('Error handling command:', error);
      return '⚠️ Sorry, I encountered an error while processing your command. Please try again! 🔄';
    }
  }

  private async handleDeleteChat(phoneNumber: string): Promise<string> {
    try {
      const success = await whatsappCentralizedData.clearConversationHistory(phoneNumber);
      
      if (success) {
        return `🗑️ **Chat History Deleted Successfully**

Your conversation history has been permanently deleted from our database.

**What was deleted:**
• All previous messages and responses
• Conversation context and memory
• Chat session data

**What remains:**
• Your user profile (for basic functionality)
• This conversation will start fresh from now

You can continue chatting normally, and I'll treat this as a new conversation!

Type **'info'** anytime to see what I can help you with. 😊`;
      } else {
        return `⚠️ **Unable to Delete Chat History**

I encountered an issue while trying to delete your chat history. This might be because:
• The data is already cleared 🗃️
• There was a temporary database issue 💾

Your chat history may already be empty. You can try again or contact support if the issue persists.

Type **'info'** to see available commands! 💡`;
      }
    } catch (error) {
      console.error('Error in handleDeleteChat:', error);
      return '⚠️ Sorry, I encountered an error while trying to delete your chat history. Please try again later! 🔄';
    }
  }

  private async handleClearChat(phoneNumber: string): Promise<string> {
    try {
      return `🧹 **How to Clear WhatsApp Chat History**

Since I cannot automatically clear your chat interface, here's how to do it manually:

📱 **On Mobile (iOS/Android):**
1. Open our chat
2. Tap the **contact name** at the top
3. Scroll down and tap **"Clear Chat"**
4. Select **"Clear Messages"**
5. Confirm by tapping **"Clear"**

💻 **On Desktop (Windows/Mac):**
1. Open our chat
2. Click the **3 dots** (⋮) at the top right
3. Select **"Clear Chat"**
4. Choose **"Clear Messages"**
5. Click **"Clear"**

🌐 **On WhatsApp Web:**
1. Open our chat
2. Click the **3 dots** (⋮) at the top right
3. Select **"Clear Chat"**
4. Choose **"Clear Messages"**
5. Click **"Clear"**

⚠️ **Important Notes:**
• This only clears the visual chat history
• It doesn't delete your data from our database
• Use **'delete chat'** to permanently delete stored conversation data
• Your chat will look fresh but I'll still remember our context unless you use **'delete chat'**

Need help with anything else? Just ask! 😊`;
    } catch (error) {
      console.error('Error in handleClearChat:', error);
      return 'Sorry, I encountered an error. Please try the command again.';
    }
  }

  private async handleDeleteAccount(phoneNumber: string): Promise<string> {
    try {
      const success = await whatsappCentralizedData.deleteUserData(phoneNumber);
      
      if (success) {
        return `🗑️ **Account Deleted Successfully**

Your account and all associated data have been permanently deleted from our system.

**What was deleted:**
• Your user profile and contact information
• All conversation history and messages
• All chat sessions and context data
• Any stored preferences or settings

**Important:**
• This action cannot be undone
• If you message me again, a new account will be created
• All previous conversation context is lost

Thank you for using our service. Feel free to start fresh anytime! 👋`;
      } else {
        return `⚠️ **Unable to Delete Account**

I encountered an issue while trying to delete your account. This might be because:
• Your account data is already removed
• There was a temporary database issue

Please try again, or your account may already be deleted.`;
      }
    } catch (error) {
      console.error('Error in handleDeleteAccount:', error);
      return '⚠️ Sorry, I encountered an error while trying to delete your account. Please try again later! 🔄';
    }
  }

  private async handleNewChat(phoneNumber: string): Promise<string> {
    try {
      // Create a visual separator for new chat
      const separator = `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🆕 **NEW CHAT SESSION STARTED**

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Hello! This is a fresh start to our conversation. 

**Previous Context:** I still remember our chat history (unless you've deleted it). If you want to completely start over, use **'delete chat'** to remove all previous context.

**What can I help you with today?** 
• Answer questions on any topic
• Provide explanations and tutorials  
• Help with problem-solving
• Assist with creative writing
• Offer suggestions and advice

Feel free to ask me anything! 😊`;

      return separator;
    } catch (error) {
      console.error('Error in handleNewChat:', error);
      return 'Sorry, I encountered an error while starting a new chat. Please try again.';
    }
  }

  private async handleInfo(): Promise<string> {
    return `🤖 **WhatsApp AI Assistant - Information**

I'm your intelligent WhatsApp assistant powered by AI! Here's how I can help you:

🎯 **What I can do:**
• Answer questions on any topic
• Provide explanations and tutorials
• Help with problem-solving
• Assist with creative writing
• Offer suggestions and advice
• Engage in natural conversations

🛠️ **Available Commands:**
• \`/delete_chat\` or \`delete chat\` - Delete all chat history permanently
• \`/clear_chat\` or \`clear chat\` - Get instructions to clear chat interface
• \`/delete_account\` or \`delete account\` - Delete your account and all data
• \`/new_chat\` or \`new chat\` - Start fresh conversation with visual separator
• \`/info\` or \`info\` - Show this information
• \`/how_to_clear\` or \`how to clear\` - Detailed instructions for clearing chat history

💡 **How to use commands:**
📱 **Mobile WhatsApp:** Type \`/\` to see command suggestions
💻 **Desktop WhatsApp:** Type the full command (with or without \`/\`)
📝 **Examples:** 
   - \`/info\` or just \`info\`
   - \`/delete chat\` or just \`delete chat\`

❓ **What help do you need today?**
Feel free to ask me anything or tell me what you'd like assistance with!`;
  }

  private async handleClearHelp(): Promise<string> {
    return `🧹 **How to Clear WhatsApp Chat History**

Since I cannot automatically clear your chat interface, here's how to do it manually:

📱 **On Mobile (iOS/Android):**
1. Open our chat
2. Tap the **contact name** at the top
3. Scroll down and tap **"Clear Chat"**
4. Select **"Clear Messages"**
5. Confirm by tapping **"Clear"**

💻 **On Desktop (Windows/Mac):**
1. Open our chat
2. Click the **3 dots** (⋮) at the top right
3. Select **"Clear Chat"**
4. Choose **"Clear Messages"**
5. Click **"Clear"**

🌐 **On WhatsApp Web:**
1. Open our chat
2. Click the **3 dots** (⋮) at the top right
3. Select **"Clear Chat"**
4. Choose **"Clear Messages"**
5. Click **"Clear"**

⚠️ **Important Notes:**
• This only clears the visual chat history
• It doesn't delete your data from our database
• Use \`/delete_chat\` to permanently delete stored conversation data
• Your chat will look fresh but I'll still remember our context unless you use \`/delete_chat\`

Need help with anything else? Just ask! 😊`;
  }

  private async handleReaction(message: WhatsAppMessage): Promise<string> {
    try {
      if (!message.reaction) {
        return '🤔 I noticed you sent a reaction, but I couldn\'t process it. Thanks for the feedback anyway! 😊';
      }

      console.log(`😊 Processing reaction: ${message.reaction.emoji} on message: ${message.reaction.messageId}`);

      // Show typing indicator for reaction processing
      console.log('⌨️ Sending typing indicator for reaction...');
      await this.whatsappProvider.sendTypingIndicator(message.from);

      // Generate response based on the emoji
      const reactionResponse = generateReactionResponse(
        message.reaction.emoji, 
        message.reaction.messageId
      );

      // Find or create user for reaction storage
      this.currentUser = await whatsappCentralizedData.findOrCreateUser(
        message.from, 
        message.contactProfile
      );

      const conversation = await whatsappCentralizedData.findOrCreateConversation(
        this.currentUser.id!,
        message.from
      );

      let finalResponse = reactionResponse.message;

      // If AI should generate a more contextual response
      if (shouldGenerateAIResponse(reactionResponse)) {
        console.log('🤖 Generating AI-enhanced reaction response...');
        
        const context = await this.getConversationContextFromCentralized(this.currentUser.id!);
        const aiContext = `Context: The user just reacted to one of my previous messages with a ${message.reaction.emoji} emoji. ${reactionResponse.context || ''} I should acknowledge their reaction and provide helpful assistance based on their emotional response.

Previous conversation context:
${context.previousMessages.slice(-5).map((msg: any) => 
  `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`
).join('\n')}

Please provide a contextual and empathetic response that acknowledges the reaction and offers appropriate help.`;

        try {
          finalResponse = await whatsappGeminiService.generateResponse(aiContext);
        } catch (error) {
          console.error('Error generating AI reaction response:', error);
          // Fall back to the basic reaction response
          finalResponse = reactionResponse.message;
        }
      }

      // Store the reaction interaction
      const startTime = Date.now();
      const processingTime = Date.now() - startTime;
      
      await whatsappCentralizedData.processMessageFlow(
        this.currentUser.id!,
        conversation.id!,
        `[Reacted with ${message.reaction.emoji}]`,
        finalResponse,
        message.messageId,
        `reaction_${Date.now()}`,
        shouldGenerateAIResponse(reactionResponse) ? 'gemini-reaction' : 'reaction-handler',
        processingTime
      );

      // Send the reaction response to the user via WhatsApp
      console.log('📤 Sending reaction response to user...');
      await this.whatsappProvider.sendMessage(message.from, finalResponse);

      return finalResponse;
    } catch (error) {
      console.error('Error handling reaction:', error);
      return '🙏 Thanks for the reaction! I appreciate your feedback. How else can I help you today? 😊';
    }
  }

  async getMessageHistory(phoneNumber: string, limit: number = 50) {
    try {
      return await whatsappCentralizedData.getConversationHistory(phoneNumber, limit);
    } catch (error) {
      console.error('Error getting message history:', error);
      return [];
    }
  }

  async getUserStats(phoneNumber: string) {
    try {
      return await whatsappCentralizedData.getUserStats(phoneNumber);
    } catch (error) {
      console.error('Error getting user stats:', error);
      return null;
    }
  }
}

export const whatsappMessageProcessor = new WhatsAppMessageProcessor();