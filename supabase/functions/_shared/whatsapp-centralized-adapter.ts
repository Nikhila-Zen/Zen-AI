// Centralized database adapter for WhatsApp chatbot
// Using the comprehensive multi-platform schema

// @ts-ignore - Deno types  
declare const Deno: any;

import { supabase } from './centralized-database.ts';
import type { 
  User, 
  Conversation, 
  UserQuery, 
  BotResponse, 
  WhatsAppMessage,
  UserInsert,
  ConversationInsert,
  UserQueryInsert,
  BotResponseInsert
} from './centralized-database.ts';

export class WhatsAppCentralizedDataAdapter {
  private platform = 'whatsapp' as const;

  // User management
  async findOrCreateUser(phoneNumber: string, contactProfile?: { name?: string; profileName?: string }): Promise<User> {
    try {
      // First, try to find existing user
      const { data: existingUser } = await supabase
        .from('users')
        .select('*')
        .eq('platform', this.platform)
        .eq('platform_user_id', phoneNumber)
        .single();

      if (existingUser) {
        // Update user with new profile info if available
        const updateData: Partial<User> = {
          last_seen_at: new Date().toISOString()
        };

        if (contactProfile?.name && contactProfile.name !== existingUser.display_name) {
          updateData.display_name = contactProfile.name;
        }
        
        if (contactProfile?.profileName && contactProfile.profileName !== existingUser.username) {
          updateData.username = contactProfile.profileName;
        }

        const { data: updatedUser } = await supabase
          .from('users')
          .update(updateData)
          .eq('id', existingUser.id)
          .select()
          .single();

        return updatedUser || existingUser;
      } else {
        // Create new user
        const newUser: UserInsert = {
          platform: this.platform,
          platform_user_id: phoneNumber,
          phone_number: phoneNumber,
          display_name: contactProfile?.name,
          username: contactProfile?.profileName,
          first_seen_at: new Date().toISOString(),
          last_seen_at: new Date().toISOString(),
          is_bot: false,
          is_active: true,
          notifications_enabled: true,
          language_code: 'en',
          platform_metadata: {}
        };

        const { data: createdUser, error } = await supabase
          .from('users')
          .insert([newUser])
          .select()
          .single();

        if (error) {
          throw error;
        }

        console.log('✨ Created new user:', createdUser.id);
        return createdUser;
      }
    } catch (error) {
      console.error('Error in findOrCreateUser:', error);
      throw error;
    }
  }

  // Conversation management
  async findOrCreateConversation(userId: string, channelId?: string): Promise<Conversation> {
    try {
      // Try to find active conversation
      const { data: activeConversation } = await supabase
        .from('conversations')
        .select('*')
        .eq('user_id', userId)
        .eq('platform', this.platform)
        .eq('status', 'active')
        .single();

      if (activeConversation) {
        return activeConversation;
      } else {
        // Create new conversation
        const newConversation: ConversationInsert = {
          platform: this.platform,
          user_id: userId,
          channel_id: channelId,
          is_group_chat: false,
          is_dm: true,
          status: 'active',
          last_activity_at: new Date().toISOString(),
          message_count: 0,
          platform_metadata: {}
        };

        console.log('💬 Creating new conversation for user:', userId);

        const { data: createdConversation, error } = await supabase
          .from('conversations')
          .insert([newConversation])
          .select()
          .single();

        if (error) {
          console.error('❌ Error creating conversation:', error);
          throw error;
        }

        if (!createdConversation) {
          console.error('❌ No conversation returned from insert');
          throw new Error('Failed to create conversation - no data returned');
        }

        console.log('✅ Created new conversation:', createdConversation.id);
        return createdConversation;
      }
    } catch (error) {
      console.error('Error in findOrCreateConversation:', error);
      throw error;
    }
  }

  // Store user query (incoming message)
  async storeUserQuery(
    conversationId: string,
    userId: string,
    content: string,
    platformMessageId?: string,
    messageType: string = 'text'
  ): Promise<UserQuery> {
    try {
      // Validate conversation exists first
      const { data: conversation, error: convError } = await supabase
        .from('conversations')
        .select('id')
        .eq('id', conversationId)
        .single();

      if (convError || !conversation) {
        console.error('❌ Conversation not found:', conversationId, convError);
        throw new Error(`Conversation ${conversationId} does not exist`);
      }

      const userQuery: UserQueryInsert = {
        conversation_id: conversationId,
        user_id: userId,
        content: content,
        platform_message_id: platformMessageId,
        has_attachments: false,
        message_type: messageType,
        status: 'sent',
        platform_metadata: {}
      };

      const { data: storedQuery, error } = await supabase
        .from('user_queries')
        .insert([userQuery])
        .select()
        .single();

      if (error) {
        console.error('❌ Error inserting user query:', error);
        throw error;
      }

      console.log('✅ Stored user query:', storedQuery.id);
      return storedQuery;
    } catch (error) {
      console.error('Error in storeUserQuery:', error);
      throw error;
    }
  }

  // Store bot response (outgoing message)
  async storeBotResponse(
    queryId: string,
    conversationId: string,
    content: string,
    platformMessageId?: string,
    modelUsed: string = 'gemini-2.0-flash',
    processingTimeMs?: number
  ): Promise<BotResponse> {
    try {
      const botResponse: BotResponseInsert = {
        query_id: queryId,
        conversation_id: conversationId,
        content: content,
        platform_message_id: platformMessageId,
        model_used: modelUsed,
        processing_time_ms: processingTimeMs,
        has_attachments: false,
        response_type: 'text',
        retry_count: 0,
        status: 'sent',
        platform_metadata: {}
      };

      const { data: storedResponse, error } = await supabase
        .from('bot_responses')
        .insert([botResponse])
        .select()
        .single();

      if (error) {
        throw error;
      }

      console.log('🤖 Stored bot response:', storedResponse.id);
      return storedResponse;
    } catch (error) {
      console.error('Error in storeBotResponse:', error);
      throw error;
    }
  }

  // Get conversation history
  async getConversationHistory(userId: string, limit: number = 10): Promise<Array<{ role: string; content: string; timestamp: string }>> {
    try {
      // Get the active conversation for this user
      const { data: conversation } = await supabase
        .from('conversations')
        .select('id')
        .eq('user_id', userId)
        .eq('platform', this.platform)
        .eq('status', 'active')
        .single();

      if (!conversation) {
        return [];
      }

      // Get recent queries and responses
      const { data: queries } = await supabase
        .from('user_queries')
        .select(`
          id,
          content,
          created_at,
          bot_responses (
            id,
            content,
            created_at
          )
        `)
        .eq('conversation_id', conversation.id)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (!queries) {
        return [];
      }

      // Build conversation history
      const conversationHistory: Array<{ role: string; content: string; timestamp: string }> = [];

      queries.reverse().forEach((query: any) => {
        // Add user message
        conversationHistory.push({
          role: 'user',
          content: query.content,
          timestamp: query.created_at
        });

        // Add bot responses
        if (query.bot_responses && Array.isArray(query.bot_responses)) {
          query.bot_responses.forEach((response: any) => {
            conversationHistory.push({
              role: 'assistant',
              content: response.content,
              timestamp: response.created_at
            });
          });
        }
      });

      return conversationHistory;
    } catch (error) {
      console.error('Error getting conversation history:', error);
      return [];
    }
  }

  // Get user stats
  async getUserStats(phoneNumber: string): Promise<any> {
    try {
      const { data: user } = await supabase
        .from('users')
        .select('*')
        .eq('platform', this.platform)
        .eq('platform_user_id', phoneNumber)
        .single();

      if (!user) return null;

      // Get total message count (queries + responses)
      const { data: queryCount } = await supabase
        .from('user_queries')
        .select('id', { count: 'exact' })
        .eq('user_id', user.id);

      const { data: responseCount } = await supabase
        .from('bot_responses')
        .select('id', { count: 'exact' })
        .eq('conversation_id', user.id); // This might need adjustment based on schema

      return {
        user,
        totalQueries: queryCount || 0,
        totalResponses: responseCount || 0
      };
    } catch (error) {
      console.error('Error getting user stats:', error);
      return null;
    }
  }

  // Check if user is new (for welcome messages)
  async isNewUser(phoneNumber: string): Promise<boolean> {
    try {
      const { data: user } = await supabase
        .from('users')
        .select('id, first_seen_at')
        .eq('platform', this.platform)
        .eq('platform_user_id', phoneNumber)
        .single();

      if (!user) return true;

      // Check if user has any queries
      const { data: queries } = await supabase
        .from('user_queries')
        .select('id', { count: 'exact' })
        .eq('user_id', user.id);

      return !queries || queries.length <= 1;
    } catch (error) {
      console.error('Error checking if user is new:', error);
      return false;
    }
  }

  // Process complete message flow (query + response)
  async processMessageFlow(
    userId: string,
    conversationId: string,
    userMessage: string,
    botResponse: string,
    userMessageId?: string,
    botMessageId?: string,
    modelUsed?: string,
    processingTimeMs?: number
  ): Promise<{ query: UserQuery; response: BotResponse }> {
    try {
      // Store user query
      const query = await this.storeUserQuery(
        conversationId,
        userId,
        userMessage,
        userMessageId
      );

      // Store bot response
      const response = await this.storeBotResponse(
        query.id,
        conversationId,
        botResponse,
        botMessageId,
        modelUsed,
        processingTimeMs
      );

      return { query, response };
    } catch (error) {
      console.error('Error in processMessageFlow:', error);
      throw error;
    }
  }

  // Delete user data (for delete commands)
  async deleteUserData(phoneNumber: string): Promise<boolean> {
    try {
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('platform', this.platform)
        .eq('platform_user_id', phoneNumber)
        .single();

      if (!user) return true;

      // Delete in order: responses -> queries -> conversations -> user
      const { data: conversations } = await supabase
        .from('conversations')
        .select('id')
        .eq('user_id', user.id);

      if (conversations) {
        for (const conv of conversations) {
          // Delete bot responses
          await supabase
            .from('bot_responses')
            .delete()
            .eq('conversation_id', conv.id);

          // Delete user queries
          await supabase
            .from('user_queries')
            .delete()
            .eq('conversation_id', conv.id);
        }
      }

      // Delete conversations
      await supabase
        .from('conversations')
        .delete()
        .eq('user_id', user.id);

      // Delete user
      await supabase
        .from('users')
        .delete()
        .eq('id', user.id);

      return true;
    } catch (error) {
      console.error('Error deleting user data:', error);
      return false;
    }
  }

  // Clear conversation history
  async clearConversationHistory(phoneNumber: string): Promise<boolean> {
    try {
      const { data: user } = await supabase
        .from('users')
        .select('id')
        .eq('platform', this.platform)
        .eq('platform_user_id', phoneNumber)
        .single();

      if (!user) return true;

      const { data: conversations } = await supabase
        .from('conversations')
        .select('id')
        .eq('user_id', user.id);

      if (conversations) {
        for (const conv of conversations) {
          // Delete bot responses
          await supabase
            .from('bot_responses')
            .delete()
            .eq('conversation_id', conv.id);

          // Delete user queries
          await supabase
            .from('user_queries')
            .delete()
            .eq('conversation_id', conv.id);
        }
      }

      return true;
    } catch (error) {
      console.error('Error clearing conversation history:', error);
      return false;
    }
  }
}

export const whatsappCentralizedData = new WhatsAppCentralizedDataAdapter();