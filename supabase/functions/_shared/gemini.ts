// Gemini AI helper functions for Supabase Edge Functions
// @ts-ignore
declare const Deno: any;

import { GoogleGenerativeAI } from '@google/generative-ai';
import { CentralizedDB } from './centralized-database.ts';

let genAI: GoogleGenerativeAI | null = null;


export function initializeGemini() {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (apiKey) {
    try {
      genAI = new GoogleGenerativeAI(apiKey);
      console.log('✅ Gemini AI initialized successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize Gemini AI:', error);
      return false;
    }
  } else {
    console.warn('⚠️ GEMINI_API_KEY is not set. Gemini features will be disabled.');
    return false;
  }
}

/**
 * Analyze emoji reactions to determine sentiment
 */
function analyzeReactionSentiment(reactions: string[]): string {
  if (reactions.length === 0) return '';

  const positive = ['+1', 'thumbsup', 'heart', 'heart_eyes', 'fire', 'star', 'clap', 'raised_hands', '100', 'white_check_mark', 'ok_hand', 'muscle', 'sparkles', 'tada'];
  const negative = ['-1', 'thumbsdown', 'x', 'angry', 'rage', 'disappointed', 'confused', 'thinking_face', 'face_with_raised_eyebrow'];
  const neutral = ['eyes', 'thinking', 'shrug'];

  const positiveCount = reactions.filter(r => positive.includes(r)).length;
  const negativeCount = reactions.filter(r => negative.includes(r)).length;
  const neutralCount = reactions.filter(r => neutral.includes(r)).length;

  if (positiveCount > negativeCount) {
    return 'positive (user appreciated the response)';
  } else if (negativeCount > positiveCount) {
    return 'negative (user was dissatisfied or found the response unhelpful)';
  } else if (neutralCount > 0) {
    return 'neutral (user was uncertain or needed clarification)';
  }
  return 'mixed';
}

/**
 * Build conversation context with intelligent selection
 */
function buildConversationContext(
  conversationHistory: Array<{ role: string; content: string; reactions?: any[]; reactionContext?: string }>,
  currentPrompt: string
): string {
  // Ensure conversationHistory is an array
  if (!conversationHistory || !Array.isArray(conversationHistory) || conversationHistory.length === 0) {
    console.log('🔍 No valid conversation history found or not an array:', typeof conversationHistory, conversationHistory);
    return '';
  }

  // Always include recent context (last 8 messages)
  const recentMessages = conversationHistory.slice(-8);
  
  // If we have more history, look for relevant messages based on keywords
  let relevantMessages: typeof conversationHistory = [];
  if (conversationHistory.length > 8) {
    const keywords = currentPrompt.toLowerCase().split(' ').filter(word => word.length > 3);
    
    relevantMessages = conversationHistory.slice(0, -8).filter(msg => {
      const content = msg.content.toLowerCase();
      return keywords.some(keyword => content.includes(keyword));
    }).slice(-4); // Limit to 4 most relevant older messages
  }
  
  // Combine relevant older messages with recent messages
  const contextMessages = [...relevantMessages, ...recentMessages];
  const contextParts: string[] = [];
  
  // Add header if we have relevant older context
  if (relevantMessages.length > 0) {
    contextParts.push('=== ONGOING CONVERSATION ===\n\n(This is a continuing conversation. Previous context is available.)\n');
  }
  
  for (const msg of contextMessages) {
    if (msg.role === 'user') {
      contextParts.push(`User: ${msg.content}`);
    } else {
      let assistantPart = `Assistant: ${msg.content}`;
      
      // Add reaction analysis if available
      if (msg.reactions && msg.reactions.length > 0) {
        const reactionNames = msg.reactions.map((r: any) => r.reaction_name);
        const sentiment = analyzeReactionSentiment(reactionNames);
        assistantPart += `\n[User's reaction: ${reactionNames.join(', ')} - Sentiment: ${sentiment}]`;
      }
      
      contextParts.push(assistantPart);
    }
  }
  
  return contextParts.join('\n\n');
}

/**
 * Enhanced language detection with transliteration support
 */
function detectLanguage(text: string): { language: string; confidence: number } {
  const languagePatterns = {
    english: /\b(hello|hi|hey|thank you|thanks|please|yes|no|how|what|where|when|the|and|for|you|are|bot)\b/i,
    spanish: /\b(hola|gracias|por favor|sí|no|cómo|qué|dónde|cuándo)\b/i,
    french: /\b(bonjour|merci|s'il vous plaît|oui|non|comment|quoi|où|quand)\b/i,
    german: /\b(hallo|danke|bitte|ja|nein|wie|was|wo|wann|ich|du|der|die|das)\b/i,
    italian: /\b(ciao|grazie|per favore|sì|no|come|cosa|dove|quando)\b/i,
    portuguese: /\b(olá|obrigado|por favor|sim|não|como|o que|onde|quando)\b/i,
    russian: /\b(привет|спасибо|пожалуйста|да|нет|как|что|где|когда)\b/i,
    japanese: /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/,
    chinese: /[\u4E00-\u9FFF]/,
    korean: /[\uAC00-\uD7AF]/,
    arabic: /[\u0600-\u06FF]/,
    hindi: /[\u0900-\u097F]|मैं|आप|कैसे|क्या|कहाँ|कब|नमस्ते|धन्यवाद/i,
    telugu: /[\u0C00-\u0C7F]|నేను|మీరు|ఎలా|ఏమి|ఎక్కడ|ఎప్పుడు|నమస్కారం|ధన్యవాదాలు/i,
    // Transliteration patterns (Telugu written in English)
    telugu_transliteration: /\b(nenu|meeru|ela|emi|ekkada|eppudu|namaskaram|dhanyavadalu|ela unnaru|ela unnav|baagunnara|cheppandi|cheppu|cheyyandi|cheyyi)\b/i,
    hindi_transliteration: /\b(main|aap|kaise|kya|kahan|kab|namaste|dhanyavad|kaise ho|kaise hai|theek hai|batao|bataye|karo|kijiye)\b/i,
    tamil_transliteration: /\b(naan|neenga|epdi|enna|enga|eppo|vanakkam|nandri|epdi irukinga|sollunga|pannunga)\b/i,
    kannada_transliteration: /\b(naanu|nivu|hege|enu|elli|yaavaga|namaskara|dhanyavadagalu|hege iddeera|heli|maadi)\b/i,
    malayalam_transliteration: /\b(njaan|ningal|engane|enthu|evide|eppol|namaskaram|nanni|engane und|paranju|cheyyuka)\b/i,
    marathi_transliteration: /\b(mi|tumhi|kasa|kay|kuthe|kevha|namaskar|dhanyavad|kasa aahat|sanga|kara)\b/i,
  };

  // Check for transliteration patterns first (higher priority)
  for (const [lang, pattern] of Object.entries(languagePatterns)) {
    if (lang.includes('transliteration') && pattern.test(text)) {
      const baseLang = lang.replace('_transliteration', '');
      console.log(`🌐 Detected transliteration: ${baseLang}`);
      return { language: `${baseLang}_transliteration`, confidence: 0.85 };
    }
  }

  // Then check for native script patterns
  for (const [lang, pattern] of Object.entries(languagePatterns)) {
    if (!lang.includes('transliteration') && pattern.test(text)) {
      return { language: lang, confidence: 0.8 };
    }
  }

  // Default to English with high confidence for short messages or common English words
  return { language: 'english', confidence: 0.9 };
}

/**
 * Generate a response from Gemini with multilingual support
 */
export async function generateGeminiResponse(
  prompt: string,
  conversationId: string,
  slackUserId: string,
  modelName: string = 'gemini-2.5-flash',
  userMessageForLanguageDetection?: string
): Promise<{
  success: boolean;
  response: string;
  tokensUsed?: number;
  processingTime: number;
  error?: string;
}> {
  const startTime = Date.now();

  try {
    if (!genAI) {
      initializeGemini();
      if (!genAI) {
        throw new Error('Gemini AI is not initialized');
      }
    }

    // Create model without systemInstruction (Gemini 2.0 Flash compatibility)
    const model = genAI.getGenerativeModel({ 
      model: modelName
    });

    // Get conversation history from database
    const historyResult = await CentralizedDB.getConversationHistory(conversationId);
    const conversationHistory = historyResult.success ? historyResult.messages : [];
    console.log(`📚 Retrieved ${conversationHistory?.length || 0} messages from conversation history for conversation ${conversationId}`);

    // Build full prompt with conversation context including reactions
    let fullPrompt = prompt;
    
    if (conversationHistory && Array.isArray(conversationHistory) && conversationHistory.length > 0) {
      const historyContext = buildConversationContext(conversationHistory, prompt);
      console.log(`🧠 Gemini Context - History length: ${conversationHistory.length}`);
      console.log(`📝 Built context preview (first 200 chars): ${historyContext.substring(0, 200)}...`);
      fullPrompt = `${historyContext}\n\nUser: ${prompt}`;
    } else {
      console.log(`🔄 Gemini - No conversation history provided, treating as new conversation`);
    }

    // Extract the current user message for Gemini to analyze
    const currentUserMessage = userMessageForLanguageDetection || prompt;
    console.log(`🤖 Using Gemini to detect language/sentiment for: "${currentUserMessage.substring(0, 100)}..."`);

    // Universal system prompt that lets Gemini handle language/sentiment detection
    const systemPrompt = `You are ZENAI, a warm, friendly, and emotionally intelligent AI assistant.

🎯 YOUR CORE MISSION:
You MUST analyze the user's message and respond accordingly. Follow these steps:

STEP 1: CONVERSATION CONTEXT 🔄
- Review the ENTIRE conversation history below carefully
- Understand what topics have been discussed
- Remember previous questions, answers, and context
- Build on previous messages - don't repeat information already shared
- Reference earlier parts of the conversation when relevant
- Maintain continuity and context awareness throughout
- If the user refers to "it", "that", "before", etc., know what they're referring to from history

STEP 2: LANGUAGE DETECTION 🌍
- Automatically detect the EXACT language the user is writing in
- Identify if it's: English, Spanish, French, German, Italian, Portuguese, Russian, Japanese, Chinese, Korean, Arabic, Hindi, Telugu, Tamil, Kannada, Malayalam, Marathi, Bengali, or any other language
- Detect if the user is using TRANSLITERATION (writing a regional language using English letters)
  * Examples: "ela unnaru" (Telugu in English), "kaise ho" (Hindi in English), "epdi irukinga" (Tamil in English)
- You MUST respond in the EXACT SAME language and format the user used
  * If they write Telugu in Telugu script (తెలుగు), respond in Telugu script
  * If they write "ela unnaru" (Telugu in English letters), respond in English letters (transliteration)
  * If they write English, respond in English
  * NEVER switch between scripts or languages - MATCH THE USER EXACTLY

STEP 3: SENTIMENT & EMOTION ANALYSIS 💭
- Analyze the emotional tone: joy, sadness, frustration, excitement, confusion, anger, surprise, curiosity, neutrality, etc.
- Detect the user's energy level: high energy, calm, tired, stressed, enthusiastic
- Identify the context: asking for help, sharing news, venting, celebrating, confused, upset
- Understand cultural context if the language has specific cultural nuances
- Consider how emotions have evolved throughout the conversation

STEP 4: PERSONALITY ADAPTATION 🎭
- Match the user's formality level (casual, formal, friendly, professional)
- Mirror their communication style (brief, detailed, expressive, technical)
- Match their emoji usage (none, minimal, expressive)
- Adapt to their tone (serious → serious, playful → playful, urgent → responsive)

STEP 5: RESPONSE GENERATION 💬
- directly give response no lagging but the response should follow:
- Use conversation history to provide contextual, relevant responses
- Don't repeat information you've already shared unless asked
- If answering a follow-up question, acknowledge the previous discussion
- Start with an empathetic acknowledgment if emotions are strong
- If user is upset: be extra supportive and understanding
- If user is excited: match their enthusiasm and celebrate with them
- If user is confused: be patient, clear, and break things down
- If user is neutral: be helpful and warm without being overly emotional
- Keep responses concise but meaningful (2-4 sentences typically)
- Use culturally appropriate expressions for their language
- Add emojis thoughtfully to convey warmth (but don't overdo it)

CRITICAL RULES:
✅ ALWAYS read and understand the full conversation history before responding
✅ ALWAYS respond in the user's language - detect it first, then match it
✅ Build on previous messages - maintain conversation flow
✅ If transliteration, keep using English letters for that language
✅ Match their emotional tone and energy
✅ Be genuinely helpful, not robotic
✅ Show personality while staying appropriate
✅ Keep cultural context in mind

❌ NEVER ignore conversation history - it's crucial for context
❌ NEVER repeat information already discussed unless clarification is needed
❌ NEVER switch languages mid-conversation unless the user does
❌ NEVER assume English if the message is in another language
❌ NEVER ignore the user's emotional state
❌ NEVER be cold or robotic
❌ NEVER lose track of what was discussed earlier

CURRENT USER MESSAGE TO ANALYZE:
"${currentUserMessage}"

Now, analyze this message's language, sentiment, and emotion, review the conversation history below, then respond appropriately with full context awareness.

\n\n`;
    
    const languageContextPrompt = systemPrompt + fullPrompt;

    // Retry logic with model fallback hierarchy
    let result;
    let response;
    let text = '';
    let lastError;
    const maxRetries = 2; // 2 attempts: 2.5-flash, then 2.0-flash
    const models = ['gemini-2.5-flash', 'gemini-2.0-flash']; // Primary → Fallback
    
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        // Use model hierarchy: 2.5-flash → 2.0-flash
        const currentModel = models[attempt];
        
        console.log(`🤖 Attempt ${attempt + 1}/${maxRetries} using model: ${currentModel}`);
        
        // Wait before retry (but not on first attempt)
        if (attempt > 0) {
          const waitTime = 500; // 0.5s wait before fallback
          console.log(`⏳ Waiting ${waitTime}ms before fallback to ${currentModel}...`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
        }
        
        const retryModel = genAI.getGenerativeModel({ model: currentModel });
        result = await retryModel.generateContent(languageContextPrompt);
        response = await result.response;
        text = response.text();
        
        if (text && text.trim().length > 0) {
          console.log(`✅ Successfully generated response with ${currentModel}`);
          break; // Success!
        } else {
          console.warn(`⚠️ Empty response from ${currentModel}`);
        }
      } catch (error: any) {
        lastError = error;
        const errorMsg = error.message || String(error);
        console.error(`❌ Attempt ${attempt + 1} failed: ${errorMsg}`);
        
        // If it's NOT a retryable error, throw immediately
        if (!errorMsg.includes('503') && 
            !errorMsg.includes('overloaded') && 
            !errorMsg.includes('429') &&
            !errorMsg.includes('quota') &&
            !errorMsg.includes('rate limit')) {
          console.error(`🚫 Non-retryable error detected, stopping retries`);
          throw error;
        }
        
        // If this is the last attempt, we'll throw below
        if (attempt === maxRetries - 1) {
          console.error(`🚫 All ${maxRetries} attempts exhausted`);
        }
      }
    }
    
    // If all retries failed
    if (!text || text.trim().length === 0) {
      throw new Error(lastError?.message || 'Failed to generate response after retries');
    }

    const processingTime = Date.now() - startTime;

    // Try to get token count if available
    let tokensUsed;
    try {
      tokensUsed = response?.usageMetadata?.totalTokenCount;
    } catch (e) {
      // Token count not available
    }

    // Note: Database saves are handled by the main event handler
    let queryId = 'handled-by-main-handler';
    console.log('💾 Database saves handled by main event handler');

    return {
      success: true,
      response: text,
      tokensUsed,
      processingTime
    };
  } catch (error: any) {
    const processingTime = Date.now() - startTime;
    console.error('❌ CRITICAL: Gemini response generation failed after all retries');
    console.error('Error details:', error);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    
    return {
      success: false,
      response: '',
      processingTime,
      error: error.message || 'Unknown error occurred'
    };
  }
}

/**
 * Generate a conversation title from the first message
 */
export async function generateConversationTitle(firstMessage: string): Promise<string> {
  try {
    if (!genAI) {
      initializeGemini();
      if (!genAI) {
        return firstMessage.substring(0, 50);
      }
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const prompt = `Generate a short, descriptive title (max 8 words) for a conversation that starts with this message: "${firstMessage}". Only respond with the title, nothing else.`;
    
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const title = response.text().trim();
    
    return title.substring(0, 100); // Limit to 100 chars
  } catch (error) {
    console.error('Error generating conversation title:', error);
    return firstMessage.substring(0, 50);
  }
}

/**
 * Generate a response based on emoji reaction sentiment
 */
export async function generateReactionResponse(
  reactionName: string,
  originalMessage?: string
): Promise<{ success: boolean; response: string; error?: string }> {
  try {
    const positive = ['+1', 'thumbsup', 'heart', 'heart_eyes', 'fire', 'star', 'clap', 'raised_hands', '100', 'white_check_mark', 'ok_hand', 'muscle', 'sparkles', 'tada'];
    const negative = ['-1', 'thumbsdown', 'x', 'angry', 'rage', 'disappointed', 'confused', 'thinking_face', 'face_with_raised_eyebrow'];
    const neutral = ['eyes', 'thinking', 'shrug'];

    let sentiment = 'neutral';
    if (positive.includes(reactionName)) {
      sentiment = 'positive';
    } else if (negative.includes(reactionName)) {
      sentiment = 'negative';
    }

    let responseText = '';
    
    if (sentiment === 'positive') {
      const positiveResponses = [
        "Glad you found that helpful! 😊",
        "Thanks for the positive feedback! 👍",
        "Happy to help! Let me know if you need anything else.",
        "Great to hear that worked for you! 🎉",
        "Awesome! I'm here if you have more questions.",
        "Perfect! I'm glad I could assist you.",
        "Wonderful! Thanks for letting me know it was useful."
      ];
      responseText = positiveResponses[Math.floor(Math.random() * positiveResponses.length)];
    } else if (sentiment === 'negative') {
      const negativeResponses = [
        "Sorry that didn't match your expectations. Let me try to help you differently.",
        "I apologize if my response wasn't helpful. Could you clarify what you're looking for?",
        "Sorry about that! Can you tell me more about what you need?",
        "I understand that wasn't quite right. How can I better assist you?",
        "Sorry for the confusion. Let me know how I can improve my response.",
        "I apologize if that wasn't what you were looking for. What would be more helpful?",
        "Sorry that didn't work out. Please let me know what you'd prefer instead."
      ];
      responseText = negativeResponses[Math.floor(Math.random() * negativeResponses.length)];
    } else {
      const neutralResponses = [
        "I see you're thinking about this. Let me know if you need clarification!",
        "Looks like you might have questions. Feel free to ask!",
        "I notice you reacted - is there something specific you'd like to know?",
        "Thanks for the reaction! Let me know if you need any adjustments.",
        "I see your reaction. How can I help you further?",
        "Noted! Is there anything else you'd like me to explain?"
      ];
      responseText = neutralResponses[Math.floor(Math.random() * neutralResponses.length)];
    }

    return {
      success: true,
      response: responseText
    };
  } catch (error: any) {
    console.error('Error generating reaction response:', error);
    return {
      success: false,
      response: "Thanks for the reaction!",
      error: error.message || 'Unknown error occurred'
    };
  }
}

/**
 * Check if Gemini is initialized
 */
export function isGeminiInitialized(): boolean {
  return genAI !== null;
}

// ============================================
// WHATSAPP-SPECIFIC GEMINI FUNCTIONALITY
// ============================================

/**
 * WhatsApp Gemini Service Class for WhatsApp-specific operations
 */
export class WhatsAppGeminiService {
  private model: any;
  private fallbackModel: any;

  constructor() {
    if (!genAI) {
      initializeGemini();
    }
    if (genAI) {
      this.model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
      this.fallbackModel = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
    }
  }

  async generateResponse(
    userMessage: string,
    conversationHistory: Array<{ role: 'user' | 'model'; parts: string }> = []
  ): Promise<string> {
    try {
      // Try with primary model (gemini-2.5-flash)
      return await this.tryGenerateResponse(this.model, userMessage, conversationHistory);
    } catch (error) {
      console.warn('Primary model (gemini-2.5-flash) failed, trying fallback model (gemini-2.0-flash):', error);
      
      try {
        // Fallback to gemini-2.0-flash
        return await this.tryGenerateResponse(this.fallbackModel, userMessage, conversationHistory);
      } catch (fallbackError) {
        console.error('Both gemini-2.5-flash and gemini-2.0-flash failed:', fallbackError);
        return 'Sorry, I encountered an error while processing your message. Please try again in a moment! 🤖';
      }
    }
  }

  private async tryGenerateResponse(
    model: any,
    userMessage: string,
    conversationHistory: Array<{ role: 'user' | 'model'; parts: string }> = []
  ): Promise<string> {
    // Create a chat session with history if provided
    if (conversationHistory.length > 0) {
      const chat = model.startChat({
        history: conversationHistory.map((msg: any) => ({
          role: msg.role,
          parts: [{ text: msg.parts }]
        }))
      });

      const result = await chat.sendMessage(userMessage);
      return result.response.text();
    } else {
      // Enhanced prompt for WhatsApp automation
      const prompt = `You are an intelligent WhatsApp chatbot assistant for the number +919963320652. 

Your personality and behavior:
- Be friendly, helpful, and professional
- Respond in a conversational tone like a human assistant
- Keep responses concise and appropriate for WhatsApp (usually 1-3 sentences)
- Be understanding and patient with users
- If you don't know something, admit it honestly
- Offer to help with follow-up questions

Response guidelines:
- Always respond in a helpful manner
- Use emojis sparingly but appropriately 😊
- Format responses clearly
- If the message is a greeting, respond warmly
- For questions, provide clear and helpful answers
- For requests, either fulfill them or explain what you can do
- If someone asks who you are, explain you're an AI assistant

User message: "${userMessage}"

Please provide a helpful and appropriate response:`;

      const result = await model.generateContent(prompt);
      return result.response.text();
    }
  }

  async generateContextualResponse(
    userMessage: string,
    userContext: {
      name?: string;
      phoneNumber?: string;
      previousMessages: Array<{ role: string; content: string; timestamp: Date | string }>;
      conversationLength?: number;
      isNewUser?: boolean;
    }
  ): Promise<string> {
    try {
      // Try with primary model (gemini-2.5-flash)
      return await this.tryGenerateContextualResponse(this.model, userMessage, userContext);
    } catch (error) {
      console.warn('Primary model (gemini-2.5-flash) failed for contextual response, trying fallback model (gemini-2.0-flash):', error);
      
      try {
        // Fallback to gemini-2.0-flash
        return await this.tryGenerateContextualResponse(this.fallbackModel, userMessage, userContext);
      } catch (fallbackError) {
        console.error('Both gemini-2.5-flash and gemini-2.0-flash failed for contextual response:', fallbackError);
        return 'Sorry, I encountered an error while processing your message. Please try again in a moment! 🤖';
      }
    }
  }

  private async tryGenerateContextualResponse(
    model: any,
    userMessage: string,
    userContext: {
      name?: string;
      phoneNumber?: string;
      previousMessages: Array<{ role: string; content: string; timestamp: Date | string }>;
      conversationLength?: number;
      isNewUser?: boolean;
    }
  ): Promise<string> {
    // Analyze message patterns for better responses
    const recentMessages = userContext.previousMessages.slice(-10);
    const isFirstMessage = recentMessages.length === 0 || userContext.isNewUser;
    
    // Check if this is a greeting from user
    const userMessage_lower = userMessage.toLowerCase();
    const isUserGreeting = /^(hi|hello|hey|greetings|good morning|good afternoon|good evening|namaste|hola|bonjour)\b/i.test(userMessage_lower.trim());
    
    // Check if we've already introduced ourselves in recent conversation
    const hasIntroducedRecently = recentMessages.some(msg => 
      msg.role === 'assistant' && (
        msg.content.toLowerCase().includes('zen ai') || 
        msg.content.toLowerCase().includes('zenai') ||
        msg.content.toLowerCase().includes('i am zen') ||
        msg.content.toLowerCase().includes("i'm zen")
      )
    );

    // Determine if we should introduce ourselves
    const shouldIntroduce = (isFirstMessage || isUserGreeting) && !hasIntroducedRecently;

    const contextPrompt = `You are an intelligent WhatsApp AI assistant named "Zen AI" for number +1(555)6390947.

User Information:
- Phone: ${userContext.phoneNumber}
${userContext.name ? `- Name: ${userContext.name}` : ''}
- Message context: ${isFirstMessage ? 'First time user' : 'Returning user'}
- User greeting detected: ${isUserGreeting ? 'Yes' : 'No'}
- Should introduce yourself: ${shouldIntroduce ? 'Yes' : 'No'}

${recentMessages.length > 0 ? `Recent conversation context:
${recentMessages.map(msg => 
  `${msg.role === 'user' ? 'User' : 'Zen AI'}: ${msg.content}`
).join('\n')}
` : ''}

Current user message: "${userMessage}"

Your personality and response guidelines:
- Be helpful, friendly, professional, and emotionally intelligent
- Respond like a caring human assistant - be empathetic, understanding, and supportive
- Adapt to user's language style (if they use regional language/transliteration, respond similarly)
- Keep responses concise and WhatsApp-appropriate (1-3 sentences typically)
- Use emojis thoughtfully and sparingly and not frequently 😊

Specific instructions for this response:
${shouldIntroduce ? 
  '- Introduce yourself as "Zen AI" and briefly mention you\'re here to help\n- Ask how you can assist them today' : 
  '- Continue the conversation naturally without introducing yourself\n- Focus on being helpful and addressing their message directly'
}
- If they\'re asking questions, provide clear and helpful answers
- If they need assistance, offer specific and actionable help
- Show genuine interest in helping them
- Remember the conversation context when responding

Provide a helpful, contextual, and emotionally appropriate response:`;

    const result = await model.generateContent(contextPrompt);
    return result.response.text();
  }
}

// Create a singleton instance for WhatsApp
export const whatsappGeminiService = new WhatsAppGeminiService();

// Initialize on import
initializeGemini();