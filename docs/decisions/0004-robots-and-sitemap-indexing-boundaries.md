# ADR 0004: Robots and Sitemap Indexing Boundaries

## Context
The app has a mix of public marketing pages and authenticated/protected areas. Without explicit indexing boundaries, crawlers may attempt to index non-public routes.

## Decision
1. Include only public routes in sitemap output.
2. Disallow crawling of `/dashboard`, `/profile`, `/admin`, and `/api` in robots rules.
3. Keep auth routes (`/login`, `/signup`) crawlable but lower priority via sitemap metadata.

## Consequences
- Public pages remain discoverable while protected routes are clearly excluded.
- SEO signals align with product intent and access control model.
- Crawlers receive stable and explicit route classification.
