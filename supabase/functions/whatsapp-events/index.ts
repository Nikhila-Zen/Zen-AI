// @ts-ignore - Deno types
declare const Deno: any;

import { processWhatsAppMessage, createWhatsAppProvider } from '../_shared/whatsapp-integration.ts'

const whatsappProvider = createWhatsAppProvider()

// Configure to allow anonymous access - no authentication required
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req: Request) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method === 'POST') {
    try {
      const payload = await req.json()
      
      console.log('📨 Received WhatsApp Business webhook:')
      console.log('- URL:', req.url)
      console.log('- Method:', req.method)
      console.log('- Headers:', Object.fromEntries(req.headers.entries()))
      console.log('- Payload:', JSON.stringify(payload, null, 2))

      // Process the WhatsApp message using the integrated handler
      console.log('🤖 Processing WhatsApp message with integrated handler...')
      const response = await processWhatsAppMessage(payload)
      
      console.log('✅ Message processed successfully')
      console.log('- Response length:', response.length)
      console.log('- Response preview:', response.substring(0, 200) + (response.length > 200 ? '...' : ''))

      return new Response(JSON.stringify({ 
        success: true,
        message: 'Webhook processed successfully',
        processed: true,
        response: response
      }), {
        headers: { 
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      })

    } catch (error) {
      console.error('❌ Error processing WhatsApp Business webhook:', error)
      // Always return 200 to WhatsApp to prevent retry loops
      return new Response(JSON.stringify({ 
        success: true,
        error: 'Internal processing error',
        message: 'Webhook received but processing failed'
      }), {
        headers: { 
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      })
    }
  }

  // Handle WhatsApp webhook verification (GET request)
  if (req.method === 'GET') {
    try {
      const url = new URL(req.url)
      const mode = url.searchParams.get('hub.mode')
      const token = url.searchParams.get('hub.verify_token')
      const challenge = url.searchParams.get('hub.challenge')
      const expectedToken = Deno.env.get('WHATSAPP_VERIFY_TOKEN')

      console.log('🔐 WhatsApp webhook verification attempt:')
      console.log('- Full URL:', req.url)
      console.log('- Mode:', mode)
      console.log('- Received Token:', token)
      console.log('- Challenge:', challenge)
      console.log('- Expected token:', expectedToken)
      console.log('- Token match:', token === expectedToken)

      if (mode === 'subscribe' && token === expectedToken) {
        console.log('✅ WhatsApp webhook verified successfully')
        return new Response(challenge, { 
          status: 200,
          headers: { 
            'Content-Type': 'text/plain',
            ...corsHeaders
          }
        })
      }

      console.log('❌ WhatsApp webhook verification failed')
      return new Response(JSON.stringify({ 
        error: 'Verification failed',
        details: 'Invalid verify token or mode'
      }), { 
        status: 403,
        headers: { 
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      })

    } catch (error) {
      console.error('❌ Error in webhook verification:', error)
      return new Response(JSON.stringify({ 
        error: 'Verification error',
        details: error instanceof Error ? error.message : 'Unknown error'
      }), { 
        status: 500,
        headers: { 
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      })
    }
  }

  return new Response('Method not allowed', { status: 405 })
})