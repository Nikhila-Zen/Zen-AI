console.log("DISCORD-EVENTS FUNCTION STARTED");
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" } });
  }

  const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  // Helper: Gemini AI call
  async function askGemini(prompt: string, model: string = "gemini-2.5-pro") {
    const payload = {
      systemInstruction: {
        parts: [{ text: "You are a helpful Discord chatbot. Keep responses concise, engaging, and reply in the user's language." }]
      },
      contents: [{ parts: [{ text: prompt }] }]
    };
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }
      );
      const data = await res.json();
      console.log("Gemini raw response:", data);

      if (!res.ok) return { success: false, response: "", error: data.error?.message ?? "Unknown error" };
      return {
        success: true,
        response: data.candidates?.[0]?.content?.parts?.[0]?.text ?? "No response.",
        tokensUsed: data.candidates?.[0]?.usageMetadata?.totalTokens,
        processingTime: 0
      };
    } catch (error) {
      console.error("Gemini API error:", error);
      return { success: false, response: "", error: String(error) };
    }
  }

  // Helper: Supabase client for Deno
  function supabaseFetch(path: string, method: string, body?: any) {
    return fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      method,
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=representation"
      },
      body: body ? JSON.stringify(body) : undefined
    });
  }

  // Helper: Archive most recent user query
  async function archiveMostRecentUserQuery(userId: string, channelId: string) {
    try {
      const convRes = await supabaseFetch(
        `conversations?user_id=eq.${userId}&channel_id=eq.${channelId}&status=eq.active&order=last_activity_at.desc&limit=1`, "GET"
      );
      const convData = await convRes.json();
      if (!convData[0]) return { success: false, error: "No active conversation found" };
      const convId = convData[0].id;
      const queryRes = await supabaseFetch(
        `user_queries?conversation_id=eq.${convId}&order=created_at.desc&limit=1`, "GET"
      );
      const queryData = await queryRes.json();
      if (!queryData[0]) return { success: false, error: "No user query found" };
      const queryId = queryData[0].id;
      await supabaseFetch(`user_queries?id=eq.${queryId}`, "PATCH", { status: "archived" });
      return { success: true };
    } catch (error) {
      console.error("archiveMostRecentUserQuery error:", error);
      return { success: false, error: String(error) };
    }
  }

  // Helper: Archive all active conversations
  async function archiveAllUserConversations(userId: string, channelId: string) {
    try {
      await supabaseFetch(
        `conversations?user_id=eq.${userId}&channel_id=eq.${channelId}&status=eq.active`,
        "PATCH",
        { status: "archived", archived_at: new Date().toISOString() }
      );
      return { success: true };
    } catch (error) {
      console.error("archiveAllUserConversations error:", error);
      return { success: false, error: String(error) };
    }
  }

  // Helper: Save user query
  async function saveUserQuery(conversationId: string, userId: string, content: string, messageId: string, channelId: string) {
    try {
      const res = await supabaseFetch("user_queries", "POST", [{
        conversation_id: conversationId,
        user_id: userId,
        content,
        platform_message_id: messageId,
        message_type: "text",
        status: "sent",
        platform_metadata: { channel_id: channelId }
      }]);
      const data = await res.json();
      return data[0]?.id ?? null;
    } catch (error) {
      console.error("saveUserQuery error:", error);
      return null;
    }
  }

  // Helper: Save bot response
  async function saveBotResponse(queryId: string, conversationId: string, content: string, botMessageId: string, model: string, tokensUsed: number, channelId: string) {
    try {
      await supabaseFetch("bot_responses", "POST", [{
        query_id: queryId,
        conversation_id: conversationId,
        content,
        platform_message_id: botMessageId,
        model_used: model,
        tokens_used: tokensUsed,
        processing_time_ms: 0,
        status: "sent",
        platform_metadata: { channel_id: channelId }
      }]);
    } catch (error) {
      console.error("saveBotResponse error:", error);
    }
  }

  // Helper: Upsert user
  async function upsertUser(userId: string, username: string, channelId: string) {
    try {
      const res = await supabaseFetch("users", "POST", [{
        platform: "discord",
        platform_user_id: userId,
        username,
        display_name: username,
        language_code: "en",
        is_bot: false,
        is_active: true,
        notifications_enabled: true,
        platform_metadata: { channel_id: channelId }
      }]);
      const data = await res.json();
      if (data[0]?.id) return data[0];
      // Fallback: get user
      const getRes = await supabaseFetch(`users?platform=eq.discord&platform_user_id=eq.${userId}`, "GET");
      const getData = await getRes.json();
      return getData[0] ?? null;
    } catch (error) {
      console.error("upsertUser error:", error);
      return null;
    }
  }

  // Helper: Get or create conversation
  async function getOrCreateConversation(userId: string, channelId: string) {
    try {
      const res = await supabaseFetch(
        `conversations?user_id=eq.${userId}&channel_id=eq.${channelId}&status=eq.active&order=last_activity_at.desc&limit=1`, "GET"
      );
      const data = await res.json();
      if (data[0]) return data[0];
      // Create new
      const createRes = await supabaseFetch("conversations", "POST", [{
        platform: "discord",
        user_id: userId,
        channel_id: channelId,
        is_group_chat: false,
        is_dm: false,
        status: "active",
        last_activity_at: new Date().toISOString(),
        platform_metadata: { channel_id: channelId }
      }]);
      const createData = await createRes.json();
      return createData[0];
    } catch (error) {
      console.error("getOrCreateConversation error:", error);
      return null;
    }
  }

  try {
    const payload = await req.json();
    console.log("Incoming payload:", payload);
    const { eventType, prompt, userId, channelId, messageId, botMessageId, messages, emoji } = payload;

    // Summarize event
    if (eventType === "summarize" && messages) {
      const summaryPrompt = `Summarize the following Discord conversation:\n${messages.join("\n")}`;
      const aiResponse = await askGemini(summaryPrompt);
      console.log("Gemini response (summarize):", aiResponse);
      return new Response(JSON.stringify({ response: aiResponse.response }), {
        status: 200,
        headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" }
      });
    }

    // Message event
    if (eventType === "message" && prompt && userId && channelId && messageId) {
      // Upsert user
      const user = await upsertUser(userId, userId, channelId);
      if (!user) throw new Error("Failed to upsert Discord user");
      // Get or create conversation
      const conversation = await getOrCreateConversation(user.id, channelId);
      if (!conversation) throw new Error("Failed to get/create conversation");
      // Save user query
      const queryId = await saveUserQuery(conversation.id, user.id, prompt, messageId, channelId);
      // Generate Gemini response
      const aiResponse = await askGemini(prompt);
      console.log("Gemini response (message):", aiResponse);
      // Save bot response
      if (aiResponse.success && botMessageId) {
        await saveBotResponse(queryId, conversation.id, aiResponse.response, botMessageId, "gemini-2.5-pro", aiResponse.tokensUsed, channelId);
      }
      return new Response(JSON.stringify({ response: aiResponse.response }), {
        status: 200,
        headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" }
      });
    }

    // Reaction event
    if (eventType === "reaction" && emoji && userId && botMessageId) {
      const promptText = `A user reacted with ${emoji} to my Discord reply. Respond naturally in Discord style.`;
      const aiResponse = await askGemini(promptText);
      console.log("Gemini response (reaction):", aiResponse);
      return new Response(JSON.stringify({ response: aiResponse.response ?? "Thanks for the reaction!" }), {
        status: 200,
        headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" }
      });
    }

    // Command event
    if (eventType === "command" && prompt && userId && channelId) {
      if (prompt === "/delete") {
        const result = await archiveMostRecentUserQuery(userId, channelId);
        return new Response(JSON.stringify({ response: result.success ? "Deleted your most recent message and its bot response from database." : result.error }), {
          status: 200,
          headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" }
        });
      } else if (prompt === "/clear") {
        await archiveAllUserConversations(userId, channelId);
        return new Response(JSON.stringify({ response: "Cleared all your previous Discord conversations in this channel." }), {
          status: 200,
          headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" }
        });
      } else if (prompt === "/help") {
        return new Response(JSON.stringify({ response: [
          "**Available Commands:**",
          "/delete – Delete your most recent message and its bot response",
          "/clear – Clear all messages in the current channel",
          "/help – List all available commands",
          "/about – Show bot details",
          "/summarize – Summarize recent messages using Gemini",
        ].join("\n") }), {
          status: 200,
          headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" }
        });
      } else if (prompt === "/about") {
        return new Response(JSON.stringify({ response: [
          "**Discord Chatbot Bot**",
          "Purpose: Interactive, persistent Discord AI chatbot using Google Gemini.",
          "Tech Stack: Node.js, TypeScript, Discord.js, Supabase, Gemini API",
          "Features: Context-aware chat, persistent memory, slash commands, and more.",
        ].join("\n") }), {
          status: 200,
          headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" }
        });
      }
      return new Response(JSON.stringify({ response: "Command executed." }), {
        status: 200,
        headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" }
      });
    }

    // Fallback: direct Gemini
    if (prompt) {
      const aiResponse = await askGemini(prompt);
      console.log("Gemini response (fallback):", aiResponse);
      return new Response(JSON.stringify({ response: aiResponse.response }), {
        status: 200,
        headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" }
      });
    }

    return new Response(JSON.stringify({ response: "No valid Discord event or prompt detected." }), {
      status: 400,
      headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" }
    });
  } catch (error: any) {
    console.error("Function error:", error);
    return new Response(JSON.stringify({ error: error.message ?? String(error) }), {
      status: 500,
      headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" }
    });
  }
});