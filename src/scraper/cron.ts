import cron from 'node-cron';
import { scrapeTenderPortal } from './firecrawl.js';
import { getAllProfiles, insertTender, getTenderByRef } from '../db/index.js';
import { matchTenderToProfile } from '../agents/matcher.js';
// We'll import a function from our slack integration to send the report
// import { sendDailyReport } from '../slack/handlers.js'; 
// To avoid circular dependency, we might just expose an event or export a function from app that we can call.
// For now, we will assume app provides `sendDailyReport(channelId, matches, no_matches)`

// Target portals
const PORTALS = [
  'https://www.zppa.org.zm/e-procurement', // Example URL
];

export async function runDailyScrapeAndMatch(sendReportCallback: (channelId: string, matched: any[], unmatched: any[]) => Promise<void>) {
  console.log('Starting daily scrape...');

  // 1. Scrape portals
  const allTenders = [];
  for (const url of PORTALS) {
    const tenders = await scrapeTenderPortal(url);
    allTenders.push(...tenders);
  }

  if (allTenders.length === 0) {
    console.log('No tenders found today.');
    return;
  }

  // 2. Save new tenders to DB
  const savedTenders = [];
  for (const tender of allTenders) {
    try {
      const saved = await insertTender(tender);
      savedTenders.push(saved);
    } catch (err) {
      console.error('Failed to insert tender', tender.ref_number, err);
    }
  }

  // 3. For each profile, run matcher
  const profiles = await getAllProfiles();
  
  for (const profile of profiles) {
    const matched = [];
    const unmatched = [];

    for (const tender of savedTenders) {
      // Small optimization: If tender has no ID (wasn't returned from insert), we look it up
      const tenderRec = tender.id ? tender : await getTenderByRef(tender.ref_number);
      if (!tenderRec) continue;

      const result = await matchTenderToProfile(tenderRec, profile);

      if (result.decision === 'BID') {
        matched.push({ tender: tenderRec, match: result });
      } else {
        unmatched.push({ tender: tenderRec, match: result });
      }
    }

    // 4. Send report to Slack
    if (matched.length > 0 || unmatched.length > 0) {
      await sendReportCallback(profile.slack_channel_id, matched, unmatched);
    }
  }

  console.log('Daily scrape complete.');
}

// Start cron job running at 05:30 AM every day
export function startCron(sendReportCallback: (channelId: string, matched: any[], unmatched: any[]) => Promise<void>) {
  cron.schedule('30 5 * * *', () => {
    runDailyScrapeAndMatch(sendReportCallback).catch(console.error);
  });
  console.log('Cron job scheduled for 05:30 AM daily.');
}
