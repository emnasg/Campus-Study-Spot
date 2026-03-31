---
description: "Use when building or editing Next.js App Router frontend UI, React components, Storybook stories, or Tailwind styling in app, components, and stories."
applyTo: 'app/**/*.tsx,app/**/*.jsx,components/**/*.tsx,components/**/*.jsx,stories/**' # when provided, instructions will automatically be added to the request context when the pattern matches an attached file
---

# Frontend Instructions

## Scope
- Governs frontend framework usage, component implementation, styling, and Storybook authoring.
- Keep UX behavior and accessibility outcome rules in `ux.instructions.md`.

## Rule priority
- `MUST`: non-negotiable requirement.
- `SHOULD`: strong default; allow exceptions only with a documented reason.
- `MAY`: optional enhancement.
- If rules conflict, prioritize accessibility and correctness, then consistency, then developer ergonomics.

When generating code for any of the following, use the exact Context7 ID
so docs are fetched without ambiguity:

| Library | Context7 ID |
|---|---|
| Next.js | `/vercel/next.js` |
| React | `/facebook/react` |
| Tailwind CSS | `/tailwindlabs/tailwindcss` |
| shadcn/ui | `/shadcn-ui/ui` |
| Framer Motion | `/framer/motion` |
| Storybook | `/storybookjs/storybook` |
| Zod | `/colinhacks/zod` |

## Framework
- Use Next.js App Router with React 19. Never use the Pages Router.
- Use route groups and shared layouts via `layout.tsx`. Refer to `README.md` for project structure conventions.
- Use TypeScript strictly — no `any`.
- Require explicit return types on exported hooks, utilities, and non-trivial components; allow inference for simple local UI wrappers.

## Components
- Default to **Server Components**. Only add `"use client"` when the component needs interactivity, browser APIs, or hooks.
- Client-side auth and session state comes from `AuthProvider.tsx` via React context. Never fetch session data directly in a client component — consume it from context.

## Styling
- Use **Tailwind CSS v4** utility classes only. No inline styles, no CSS modules.
- Design tokens are CSS variables defined inside the `@theme` block in `globals.css` — this is the Tailwind v4 approach. Do not use `tailwind.config.ts` for token definitions.
- Reference tokens via Tailwind utilities where possible. Use `var(--token)` directly only when a utility class isn't available.
- Never hardcode colour, spacing, or radius values — always trace back to a token.
- When adding a new token, define it in `globals.css` under the appropriate `@theme` group before using it.
- Theme switching is handled in `theme-toggle.jsx` — do not implement custom theme logic elsewhere.
- PostCSS config lives in `postcss.config.mjs` — do not modify it without reason.

## Storybook
- All reusable components must have a `.stories.ts` file alongside them.
- Use Storybook 10 with the Next.js+Vite integration. Refer to `main.ts` and `preview.ts` for addon and decorator setup.
- Story files must include: a `Default` story, a props table via `argTypes`, and usage examples in the `parameters.docs` block.
- For core reusable components, include loading, error, and edge-case variants. For app-specific one-off components, include at least one meaningful non-default state.
- Document props with JSDoc comments on the component's TypeScript interface — Storybook will pick these up automatically for the props table.