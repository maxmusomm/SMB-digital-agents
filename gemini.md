# Architectural Blueprint: Headless Slack-First Tender Agent

## 1. Goal
A Slack-first, headless agent that manages a user's company profile and scrapes/evaluates public tenders (e.g., ZPPA). The entire user interface is Slack; there is no web dashboard.

## 2. Framework & Tech Stack
- **Runtime:** Bun
- **Languages:** TypeScript
- **Interfaces:** `@slack/bolt` (Slack Events/Modals API)
- **Agent Orchestration:** `@openrouter/agent` (OpenRouter API)
- **Scraper:** `@mendable/firecrawl-js`
- **Database:** Neon Serverless (`postgres` + native Postgres)
- **Validation:** `zod`

## 3. Directory Structure
```
tender-agent/
├── gemini.md            # This blueprint
├── .env                 # Secrets (Slack, OpenRouter, Neon, Firecrawl)
├── package.json         # Scripts and dependencies
├── src/
│   ├── app.ts           # Primary entry point: Slack Bolt listener
│   ├── config.ts        # Environment loading & validation
│   ├── slack/
│   │   ├── blocks.ts    # Block Kit UI templates (reports, modala)
│   │   └── handlers.ts  # Slack command/event handlers
│   ├── agents/
│   │   ├── profile-processor.ts # Conversational capability extraction
│   │   └── matcher.ts           # Tender qualification prompt & logic
│   ├── db/
│   │   ├── index.ts     # Neon connection & queries
│   │   └── schema.sql   # SQL schemas (for reference)
│   └── scraper/
│       ├── firecrawl.ts # Firecrawl scraping setup
│       └── cron.ts      # Scheduled task (05:30 AM daily run)
```

## 4. Key Execution Flows
1. **Onboarding (`/tender-setup` or direct message):**
   - User messages agent -> `app.ts` handles -> passes to `profile-processor.ts` -> reads `db/index.ts` -> updates Profile.
2. **Daily Routine:**
   - `cron.ts` at 05:30 -> `firecrawl.ts` fetches ZPPA -> `matcher.ts` scores each against Profile -> `slack/blocks.ts` builds report -> posted to channel.
3. **Historical Search (`/tender-search`):**
   - Query -> searches `db/index.ts` -> renders subset using `slack/blocks.ts`.

## 5. Deployment Strategy
- Designed for standard headless Node.js/Bun hosting (e.g., Render, Railway, fly.io) running a persistent script.
- Uses `Socket Mode` for Slack for easy local/internal firewall-bypassing development, or HTTP mode for production webhooks.
