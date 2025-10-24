/**
 * ============================================
 * UNIFIED PLATFORM ADAPTER INTERFACE
 * ============================================
 * Standardized interface for all chatbot platforms
 */

// @ts-ignore - Deno types
declare const Deno: any;

export type PlatformType = 'whatsapp' | 'telegram' | 'slack' | 'discord' | 'twitch';

export interface StandardizedMessage {
  messageId: string;
  userId: string;
  userInfo: {
    username?: string;
    displayName?: string;
    email?: string;
    languageCode?: string;
    isBot?: boolean;
  };
  conversationId: string;
  conversationInfo: {
    isGroup: boolean;
    isDM: boolean;
    channelId?: string;
    channelName?: string;
    threadId?: string;
  };
  content: {
    text?: string;
    type: 'text' | 'photo' | 'video' | 'audio' | 'document' | 'location' | 'reaction' | 'other';
    mediaUrl?: string;
    caption?: string;
  };
  timestamp: number;
  rawPayload: any;
}

export interface StandardizedResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface WebhookVerification {
  isVerificationRequest: boolean;
  isValid?: boolean;
  challenge?: string;
}

export interface PlatformAdapter {
  readonly platform: PlatformType;
  
  /**
   * Parse incoming webhook payload into standardized message
   */
  parseIncomingWebhook(payload: any, headers?: Headers): StandardizedMessage | null;
  
  /**
   * Send a message to the platform
   */
  sendMessage(
    conversationId: string,
    text: string,
    options?: {
      threadId?: string;
      replyToMessageId?: string;
      metadata?: any;
    }
  ): Promise<StandardizedResponse>;
  
  /**
   * Update an existing message (if platform supports it)
   */
  updateMessage?(
    conversationId: string,
    messageId: string,
    newText: string
  ): Promise<StandardizedResponse>;
  
  /**
   * Handle webhook verification (if required by platform)
   */
  verifyWebhook?(payload: any, headers?: Headers): WebhookVerification;
  
  /**
   * Send typing indicator (if platform supports it)
   * Returns messageId if a temporary message was sent (e.g., WhatsApp emoji)
   */
  sendTypingIndicator?(conversationId: string, threadId?: string): Promise<void | { messageId?: string }>;
  
  /**
   * Mark message as read (if platform supports it)
   */
  markAsRead?(messageId: string): Promise<void>;
  
  /**
   * Validate message type (reject non-text messages if needed)
   */
  isValidMessageType(message: StandardizedMessage): boolean;
}

export abstract class BasePlatformAdapter implements PlatformAdapter {
  abstract readonly platform: PlatformType;
  
  abstract parseIncomingWebhook(payload: any, headers?: Headers): StandardizedMessage | null;
  abstract sendMessage(conversationId: string, text: string, options?: any): Promise<StandardizedResponse>;
  
  isValidMessageType(message: StandardizedMessage): boolean {
    // By default, only accept text messages
    return message.content.type === 'text';
  }
  
  verifyWebhook?(payload: any, headers?: Headers): WebhookVerification {
    return { isVerificationRequest: false };
  }
}
