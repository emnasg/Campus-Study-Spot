-- Prevent duplicate credits for the same Stripe checkout session.
-- This index enforces one purchase transaction per (student_id, stripe_session note).
create unique index if not exists uq_ticket_transactions_student_note_purchase_stripe
on public.ticket_transactions (student_id, note)
where transaction_type = 'purchase'
  and note like 'stripe_session:%';
