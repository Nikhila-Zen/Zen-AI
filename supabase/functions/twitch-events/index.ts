// Twitch IRC Bot Handler for Supabase Edge Functions with Centralized Database
// Handles HTTP requests from IRC bot and returns responses for IRC bot to send

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { CentralizedDB } from "../_shared/centralized-database.ts";
import { generateGeminiResponse, generateConversationTitle } from "../_shared/gemini.ts";

// ============================================
// MAIN HANDLER
// ============================================

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  try {
    const payload = await req.json();
    console.log('📥 Twitch IRC bot request received');

    // Process the message and return response for IRC bot to send
    const response = await handleTwitchMessage(payload);

    return new Response(JSON.stringify(response), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('❌ Handler error:', error);
    return new Response(JSON.stringify({
      error: String(error),
      reply: 'Sorry, something went wrong while composing a reply.'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});

// ============================================
// MESSAGE HANDLER
// ============================================

async function handleTwitchMessage(payload: any): Promise<{ reply: string }> {
  try {
    const {
      platform,
      userId,
      message,
      channelMetadata
    } = payload;

    if (platform !== 'twitch') {
      throw new Error('Invalid platform');
    }

    const channel = channelMetadata?.channel || '#unknown';
    const userName = channelMetadata?.username || 'unknown';
    const displayName = channelMetadata?.displayName || userName;
    const messageId = channelMetadata?.messageId;

    console.log(`💬 Message from ${displayName} (${userName}) in ${channel}: "${message}"`);

    // Clean the message (remove any remaining bot mentions if any)
    const cleanMessage = message.trim();
    if (!cleanMessage) {
      return { reply: 'Please provide a message to respond to.' };
    }

    // Upsert user in centralized DB
    const userResult = await CentralizedDB.upsertUser('twitch', userId, {
      username: userName,
      display_name: displayName,
      is_bot: false,
      platform_metadata: {
        twitch_user_id: userId,
        channel_name: channel.replace('#', ''),
        badges: channelMetadata?.badges || {},
        is_subscriber: channelMetadata?.subscriber || false,
        is_mod: channelMetadata?.mod || false,
        color: channelMetadata?.color,
        emotes: channelMetadata?.emotes
      }
    });

    if (!userResult.success || !userResult.user) {
      console.error('❌ Failed to upsert user:', userResult.error);
      return { reply: 'Sorry, I encountered an error processing your request.' };
    }

    const dbUser = userResult.user;
    console.log('✅ User upserted:', dbUser.id);

    // Get or create conversation
    const conversationResult = await CentralizedDB.getOrCreateConversation(
      'twitch',
      dbUser.id,
      channel.replace('#', ''), // Remove # prefix for consistency
      undefined, // Twitch doesn't have threads
      {
        channel_name: channel.replace('#', ''),
        is_group_chat: false,
        is_dm: false,
        platform_metadata: {
          twitch_channel: channel,
          channel_metadata: channelMetadata
        }
      }
    );

    if (!conversationResult.success || !conversationResult.conversation) {
      console.error('❌ Failed to get/create conversation:', conversationResult.error);
      return { reply: 'Sorry, I encountered an error setting up the conversation.' };
    }

    const conversation = conversationResult.conversation;
    console.log('✅ Conversation ready:', conversation.id);

    // Save user query
    const queryResult = await CentralizedDB.saveUserQuery(
      conversation.id,
      dbUser.id,
      cleanMessage,
      messageId || `twitch_${Date.now()}`,
      {
        messageType: 'text',
        platformMetadata: {
          twitch_channel: channel,
          twitch_message_id: messageId,
          user_metadata: channelMetadata
        }
      }
    );

    if (!queryResult.success || !queryResult.query) {
      console.error('❌ Failed to save user query:', queryResult.error);
      return { reply: 'Sorry, I encountered an error saving your message.' };
    }

    console.log('✅ User query saved:', queryResult.query.id);

    // Generate AI response using shared Gemini function
    const aiResponse = await generateGeminiResponse(
      cleanMessage,
      conversation.id,
      userId,
      'gemini-2.5-flash',
      cleanMessage // Pass current message for language detection
    );

    if (!aiResponse.success || !aiResponse.response) {
      console.error('❌ AI response failed:', aiResponse.error);
      return { reply: 'Sorry, I encountered an error generating a response.' };
    }

    // Save bot response
    await CentralizedDB.saveBotResponse(
      queryResult.query.id,
      conversation.id,
      aiResponse.response,
      {
        platformMessageId: `twitch_response_${Date.now()}`,
        modelUsed: 'gemini-2.5-flash',
        tokensUsed: aiResponse.tokensUsed,
        processingTimeMs: aiResponse.processingTime,
        platformMetadata: {
          twitch_channel: channel,
          response_to_user: userName,
          sent_via_irc: true
        }
      }
    );

    // Update conversation title if needed
    if (!conversation.title) {
      const title = await generateConversationTitle(cleanMessage);
      if (title) {
        await CentralizedDB.updateConversation(conversation.id, { title });
      }
    }

    console.log('✅ Message processed successfully');
    return { reply: aiResponse.response };

  } catch (error) {
    console.error('❌ Message handling error:', error);
    return { reply: 'Sorry, I encountered an error. Please try again.' };
  }
}

console.log('🚀 Twitch IRC Bot Edge Function (ZENAI) started');