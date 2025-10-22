// @ts-ignore - Deno types
declare const Deno: any;

// Import types from centralized database types
import type { WhatsAppMessage, WhatsAppProvider } from './centralized-database.ts'

// Re-export types for convenience
export type { WhatsAppMessage, WhatsAppProvider }

// Utility functions for phone number handling
export function formatPhoneNumber(phoneNumber: string): string {
  // Remove all non-digit characters except + at the start
  let cleaned = phoneNumber.replace(/[^+\d]/g, '')
  
  // Handle Indian phone numbers
  if (cleaned.startsWith('91') && cleaned.length === 12) {
    cleaned = '+' + cleaned
  } else if (cleaned.startsWith('9963320652')) {
    cleaned = '+91' + cleaned
  } else if (!cleaned.startsWith('+')) {
    // If it's a 10-digit number starting with 9, assume it's Indian
    if (cleaned.length === 10 && cleaned.startsWith('9')) {
      cleaned = '+91' + cleaned
    }
  }
  
  return cleaned
}

export function isTargetNumber(phoneNumber: string): boolean {
  const formatted = formatPhoneNumber(phoneNumber)
  const targetNumber = Deno.env.get('BOT_WHATSAPP_NUMBER') || '+919963320652'
  return formatted === formatPhoneNumber(targetNumber)
}

export class WhatsAppBusinessProvider implements WhatsAppProvider {
  private accessToken: string
  private phoneNumberId: string
  private verifyToken: string
  private apiVersion = 'v21.0'
  private baseUrl = 'https://graph.facebook.com'

  constructor(accessToken: string, phoneNumberId: string, verifyToken: string) {
    this.accessToken = accessToken
    this.phoneNumberId = phoneNumberId
    this.verifyToken = verifyToken
  }

  async sendMessage(to: string, message: string): Promise<boolean> {
    try {
      const url = `${this.baseUrl}/${this.apiVersion}/${this.phoneNumberId}/messages`
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: to,
          type: 'text',
          text: { body: message }
        })
      })

      if (!response.ok) {
        console.error('Failed to send WhatsApp message:', await response.text())
        return false
      }

      console.log('✅ WhatsApp message sent successfully')
      return true
    } catch (error) {
      console.error('Error sending WhatsApp message:', error)
      return false
    }
  }

  async sendTypingIndicator(to: string): Promise<boolean> {
    try {
      // Send "typing..." emoji as fallback since typing indicator API may not work in all regions
      return await this.sendMessage(to, '💬..')
    } catch (error) {
      console.error('Error sending typing indicator:', error)
      return false
    }
  }

  async stopTypingIndicator(to: string): Promise<boolean> {
    // Not needed for emoji approach
    return true
  }

  async markAsRead(messageId: string): Promise<boolean> {
    try {
      const url = `${this.baseUrl}/${this.apiVersion}/${this.phoneNumberId}/messages`
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          status: 'read',
          message_id: messageId
        })
      })

      if (!response.ok) {
        console.error('Failed to mark message as read:', await response.text())
        return false
      }

      console.log('✅ Message marked as read')
      return true
    } catch (error) {
      console.error('Error marking message as read:', error)
      return false
    }
  }

  async sendReaction(to: string, messageId: string, emoji: string): Promise<boolean> {
    try {
      const url = `${this.baseUrl}/${this.apiVersion}/${this.phoneNumberId}/messages`
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: to,
          type: 'reaction',
          reaction: {
            message_id: messageId,
            emoji: emoji
          }
        })
      })

      if (!response.ok) {
        console.error('Failed to send reaction:', await response.text())
        return false
      }

      console.log('✅ Reaction sent successfully')
      return true
    } catch (error) {
      console.error('Error sending reaction:', error)
      return false
    }
  }

  validateWebhook(payload: Record<string, unknown>, signature?: string): boolean {
    // For now, return true to disable validation
    // You can implement signature validation here if needed
    return true
  }

  parseIncomingMessage(payload: Record<string, unknown>): WhatsAppMessage | null {
    try {
      const entry = payload.entry as any[]
      if (!entry || !Array.isArray(entry) || entry.length === 0) {
        return null
      }

      const changes = entry[0].changes
      if (!changes || !Array.isArray(changes) || changes.length === 0) {
        return null
      }

      const messageData = changes[0].value
      
      // Handle reactions
      if (messageData.messages && Array.isArray(messageData.messages)) {
        const message = messageData.messages[0]
        
        // Check if this is a reaction
        if (message && message.type === 'reaction') {
          console.log('😍 Reaction detected:', message.reaction)
          
          return {
            from: message.from,
            to: messageData.metadata?.phone_number_id || '',
            body: '', // Reactions don't have body text
            timestamp: new Date(parseInt(message.timestamp) * 1000),
            messageId: message.id,
            messageType: 'reaction',
            reaction: {
              messageId: message.reaction.message_id,
              emoji: message.reaction.emoji
            }
          }
        }
      }
      
      if (!messageData || !messageData.messages || !Array.isArray(messageData.messages)) {
        return null
      }

      const message = messageData.messages[0]
      
      // Extract contact information if available
      let contactProfile = undefined
      if (messageData.contacts && Array.isArray(messageData.contacts) && messageData.contacts.length > 0) {
        const contact = messageData.contacts[0]
        contactProfile = {
          name: contact.name?.formatted_name || contact.name?.first_name || undefined,
          profileName: contact.profile?.name || undefined
        }
        console.log('👤 Contact info found:', contactProfile)
      }

      // Handle different message types
      if (!message) {
        return null
      }

      const messageType = message.type as string
      let messageBody = ''
      let mediaInfo = undefined

      switch (messageType) {
        case 'text':
          messageBody = message.text?.body || ''
          break
          
        case 'image':
          mediaInfo = {
            mediaType: 'image',
            mimeType: message.image?.mime_type,
            fileName: message.image?.filename
          }
          messageBody = `📸 I can only process text messages. I received an image but cannot view or analyze images. Please describe what you wanted to show me in text instead! 😊`
          break
          
        case 'document':
          mediaInfo = {
            mediaType: 'document', 
            mimeType: message.document?.mime_type,
            fileName: message.document?.filename
          }
          messageBody = `📄 I can only process text messages. I received a document (${message.document?.filename || 'unknown file'}) but cannot open or read files. Please copy and paste the text content or describe what you wanted to share! 📝`
          break
          
        case 'audio':
          mediaInfo = {
            mediaType: 'audio',
            mimeType: message.audio?.mime_type
          }
          messageBody = `🎵 I can only process text messages. I received an audio message but cannot listen to audio. Please send your message as text instead! 💬`
          break
          
        case 'video':
          mediaInfo = {
            mediaType: 'video',
            mimeType: message.video?.mime_type,
            fileName: message.video?.filename
          }
          messageBody = `🎥 I can only process text messages. I received a video but cannot watch or analyze videos. Please describe what you wanted to show me in text instead! 📱`
          break
          
        case 'sticker':
          mediaInfo = {
            mediaType: 'sticker'
          }
          messageBody = `I see you sent a sticker! 😊 While I can't interpret stickers, I'd love to chat with you. Please send me a text message and I'll be happy to help!`
          break
          
        case 'voice':
          mediaInfo = {
            mediaType: 'voice',
            mimeType: message.voice?.mime_type
          }
          messageBody = `🎤 I can only process text messages. I received a voice message but cannot listen to audio. Please send your message as text instead! 🗣️`
          break
          
        default:
          console.log(`📎 Received unsupported message type: ${messageType}`)
          mediaInfo = {
            mediaType: messageType || 'unsupported'
          }
          messageBody = `❓ I can only process text messages. I received a ${messageType || 'message'} but cannot handle this type of content. Please send your message as text instead! 💬`
          break
      }

      let replyContext = undefined

      // Handle replies (quoted messages)
      if (message.context?.from) {
        replyContext = {
          messageId: message.context.id,
          from: message.context.from
        }
        
        // For replies, we might want to include context
        console.log('📝 Reply detected:', replyContext)
      }

      // Handle edited messages
      if (messageData.statuses) {
        console.log('✏️ Message edit detected')
        // You can handle message edits here if needed
      }

      return {
        from: message.from,
        to: messageData.metadata?.phone_number_id || '',
        body: messageBody,
        timestamp: new Date(parseInt(message.timestamp) * 1000),
        messageId: message.id,
        messageType: messageType as any,
        replyContext,
        contactProfile,
        mediaInfo
      }

    } catch (error) {
      console.error('Error parsing WhatsApp message:', error)
      return null
    }
  }
}

export function createWhatsAppProvider(): WhatsAppBusinessProvider {
  const accessToken = Deno.env.get('WHATSAPP_ACCESS_TOKEN')
  const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID')
  const verifyToken = Deno.env.get('WHATSAPP_VERIFY_TOKEN')

  if (!accessToken || !phoneNumberId || !verifyToken) {
    throw new Error('Missing required WhatsApp environment variables')
  }

  return new WhatsAppBusinessProvider(accessToken, phoneNumberId, verifyToken)
}