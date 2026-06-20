import FirecrawlApp from '@mendable/firecrawl-js';
import { z } from 'zod';
import { loadConfig } from '../config.js';
import type { Tender } from '../db/index.js';

const config = loadConfig();
const app = new FirecrawlApp({ apiKey: config.firecrawlApiKey });

export const TenderExtractionSchema = z.object({
  tenders: z.array(z.object({
    ref_number: z.string(),
    title: z.string(),
    description: z.string().optional(),
    category: z.string().optional(),
    deadline: z.string().describe('YYYY-MM-DD or parseable date string'),
    value_estimate: z.number().optional().describe('Estimate value in ZMW, stripped of currency symbols'),
  }))
});

/**
 * Scrapes a public portal (e.g. ZPPA) using Firecrawl's LLM extraction.
 */
export async function scrapeTenderPortal(url: string): Promise<Tender[]> {
  try {
    const extractResult = await app.scrapeUrl(url, {
      formats: ['extract' as any],
      extract: {
        schema: TenderExtractionSchema,
      }
    } as any) as any;

    if (!extractResult.success || !extractResult.extract?.tenders) {
      console.error('Failed to extract tenders:', extractResult.error);
      return [];
    }

    const tenders: Tender[] = extractResult.extract.tenders.map((t: any) => ({
      ref_number: t.ref_number,
      title: t.title,
      description: t.description || '',
      category: t.category || '',
      deadline: new Date(t.deadline),
      value_estimate: t.value_estimate || 0,
      source_url: url,
    }));

    return tenders;
  } catch (error) {
    console.error(`Error scraping ${url}:`, error);
    return [];
  }
}
