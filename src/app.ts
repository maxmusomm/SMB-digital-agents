// @ts-nocheck
import { App } from '@slack/bolt';
import { loadConfig } from './config.js';
import { processProfileUpdate } from './agents/profile-processor.js';
import { getCompanyProfile, getTenderByRef } from './db/index.js';
import { startCron, runDailyScrapeAndMatch } from './scraper/cron.js';
import { generateDailyReportBlocks, generateProfileBlocks } from './slack/blocks.js';

const config = loadConfig();

const app = new App({
  token: config.slackBotToken,
  appToken: config.slackAppToken,
  signingSecret: config.slackSigningSecret,
  socketMode: true, // Requires an appToken and Socket Mode enabled in Slack API dashboard
  // If socketMode is false, bolt runs an HTTP server for webhooks on process.env.PORT
});

// Helper to send report
async function sendDailyReport(channelId: string, matched: any[], unmatched: any[]) {
  const dateString = new Date().toLocaleDateString();
  const blocks = generateDailyReportBlocks(dateString, matched, unmatched);
  await app.client.chat.postMessage({
    channel: channelId,
    text: `Daily Tender Report for ${dateString}`,
    blocks: blocks,
  });
}

// 1. Onboarding / Message Handling
app.message(async ({ message, say, client }) => {
  // Ignore sub-types like message_changed
  if (message.subtype && message.subtype !== 'bot_message') return;
  const text = (message as any).text;
  if (!text) return;

  const channelId = message.channel;

  // Simple onboarding trigger
  if (text.toLowerCase() === 'hello' || text.toLowerCase() === 'hi') {
    const profile = await getCompanyProfile(channelId);
    if (!profile) {
      await say("Hello! I'm your Tender Intelligence Agent. To help you find the right contracts, I need to know a bit about your business. What services or goods do you supply?");
    } else {
      await say("Hello again! You can type `/tender-profile` to see your current capabilities, or just tell me if you'd like to update them.");
    }
    return;
  }

  // Any other text is assumed to be an update to the profile
  await say("Let me analyze that update and adjust your memory...");
  
  const result = await processProfileUpdate(channelId, text);
  
  if (result.success && result.profile) {
    // Send conversational response
    await say(result.message);
    // Send updated profile card
    await say({
      blocks: generateProfileBlocks(result.profile),
      text: "Profile Updated",
    });
  } else {
    await say(result.message);
  }
});

// 2. Slash Commands
app.command('/tender-setup', async ({ command, ack, say }) => {
  await ack();
  await say("Welcome! I'm your Tender Intelligence Agent. What services or goods do you supply? Feel free to mention locations and contract values too.");
});

app.command('/tender-profile', async ({ command, ack, say }) => {
  await ack();
  const profile = await getCompanyProfile(command.channel_id);
  if (!profile) {
    await say("You don't have a profile yet. Type `hello` or `/tender-setup` to begin!");
  } else {
    await say({
      blocks: generateProfileBlocks(profile),
      text: "Your Company Profile",
    });
  }
});

app.command('/tender-trigger', async ({ command, ack, say }) => {
  await ack();
  await say("Manually triggering the tender scrape... This may take a few minutes.");
  try {
    // Run scrape manually for this channel specifically, or just run the global job
    await runDailyScrapeAndMatch(sendDailyReport);
    await say("Manual scrape completed.");
  } catch (error) {
    console.error(error);
    await say("An error occurred during the manual scrape.");
  }
});

app.command('/tender-search', async ({ command, ack, say }) => {
  await ack();
  // Simple fallback since historical DB search wasn't fully scoped for text embedding.
  // A true text search could use Postgres `ILIKE` or `to_tsvector`.
  await say(`Searching database for: ${command.text}... (Note: Full text search query implementation pending)`);
});

// 3. Interactions (Buttons)
app.action('view_tender_details', async ({ body, ack, client }) => {
  await ack();
  const action = (body as any).actions[0];
  const tenderId = action.value;
  // Here we would lookup the tender by UUID and open a modal
  // This is a placeholder for the modal
  await client.views.open({
    trigger_id: (body as any).trigger_id,
    view: {
      type: 'modal',
      title: { type: 'plain_text', text: 'Tender Details' },
      blocks: [
        {
          type: 'section',
          text: { type: 'mrkdwn', text: `Details for tender ID: ${tenderId}\n\n_Detailed raw requirements would appear here._` }
        }
      ]
    }
  });
});

app.action('override_to_bid', async ({ body, ack, respond }) => {
  await ack();
  const action = (body as any).actions[0];
  const tenderId = action.value;
  // In a real implementation, we would update the match_results table and notify the user
  await respond({ text: `Overridden tender ${tenderId} to BID.`, replace_original: false });
});

// Start the app
(async () => {
  try {
    // Note: Bolt socket mode handles connection pooling automatically
    await app.start();
    console.log('⚡️ Tender Intelligence Agent is running in Slack Socket Mode!');
    
    // Start Cron Job
    startCron(sendDailyReport);
  } catch (err) {
    console.error("Failed to start the app:", err);
    process.exit(1);
  }
})();
