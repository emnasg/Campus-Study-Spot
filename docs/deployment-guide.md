# Deployment Guide

## Deployment Options

| Platform   | Best For                    | Free Tier | Ease of Setup |
| ---------- | --------------------------- | --------- | ------------- |
| **Vercel** | Next.js (recommended)       | ✅ Yes    | ⭐⭐⭐⭐⭐    |
| Netlify    | Static/JAMstack sites       | ✅ Yes    | ⭐⭐⭐⭐      |
| Railway    | Full-stack with databases   | ✅ Yes    | ⭐⭐⭐        |
| Render     | Containers and web services | ✅ Yes    | ⭐⭐⭐        |

---

## Deploying to Vercel (Recommended)

Vercel is the company behind Next.js. Their platform is optimised for Next.js deployments with zero configuration needed for most projects.

This repository is configured for **automated Vercel deployments via GitHub Actions**:

- Every merge to `main` triggers a **production deployment** automatically.
- Every open pull request gets a **preview deployment** with its own URL posted as a PR comment.

### CI/CD Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Pull Request opened / updated                              │
│  → .github/workflows/deploy-vercel.yml (deploy-preview)    │
│  → Deploys to unique preview URL                            │
│  → Posts URL as a comment on the PR                         │
└─────────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────────┐
│  Commit merged to main                                      │
│  → .github/workflows/deploy-vercel.yml (deploy-production) │
│  → Deploys to your production alias (*.vercel.app or       │
│    custom domain)                                           │
└─────────────────────────────────────────────────────────────┘
```

---

### Step 1 — Create a Vercel Account and Import the Repository

1. Go to [vercel.com](https://vercel.com) and sign up with your GitHub account.
2. Click **Add New Project**.
3. Select this GitHub repository from the list.
4. Vercel will auto-detect it is a Next.js project. Leave the framework setting as **Next.js**.
5. Do **not** click Deploy yet — configure environment variables first (Step 3).

---

### Step 2 — Collect Your Vercel Credentials

The GitHub Actions workflow authenticates with Vercel using three values. Retrieve them as follows:

| Secret name | Where to find it |
|---|---|
| `VERCEL_TOKEN` | [vercel.com/account/tokens](https://vercel.com/account/tokens) → **Create Token** (scope: Full Account) |
| `VERCEL_ORG_ID` | Vercel dashboard → **Team Settings** → **General** → Team ID (or your personal account's User ID if not using a team) |
| `VERCEL_PROJECT_ID` | Vercel project → **Settings** → **General** → Project ID |

> **Tip**: You can also run `vercel link` locally after installing the Vercel CLI (`pnpm dlx vercel`) to generate a `.vercel/project.json` which contains both `orgId` and `projectId`.

---

### Step 3 — Add GitHub Secrets

In the GitHub repository go to **Settings → Secrets and variables → Actions → New repository secret** and add:

| Secret name | Value |
|---|---|
| `VERCEL_TOKEN` | Token from Step 2 |
| `VERCEL_ORG_ID` | Org/Team ID from Step 2 |
| `VERCEL_PROJECT_ID` | Project ID from Step 2 |

---

### Step 4 — Configure Environment Variables in Vercel

All variables from `.env.example` must be added to the Vercel project. In the Vercel dashboard go to **Project Settings → Environment Variables**.

Add each variable under **both Preview and Production** scopes unless noted otherwise:

| Variable | Scope | Notes |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Production, Preview | Use your `*.vercel.app` URL for production; preview URLs are injected automatically by Vercel as `VERCEL_URL` |
| `NEXT_PUBLIC_APP_NAME` | Both | e.g. `Campus Study Spot Finder` |
| `NEXT_PUBLIC_SUPABASE_URL` | Both | From your Supabase project settings |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Both | From your Supabase project API settings |
| `SUPABASE_SERVICE_ROLE_KEY` | Both | **Never** prefix with `NEXT_PUBLIC_` |
| `SUPABASE_PROJECT_REF` | Both | Your Supabase project reference string |
| `STRIPE_SECRET_KEY` | Both | Use test keys for Preview, live keys for Production |
| `STRIPE_PUBLISHABLE_KEY` | Both | Stripe publishable key; keep this variable name consistent with the repository's `.env` documentation |
| `STRIPE_PREMIUM_PRICE_ID` | Both | From your Stripe dashboard |
| `STRIPE_TICKET_SMALL_PRICE_ID` | Both | From your Stripe dashboard |
| `STRIPE_TICKET_LARGE_PRICE_ID` | Both | From your Stripe dashboard |
| `STRIPE_WEBHOOK_SECRET` | Both | Generate a separate webhook secret for production |
| `NEXT_PUBLIC_BASE_URL` | Both | Same as `NEXT_PUBLIC_APP_URL` |
| `OPENROUTER_API_KEY` | Both | From [openrouter.ai/keys](https://openrouter.ai/keys) — required for live AI responses |
| `OPENROUTER_MODEL` | Both | e.g. `meta-llama/llama-3.1-8b-instruct:free` |
| `AI_RECOMMENDATIONS_RATE_LIMIT_MAX_REQUESTS` | Both | Optional; defaults to `10` |
| `AI_RECOMMENDATIONS_RATE_LIMIT_WINDOW_SECONDS` | Both | Optional; defaults to `60` |

> **Note on `NEXT_PUBLIC_APP_URL`**: Vercel injects `VERCEL_URL` automatically for preview deployments (e.g. `my-app-git-feat-xyz-team.vercel.app`), but that does **not** replace `NEXT_PUBLIC_APP_URL` in client components. If your code references `process.env.NEXT_PUBLIC_APP_URL` for absolute URLs such as auth redirects, set a valid `NEXT_PUBLIC_APP_URL` in **both** Production and Preview scopes. Do **not** leave it blank in Preview, or client-built links can become invalid (for example, `undefined/...`). If you want to avoid managing a Preview value, update the app to derive the origin at runtime.

---

### Step 5 — Trigger the First Deployment

1. In the Vercel dashboard, click **Deploy** on your imported project (this does the initial build).
2. Subsequent deployments happen automatically via the GitHub Actions workflow.
3. After the first successful deployment you will have a URL like `https://your-project-name.vercel.app`.

---

### Step 6 — Verify the Deployment

After deployment, smoke-test the following routes:

| Route | Expected result |
|---|---|
| `/` | Marketing landing page renders |
| `/pricing` | Pricing page renders with Stripe tiers |
| `/login` | Login form renders |
| `/dashboard` | Redirects to `/login` when unauthenticated |
| `/admin/dashboard` | Returns 403 / redirects when not admin |
| `POST /api/ai/recommendations` | Returns `{ aiProvider: "openrouter" }` for a premium user when `OPENROUTER_API_KEY` is set |

---

### Step 7 — Confirm Preview Deployments on Pull Requests

Open any pull request targeting `main`. Within a few minutes the `deploy-preview` GitHub Actions job will:

1. Build the app in the Vercel preview environment.
2. Post a comment on the PR with the preview URL, e.g.:

```
## Vercel Preview Deployment

| | |
|---|---|
| 🔍 Preview URL | https://your-project-abc123.vercel.app |
| 📦 Commit | a1b2c3d |
```

---

### Step 8 — (Optional) Add a Custom Domain

1. Purchase a domain from a registrar (Namecheap, Google Domains, Cloudflare Registrar, etc.).
2. In the Vercel dashboard go to your project → **Settings → Domains → Add Domain**.
3. Follow the DNS instructions Vercel provides (typically an `A` record and a `CNAME`).
4. Update `NEXT_PUBLIC_APP_URL` in your Production environment variables to the custom domain.
5. DNS propagation can take up to 48 hours.

---

## Environment Variables in Production

Your `.env.local` file is for local development only and is excluded from git via `.gitignore`. In production, all variables are managed through the hosting platform's dashboard — never commit secrets.

---

## Useful Resources

- [Vercel Deployment Docs](https://vercel.com/docs)
- [Next.js Deployment Guide](https://nextjs.org/docs/app/building-your-application/deploying)
- [Vercel CLI Reference](https://vercel.com/docs/cli)
- [Supabase Vercel Integration](https://supabase.com/docs/guides/getting-started/quickstarts/nextjs)
