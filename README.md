# FTChat

FTChat is an open-source, multi-tenant AI support assistant that lets businesses turn their existing documentation, FAQs, and files into an embeddable chat widget for their website. It uses retrieval-augmented generation (RAG) to answer customer questions from your own content, with source citations, human handoff, analytics, and subscription billing.

## Features

- **Document ingestion** — upload PDF, DOCX, Markdown, or TXT files, or crawl documentation URLs
- **Embeddable AI chat widget** — single `<script>` tag with customizable theme, position, domains, and white-label support
- **RAG-based answers** — semantic search with `pgvector` embeddings and source citations
- **Team & organization management** — multi-tenant workspaces with role-based access and email invitations
- **Admin approval workflow** — optional signup review flow with transactional email notifications
- **Usage analytics** — conversation logs, feedback tracking, and unanswered-question insights
- **Subscription billing** — tiered plans via FastSpring (checkout popup, webhooks, and customer portal)

## Tech Stack

- **Frontend / Backend:** Next.js (App Router), TypeScript, Tailwind CSS (v4)
- **Database, Auth & Edge Functions:** Supabase (Postgres, `pgvector`, Row Level Security, Deno Edge Functions)
- **Email:** Resend (via Supabase `send-email` Edge Function)
- **Billing:** FastSpring (Popup Storefront + Supabase Edge Function webhooks)
- **AI:** Gemini, NVIDIA NIM, and Hugging Face (configurable LLM & 768-dim embedding providers)
- **Bot Protection:** Cloudflare Turnstile

---

## Configuration & Self-Hosting

All brand-specific, deployment-specific, and secret values are centralized so you can white-label or self-host the app without hunting through components:

### 1. App Branding & Links (`src/config/site.ts` or `.env`)

- Edit [src/config/site.ts](src/config/site.ts) directly **or** set `NEXT_PUBLIC_*` variables in `.env` (`.env` overrides take precedence).
- Configurable fields include app name, tagline, description, base URL, assistant default name, support name/email, company name/URL, legal/social links, and FastSpring storefront settings.

### 2. Next.js Environment Variables

Copy the template and fill in your credentials and branding:

```bash
cp .env.example .env
```

See [.env.example](.env.example) for every available variable (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, AI keys, Turnstile site key, and `NEXT_PUBLIC_*` branding/FastSpring settings).

### 3. Supabase Edge Function Secrets

Supabase Edge Functions run in Deno independently of Next.js, so email and billing secrets must be configured in Supabase:

```bash
cp supabase/functions/.env.example supabase/functions/.env
```

Set them in your linked Supabase project:

```bash
supabase secrets set --env-file supabase/functions/.env
```

Key secrets in [supabase/functions/.env.example](supabase/functions/.env.example):
- **Email (`send-email`):** `RESEND_API_KEY`, `APP_NAME`, `SUPPORT_NAME`, `SUPPORT_EMAIL`, `RESEND_FROM_EMAIL`, `RESEND_REPLY_TO_EMAIL`, `ADMIN_NOTIFICATION_EMAIL`, `APP_URL`
- **Billing (`fastspring-subscription`, `fastspring-webhook`):** `FASTSPRING_API_USERNAME`, `FASTSPRING_API_PASSWORD`, `FASTSPRING_HMAC_SECRET`, `FASTSPRING_PRODUCT_PREFIX`

### 4. Bot Protection (Cloudflare Turnstile)

Login, signup, and password reset pass the Turnstile token directly to Supabase Auth, so the **secret key** is verified by Supabase Auth rather than Next.js or Edge Functions:

- **Public Site Key:** Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in `.env`.
- **Private Secret Key (Hosted Supabase):** Open **Supabase Dashboard → Authentication → Attack Protection**, enable **Captcha protection**, choose **Cloudflare Turnstile**, and paste your Turnstile Secret Key there (do not put it in `.env` or `supabase/functions/.env`).
- **Private Secret Key (Local Supabase CLI):** In [supabase/config.toml](supabase/config.toml), uncomment `[auth.captcha]`, set `enabled = true`, `provider = "turnstile"`, and `secret = "env(TURNSTILE_SECRET_KEY)"`, then provide `TURNSTILE_SECRET_KEY` in `supabase/.env` or your shell environment.

---

## Getting Started Locally

### 1. Install Dependencies

```bash
npm install
```

### 2. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 3. Build for Production

```bash
npm run build
```
