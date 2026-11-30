import dotenv from 'dotenv';
import pg from 'pg';
import fs from 'fs';
import path from 'path';

dotenv.config({ path: '.env.local' });
dotenv.config();

const { Client } = pg;

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) {
  console.error('Error: DIRECT_URL or DATABASE_URL environment variable must be set (e.g. in .env.local).');
  process.exit(1);
}

async function runMigrations() {
  console.log('Connecting to PostgreSQL database...');
  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false }
  });

  try {
    await client.connect();
    console.log('Connected to Supabase PostgreSQL successfully!');

    const onlyArg = process.argv.find(arg => arg.startsWith('--only='));
    const onlyFilter = onlyArg ? onlyArg.slice('--only='.length) : null;
    const migrationsDir = path.join(process.cwd(), 'supabase/migrations');
    const files = fs
      .readdirSync(migrationsDir)
      .filter(f => f.endsWith('.sql') && (!onlyFilter || f === onlyFilter))
      .sort()
      .map(f => path.join('supabase/migrations', f));

    if (files.length === 0) {
      throw new Error(`No matching migration files found${onlyFilter ? ` for ${onlyFilter}` : ''}.`);
    }

    for (const file of files) {
      console.log(`\nExecuting migration: ${file}...`);
      const sql = fs.readFileSync(file, 'utf-8');
      await client.query(sql);
      console.log(`✓ Completed ${file}`);
    }

    console.log('\nAll migrations applied successfully!');
  } catch (err) {
    console.error('Migration error:', err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

runMigrations();

