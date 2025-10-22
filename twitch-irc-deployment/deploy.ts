// Deployment Script for ZENAI Twitch IRC Bot
// Handles deployment to various platforms

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

interface EnvVars {
  [key: string]: string;
}

interface DeployerConfig {
  platform: string;
  projectName: string;
}

class Deployer {
  private platform: string;
  private projectName: string;

  constructor() {
    this.platform = process.argv[2] || 'replit';
    this.projectName = 'zenai-twitch-irc-bot';
  }

  // Main deployment method
  async deploy(): Promise<void> {
    console.log(`🚀 Deploying ZENAI Twitch IRC Bot to ${this.platform}...\n`);

    try {
      switch (this.platform.toLowerCase()) {
        case 'replit':
          await this.deployToReplit();
          break;
        case 'railway':
          await this.deployToRailway();
          break;
        case 'heroku':
          await this.deployToHeroku();
          break;
        case 'docker':
          await this.deployWithDocker();
          break;
        default:
          console.error(`❌ Unsupported platform: ${this.platform}`);
          console.log('Supported platforms: replit, railway, heroku, docker');
          process.exit(1);
      }
    } catch (error) {
      console.error('❌ Deployment failed:', (error as Error).message);
      process.exit(1);
    }
  }

  // Deploy to Replit
  async deployToReplit(): Promise<void> {
    console.log('📝 Replit Deployment Instructions:');
    console.log('='.repeat(50));
    console.log('1. Go to https://replit.com');
    console.log('2. Create a new "Node.js" repl');
    console.log(`3. Name it: ${this.projectName}`);
    console.log('4. Upload these files:');
    console.log('   - index.ts');
    console.log('   - config.ts');
    console.log('   - package.json');
    console.log('   - .env.example');
    console.log('   - README.md');
    console.log('5. Run: npm install');
    console.log('6. Copy .env.example to .env and fill in values');
    console.log('7. Go to Secrets (lock icon) and add environment variables');
    console.log('8. Run: npm start');
    console.log('');
    console.log('⚠️  Note: Replit free tier sleeps after inactivity');
    console.log('   Consider upgrading for 24/7 uptime');
  }

  // Deploy to Railway
  async deployToRailway(): Promise<void> {
    console.log('🚂 Railway Deployment:');

    try {
      // Check if Railway CLI is installed
      execSync('railway --version', { stdio: 'pipe' });
    } catch {
      console.log('Installing Railway CLI...');
      execSync('npm install -g @railway/cli', { stdio: 'inherit' });
    }

    console.log('Logging into Railway...');
    execSync('railway login', { stdio: 'inherit' });

    console.log('Deploying to Railway...');
    execSync('railway deploy', { stdio: 'inherit' });

    console.log('✅ Deployed to Railway!');
    console.log('Set environment variables with:');
    console.log('railway variables set KEY=value');
  }

  // Deploy to Heroku
  async deployToHeroku(): Promise<void> {
    console.log('🟣 Heroku Deployment:');

    try {
      // Check if Heroku CLI is installed
      execSync('heroku --version', { stdio: 'pipe' });
    } catch {
      console.log('❌ Heroku CLI not found. Install from: https://devcenter.heroku.com/articles/heroku-cli');
      return;
    }

    console.log('Creating Heroku app...');
    execSync(`heroku create ${this.projectName}`, { stdio: 'inherit' });

    console.log('Setting environment variables...');
    const envVars = this.getEnvVars();
    for (const [key, value] of Object.entries(envVars)) {
      if (value && value !== 'your_' + key.toLowerCase()) {
        execSync(`heroku config:set ${key}="${value}"`, { stdio: 'inherit' });
      }
    }

    console.log('Deploying to Heroku...');
    execSync('git push heroku main', { stdio: 'inherit' });

    console.log('✅ Deployed to Heroku!');
  }

  // Deploy with Docker
  async deployWithDocker(): Promise<void> {
    console.log('🐳 Docker Deployment:');

    const dockerfile = `
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

EXPOSE 3000

CMD ["npm", "start"]
`;

    fs.writeFileSync('Dockerfile', dockerfile);
    console.log('✅ Created Dockerfile');

    console.log('Building Docker image...');
    execSync(`docker build -t ${this.projectName} .`, { stdio: 'inherit' });

    console.log('Running Docker container...');
    execSync(`docker run -d --name ${this.projectName} --env-file .env ${this.projectName}`, { stdio: 'inherit' });

    console.log('✅ Docker container started!');
    console.log(`Check logs: docker logs ${this.projectName}`);
  }

  // Get environment variables from .env file
  getEnvVars(): EnvVars {
    const envPath = path.join(__dirname, '.env');
    const envExamplePath = path.join(__dirname, '.env.example');

    let envFile = envPath;
    if (!fs.existsSync(envPath)) {
      if (fs.existsSync(envExamplePath)) {
        console.log('⚠️  .env file not found, using .env.example');
        envFile = envExamplePath;
      } else {
        console.log('⚠️  No .env or .env.example file found');
        return {};
      }
    }

    const envContent = fs.readFileSync(envFile, 'utf8');
    const envVars: EnvVars = {};

    envContent.split('\n').forEach(line => {
      const [key, ...valueParts] = line.split('=');
      if (key && valueParts.length > 0) {
        envVars[key.trim()] = valueParts.join('=').trim();
      }
    });

    return envVars;
  }

  // Show usage
  showUsage(): void {
    console.log('Usage: npx ts-node deploy.ts [platform]');
    console.log('');
    console.log('Platforms:');
    console.log('  replit   - Show Replit deployment instructions');
    console.log('  railway  - Deploy to Railway');
    console.log('  heroku   - Deploy to Heroku');
    console.log('  docker   - Create and run Docker container');
    console.log('');
    console.log('Examples:');
    console.log('  npx ts-node deploy.ts replit');
    console.log('  npx ts-node deploy.ts railway');
  }
}

// Run deployment if called directly
if (require.main === module) {
  const deployer = new Deployer();

  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    deployer.showUsage();
  } else {
    deployer.deploy();
  }
}

export default Deployer;