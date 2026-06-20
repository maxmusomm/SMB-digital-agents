import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { sql } from './index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function migrate() {
  try {
    const schemaPath = resolve(__dirname, 'schema.sql');
    const schemaSql = readFileSync(schemaPath, 'utf-8');
    
    console.log('Applying database schema...');
    
    // Using simple query to run the schema
    await sql.unsafe(schemaSql);
    
    console.log('✅ Schema successfully pushed to the database!');
  } catch (err) {
    console.error('❌ Error pushing schema:', err);
    process.exit(1);
  } finally {
    // Close the postgres connection pool
    await sql.end();
  }
}

migrate();
