import { sql } from './index.js';

async function reset() {
  try {
    console.log('⚠️  Dropping and recreating all tables...');

    await sql.unsafe(`
      DROP TABLE IF EXISTS match_results CASCADE;
      DROP TABLE IF EXISTS tenders CASCADE;
      DROP TABLE IF EXISTS company_profile CASCADE;

      CREATE TABLE company_profile (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        slack_channel_id TEXT UNIQUE NOT NULL,
        services TEXT[] DEFAULT '{}',
        locations TEXT[] DEFAULT '{}',
        min_value NUMERIC DEFAULT 0,
        max_value NUMERIC DEFAULT 1000000,
        excluded_cats TEXT[] DEFAULT '{}',
        raw_bio TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE tenders (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        ref_number TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        category TEXT,
        deadline DATE,
        value_estimate NUMERIC,
        source_url TEXT,
        scraped_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE match_results (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        tender_id UUID REFERENCES tenders(id) ON DELETE CASCADE,
        slack_channel_id TEXT NOT NULL,
        decision TEXT CHECK (decision IN ('BID', 'NO_BID')),
        confidence INTEGER CHECK (confidence BETWEEN 0 AND 100),
        reason TEXT,
        evaluated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log('✅ All tables dropped and recreated successfully!');
  } catch (err) {
    console.error('❌ Error resetting schema:', err);
    process.exit(1);
  } finally {
    await sql.end();
  }
}

reset();
