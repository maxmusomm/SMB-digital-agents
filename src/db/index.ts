import postgres from 'postgres';
import { loadConfig } from '../config.js';

const config = loadConfig();

// Default to a dummy URL so it doesn't crash purely on import if not set yet
export const sql = postgres(config.neonDatabaseUrl || 'postgres://dummy:dummy@localhost:5432/dummy', {
  ssl: 'require',
});

// Profile types
export interface CompanyProfile {
  id?: string;
  slack_channel_id: string;
  services: string[];
  locations: string[];
  min_value: number;
  max_value: number;
  excluded_cats: string[];
  raw_bio?: string;
  updated_at?: Date;
}

// Tender types
export interface Tender {
  id?: string;
  ref_number: string;
  title: string;
  description: string;
  category: string;
  deadline: Date;
  value_estimate: number;
  source_url: string;
  scraped_at?: Date;
}

// Match types
export interface MatchResult {
  id?: string;
  tender_id: string;
  slack_channel_id: string;
  decision: 'BID' | 'NO_BID';
  confidence: number;
  reason: string;
  evaluated_at?: Date;
}

export async function getCompanyProfile(slackChannelId: string): Promise<CompanyProfile | null> {
  const result = await sql<CompanyProfile[]>`
    SELECT * FROM company_profile WHERE slack_channel_id = ${slackChannelId} LIMIT 1
  `;
  return result[0] ?? null;
}

export async function upsertCompanyProfile(profile: CompanyProfile): Promise<CompanyProfile> {
  const result = await sql<CompanyProfile[]>`
    INSERT INTO company_profile (
      slack_channel_id, services, locations, min_value, max_value, excluded_cats, raw_bio
    ) VALUES (
      ${profile.slack_channel_id}, 
      ${profile.services}, 
      ${profile.locations}, 
      ${profile.min_value}, 
      ${profile.max_value}, 
      ${profile.excluded_cats}, 
      ${profile.raw_bio ?? null}
    )
    ON CONFLICT (slack_channel_id) DO UPDATE SET
      services = EXCLUDED.services,
      locations = EXCLUDED.locations,
      min_value = EXCLUDED.min_value,
      max_value = EXCLUDED.max_value,
      excluded_cats = EXCLUDED.excluded_cats,
      raw_bio = EXCLUDED.raw_bio,
      updated_at = CURRENT_TIMESTAMP
    RETURNING *
  `;
  return result[0]!;
}

export async function getAllProfiles(): Promise<CompanyProfile[]> {
  return await sql<CompanyProfile[]>`SELECT * FROM company_profile`;
}

export async function insertTender(tender: Tender): Promise<Tender> {
  const result = await sql<Tender[]>`
    INSERT INTO tenders (
      ref_number, title, description, category, deadline, value_estimate, source_url
    ) VALUES (
      ${tender.ref_number},
      ${tender.title},
      ${tender.description},
      ${tender.category},
      ${tender.deadline},
      ${tender.value_estimate},
      ${tender.source_url}
    )
    ON CONFLICT (ref_number) DO NOTHING
    RETURNING *
  `;
  return result[0] ?? tender; // Return the new or existing tender (needs a separate lookup if nothing was returned)
}

export async function getTenderByRef(refNumber: string): Promise<Tender | null> {
  const result = await sql<Tender[]>`
    SELECT * FROM tenders WHERE ref_number = ${refNumber} LIMIT 1
  `;
  return result[0] ?? null;
}

export async function insertMatchResult(match: MatchResult): Promise<MatchResult> {
  const result = await sql<MatchResult[]>`
    INSERT INTO match_results (
      tender_id, slack_channel_id, decision, confidence, reason
    ) VALUES (
      ${match.tender_id},
      ${match.slack_channel_id},
      ${match.decision},
      ${match.confidence},
      ${match.reason}
    )
    RETURNING *
  `;
  return result[0]!;
}
