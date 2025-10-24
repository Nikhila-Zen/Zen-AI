/**
 * ============================================
 * PLATFORM ADAPTER FACTORY
 * ============================================
 * Central registry for all platform adapters
 */

import { PlatformAdapter, PlatformType } from '../platform-adapter.ts';
import { createWhatsAppAdapter } from './whatsapp-adapter.ts';
import { createTelegramAdapter } from './telegram-adapter.ts';
import { createSlackAdapter } from './slack-adapter.ts';
import { createDiscordAdapter } from './discord-adapter.ts';
import { createTwitchAdapter } from './twitch-adapter.ts';

export class AdapterFactory {
  private static adapters: Map<PlatformType, PlatformAdapter> = new Map();
  
  /**
   * Get adapter for a specific platform
   */
  static getAdapter(platform: PlatformType): PlatformAdapter {
    if (!this.adapters.has(platform)) {
      this.adapters.set(platform, this.createAdapter(platform));
    }
    return this.adapters.get(platform)!;
  }
  
  /**
   * Create a new adapter instance
   */
  private static createAdapter(platform: PlatformType): PlatformAdapter {
    switch (platform) {
      case 'whatsapp':
        return createWhatsAppAdapter();
      case 'telegram':
        return createTelegramAdapter();
      case 'slack':
        return createSlackAdapter();
      case 'discord':
        return createDiscordAdapter();
      case 'twitch':
        return createTwitchAdapter();
      default:
        throw new Error(`Unsupported platform: ${platform}`);
    }
  }
  
  /**
   * Detect platform from webhook payload
   */
  static detectPlatform(payload: any, url?: string): PlatformType | null {
    // Check URL path for hints
    if (url) {
      if (url.includes('whatsapp')) return 'whatsapp';
      if (url.includes('telegram')) return 'telegram';
      if (url.includes('slack')) return 'slack';
      if (url.includes('discord')) return 'discord';
      if (url.includes('twitch')) return 'twitch';
    }
    
    // Check payload structure
    if (payload.entry?.[0]?.changes?.[0]?.value) {
      // WhatsApp Business API structure
      return 'whatsapp';
    }
    
    if (payload.message?.from?.id || payload.message_reaction) {
      // Telegram structure
      return 'telegram';
    }
    
    if (payload.event?.type || payload.type === 'url_verification') {
      // Slack Event API structure
      return 'slack';
    }
    
    if (payload.command && payload.user_id && payload.channel_id && payload.team_id) {
      // Slack Slash Command structure
      return 'slack';
    }
    
    if (payload.eventType && payload.userId && payload.channelId) {
      // Discord custom bot structure (message, command, reaction, summarize, etc.)
      return 'discord';
    }
    
    if (payload.author?.id && payload.channel_id) {
      // Discord Gateway structure
      return 'discord';
    }
    
    if (payload.platform === 'twitch' || payload.subscription?.type?.includes('twitch')) {
      // Twitch custom or EventSub structure
      return 'twitch';
    }
    
    return null;
  }
}
