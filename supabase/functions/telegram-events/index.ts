/**
 * ============================================
 * TELEGRAM BOT - ZENAI EDGE FUNCTION
 * ============================================
 * 
 * Connects to centralized multi-platform database
 * Supports: Telegram (part of Slack, Discord, WhatsApp, Twitch ecosystem)
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { CentralizedDB } from "../_shared/centralized-database.ts";
import { generateGeminiResponse, generateConversationTitle } from "../_shared/gemini.ts";

// ============================================
// TYPES & INTERFACES
// ============================================

interface TelegramUpdate {
  message?: TelegramMessage;
  message_reaction?: TelegramReaction;
}

interface TelegramMessage {
  message_id: number;
  from: TelegramUser;
  chat: TelegramChat;
  text?: string;
  photo?: Array<{ file_id: string; file_size?: number }>;
  document?: { file_id: string; file_name?: string; mime_type?: string };
  voice?: { file_id: string; duration: number };
  audio?: { file_id: string; duration: number; file_name?: string };
  video?: { file_id: string; duration?: number };
  sticker?: { file_id: string; emoji?: string };
  location?: { latitude: number; longitude: number };
  caption?: string;
}

interface TelegramUser {
  id: number;
  is_bot?: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

interface TelegramChat {
  id: number;
  type: string; // 'private', 'group', 'supergroup', 'channel'
}

interface TelegramReaction {
  chat: TelegramChat;
  user: TelegramUser;
  message_id: number;
  new_reaction?: Array<{ type: string; emoji?: string }>;
}

// ============================================
// ENVIRONMENT VARIABLES
// ============================================

const TELEGRAM_BOT_TOKEN = Deno.env.get('TELEGRAM_BOT_TOKEN')!;

// ============================================
// MAIN HANDLER
// ============================================

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const update: TelegramUpdate = await req.json();
    console.log('📥 Telegram update received');

    // Process asynchronously to respond quickly to Telegram
    (async () => {
      try {
        if (update.message) {
          await handleMessage(update.message);
        }
        if (update.message_reaction) {
          await handleReaction(update.message_reaction);
        }
      } catch (error) {
        console.error('❌ Processing error:', error);
      }
    })();

    return new Response('ok', { status: 200 });
  } catch (error) {
    console.error('❌ Handler error:', error);
    return new Response(JSON.stringify({ error: String(error) }), { 
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

// ============================================
// MESSAGE HANDLER
// ============================================

async function handleMessage(message: TelegramMessage) {
  const userId = message.from.id;
  const chatId = message.chat.id;
  const text = message.text || message.caption || '';

  console.log(`💬 Message from user ${userId}: "${text}"`);

  try {
    // Check for non-text messages
    const messageType = getMessageType(message);
    if (messageType !== 'text') {
      console.log(`🚫 Rejecting ${messageType} message`);
      await sendMessage(chatId, '❌ Sorry, I can only process text messages at this time. Please send your message as text.');
      return;
    }

    // Handle slash commands
    if (text.startsWith('/')) {
      await handleSlashCommand(message, text);
      return;
    }

    // Upsert user in centralized DB
    const userResult = await CentralizedDB.upsertUser('telegram', String(userId), {
      username: message.from.username || null,
      display_name: [message.from.first_name, message.from.last_name].filter(Boolean).join(' ') || null,
      language_code: message.from.language_code || 'en',
      is_bot: message.from.is_bot || false,
      platform_metadata: {
        chat_id: chatId,
        chat_type: message.chat.type,
        telegram_user_id: userId
      }
    });

    if (!userResult.success || !userResult.user) {
      console.error('❌ Failed to upsert user:', userResult.error);
      return;
    }

    const dbUser = userResult.user;
    console.log('✅ User upserted:', dbUser.id);

    // Get or create conversation
    const conversationResult = await CentralizedDB.getOrCreateConversation(
      'telegram',
      dbUser.id,
      String(chatId),
      undefined,
      {
        is_dm: message.chat.type === 'private',
        is_group_chat: ['group', 'supergroup'].includes(message.chat.type),
        platform_metadata: { chat_type: message.chat.type }
      }
    );

    if (!conversationResult.success || !conversationResult.conversation) {
      console.error('❌ Failed to get/create conversation:', conversationResult.error);
      return;
    }

    const conversation = conversationResult.conversation;
    console.log('✅ Conversation ready:', conversation.id);

    // Save user query
    const queryResult = await CentralizedDB.saveUserQuery(
      conversation.id,
      dbUser.id,
      text,
      String(message.message_id),
      {
        messageType: 'text',
        platformMetadata: {
          chat_id: chatId,
          from_id: userId,
          message_id: message.message_id
        }
      }
    );

    if (!queryResult.success || !queryResult.query) {
      console.error('❌ Failed to save user query:', queryResult.error);
      return;
    }

    console.log('✅ User query saved:', queryResult.query.id);

    // Show typing indicator
    const typingInterval = setInterval(() => {
      sendChatAction(chatId, 'typing').catch(err => console.error('Typing error:', err));
    }, 4000);

    try {
      await sendChatAction(chatId, 'typing');

      // Generate AI response using shared Gemini function
      const aiResponse = await generateGeminiResponse(
        text,
        conversation.id,
        String(userId),
        'gemini-2.5-flash',
        text // Pass current message for language detection
      );

      clearInterval(typingInterval);

      if (!aiResponse.success || !aiResponse.response) {
        console.error('❌ AI response failed:', aiResponse.error);
        await sendMessage(chatId, 'Sorry, I encountered an error generating a response.');
        return;
      }

      // Send response to user
      const sentMessage = await sendMessage(chatId, aiResponse.response);

      if (sentMessage?.ok) {
        // Save bot response
        await CentralizedDB.saveBotResponse(
          queryResult.query.id,
          conversation.id,
          aiResponse.response,
          {
            platformMessageId: String(sentMessage.result.message_id),
            modelUsed: 'gemini-2.5-flash',
            tokensUsed: aiResponse.tokensUsed,
            processingTimeMs: aiResponse.processingTime,
            platformMetadata: { telegram: { sent: true } }
          }
        );

        // Update conversation title if needed
        if (!conversation.title) {
          const title = await generateConversationTitle(text);
          if (title) {
            await CentralizedDB.updateConversation(conversation.id, { title });
          }
        }
      }

      console.log('✅ Message processed successfully');
    } finally {
      clearInterval(typingInterval);
    }
  } catch (error) {
    console.error('❌ Message handling error:', error);
    await sendMessage(chatId, 'Sorry, I encountered an error. Please try again.');
  }
}

// ============================================
// SLASH COMMAND HANDLER
// ============================================

async function handleSlashCommand(message: TelegramMessage, text: string) {
  const chatId = message.chat.id;
  const command = text.split(' ')[0].toLowerCase();

  console.log(`🔧 Command received: ${command}`);

  switch (command) {
    case '/start':
      await sendMessage(chatId, 
        `👋 Welcome to ZEN-AI Bot!\n\n` +
        `I'm your intelligent assistant powered by Google Gemini AI.\n\n` +
        `📝 I can help you with:\n` +
        `• Answering questions\n` +
        `• Text analysis\n` +
        `• Having conversations\n\n` +
        `📌 Commands:\n` +
        `/help - Show all commands\n` +
        `/about - About this bot\n` +
        `/clear - Clear conversation history\n\n` +
        `Just send me a message to get started!`
      );
      break;

    case '/help':
      await sendMessage(chatId, 
        `🤖 ZEN-AI Bot Help\n\n` +
        `📋 Available Commands:\n\n` +
        `/start - Start conversation with the bot\n` +
        `/help - Show this help message\n` +
        `/about - Learn about this bot\n` +
        `/clear - Clear your conversation history\n\n` +
        `💬 Just send me any message and I'll respond!`
      );
      break;

    case '/about':
      await sendMessage(chatId, 
        `ℹ️ About ZEN-AI Bot\n\n` +
        `🤖 Powered by Google Gemini 2.5 Flash\n` +
        `💾 Centralized multi-platform database\n` +
        `🔒 Secure and private conversations\n` +
        `🌍 Multi-language support\n\n` +
        `Version: 2.0\n` +
        `Platform: Telegram\n\n` +
        `Built with ❤️ using Supabase Edge Functions`
      );
      break;

    case '/clear':
      try {
        const userResult = await CentralizedDB.getUser('telegram', String(message.from.id));
        if (userResult.success && userResult.user) {
          // Archive all active conversations
          const { data } = await CentralizedDB.supabase
            .from('conversations')
            .update({ status: 'archived' })
            .eq('user_id', userResult.user.id)
            .eq('status', 'active');

          await sendMessage(chatId, 
            `🗑️ Conversation history cleared!\n\n` +
            `Your previous conversations have been archived. Start fresh!`
          );
        } else {
          await sendMessage(chatId, `No conversation history found.`);
        }
      } catch (error) {
        console.error('❌ Clear command error:', error);
        await sendMessage(chatId, `Sorry, I couldn't clear the conversation history.`);
      }
      break;

    default:
      await sendMessage(chatId, 
        `❓ Unknown command: ${command}\n\n` +
        `Type /help to see available commands.`
      );
      break;
  }
}

// ============================================
// REACTION HANDLER
// ============================================

async function handleReaction(reaction: TelegramReaction) {
  console.log('⚡ Reaction received');
  
  try {
    const emoji = reaction.new_reaction?.[0]?.emoji;
    if (!emoji) return;

    const userId = reaction.user.id;
    const chatId = reaction.chat.id;

    // Get user from DB
    const userResult = await CentralizedDB.getUser('telegram', String(userId));
    if (!userResult.success || !userResult.user) return;

    // Find the bot response
    const responseResult = await CentralizedDB.findBotResponseByPlatformMessageId(
      String(reaction.message_id)
    );
    if (!responseResult.success || !responseResult.response) return;

    // Save reaction
    await CentralizedDB.addMessageReaction(
      responseResult.response.id,
      userResult.user.id,
      emoji,
      'telegram',
      emoji
    );

    // Send acknowledgment
    const responseMap: Record<string, string> = {
      '👍': "Thanks for the thumbs up! 😊",
      '❤️': "Thank you for the love! ❤️",
      '🔥': "Awesome! That's fire! 🔥",
      '👎': "Sorry that didn't help. Let me know how I can improve!",
    };

    const message = responseMap[emoji] || "Thanks for the reaction!";
    await sendMessage(chatId, message);

    console.log('✅ Reaction processed');
  } catch (error) {
    console.error('❌ Reaction error:', error);
  }
}

// ============================================
// TELEGRAM API HELPERS
// ============================================

async function sendMessage(chatId: number, text: string): Promise<any> {
  try {
    const response = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: text,
          parse_mode: 'Markdown'
        })
      }
    );

    if (!response.ok) {
      console.error('❌ Send message error:', response.status);
      return null;
    }

    return await response.json();
  } catch (error) {
    console.error('❌ Send message exception:', error);
    return null;
  }
}

async function sendChatAction(chatId: number, action: string): Promise<void> {
  try {
    await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendChatAction`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          action: action
        })
      }
    );
  } catch (error) {
    console.error('❌ Send chat action error:', error);
  }
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

function getMessageType(message: TelegramMessage): string {
  if (message.photo) return 'image';
  if (message.video) return 'video';
  if (message.voice || message.audio) return 'audio';
  if (message.document) return 'file';
  if (message.sticker) return 'sticker';
  if (message.location) return 'location';
  if (message.text) return 'text';
  return 'other';
}

console.log('🚀 Telegram Bot Edge Function (ZENAI) started');