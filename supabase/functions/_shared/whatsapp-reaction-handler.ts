// @ts-ignore - Deno types
declare const Deno: any;

/**
 * Utility functions for handling WhatsApp reactions and generating appropriate responses
 */

export interface ReactionResponse {
  message: string;
  shouldUseAI: boolean;
  context?: string;
}

/**
 * Generate a response based on the reaction emoji
 */
export function generateReactionResponse(emoji: string, reactedMessageId: string): ReactionResponse {
  console.log(`😊 Processing reaction: ${emoji} on message: ${reactedMessageId}`);
  
  switch (emoji) {
    case '👍':
    case '🙂':
    case '😊':
      return {
        message: "Thanks for the positive feedback! I'm glad I could help. Is there anything else you'd like to know?",
        shouldUseAI: false
      };
      
    case '❤️':
    case '🧡':
    case '💛':
    case '💚':
    case '💙':
    case '💜':
    case '🤍':
    case '🖤':
    case '🤎':
      return {
        message: "Aww, thank you for the love! 💖 That really warms my circuits! How else can I assist you today?",
        shouldUseAI: false
      };
      
    case '😂':
    case '🤣':
    case '😄':
    case '😃':
    case '😁':
      return {
        message: "Haha! I'm glad I could make you laugh! 😄 Laughter is the best medicine. What else can I help you with?",
        shouldUseAI: false
      };
      
    case '👎':
    case '😞':
    case '😔':
    case '😕':
      return {
        message: "I see you didn't find my response helpful. I apologize! Could you let me know how I can better assist you or what you were looking for?",
        shouldUseAI: true,
        context: "The user reacted negatively to my previous response. I should ask for clarification and try to provide better help."
      };
      
    case '😮':
    case '😲':
    case '🤯':
      return {
        message: "Wow! I'm glad I could surprise you with something interesting! 🤯 Do you want to explore this topic further?",
        shouldUseAI: false
      };
      
    case '🤔':
    case '🧐':
      return {
        message: "I can see you're thinking about this! 🤔 If you have any questions or need clarification on anything, feel free to ask!",
        shouldUseAI: false
      };
      
    case '😴':
    case '🥱':
      return {
        message: "Oops! Looks like I might have been a bit boring there. 😅 Let me know what would be more interesting or engaging for you!",
        shouldUseAI: true,
        context: "The user found my response boring. I should try to be more engaging and ask what they're really interested in."
      };
      
    case '🔥':
    case '💪':
    case '⭐':
      return {
        message: "That's awesome! 🔥 I'm pumped that you found that valuable! Let's keep the momentum going - what's next?",
        shouldUseAI: false
      };
      
    case '🙄':
      return {
        message: "I sense some skepticism there! 🙄 If something doesn't seem right or you disagree, please let me know your thoughts - I'm here to learn and help better!",
        shouldUseAI: true,
        context: "The user rolled their eyes at my response, indicating disagreement or skepticism. I should acknowledge this and invite them to share their perspective."
      };
      
    case '😇':
    case '🙏':
      return {
        message: "Thank you so much! 🙏 Your appreciation means a lot. I'm here whenever you need assistance!",
        shouldUseAI: false
      };
      
    case '🤝':
      return {
        message: "Great! Glad we're on the same page! 🤝 Let's continue working together. What's our next step?",
        shouldUseAI: false
      };
      
    case '💯':
      return {
        message: "Absolutely! 💯 That's exactly right! I'm thrilled we're aligned. What else can I help you nail down?",
        shouldUseAI: false
      };
      
    case '🎉':
    case '🎊':
    case '🥳':
      return {
        message: "Woohoo! 🎉 I love the celebration! What are we celebrating? I'd love to join in the excitement!",
        shouldUseAI: true,
        context: "The user is celebrating something. I should be enthusiastic and ask about what they're celebrating."
      };
      
    case '😡':
    case '😠':
    case '🤬':
      return {
        message: "I'm sorry my response upset you. That wasn't my intention at all. Could you help me understand what went wrong so I can do better?",
        shouldUseAI: true,
        context: "The user is angry or frustrated with my response. I need to apologize sincerely and ask for feedback to improve."
      };
      
    case '😍':
    case '🥰':
    case '😘':
      return {
        message: "Aww, you're so sweet! 🥰 I'm blushing! Well, if AI could blush anyway! 😊 How else can I make your day better?",
        shouldUseAI: false
      };
      
    case '🤷':
    case '🤷‍♀️':
    case '🤷‍♂️':
      return {
        message: "I see the shrug! 🤷 Maybe my response wasn't quite what you were looking for? Let me know what specific information would be more helpful!",
        shouldUseAI: true,
        context: "The user shrugged at my response, indicating uncertainty or that my answer wasn't quite right. I should ask for clarification about what they really need."
      };
      
    default:
      // For any other emoji, provide a generic but friendly response
      return {
        message: `I see you reacted with ${emoji}! Thanks for the feedback. If you'd like to continue our conversation or have any questions, just let me know!`,
        shouldUseAI: true,
        context: `The user reacted with ${emoji} emoji. I should acknowledge their reaction and invite further conversation.`
      };
  }
}

/**
 * Check if a reaction warrants an AI-generated follow-up
 */
export function shouldGenerateAIResponse(reactionResponse: ReactionResponse): boolean {
  return reactionResponse.shouldUseAI;
}

/**
 * Prepare context for AI when handling reactions
 */
export function prepareReactionContext(emoji: string, reactedMessageId: string, reactionResponse: ReactionResponse): string {
  if (!reactionResponse.shouldUseAI) {
    return '';
  }
  
  return `Context: The user just reacted to one of my previous messages with a ${emoji} emoji. ${reactionResponse.context || ''} I should acknowledge their reaction and provide helpful assistance based on their emotional response.`;
}