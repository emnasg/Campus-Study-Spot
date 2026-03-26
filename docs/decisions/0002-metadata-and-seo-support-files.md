# ADR 0002: Per-Page Metadata and SEO Support Files

## Context
The project includes public and protected routes, but metadata consistency and crawler support were incomplete. This created SEO inconsistency and risk of duplicate/placeholder page metadata.

## Decision
1. Ensure every user-facing page route has unique metadata title and description.
2. Use server-page wrappers for auth/contact routes that require client interactivity so metadata can still be exported.
3. Add `app/sitemap.ts` for dynamic sitemap generation.
4. Add `app/robots.ts` to allow public pages and disallow protected/app-internal paths.

## Consequences
- Metadata is now route-specific and avoids generic placeholder duplication.
- Search engines receive explicit crawl guidance and sitemap discovery.
- Public discoverability improves while protected routes remain non-indexable.
