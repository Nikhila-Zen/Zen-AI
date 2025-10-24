import 'dotenv/config';
import { 
  Client, 
  GatewayIntentBits, 
  Partials, 
  TextChannel, 
  Message, 
  REST, 
  Routes, 
  SlashCommandBuilder, 
  Interaction, 
  MessageReaction, 
  User,
  PartialMessageReaction,
  PartialUser
} from 'discord.js';
import fetch from 'node-fetch';

// ----------- Config from .env -----------
const DISCORD_TOKEN = process.env.DISCORD_TOKEN!;
const SUPABASE_DISCORD_EVENTS_URL = process.env.SUPABASE_DISCORD_EVENTS_URL!;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY!;

// ----------- Discord Client Setup -----------
console.log("Starting Discord bot...");
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions,
  ],
  partials: [
    Partials.Message,
    Partials.Channel,
    Partials.Reaction,
    Partials.User,
  ]
});

// ----------- Slash Commands Setup -----------
const commands = [
  new SlashCommandBuilder().setName('delete').setDescription('Delete your most recent message and its bot response'),
  new SlashCommandBuilder().setName('clear').setDescription('Clear all messages in the current channel (does not affect database)'),
  new SlashCommandBuilder().setName('help').setDescription('List all available commands'),
  new SlashCommandBuilder().setName('about').setDescription('Show bot details'),
  new SlashCommandBuilder().setName('summarize').setDescription('Summarize recent messages in this channel using Gemini'),
].map(cmd => cmd.toJSON());

const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);

// ----------- Helper: Call Supabase Edge Function -----------
async function askEdgeFunction(payload: Record<string, any>): Promise<string> {
  console.log("Sending payload to edge function:", payload);
  try {
    const response = await fetch(SUPABASE_DISCORD_EVENTS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify(payload),
    });
    const data: any = await response.json();
    console.log("Edge function response:", data);
    if (data?.error) {
      console.error("Edge Function Error:", data.error);
    }
    // Make sure we handle empty string responses
    if (typeof data?.response === 'string' && data.response.trim() !== '') {
      return data.response;
    }
    if (typeof data?.error === 'string' && data.error.trim() !== '') {
      return data.error;
    }
    return 'No response received.';
  } catch (error: any) {
    console.error("Edge Function fetch error:", error);
    return `Edge Function Error: ${error.message || error}`;
  }
}

// ----------- Register Slash Commands On Startup -----------
client.once('ready', async () => {
  console.log(`🤖 Bot is online as ${client.user?.tag}`);
  console.log(`🟢 Discord Bot Startup: Bot successfully connected as ${client.user?.tag}`);
  if (client.guilds.cache.size > 0) {
    for (const guild of client.guilds.cache.values()) {
      await rest.put(
        Routes.applicationGuildCommands(client.user!.id, guild.id),
        { body: commands }
      );
      console.log(`✅ Registered slash commands in guild ${guild.name}`);
    }
  }
});

// ----------- Handle Regular Messages -----------
client.on('messageCreate', async (message: Message) => {
  if (message.author.bot) return;
  try {
    // Prepare attachment information
    let attachmentInfo = null;
    if (message.attachments.size > 0) {
      const attachmentTypes = Array.from(message.attachments.values()).map((att: any) => {
        if (att.contentType?.startsWith('image/')) return 'image';
        if (att.contentType?.startsWith('video/')) return 'video';
        if (att.contentType?.startsWith('audio/')) return 'audio';
        return 'file';
      });
      
      attachmentInfo = {
        hasAttachments: true,
        attachments: [...new Set(attachmentTypes)]
      };
    }

    // Compose payload with attachment information
    const payload = {
      eventType: "message",
      prompt: message.content || '',
      userId: message.author.id,
      channelId: message.channel.id,
      messageId: message.id,
      ...(attachmentInfo || {})
    };

    // Always use message.channel.send for normal text channels
    let thinkingMsg: Message;
    if (message.channel instanceof TextChannel) {
      thinkingMsg = await message.channel.send('🤔 thinking...');
    } else {
      thinkingMsg = await message.reply('🤔 thinking...');
    }

    // Get response from Edge Function, edit the thinking message
    const reply = await askEdgeFunction(payload);
    await thinkingMsg.edit(reply);
  } catch (err) {
    console.error("Error in messageCreate handler:", err);
  }
});

// ----------- Handle Emoji Reactions -----------
client.on('messageReactionAdd', async (reaction: MessageReaction | PartialMessageReaction, user: User | PartialUser) => {
  try {
    if (user.bot) return;
    if (reaction.partial) await reaction.fetch();
    if (reaction.message.partial) await reaction.message.fetch();
    if (!reaction.message.author?.bot) return;

    const emoji = reaction.emoji.name ?? '';
    const payload = {
      eventType: "reaction",
      emoji,
      userId: user.id,
      botMessageId: reaction.message.id,
      channelId: reaction.message.channel.id,
    };
    const thinkingMsg = await reaction.message.reply('🤔 thinking...');
    const reply = await askEdgeFunction(payload);
    await thinkingMsg.edit(reply);
  } catch (err) {
    console.error('Reaction handler error:', err);
  }
});

// ----------- Handle Slash Commands -----------
client.on('interactionCreate', async (interaction: Interaction) => {
  if (!interaction.isChatInputCommand()) return;
  try {
    const commandName = interaction.commandName;
    let response = "";

    if (commandName === 'delete') {
      response = await askEdgeFunction({
        eventType: "command",
        prompt: "/delete",
        userId: interaction.user.id,
        channelId: interaction.channelId,
      });
      await interaction.reply({ content: response, ephemeral: true });
    } else if (commandName === 'clear') {
      response = await askEdgeFunction({
        eventType: "command",
        prompt: "/clear",
        userId: interaction.user.id,
        channelId: interaction.channelId,
      });
      await interaction.reply({ content: response, ephemeral: true });
    } else if (commandName === 'help') {
      response = await askEdgeFunction({
        eventType: "command",
        prompt: "/help",
        userId: interaction.user.id,
        channelId: interaction.channelId,
      });
      await interaction.reply({ content: response, ephemeral: true });
    } else if (commandName === 'about') {
      response = await askEdgeFunction({
        eventType: "command",
        prompt: "/about",
        userId: interaction.user.id,
        channelId: interaction.channelId,
      });
      await interaction.reply({ content: response, ephemeral: true });
    } else if (commandName === 'summarize') {
      const channel = interaction.channel as TextChannel;
      const fetched = await channel.messages.fetch({ limit: 20 });
      const messages = Array.from(fetched.values())
        .filter(msg => !msg.author.bot && msg.content)
        .map(msg => `${msg.author.username}: ${msg.content}`);
      response = await askEdgeFunction({
        eventType: "summarize",
        messages,
        userId: interaction.user.id,
        channelId: interaction.channelId,
      });
      await interaction.reply({ content: response, ephemeral: true });
    }
  } catch (err) {
    console.error("Error in interactionCreate handler:", err);
  }
});

// ----------- Start Bot -----------
client.login(DISCORD_TOKEN);