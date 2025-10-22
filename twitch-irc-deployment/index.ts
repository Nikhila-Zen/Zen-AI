// Twitch IRC Bot for ZENAI
// External IRC component that communicates with Supabase Edge Functions
// Handles Twitch IRC protocol and forwards messages to AI processing

import tmi from 'tmi.js';
import fetch from 'node-fetch';
import config from './config';

interface ChannelMetadata {
  channel: string;
  username: string;
  displayName: string;
  badges?: { [key: string]: string };
  subscriber?: boolean;
  mod?: boolean;
  color?: string;
  emotes?: { [key: string]: string[] };
  messageId?: string;
  timestamp?: number;
}

interface EdgeFunctionPayload {
  platform: 'twitch';
  userId: string;
  message: string;
  channelMetadata: ChannelMetadata;
}

interface EdgeFunctionResponse {
  reply: string;
}

interface BotConfig {
  identity: {
    username: string;
    password: string;
  };
  channels: string[];
}

class ZENAITwitchBot {
  private client: tmi.Client | null = null;
  private edgeFunctionUrl: string = '';
  private isConnected: boolean = false;

  // Initialize the bot with configuration
  async initialize(): Promise<void> {
    console.log('🤖 Initializing ZENAI Twitch IRC Bot...');

    // Load configuration
    const config: BotConfig = {
      identity: {
        username: process.env.TWITCH_BOT_USERNAME!,
        password: process.env.TWITCH_OAUTH_TOKEN!
      },
      channels: [process.env.TWITCH_CHANNEL!]
    };

    // Validate required environment variables
    if (!config.identity.username || !config.identity.password) {
      throw new Error('❌ Missing TWITCH_BOT_USERNAME or TWITCH_OAUTH_TOKEN');
    }

    if (!config.channels[0]) {
      throw new Error('❌ Missing TWITCH_CHANNEL');
    }

    if (!process.env.SUPABASE_EDGE_FUNCTION_URL) {
      throw new Error('❌ Missing SUPABASE_EDGE_FUNCTION_URL');
    }

    this.edgeFunctionUrl = process.env.SUPABASE_EDGE_FUNCTION_URL;

    // Create TMI client
    this.client = new tmi.Client(config);

    // Set up event handlers
    this.setupEventHandlers();

    console.log('✅ Bot initialized successfully');
    console.log(`📺 Will join channel: ${config.channels[0]}`);
    console.log(`🔗 Edge Function URL: ${this.edgeFunctionUrl}`);
  }

  // Set up Twitch IRC event handlers
  private setupEventHandlers(): void {
    if (!this.client) return;

    // Connection events
    this.client.on('connected', this.onConnected.bind(this));
    this.client.on('disconnected', this.onDisconnected.bind(this));

    // Message events
    this.client.on('message', this.onMessage.bind(this));
  }

  // Handle successful connection
  private onConnected(address: string, port: number): void {
    console.log(`🚀 Connected to Twitch IRC at ${address}:${port}`);
    console.log(`📺 Listening in channel: ${process.env.TWITCH_CHANNEL}`);
    this.isConnected = true;
  }

  // Handle disconnection
  private onDisconnected(reason: string): void {
    console.warn(`⚠️ Disconnected from Twitch IRC: ${reason}`);
    this.isConnected = false;
  }

  // Handle incoming messages
  private async onMessage(channel: string, tags: tmi.ChatUserstate, message: string, self: boolean): Promise<void> {
    // Ignore own messages
    if (self) return;

    try {
      // Check if message mentions the bot
      const botMention = `@${process.env.TWITCH_BOT_USERNAME!.toLowerCase()}`;
      const mentionRegex = new RegExp(`@${process.env.TWITCH_BOT_USERNAME!}\\s*`, 'i');

      let shouldRespond = false;
      let cleanMessage = message;

      // Check for direct mentions
      if (message.toLowerCase().includes(botMention)) {
        shouldRespond = true;
        cleanMessage = message.replace(mentionRegex, '').trim();
      }

      // If bot should respond, process the message
      if (shouldRespond) {
        console.log(`💬 Message from ${tags['display-name']} (${tags.username}) in ${channel}: "${message}"`);

        // Prepare payload for Edge Function
        const payload: EdgeFunctionPayload = {
          platform: 'twitch',
          userId: tags['user-id'] || tags.username || 'unknown-twitch-user',
          message: cleanMessage,
          channelMetadata: {
            channel: channel,
            username: tags.username!,
            displayName: tags['display-name'] || tags.username!,
            badges: tags.badges as { [key: string]: string } || {},
            subscriber: tags.subscriber || false,
            mod: tags.mod || false,
            color: tags.color,
            emotes: tags.emotes || {},
            messageId: tags.id,
            timestamp: tags['tmi-sent-ts'] ? parseInt(tags['tmi-sent-ts']) : undefined
          }
        };

        // Send to Edge Function
        const response = await this.sendToEdgeFunction(payload);

        // Send response back to Twitch
        if (response && response.reply) {
          await this.client!.say(channel, `@${tags.username} ${response.reply}`);
          console.log(`✅ Replied to ${tags.username}: ${response.reply}`);
        }
      }
    } catch (error) {
      console.error('❌ Error processing message:', error);
      // Send a generic error response
      try {
        await this.client!.say(channel, `@${tags.username} Sorry, I encountered an error. Please try again.`);
      } catch (replyError) {
        console.error('❌ Error sending error response:', replyError);
      }
    }
  }

  // Send message to Supabase Edge Function
  private async sendToEdgeFunction(payload: EdgeFunctionPayload): Promise<EdgeFunctionResponse> {
    try {
      console.log('📤 Sending to Edge Function:', JSON.stringify(payload, null, 2));

      const response = await fetch(this.edgeFunctionUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.supabase.anonKey || ''}`
        },
        body: JSON.stringify(payload),
        timeout: 30000 // 30 second timeout
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      console.log('📥 Edge Function response:', data);
      return data;
    } catch (error: any) {
      console.error('❌ Edge Function error:', error.message);

      // Return fallback response
      return {
        reply: 'Sorry, I encountered an error processing your request. Please try again later.'
      };
    }
  }

  // Handle errors
  private onError(error: Error): void {
    console.error('❌ Twitch IRC Error:', error);
  }

  // Start the bot
  async start(): Promise<void> {
    try {
      await this.initialize();
      await this.client!.connect();
      console.log('🎉 ZENAI Twitch Bot started successfully!');
    } catch (error) {
      console.error('❌ Failed to start bot:', error);
      process.exit(1);
    }
  }

  // Stop the bot
  async stop(): Promise<void> {
    if (this.client) {
      console.log('🛑 Stopping ZENAI Twitch Bot...');
      await this.client.disconnect();
      console.log('✅ Bot stopped');
    }
  }

  // Get bot status
  getStatus(): { connected: boolean; channel: string; edgeFunctionUrl: string } {
    return {
      connected: this.isConnected,
      channel: process.env.TWITCH_CHANNEL || '',
      edgeFunctionUrl: this.edgeFunctionUrl
    };
  }
}

// Create and start the bot
const bot = new ZENAITwitchBot();

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Received SIGINT, shutting down gracefully...');
  await bot.stop();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Received SIGTERM, shutting down gracefully...');
  await bot.stop();
  process.exit(0);
});

// Start the bot
bot.start().catch(error => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});

export default ZENAITwitchBot;