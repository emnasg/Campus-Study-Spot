import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Dashboard | Plan And Tickets',
  description: 'Manage your plan status and ticket balance for booking extensions.',
};

export default function PlanAndTicketsPage(): React.ReactElement {
  return (
    <section aria-labelledby="plan-and-tickets-heading">
      <h1 id="plan-and-tickets-heading" className="text-3xl font-bold text-foreground">
        Plan And Tickets
      </h1>
      <p className="mt-2 text-muted-foreground">
        View your current plan, ticket balance, and extension costs before booking changes.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-border bg-background p-6">
          <h2 className="text-lg font-semibold text-foreground">Current Plan</h2>
          <p className="mt-2 text-sm text-muted-foreground">Free plan</p>
        </article>

        <article className="rounded-xl border border-border bg-background p-6">
          <h2 className="text-lg font-semibold text-foreground">Tickets Available</h2>
          <p className="mt-2 text-sm text-muted-foreground">0 tickets</p>
        </article>
      </div>
    </section>
  );
}
