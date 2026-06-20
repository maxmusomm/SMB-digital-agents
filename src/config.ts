import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

export interface AgentConfig {
  slackBotToken: string;
  slackAppToken: string;
  slackSigningSecret: string;
  openRouterApiKey: string;
  model: string;
  neonDatabaseUrl: string;
  firecrawlApiKey: string;
}

export function loadConfig(): AgentConfig {
  // We expect a .env file to be loaded by bun automatically
  const config: AgentConfig = {
    slackBotToken: process.env.SLACK_BOT_TOKEN ?? '',
    slackAppToken: process.env.SLACK_APP_TOKEN ?? '',
    slackSigningSecret: process.env.SLACK_SIGNING_SECRET ?? '',
    openRouterApiKey: process.env.OPENROUTER_API_KEY ?? '',
    model: process.env.AGENT_MODEL ?? 'anthropic/claude-3.5-sonnet',
    neonDatabaseUrl: process.env.NEON_DATABASE_URL ?? '',
    firecrawlApiKey: process.env.FIRECRAWL_API_KEY ?? '',
  };

  const missing = [];
  if (!config.slackBotToken) missing.push('SLACK_BOT_TOKEN');
  if (!config.slackAppToken) missing.push('SLACK_APP_TOKEN');
  if (!config.openRouterApiKey) missing.push('OPENROUTER_API_KEY');
  if (!config.neonDatabaseUrl) missing.push('NEON_DATABASE_URL');
  if (!config.firecrawlApiKey) missing.push('FIRECRAWL_API_KEY');

  if (missing.length > 0) {
    console.warn(`WARNING: Missing required environment variables: ${missing.join(', ')}`);
  }

  return config;
}
