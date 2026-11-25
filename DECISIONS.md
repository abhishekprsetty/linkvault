# Decisions

Settled choices. Change one only with a new entry that says why.

### D1. Installable PWA, not a native app
- **Chose:** Vite + React PWA with a Web Share Target. **Over:** Expo/React Native, Flutter, native Kotlin.
- **Why:** The owner uses Android, where Chrome lets an installed PWA receive shares like a native app. No store, no APK builds, updates on deploy.
- **Constraint:** iOS cannot receive shares into a PWA. Supporting iPhone means a native share extension.

### D2. Supabase for data, auth and the server function
- **Chose:** Supabase Postgres + email magic-link auth + one Edge Function. **Over:** Firebase, a custom server, phone-only storage.
- **Why:** Free tier, SQL full-text search built in, row-level security makes the anon key safe in the browser.
- **Constraint:** Every table has RLS on. The edge function uses the caller's JWT, never the service-role key.

### D3. Enrichment runs on the server, after the save
- **Chose:** The app inserts the row, then calls `enrich` without waiting. **Over:** enriching before saving, or in the browser.
- **Why:** Browsers cannot read other sites' pages (CORS); the Claude key must stay off the phone; a slow or failed AI call must never lose a link.
- **Constraint:** A link is always saved first. Enrichment failure marks it `failed`, keeping its page metadata.

### D4. Postgres full-text search, not embeddings
- **Chose:** A weighted `tsvector` (title/tags/category > summary/note > description/shared text) with prefix matching. **Over:** pgvector semantic search.
- **Why:** The AI writes the summary and tags, so keyword search already matches intent. Revisit only if searches miss in practice.

### D5. Categories are one fixed, configurable list
- **Chose:** `supabase/functions/_shared/taxonomy.ts`, shared by the app and the function; tags are free-form. **Over:** AI-invented categories.
- **Why:** A short fixed list keeps the filter chips useful; tags carry the detail.

### D6. Tagging model: free open-weight model on Groq, provider set by config
- **Chose:** Any OpenAI-compatible server, defaulting to Groq + `openai/gpt-oss-20b` (Apache-2.0, strict JSON-schema output, free tier). **Over:** Claude by default (paid), self-hosted Ollama (needs an always-on machine), Supabase's built-in `gte-small` (embeddings only: no tags or summaries).
- **Why:** The owner wants it free. Filing a link is a small task an open model handles well.
- **Constraint:** The provider is chosen only by function secrets (`LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_JSON_MODE`; `ANTHROPIC_API_KEY` as the alternative). Every model's answer is validated and normalized the same way, and a failed or rate-limited call leaves the link saved as "Not tagged".

### D7. Clean architecture layers
- **Chose:** `domain` (pure) ← `application` (use cases + ports) ← `infrastructure` (Supabase adapters) ← `ui` (React); wired only in `src/composition.ts`.
- **Constraint:** `domain` and `application` import no framework code. The edge function follows the same split: pure `_shared/*.ts` modules plus adapters.

### D9. Open sign-up with email + password, no confirmation email
- **Chose:** Anyone can create an account with email + password and is signed in at once; the email link stays as a backup and for forgotten passwords. Sign-out ends only the current device's session. **Over:** email-link-only sign-in, confirmation emails, closed sign-ups.
- **Why:** Supabase's free mailer sends ~2 emails per hour per project, so any flow that emails on every sign-in or sign-up breaks with more than one user.
- **Constraint:** Email addresses are not verified. Each account sees only its own links (row-level security). All users share one Groq free tier (~1,000 tagged links/day); links still save untagged beyond it. Add custom SMTP before turning confirmations on.

### D8. Dependency age
- **Chose:** Exact pins for the Claude SDK, at a release at least a day old. **Why:** Deno's minimum-dependency-age policy rejects fresh releases, and that delay is a sensible supply-chain guard.
