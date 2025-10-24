/**
 * ============================================
 * UNIFIED CHATBOT EDGE FUNCTION
 * ============================================
 * Single edge function that handles all chatbot platforms:
 * - WhatsApp
 * - Telegram  
 * - Slack
 * - Discord
 * - Twitch (future)
 * 
 * Features:
 * - Platform auto-detection
 * - Unified message processing
 * - Centralized database
 * - AI-powered responses
 * - Clean adapter pattern
 */

// @ts-ignore - Deno types
declare const Deno: any;

import { corsHeaders } from '../_shared/cors.ts';
import { AdapterFactory } from '../_shared/adapters/adapter-factory.ts';
import { UnifiedMessageProcessor } from '../_shared/unified-message-processor.ts';
import { PlatformType } from '../_shared/platform-adapter.ts';

// ============================================
// MAIN HANDLER
// ============================================

Deno.serve(async (req: Request) => {
  const startTime = Date.now();
  const url = new URL(req.url);
  
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  
  // Handle GET requests (webhook verification)
  if (req.method === 'GET') {
    return handleWebhookVerification(req, url);
  }
  
  // Handle POST requests (incoming messages)
  if (req.method === 'POST') {
    return handleIncomingMessage(req, url, startTime);
  }
  
  return new Response('Method not allowed', {
    status: 405,
    headers: corsHeaders
  });
});

// ============================================
// WEBHOOK VERIFICATION HANDLER
// ============================================

async function handleWebhookVerification(req: Request, url: URL): Promise<Response> {
  try {
    // Detect platform from URL path or query parameters
    let platform = detectPlatformFromUrl(url);
    
    // If no platform detected, check for WhatsApp verification signature
    if (!platform) {
      // WhatsApp sends hub.mode, hub.verify_token, hub.challenge
      if (url.searchParams.has('hub.mode') && 
          url.searchParams.has('hub.verify_token') && 
          url.searchParams.has('hub.challenge')) {
        platform = 'whatsapp';
        console.log('🔍 Detected WhatsApp verification from hub.* parameters');
      }
    }
    
    if (!platform) {
      console.error('❌ Could not detect platform from verification request');
      console.log('URL:', url.toString());
      console.log('Query params:', Object.fromEntries(url.searchParams.entries()));
      return new Response(JSON.stringify({
        error: 'Invalid webhook URL',
        hint: 'Add ?platform=<platform> to the URL or use platform-specific parameters'
      }), {
        status: 400,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
    
    console.log(`🔐 Webhook verification request for ${platform}`);
    
    // Get platform adapter
    const adapter = AdapterFactory.getAdapter(platform);
    
    if (!adapter.verifyWebhook) {
      return new Response('Platform does not support verification', {
        status: 400,
        headers: corsHeaders
      });
    }
    
    // Convert URL search params to object for verification
    const params: any = {};
    url.searchParams.forEach((value, key) => {
      params[key] = value;
    });
    
    // Use GET params for WhatsApp style verification
    if (platform === 'whatsapp') {
      params.mode = url.searchParams.get('hub.mode');
      params.token = url.searchParams.get('hub.verify_token');
      params.challenge = url.searchParams.get('hub.challenge');
    }
    
    const verification = adapter.verifyWebhook(params, req.headers);
    
    if (verification.isVerificationRequest && verification.isValid && verification.challenge) {
      console.log(`✅ ${platform} webhook verified successfully`);
      return new Response(verification.challenge, {
        status: 200,
        headers: {
          'Content-Type': 'text/plain',
          ...corsHeaders
        }
      });
    }
    
    console.log(`❌ ${platform} webhook verification failed`);
    return new Response('Verification failed', {
      status: 403,
      headers: corsHeaders
    });
    
  } catch (error) {
    console.error('❌ Verification error:', error);
    return new Response(JSON.stringify({
      error: 'Verification error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders
      }
    });
  }
}

// ============================================
// INCOMING MESSAGE HANDLER
// ============================================

async function handleIncomingMessage(
  req: Request,
  url: URL,
  startTime: number
): Promise<Response> {
  try {
    // Parse webhook payload - handle both JSON and form-encoded data
    const contentType = req.headers.get('content-type') || '';
    let payload: any;
    
    if (contentType.includes('application/x-www-form-urlencoded')) {
      // Parse form data (Slack slash commands use this format)
      console.log('📝 Parsing form-encoded data');
      const text = await req.text();
      const params = new URLSearchParams(text);
      payload = {};
      params.forEach((value, key) => {
        payload[key] = value;
      });
    } else {
      // Parse JSON (default for most webhooks)
      payload = await req.json();
    }
    
    console.log('📨 Received webhook:');
    console.log('- URL:', url.toString());
    console.log('- Content-Type:', contentType);
    console.log('- Payload:', JSON.stringify(payload, null, 2));
    
    // Detect platform from URL or payload
    let platform = detectPlatformFromUrl(url);
    if (!platform) {
      platform = AdapterFactory.detectPlatform(payload, url.toString());
    }
    
    if (!platform) {
      console.error('❌ Could not detect platform');
      return new Response(JSON.stringify({
        success: false,
        error: 'Could not detect platform'
      }), {
        status: 400,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
    
    console.log(`🎯 Detected platform: ${platform}`);
    
    // Get platform adapter
    const adapter = AdapterFactory.getAdapter(platform);
    
    // Check if this is a webhook verification for Slack
    if (adapter.verifyWebhook) {
      const verification = adapter.verifyWebhook(payload, req.headers);
      if (verification.isVerificationRequest) {
        if (verification.isValid && verification.challenge) {
          console.log(`✅ ${platform} webhook verified via POST`);
          return new Response(JSON.stringify({ challenge: verification.challenge }), {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              ...corsHeaders
            }
          });
        }
      }
    }
    
    // Parse the incoming message
    const message = adapter.parseIncomingWebhook(payload, req.headers);
    
    if (!message) {
      console.log('ℹ️ No valid message found in payload (might be a status update)');
      return new Response(JSON.stringify({
        success: true,
        message: 'Webhook received'
      }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      });
    }
    
    console.log(`✅ Message parsed: ${message.messageId} from user ${message.userId}`);
    
    // For Discord and Twitch custom bot formats, process synchronously and return the response
    // The bot waits for the response to send/edit the message
    if ((platform === 'discord' && payload.eventType) || (platform === 'twitch' && payload.platform === 'twitch')) {
      try {
        console.log(`🔄 Processing ${platform} message synchronously...`);
        const result = await UnifiedMessageProcessor.processMessage(message, adapter);
        const processingTime = Date.now() - startTime;
        
        if (result.success) {
          console.log(`✅ Message processed successfully in ${processingTime}ms`);
          
          // Different response formats for different platforms
          const responseBody = platform === 'twitch' 
            ? { reply: result.response || 'Message processed successfully' }  // Twitch IRC bot expects "reply"
            : { response: result.response || 'Message processed successfully' }; // Discord expects "response"
          
          return new Response(JSON.stringify(responseBody), {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              ...corsHeaders
            }
          });
        } else {
          console.error(`❌ Message processing failed: ${result.error}`);
          
          const errorBody = platform === 'twitch'
            ? { reply: `Error: ${result.error || 'Failed to process message'}` }
            : { response: `Error: ${result.error || 'Failed to process message'}` };
          
          return new Response(JSON.stringify(errorBody), {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              ...corsHeaders
            }
          });
        }
      } catch (error) {
        console.error(`❌ ${platform} processing error:`, error);
        
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        const errorBody = platform === 'twitch'
          ? { reply: `Error: ${errorMsg}` }
          : { response: `Error: ${errorMsg}` };
        
        return new Response(JSON.stringify(errorBody), {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        });
      }
    }
    
    // For other platforms (WhatsApp, Telegram, Slack), process asynchronously
    // This prevents timeouts for platforms with strict webhook response time requirements
    (async () => {
      try {
        const result = await UnifiedMessageProcessor.processMessage(message, adapter);
        const processingTime = Date.now() - startTime;
        
        if (result.success) {
          console.log(`✅ Message processed successfully in ${processingTime}ms`);
        } else {
          console.error(`❌ Message processing failed: ${result.error}`);
        }
      } catch (error) {
        console.error('❌ Async processing error:', error);
      }
    })();
    
    // Return immediate success response
    return new Response(JSON.stringify({
      success: true,
      message: 'Message received and processing'
    }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders
      }
    });
    
  } catch (error) {
    console.error('❌ Handler error:', error);
    return new Response(JSON.stringify({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders
      }
    });
  }
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Detect platform from URL path
 */
function detectPlatformFromUrl(url: URL): PlatformType | null {
  const path = url.pathname.toLowerCase();
  
  if (path.includes('whatsapp')) return 'whatsapp';
  if (path.includes('telegram')) return 'telegram';
  if (path.includes('slack')) return 'slack';
  if (path.includes('discord')) return 'discord';
  if (path.includes('twitch')) return 'twitch';
  
  // Check query parameters
  const platform = url.searchParams.get('platform');
  if (platform) {
    return platform as PlatformType;
  }
  
  return null;
}
