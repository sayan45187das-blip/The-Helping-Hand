# The Helping Hand

A student community platform where students can ask for help, offer help, share study
resources, post on a campus noticeboard and chat with an AI study assistant.

The project is a React single-page app backed by an Express REST API and a Supabase
(Postgres) database. Sign-in uses Google through Supabase Auth, and the API issues its own
JWT session after the OAuth exchange.

## Features

- **Find help** — post academic, daily-needs, hostel/PG or tech-support requests, respond to
  other students, and track request status (Pending, Accepted, Completed, Cancelled).
- **Volunteer network** — register as a peer volunteer, appear in the volunteer directory and
  receive contact requests.
- **Study resources** — share notes, guides and documents with optional file uploads,
  bookmark resources and download attachments.
- **Community** — post updates, like and comment, with author links to public profiles.
- **Public student profiles** — every student has a profile showing the details they entered
  (campus, course, department, semester, bio, skills, contact info) plus their recent activity.
- **AI assistant** — a server-side Gemini/OpenAI-compatible chat endpoint with conversation
  history, rate limiting and no API key exposure to the browser.
- **Settings** — theme preference, profile editing, password change and account deletion.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, React Router, Tailwind CSS |
| Backend | Node.js / Express 4 (ES modules), JWT, bcrypt |
| Database | Supabase Postgres accessed through PostgREST |
| Auth | Supabase Google OAuth → API-issued JWT |
| AI | Gemini (default) or any OpenAI-compatible chat-completions API |
| Hosting | Vercel-ready (`vercel.json` + `api/index.js`) |

## Project structure

```
.
├── api/index.js            # Vercel serverless entry (exports the Express app)
├── vercel.json             # Vercel build, static assets and function config
├── client/                 # React SPA
│   ├── src/
│   │   ├── pages/          # Route pages
│   │   ├── components/     # Layout, shared UI
│   │   ├── context/        # Auth context
│   │   └── lib/            # API client and Supabase client
│   └── .env.example
└── server/
    ├── src/
    │   ├── app.js          # Express app (routes, middleware, uploads)
    │   ├── index.js        # Local server bootstrap
    │   ├── db.js           # PostgREST helper
    │   ├── middleware/     # Auth, rate limiting, security headers
    │   ├── routes/         # Auth, help, volunteers, resources, posts, profile, AI
    │   └── lib/            # Upload and AI helpers
    ├── supabase/           # schema.sql, schema-v2.sql, rls.sql
    ├── scripts/            # API smoke test, SQLite import helper
    └── .env.example
```

## Getting started

### 1. Install dependencies

```bash
npm --prefix server install
npm --prefix client install
```

### 2. Create a Supabase project

1. Create a project at <https://supabase.com>.
2. In the SQL editor, run these files in order:
   - `server/supabase/schema.sql`
   - `server/supabase/schema-v2.sql`
   - `server/supabase/rls.sql` (replace `<<GATEWAY_SECRET>>` with the value you choose for
     `DB_GATEWAY_SECRET`)
3. Enable Google under **Authentication → Providers** and add your app origins under
   **Authentication → URL Configuration**:
   - Site URL: `http://127.0.0.1:5000` for local development, or your deployed URL.
   - Redirect URLs: your app origin plus `/dashboard`, for example
     `http://127.0.0.1:5000/**` and `https://your-domain.vercel.app/**`.

### 3. Configure environment variables

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Fill both files in. Never commit `.env` files; they are git-ignored.

**`server/.env`**

| Variable | Purpose |
| --- | --- |
| `PORT` | Local API port (default `5000`) |
| `JWT_SECRET` | Long random secret used to sign app sessions (required) |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_KEY` | Supabase publishable/anon key |
| `DB_GATEWAY_SECRET` | Header secret required by the RLS policies |
| `ALLOWED_ORIGINS` | Comma-separated extra browser origins allowed to call the API |
| `AI_PROVIDER` | `gemini` (default) or `openai` |
| `AI_API_KEY` | Provider API key (server-side only) |
| `AI_API_URL` | Provider base URL |
| `AI_MODEL` | Primary model |
| `AI_FALLBACK_MODELS` | Comma-separated fallback models |
| `UPLOADS_DIR` | Optional custom directory for uploaded files |

**`client/.env`**

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase publishable/anon key (safe for the browser; RLS protects data) |

### 4. Build and run

```bash
npm run build        # build the React app into client/dist
npm start            # Express serves the API and the built SPA on http://127.0.0.1:5000
```

For live development, run the API and Vite separately:

```bash
npm run dev:server   # http://127.0.0.1:5000
npm run dev:client   # http://127.0.0.1:5173 (proxies /api to the server)
```

## Deploying to Vercel

The repository is configured for Vercel:

- `api/index.js` exports the Express application, which Vercel runs as a single function.
- `vercel.json` builds the Vite client, copies it to `public/`, rewrites API and upload
  requests to the function and SPA routes to `index.html`.
- All API routes (`/api/*`) and uploaded files (`/uploads/*`) are handled by Express.

Steps:

1. Import the repository into Vercel (framework preset is detected automatically).
2. Add the server environment variables from `server/.env` in **Project → Settings →
   Environment Variables** (`JWT_SECRET`, `SUPABASE_URL`, `SUPABASE_KEY`,
   `DB_GATEWAY_SECRET`, `AI_API_KEY`, etc.).
3. Add the frontend variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) as well so the
   build can reach Supabase.
4. Deploy, then add the deployment domain to Supabase **URL Configuration** (Site URL and
   redirect URLs).
5. Set `ALLOWED_ORIGINS` to your production origin if you use a custom domain. Same-origin
   browser requests are allowed automatically.

**Limitations on serverless hosting**

- The filesystem is ephemeral. Uploaded files are written to `/tmp` and are lost when the
  function instance is recycled. For durable uploads, store files in Supabase Storage (or
  another object store) and save only the URL in the database.
- Uploaded file URLs served from `/uploads` are only valid on the instance that stored them.

Run the app on a normal Node host (or a container with a persistent disk) if you need
permanent file uploads without extra storage.

## API overview

All routes except the auth endpoints require `Authorization: Bearer <token>`.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/supabase`, `POST /api/auth/logout`, `POST /api/auth/change-password`, `GET /api/auth/me` |
| Help | `GET/POST /api/help/requests`, `GET/PUT/DELETE /api/help/requests/:id`, `PATCH /:id/status`, `POST /:id/respond`, `GET /:id/responses` |
| Volunteers | `GET /api/volunteers`, `GET /api/volunteers/me`, `POST /api/volunteers`, `PUT/DELETE /api/volunteers/:id`, `POST /api/volunteers/:id/contact` |
| Resources | `GET/POST /api/resources`, `GET /api/resources/:id`, `DELETE /api/resources/:id`, `GET /:id/download`, `POST /:id/bookmark` |
| Community | `GET/POST /api/posts`, `PUT/DELETE /api/posts/:id`, `POST /:id/like`, `GET/POST /:id/comments`, `DELETE /api/comments/:id` |
| Profile | `GET /api/profile/me`, `PUT /api/profile/me`, `POST /api/profile/me/photo`, `GET /api/profile/:id` |
| Settings | `GET /api/settings`, `PUT /api/settings`, `PUT /api/settings/account`, `POST /api/settings/password`, `DELETE /api/settings/account` |
| AI | `GET /api/ai/status`, `POST /api/ai/chat`, `GET/POST /api/ai/conversations`, `GET/DELETE /api/ai/conversations/:id` |
| Other | `GET /api/dashboard`, `GET /api/health`, static `/uploads/*` |

## Tests

With the API running locally:

```bash
cd server
npm run test:api
```

`scripts/smoke-test.mjs` runs end-to-end checks covering sign-in, authorization, help
requests, volunteers, resources, posts, profile, settings, password verification and the AI
status/chat endpoints. It creates and removes its own rows. The live sign-in checks are
disabled unless you export `TEST_EMAIL` and `TEST_PASSWORD` for an account in your own
database; no account credentials are stored in this repository.

## Security notes

- Passwords are hashed with bcrypt; plaintext passwords are never stored or returned.
- Ownership checks run on the server for every personal resource.
- Row level security is enabled on every table. The publishable key alone cannot read or
  write app data; requests must include the server-only `x-app-gateway` header.
- The AI key is read on the server only and never appears in frontend code or API responses.
- Security headers, an origin allowlist, per-IP rate limits and brute-force protection on
  credential endpoints are enabled.
- Uploads are validated by type and size and served with an explicit download route.

## License

MIT — see [LICENSE](LICENSE).
