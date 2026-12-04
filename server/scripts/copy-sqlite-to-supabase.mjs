import '../src/loadEnv.js';
import { Database } from 'bun:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sb } from '../src/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sqlitePath = path.join(__dirname, '..', 'data', 'helping_hand.sqlite');

if (!fs.existsSync(sqlitePath)) {
  console.error(`No SQLite database at ${sqlitePath}`);
  process.exit(1);
}

const sqlite = new Database(sqlitePath, { readonly: true });
const readAll = (table) => {
  try {
    return sqlite.query(`SELECT * FROM ${table}`).all();
  } catch {
    return [];
  }
};

// Parents before children so foreign keys resolve.
const TABLES = [
  { name: 'users', conflict: 'id' },
  { name: 'user_settings', conflict: 'user_id' },
  { name: 'volunteers', conflict: 'id' },
  { name: 'help_requests', conflict: 'id' },
  { name: 'help_offers', conflict: 'id' },
  { name: 'resources', conflict: 'id' },
  { name: 'resource_bookmarks', conflict: 'user_id,resource_id' },
  { name: 'community_posts', conflict: 'id' },
  { name: 'community_likes', conflict: 'user_id,post_id' },
  { name: 'community_replies', conflict: 'id' },
  { name: 'chat_messages', conflict: 'id' },
];

for (const { name, conflict } of TABLES) {
  const rows = readAll(name);
  if (rows.length === 0) {
    console.log(`${name}: 0 rows (skipped)`);
    continue;
  }
  const { error } = await sb(`${name}?on_conflict=${conflict}`, {
    method: 'POST',
    prefer: 'resolution=merge-duplicates',
    body: rows,
  });
  console.log(`${name}: ${error ? `FAILED — ${error.message}` : `${rows.length} rows copied`}`);
}

sqlite.close();
