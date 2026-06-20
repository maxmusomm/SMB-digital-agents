import { OpenRouter } from '@openrouter/agent';
import { z } from 'zod';
import { loadConfig } from '../config.js';
import { getCompanyProfile, upsertCompanyProfile, type CompanyProfile } from '../db/index.js';

const config = loadConfig();
const client = new OpenRouter({ apiKey: config.openRouterApiKey });

const ProfileUpdateSchema = z.object({
  updated_fields: z.object({
    services: z.array(z.string()).describe('List of services or goods the company supplies'),
    locations: z.array(z.string()).describe('List of provinces or cities covered'),
    min_value: z.number().describe('Minimum contract value in ZMW'),
    max_value: z.number().describe('Maximum contract value in ZMW'),
    excluded_cats: z.array(z.string()).describe('List of excluded categories'),
  }),
  conversational_response: z.string().describe('What the bot should say back to the user to confirm the exact changes clearly'),
});

export async function processProfileUpdate(slackChannelId: string, userMessage: string) {
  // Fetch existing profile
  const existingProfile = await getCompanyProfile(slackChannelId);
  const currentProfileState = existingProfile ? JSON.stringify(existingProfile, null, 2) : '{}';

  const systemPrompt = `You are the Brain of the Tender Intelligence Agent. Your job is to analyze conversational statements from business owners and output a structured JSON update representing their business capabilities.

Memory: Current structured profile:
${currentProfileState}

Output format:
You MUST output valid JSON matching the schema precisely. Do not include markdown blocks.`;

  // Use the OpenRouter SDK
  const result = await client.callModel({
    model: config.model,
    instructions: systemPrompt,
    input: userMessage,
    // Note: To force JSON output, we can define the expected structure or simply parse it afterwards
  });

  const responseText = await result.getText();
  
  // Extract JSON from response text (it might have markdown fences)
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
    const validated = ProfileUpdateSchema.parse(parsed);

    // Merge into db
    const newProfile: CompanyProfile = {
      slack_channel_id: slackChannelId,
      services: validated.updated_fields.services.length > 0 ? validated.updated_fields.services : (existingProfile?.services || []),
      locations: validated.updated_fields.locations.length > 0 ? validated.updated_fields.locations : (existingProfile?.locations || []),
      min_value: validated.updated_fields.min_value ?? existingProfile?.min_value ?? 0,
      max_value: validated.updated_fields.max_value ?? existingProfile?.max_value ?? 1000000,
      excluded_cats: validated.updated_fields.excluded_cats.length > 0 ? validated.updated_fields.excluded_cats : (existingProfile?.excluded_cats || []),
      raw_bio: userMessage, // Add the latest raw bio
    };

    await upsertCompanyProfile(newProfile);

    return {
      success: true,
      profile: newProfile,
      message: validated.conversational_response,
    };
  } catch (err: any) {
    console.error('Failed to parse profile update:', err, responseText);
    return {
      success: false,
      message: "I had trouble understanding those parameters. Could you please specify them more clearly?",
    };
  }
}
