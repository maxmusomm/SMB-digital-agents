import { OpenRouter } from '@openrouter/agent';
import { z } from 'zod';
import { loadConfig } from '../config.js';
import { insertMatchResult, type CompanyProfile, type Tender, type MatchResult } from '../db/index.js';

const config = loadConfig();
const client = new OpenRouter({ apiKey: config.openRouterApiKey });

const MatchSchema = z.object({
  decision: z.enum(['BID', 'NO_BID']),
  confidence: z.number().min(0).max(100),
  reason: z.string().describe('Reason for the decision'),
});

export async function matchTenderToProfile(tender: Tender, profile: CompanyProfile): Promise<MatchResult> {
  const systemPrompt = `You are a highly-critical procurement vetting officer. Compare the [Tender Data] against the [Company Profile].

[Company Profile]:
${JSON.stringify(profile, null, 2)}

Make a highly accurate decision: BID or NO_BID.
Provide a logical reason. If NO_BID, state exactly which parameter caused the failure (e.g., location mismatch, category exclusion, or budget limits). Be strict to maintain a false positive rate of < 10%.

Output format:
Output valid JSON matching this schema:
{
  "decision": "BID" | "NO_BID",
  "confidence": number (0-100),
  "reason": "String explaining the reason"
}
Do not include markdown blocks around the JSON.`;

  const input = `[Tender Data]:\n${JSON.stringify(tender, null, 2)}`;

  const result = await client.callModel({
    model: config.model,
    instructions: systemPrompt,
    input: input,
  });

  const responseText = await result.getText();
  
  const extractJson = (text: string) => {
    const match = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
    if (match) return match[1]!.trim();
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start !== -1 && end > start) return text.slice(start, end + 1);
    return text.trim();
  };

  try {
    const rawJson = extractJson(responseText);
    const parsed = JSON.parse(rawJson);
    const validated = MatchSchema.parse(parsed);

    // Save result to db
    const matchRecord: MatchResult = {
      tender_id: tender.id!,
      slack_channel_id: profile.slack_channel_id,
      decision: validated.decision,
      confidence: validated.confidence,
      reason: validated.reason,
    };

    return await insertMatchResult(matchRecord);
  } catch (err: any) {
    console.error('Failed to parse match result:', err, responseText);
    // Fallback NO_BID if it fails
    const matchRecord: MatchResult = {
      tender_id: tender.id!,
      slack_channel_id: profile.slack_channel_id,
      decision: 'NO_BID',
      confidence: 0,
      reason: 'Failed to process Match JSON',
    };
    return await insertMatchResult(matchRecord);
  }
}
