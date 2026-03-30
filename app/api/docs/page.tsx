import type { Metadata } from 'next';
import { SwaggerUiPanel } from './SwaggerUiPanel';

export const metadata: Metadata = {
  title: 'API Docs',
  description: 'Interactive OpenAPI contract for the currently implemented API routes.',
};

export default function ApiDocsPage() {
  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(14,165,233,0.12),_transparent_30%),linear-gradient(180deg,_#f8fafc_0%,_#eef2ff_100%)] px-4 py-10 text-slate-950 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <section className="rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-lg shadow-slate-200/60 backdrop-blur sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-700">
            Contract-Driven API Docs
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            OpenAPI spec for the current route handlers
          </h1>
          <p className="mt-4 max-w-3xl text-sm leading-6 text-slate-700 sm:text-base">
            This Swagger UI reflects the currently implemented handlers in the App Router: the
            health check endpoint and the example collection endpoint. Request and response examples
            are aligned to the live handler behavior, including validation and auth error shapes.
          </p>
        </section>

        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/70">
          <SwaggerUiPanel />
        </section>
      </div>
    </main>
  );
}
