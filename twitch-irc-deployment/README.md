# ZENAI Twitch IRC Bot Deployment

External IRC component for ZENAI that handles Twitch chat and communicates with Supabase Edge Functions.

## 🚀 Quick Start

### 1. Prerequisites

- Node.js 16+ installed
- Twitch account for your bot
- Supabase project with deployed `twitch-events` Edge Function

### 2. Setup

```bash
# Clone or download this folder
cd twitch-irc-deployment

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Edit .env with your values
nano .env
```

### 3. Configure Environment Variables

Edit `.env` with your actual values:

```bash
# Get Twitch OAuth token from: https://twitchapps.com/tmi/
TWITCH_BOT_USERNAME=your_bot_username
TWITCH_OAUTH_TOKEN=oauth:your_oauth_token
TWITCH_CHANNEL=#your_channel

# Your Supabase Edge Function URL
SUPABASE_EDGE_FUNCTION_URL=https://your-project-ref.supabase.co/functions/v1/twitch-events
SUPABASE_ANON_KEY=your_anon_key
```

### 4. Start the Bot

```bash
# Development mode (with auto-restart)
npm run dev

# Production mode
npm start
```

## 📋 Deployment Options

### Option 1: Replit (Recommended)

1. **Create new Replit**
   - Go to [replit.com](https://replit.com)
   - Create "Node.js" repl
   - Name it `zenai-twitch-bot`

2. **Upload Files**
   - Upload all files from `twitch-irc-deployment/` folder
   - Or copy-paste the code

3. **Install Dependencies**
   ```bash
   npm install
   ```

4. **Configure Secrets**
   - Go to "Secrets" (lock icon) in Replit
   - Add all environment variables from `.env.example`

5. **Run the Bot**
   ```bash
   npm start
   ```

6. **Keep Alive**
   - Replit free tier sleeps after inactivity
   - Consider upgrading to paid plan for 24/7 uptime

### Option 2: Railway

1. **Deploy to Railway**
   ```bash
   # Install Railway CLI
   npm install -g @railway/cli

   # Login and deploy
   railway login
   railway deploy
   ```

2. **Set Environment Variables**
   ```bash
   railway variables set TWITCH_BOT_USERNAME=your_bot
   railway variables set TWITCH_OAUTH_TOKEN=oauth:your_token
   # ... set all variables
   ```

### Option 3: Heroku

1. **Create Heroku App**
   ```bash
   heroku create zenai-twitch-bot
   ```

2. **Set Environment Variables**
   ```bash
   heroku config:set TWITCH_BOT_USERNAME=your_bot
   heroku config:set TWITCH_OAUTH_TOKEN=oauth:your_token
   # ... set all variables
   ```

3. **Deploy**
   ```bash
   git push heroku main
   ```

### Option 4: DigitalOcean App Platform

1. **Connect Repository**
   - Push this code to GitHub
   - Connect to DigitalOcean App Platform

2. **Configure Environment**
   - Set all environment variables in App settings

3. **Deploy**
   - DigitalOcean will auto-deploy on git push

## 🔧 Configuration

### Required Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `TWITCH_BOT_USERNAME` | Bot account username | `zenai_bot` |
| `TWITCH_OAUTH_TOKEN` | OAuth token from Twitch | `oauth:abc123...` |
| `TWITCH_CHANNEL` | Channel to join | `#zenai_channel` |
| `SUPABASE_EDGE_FUNCTION_URL` | Edge Function URL | `https://.../functions/v1/twitch-events` |

### Optional Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `SUPABASE_ANON_KEY` | `""` | Supabase anonymous key |
| `RESPONSE_TIMEOUT` | `30000` | API timeout (ms) |
| `MAX_RETRIES` | `3` | Retry failed requests |
| `MENTION_REQUIRED` | `true` | Require @mentions |
| `LOG_LEVEL` | `info` | Logging level |

## 📊 Monitoring

### Logs

The bot outputs logs to console. Monitor these for:
- Connection status to Twitch IRC
- Message processing events
- API calls to Edge Functions
- Error messages and warnings

### Common Issues

#### ❌ "Login authentication failed"
- Check `TWITCH_OAUTH_TOKEN` format (must start with `oauth:`)
- Verify token is not expired
- Ensure bot account exists

#### ❌ "Edge Function timeout"
- Check `SUPABASE_EDGE_FUNCTION_URL` is correct
- Verify Edge Function is deployed
- Check network connectivity

#### ❌ "No response in chat"
- Verify bot has moderator privileges in channel
- Check if `@mention` is required
- Review Edge Function logs

## 🔄 Message Flow

```
1. User: "@zenai_bot hello"
2. IRC Bot receives message
3. Bot extracts mention and cleans message
4. Bot sends HTTP POST to Edge Function:
   {
     "platform": "twitch",
     "userId": "123456",
     "message": "hello",
     "channelMetadata": {...}
   }
5. Edge Function processes with AI
6. Edge Function returns: {"reply": "Hello! ..."}
7. IRC Bot sends: "@user Hello! ..."
```

## 🛠️ Development

### Project Structure

```
twitch-irc-deployment/
├── index.ts          # Main bot application
├── config.ts         # Configuration management
├── deploy.ts         # Deployment utilities
├── package.json      # Dependencies and scripts
├── tsconfig.json     # TypeScript configuration
├── .env.example      # Environment template
└── README.md         # This file
```

### Adding Features

- **Modify `index.ts`** for new IRC event handlers
- **Update `config.ts`** for new configuration options
- **Add to `package.json`** for new dependencies

### Code Style

- Use TypeScript for type safety
- Use async/await for asynchronous operations
- Include comprehensive error handling
- Add logging for debugging
- Follow ES6+ syntax

## 🚀 Production Deployment Checklist

- [ ] Environment variables configured
- [ ] Dependencies installed (`npm install`)
- [ ] Bot has channel moderator permissions
- [ ] Edge Function deployed and accessible
- [ ] Monitoring/logging enabled
- [ ] Auto-restart configured (PM2, Railway, Heroku, etc.)
- [ ] Backup deployment ready

## 📞 Support

### Common Commands

```bash
# Start bot
npm start

# Development mode
npm run dev

# Build TypeScript
npm run build

# Deploy to specific platform
npm run deploy:replit
npm run deploy:railway
npm run deploy:heroku
```

### Troubleshooting

1. **Check environment variables**: `npx ts-node -e "console.log(require('./config.ts'))"`
2. **Verify Edge Function**: Use curl to test the endpoint
3. **Check permissions**: Ensure bot is moderator in channel
4. **Check TypeScript compilation**: `npm run build`

### Getting Help

- Check the [ZENAI main repository](https://github.com/ZennithAI/ZENAI)
- Review Supabase Edge Function logs
- Test with minimal configuration

---

**Happy chatting! 🎉**

The ZENAI Twitch IRC Bot is now ready to bring AI-powered conversations to your Twitch community.