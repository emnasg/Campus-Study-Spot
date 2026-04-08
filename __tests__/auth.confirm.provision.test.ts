import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/auth/confirm/route';

// ── Mock factory helpers ────────────────────────────────────────────────────

const mockVerifyOtp = vi.fn();

// Service client mock — tracks the two provisioning inserts.
const mockServiceFrom = vi.fn();
const mockProfileInsert = vi.fn();
const mockProfileSelect = vi.fn();
const mockProfileLimit = vi.fn();
const mockBalanceInsert = vi.fn();
const mockBalanceSelect = vi.fn();
const mockBalanceLimit = vi.fn();

// ── Module mocks ────────────────────────────────────────────────────────────

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: { verifyOtp: mockVerifyOtp },
  })),
}));

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: vi.fn(() => ({
    from: mockServiceFrom,
  })),
}));

// ── Helpers ─────────────────────────────────────────────────────────────────

function makeRequest(params: Record<string, string>): NextRequest {
  const url = new URL('http://localhost/auth/confirm');
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return new Request(url.toString()) as unknown as NextRequest;
}

const confirmedUser = {
  id: 'user-uuid-1',
  email: 'student@example.com',
  user_metadata: { full_name: 'Ada Student' },
};

// ── Setup ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();

  // Profile insert chain: .from('profiles').insert(...).select().limit(0)
  mockProfileLimit.mockResolvedValue({ error: null });
  mockProfileSelect.mockReturnValue({ limit: mockProfileLimit });
  mockProfileInsert.mockReturnValue({ select: mockProfileSelect });

  // Balance insert chain: .from('student_ticket_balances').insert(...).select().limit(0)
  mockBalanceLimit.mockResolvedValue({ error: null });
  mockBalanceSelect.mockReturnValue({ limit: mockBalanceLimit });
  mockBalanceInsert.mockReturnValue({ select: mockBalanceSelect });

  mockServiceFrom.mockImplementation((table: string) => {
    if (table === 'profiles') return { insert: mockProfileInsert };
    if (table === 'student_ticket_balances') return { insert: mockBalanceInsert };
    return {};
  });
});

// ── Tests ────────────────────────────────────────────────────────────────────

describe('GET /auth/confirm — user provisioning', () => {
  describe('happy path: valid email OTP', () => {
    it('redirects to the `next` param after a successful email verification', async () => {
      mockVerifyOtp.mockResolvedValue({ data: { user: confirmedUser }, error: null });

      const response = await GET(
        makeRequest({
          token_hash: 'valid-hash',
          type: 'email',
          next: '/pricing',
        })
      );

      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toContain('/pricing');
    });

    it('provisions a profiles row with correct payload on first auth', async () => {
      mockVerifyOtp.mockResolvedValue({ data: { user: confirmedUser }, error: null });

      await GET(makeRequest({ token_hash: 'valid-hash', type: 'email' }));

      expect(mockProfileInsert).toHaveBeenCalledWith({
        id: confirmedUser.id,
        email: confirmedUser.email,
        full_name: 'Ada Student',
      });
    });

    it('provisions a student_ticket_balances row with zero balance on first auth', async () => {
      mockVerifyOtp.mockResolvedValue({ data: { user: confirmedUser }, error: null });

      await GET(makeRequest({ token_hash: 'valid-hash', type: 'email' }));

      expect(mockBalanceInsert).toHaveBeenCalledWith({
        student_id: confirmedUser.id,
        tickets_remaining: 0,
      });
    });
  });

  describe('idempotency: duplicate calls are safe', () => {
    it('does not throw when profiles row already exists (23505 conflict)', async () => {
      mockVerifyOtp.mockResolvedValue({ data: { user: confirmedUser }, error: null });
      mockProfileLimit.mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });

      await expect(
        GET(makeRequest({ token_hash: 'valid-hash', type: 'email' }))
      ).resolves.not.toThrow();
    });

    it('does not throw when ticket balance row already exists (23505 conflict)', async () => {
      mockVerifyOtp.mockResolvedValue({ data: { user: confirmedUser }, error: null });
      mockBalanceLimit.mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });

      await expect(
        GET(makeRequest({ token_hash: 'valid-hash', type: 'email' }))
      ).resolves.not.toThrow();
    });

    it('still redirects even when both rows already exist', async () => {
      mockVerifyOtp.mockResolvedValue({ data: { user: confirmedUser }, error: null });
      mockProfileLimit.mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });
      mockBalanceLimit.mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } });

      const response = await GET(makeRequest({ token_hash: 'valid-hash', type: 'email' }));

      expect(response.status).toBe(307);
    });
  });

  describe('failure path: provisioning errors are non-fatal', () => {
    it('logs profile insert failure and still redirects', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      mockVerifyOtp.mockResolvedValue({ data: { user: confirmedUser }, error: null });
      mockProfileLimit.mockResolvedValue({
        error: { code: 'PGRST301', message: 'unexpected error' },
      });

      const response = await GET(makeRequest({ token_hash: 'valid-hash', type: 'email' }));

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('[auth/confirm] profile upsert failed:'),
        expect.anything()
      );
      expect(response.status).toBe(307);
      consoleSpy.mockRestore();
    });

    it('logs ticket balance insert failure and still redirects', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      mockVerifyOtp.mockResolvedValue({ data: { user: confirmedUser }, error: null });
      mockBalanceLimit.mockResolvedValue({
        error: { code: 'PGRST301', message: 'unexpected error' },
      });

      const response = await GET(makeRequest({ token_hash: 'valid-hash', type: 'email' }));

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('[auth/confirm] ticket balance upsert failed:'),
        expect.anything()
      );
      expect(response.status).toBe(307);
      consoleSpy.mockRestore();
    });

    it('logs and redirects when service client throws unexpectedly', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      mockVerifyOtp.mockResolvedValue({ data: { user: confirmedUser }, error: null });
      mockProfileInsert.mockImplementation(() => {
        throw new Error('network failure');
      });

      const response = await GET(makeRequest({ token_hash: 'valid-hash', type: 'email' }));

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('[auth/confirm] provisioning threw unexpectedly:'),
        expect.anything()
      );
      expect(response.status).toBe(307);
      consoleSpy.mockRestore();
    });

    it('skips provisioning and redirects to /login when OTP is invalid', async () => {
      mockVerifyOtp.mockResolvedValue({ data: { user: null }, error: { message: 'OTP expired' } });

      const response = await GET(makeRequest({ token_hash: 'bad-hash', type: 'email' }));

      expect(mockProfileInsert).not.toHaveBeenCalled();
      expect(mockBalanceInsert).not.toHaveBeenCalled();
      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toContain('/login?error=invalid_link');
    });
  });

  describe('recovery flow: password reset tokens', () => {
    it('redirects to /reset-password for type=recovery', async () => {
      mockVerifyOtp.mockResolvedValue({ data: { user: confirmedUser }, error: null });

      const response = await GET(makeRequest({ token_hash: 'valid-hash', type: 'recovery' }));

      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toContain('/reset-password');
    });

    it('provisions rows even for recovery token type', async () => {
      mockVerifyOtp.mockResolvedValue({ data: { user: confirmedUser }, error: null });

      await GET(makeRequest({ token_hash: 'valid-hash', type: 'recovery' }));

      expect(mockProfileInsert).toHaveBeenCalled();
      expect(mockBalanceInsert).toHaveBeenCalled();
    });
  });

  describe('edge cases', () => {
    it('redirects to /login when token_hash is missing', async () => {
      const response = await GET(makeRequest({ type: 'email' }));

      expect(mockVerifyOtp).not.toHaveBeenCalled();
      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toContain('/login?error=invalid_link');
    });

    it('redirects to /login when type is missing', async () => {
      const response = await GET(makeRequest({ token_hash: 'valid-hash' }));

      expect(mockVerifyOtp).not.toHaveBeenCalled();
      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toContain('/login?error=invalid_link');
    });

    it('falls back to /dashboard when next param is absent', async () => {
      mockVerifyOtp.mockResolvedValue({ data: { user: confirmedUser }, error: null });

      const response = await GET(makeRequest({ token_hash: 'valid-hash', type: 'email' }));

      expect(response.headers.get('location')).toContain('/dashboard');
    });

    it('uses empty string for full_name when user_metadata is absent', async () => {
      mockVerifyOtp.mockResolvedValue({
        data: { user: { id: 'user-2', email: 'anon@example.com', user_metadata: {} } },
        error: null,
      });

      await GET(makeRequest({ token_hash: 'valid-hash', type: 'email' }));

      expect(mockProfileInsert).toHaveBeenCalledWith(expect.objectContaining({ full_name: '' }));
    });
  });
});
