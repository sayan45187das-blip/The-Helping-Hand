import './loadEnv.js';
import app, { uploadsDir } from './app.js';
import { checkDbConnection } from './db.js';

const PORT = Number(process.env.PORT) || 5000;

checkDbConnection()
  .then(() => console.log('Connected to Supabase Postgres'))
  .catch((err) => console.error(err.message));

app.listen(PORT, '127.0.0.1', () => {
  console.log(`The Helping Hand API server running on http://127.0.0.1:${PORT}`);
  console.log(`Serving uploads from ${uploadsDir}`);
});
