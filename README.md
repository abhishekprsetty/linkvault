# LinkVault

Save links from Instagram, LinkedIn, YouTube or anywhere else straight from your phone's **Share** menu.
Each link gets a title, a one-line summary, a category and tags written by a free open-source model (on Groq), and you can search all of it later.

- **Capture:** an installable PWA that appears in Android's Share menu.
- **Accounts:** anyone can create one with email + password (no confirmation email); each account sees only its own links.
- **Store:** Supabase Postgres with row-level security, synced across devices.
- **Enrich:** a Supabase Edge Function fetches the page's title and thumbnail, then asks an LLM to file it.
- **Search:** full-text search over title, tags, summary and your note, plus category filters.
- **Offline:** links shared without a connection wait on the phone and sync when you're back online.

Instagram and LinkedIn block metadata fetching, so for those the summary comes from the text shared with the link and your note. Add a few words when you save.

## Setup (about 15 minutes, all free tiers)

### 1. Supabase project
1. Create a project at [supabase.com](https://supabase.com).
2. Link this folder and push the database schema:
   ```bash
   supabase login
   supabase link --project-ref YOUR-PROJECT-REF
   supabase db push
   ```
3. Point sign-in emails at your deployed app (step 3): set `project_id`, `site_url` and `additional_redirect_urls`
   under `[remotes.production]` in `supabase/config.toml`, then run `supabase config push`.
   Without this, sign-in links open `localhost` and sign-in fails.

### 2. AI tagging and the enrich function
1. Get a free API key at [console.groq.com](https://console.groq.com) → API Keys.
2. Store it as a function secret and deploy:
   ```bash
   supabase secrets set LLM_API_KEY=gsk_...
   supabase functions deploy enrich
   ```

The default model is `openai/gpt-oss-20b` on Groq. Other providers are set with secrets alone:

| Want | Secrets |
|---|---|
| A different Groq model | `LLM_MODEL=llama-3.3-70b-versatile` |
| OpenRouter free models | `LLM_BASE_URL=https://openrouter.ai/api/v1`, `LLM_MODEL=<model>:free` |
| Claude instead | unset `LLM_API_KEY`, set `ANTHROPIC_API_KEY` (and optionally `CLAUDE_MODEL`) |
| No AI at all | set nothing: links are saved with title and thumbnail, and you tag them by hand |

### 3. Host the app (Vercel)
```bash
vercel                                   # first deploy, creates the project
vercel env add VITE_SUPABASE_URL         # Supabase → Project Settings → API
vercel env add VITE_SUPABASE_ANON_KEY
vercel --prod
```
`vercel.json` already routes `/share` and other paths to the app. Any static host with HTTPS works the same way.

### 4. Install on your Android phone
1. Open the deployed URL in **Chrome** and create an account (email + password).
2. Chrome menu **⋮ → Add to Home screen → Install**.
3. In Instagram, LinkedIn or YouTube tap **Share → LinkVault**. (It appears only after installing.)

### 5. iPhone and iPad
Install: open the app in Safari → Share → **Add to Home Screen**. Everything works except joining the
Share menu, which Apple reserves for native apps. A one-time Shortcut adds it:

1. **Shortcuts** app → **+** → name it **Save to LinkVault**; tap **ⓘ** → turn on **Show in Share Sheet**.
2. Add **URL Encode** (input: *Shortcut Input*).
3. Add **Text**: `https://YOUR-APP/share?text=` followed by the *URL Encoded Text*.
4. Add **Open URLs** (input: *Text*).

Then any app's **Share → Save to LinkVault** opens LinkVault in Safari with the link ready to save.
Safari keeps its own sign-in, separate from the home-screen app, so sign in once there too.
The app shows these steps, with the exact address to copy, under **Account → Save from other apps**.

## Development

```bash
npm install
cp .env.example .env.local     # fill in your Supabase URL and anon key
npm run dev                    # http://localhost:5173
npm test                       # unit tests
npm run typecheck
npm run build
```

Local backend (Docker): `supabase start`, then use the printed API URL and anon key in `.env.local`.
Sign-in emails go to the local Mailpit inbox it prints. Serve the function with
`supabase functions serve enrich --env-file supabase/.env.local` (put `LLM_API_KEY=` in that file; it is git-ignored).

The share sheet only works on an installed PWA over HTTPS. Locally, use **+** to paste a link, or open
`http://localhost:5173/share?text=Look%20https://youtu.be/dQw4w9WgXcQ` to simulate a share.

## Layout

```
src/
  domain/          pure rules: link model, share parsing, URL cleanup, search query
  application/     use cases (save, sync offline queue, search, edit) and the ports they need
  infrastructure/  Supabase adapters, localStorage queue
  ui/              React screens, components and hooks
  composition.ts   wires adapters into use cases (the only place that does)
  config/          env and PWA manifest (incl. share target)
supabase/
  migrations/      links table, search index, row-level security
  functions/enrich edge function entry point
  functions/_shared pure enrichment logic (shared with the app: categories and tags)
tests/             unit tests mirroring the layers above
```

Change the category list in `supabase/functions/_shared/taxonomy.ts`. Settled design choices are in `DECISIONS.md`.
