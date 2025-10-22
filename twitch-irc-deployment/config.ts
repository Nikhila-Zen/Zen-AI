// Configuration management for ZENAI Twitch IRC Bot
// Loads and validates environment variables

import * as dotenv from 'dotenv';

dotenv.config();

interface TwitchConfig {
  botUsername: string;
  oauthToken: string;
  channel: string;
  debug: boolean;
}

interface SupabaseConfig {
  edgeFunctionUrl: string;
  anonKey: string;
}

interface BotBehaviorConfig {
  responseTimeout: number;
  maxRetries: number;
  retryDelay: number;
  mentionRequired: boolean;
}

interface LoggingConfig {
  level: 'error' | 'warn' | 'info' | 'debug';
  enableConsole: boolean;
  logToFile: boolean;
  logFile: string;
}

interface Config {
  twitch: TwitchConfig;
  supabase: SupabaseConfig;
  bot: BotBehaviorConfig;
  logging: LoggingConfig;
  logger: {
    error: (message: string, ...args: any[]) => void;
    warn: (message: string, ...args: any[]) => void;
    info: (message: string, ...args: any[]) => void;
    debug: (message: string, ...args: any[]) => void;
  };
}

const config: Config = {
  // Twitch IRC Configuration
  twitch: {
    botUsername: getRequiredEnv('TWITCH_BOT_USERNAME'),
    oauthToken: getRequiredEnv('TWITCH_OAUTH_TOKEN'),
    channel: getRequiredEnv('TWITCH_CHANNEL'),
    debug: process.env.TWITCH_DEBUG === 'true'
  },

  // Supabase Edge Function Configuration
  supabase: {
    edgeFunctionUrl: getRequiredEnv('SUPABASE_EDGE_FUNCTION_URL'),
    anonKey: process.env.SUPABASE_ANON_KEY || ''
  },

  // Bot Behavior Configuration
  bot: {
    responseTimeout: parseInt(process.env.RESPONSE_TIMEOUT || '30000'),
    maxRetries: parseInt(process.env.MAX_RETRIES || '3'),
    retryDelay: parseInt(process.env.RETRY_DELAY || '1000'),
    mentionRequired: process.env.MENTION_REQUIRED !== 'false'
  },

  // Logging Configuration
  logging: {
    level: (process.env.LOG_LEVEL as 'error' | 'warn' | 'info' | 'debug') || 'info',
    enableConsole: process.env.ENABLE_CONSOLE_LOGGING !== 'false',
    logToFile: process.env.LOG_TO_FILE === 'true',
    logFile: process.env.LOG_FILE || 'bot.log'
  },

  // Logger utility (will be initialized after config validation)
  logger: {
    error: () => {},
    warn: () => {},
    info: () => {},
    debug: () => {}
  }
};

// Validate configuration
function validateConfig(): void {
  const errors: string[] = [];

  // Validate Twitch config
  if (!config.twitch.botUsername.match(/^[a-zA-Z0-9_]{4,25}$/)) {
    errors.push('TWITCH_BOT_USERNAME must be 4-25 characters, alphanumeric + underscore');
  }

  if (!config.twitch.oauthToken.startsWith('oauth:')) {
    errors.push('TWITCH_OAUTH_TOKEN must start with "oauth:"');
  }

  if (!config.twitch.channel.startsWith('#')) {
    errors.push('TWITCH_CHANNEL must start with "#"');
  }

  // Validate Supabase config
  try {
    new URL(config.supabase.edgeFunctionUrl);
  } catch {
    errors.push('SUPABASE_EDGE_FUNCTION_URL must be a valid URL');
  }

  if (errors.length > 0) {
    console.error('❌ Configuration validation failed:');
    errors.forEach(error => console.error(`  - ${error}`));
    process.exit(1);
  }
}

// Helper function to get required environment variables
function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`❌ Required environment variable ${name} is not set`);
    console.error('Please check your .env file or environment variables');
    process.exit(1);
  }
  return value;
}

// Initialize logger after config validation
config.logger = {
  error: (message: string, ...args: any[]) => {
    if (config.logging.enableConsole && ['error', 'warn', 'info', 'debug'].includes(config.logging.level)) {
      console.error(`❌ ${message}`, ...args);
    }
  },

  warn: (message: string, ...args: any[]) => {
    if (config.logging.enableConsole && ['warn', 'info', 'debug'].includes(config.logging.level)) {
      console.warn(`⚠️ ${message}`, ...args);
    }
  },

  info: (message: string, ...args: any[]) => {
    if (config.logging.enableConsole && ['info', 'debug'].includes(config.logging.level)) {
      console.info(`ℹ️ ${message}`, ...args);
    }
  },

  debug: (message: string, ...args: any[]) => {
    if (config.logging.enableConsole && config.logging.level === 'debug') {
      console.debug(`🐛 ${message}`, ...args);
    }
  }
};

// Validate config on load
validateConfig();

console.log('✅ Configuration loaded and validated');
console.log(`🤖 Bot: ${config.twitch.botUsername}`);
console.log(`📺 Channel: ${config.twitch.channel}`);
console.log(`🔗 Edge Function: ${config.supabase.edgeFunctionUrl}`);

export default config;