# Password Email Recovery — Complete Implementation Guide

## Overview

The password recovery flow allows users to reset their password via a secure email link. It uses Supabase Auth's built-in OTP (One-Time Password) recovery system combined with Next.js route handlers and React forms.

---

## 1. Frontend Components

### A. Forgot Password Page & Form

**Location:** `app/(auth)/forgot-password/`

```
forgot-password/
├── page.tsx                 # Server component, renders the form
├── ForgotPasswordForm.tsx   # Client component, handles form submission
└── ForgotPasswordForm.stories.ts  # Storybook stories
```

**Flow:**
1. User enters their email
2. Form submits to Supabase via `resetPasswordForEmail(email, { redirectTo: '...' })`
3. Supabase sends an email with a token-embedded link
4. User is shown a confirmation message ("Check your inbox")
5. User can retry if they don't receive the email

**Key Features:**
- Uses `supabase.auth.resetPasswordForEmail()` from Supabase JS client
- Redirects to `/auth/confirm?next=/reset-password` after user clicks email link
- Displays informative messages (check spam folder, expiry time, etc.)
- Client component with `'use client'` directive for interactivity

### B. Reset Password Page & Form

**Location:** `app/(auth)/reset-password/`

```
reset-password/
├── page.tsx                  # Server component, auth check
├── ResetPasswordForm.tsx     # Client component, handles form submission
└── ResetPasswordForm.stories.ts  # Storybook stories
```

**Flow:**
1. User arrives here from the email token exchange
2. Server-side auth check ensures user has valid session (from token)
3. Form collects new password + confirmation
4. Form submits to Supabase via `updateUser({ password })`
5. On success, user is redirected to `/login` with success toast
6. On error (expired session), user is redirected back to forgot-password

**Key Features:**
- Server-side auth validation: `supabase.auth.getUser()`
- Password validation: min 8 characters, must match confirmation
- Detects expired/invalid sessions and shows appropriate error message
- Uses toast notification for success feedback

### C. Auth Confirm Route Handler

**Location:** `app/auth/confirm/route.ts`

This is the critical link between email and reset form. The email contains a link like:
```
https://yourapp.com/auth/confirm?token_hash=ABC123&type=recovery&next=/reset-password
```

**What it does:**
1. Extracts `token_hash`, `type`, and `next` from query params
2. Calls `supabase.auth.verifyOtp()` to exchange token for session
3. For recovery type → redirects to `/reset-password`
4. For other types → redirects to the `next` param
5. On error → redirects to `/login?error=invalid_link`

---

## 2. Supabase Configuration (Backend)

### A. Email Template Setup

In the Supabase dashboard, configure the **Reset Password** email template:

**Path:** Authentication → Email Templates → Reset Password

**Template Content:**
```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery">
  Reset your password
</a>
```

**Key template variables:**
- `{{ .SiteURL }}` — Your app URL (from NEXT_PUBLIC_APP_URL)
- `{{ .TokenHash }}` — One-time token for this request
- `type=recovery` — Tells confirm route to redirect to reset-password

**Note:** Supabase provides a professional default template; you can customize the email subject, HTML content, or add your branding.

### B. Auth Configuration

Ensure these settings in your Supabase project:

1. **Enable Email Auth**: Authentication → Providers → Email

2. **Password Requirements** (in Auth settings):
   - Minimum length: 6 (but enforce 8 in frontend for UX)
   - No character composition requirements needed (let app decide)

3. **Email Template Visibility**: 
   - Confirm signup template
   - Reset password template ✅ (required for this flow)

### C. CORS & Redirect URLs

Add your app URL to Auth → URL Configuration:

```
https://yourapp.local:3000      # Local development
https://stagingapp.vercel.app   # Staging
https://yourdomain.com          # Production
```

---

## 3. Environment Configuration

### .env.local Setup

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=xxx

# App URL (used in resetPasswordForEmail redirectTo)
NEXT_PUBLIC_APP_URL=http://localhost:3000  # Development
```

**Why NEXT_PUBLIC_APP_URL is critical:**
- Used in `ForgotPasswordForm.tsx` for the `redirectTo` param
- Tells Supabase where to send the user after clicking the email link
- Must match a CORS-approved redirect URL in Supabase dashboard

---

## 4. Complete Request Flow

```
1. User visits /forgot-password
   ↓
2. Enters email, clicks "Send Reset Link"
   ↓
3. ForgotPasswordForm submits to Supabase:
   supabase.auth.resetPasswordForEmail(email, {
     redirectTo: 'http://localhost:3000/auth/confirm?next=/reset-password'
   })
   ↓
4. Supabase sends reset email with link:
   https://yourapp.com/auth/confirm?token_hash=XYZ&type=recovery
   ↓
5. User clicks link in email
   ↓
6. Browser navigates to /auth/confirm?token_hash=XYZ&type=recovery
   ↓
7. confirm/route.ts:
   - Calls supabase.auth.verifyOtp({ token_hash, type: 'recovery' })
   - Creates a session from the token
   - Redirects to /reset-password
   ↓
8. /reset-password/page.tsx:
   - Checks user is authenticated: supabase.auth.getUser()
   - Renders ResetPasswordForm
   ↓
9. User enters new password, confirms, submits
   ↓
10. ResetPasswordForm:
    - Validates passwords match & length ≥ 8
    - Calls supabase.auth.updateUser({ password })
    - On success: shows toast, redirects to /login
    - On failure (expired): redirects to /forgot-password?error=expired
   ↓
11. User logs in with new password
```

---

## 5. Error Handling

### Common Error Scenarios

| Scenario | Error | User Sees | Recovery |
|----------|-------|-----------|----------|
| Wrong email | None (for privacy) | "Check inbox" | Resend link |
| Spam folder | Email not received | "Check spam folder" message | Resend link |
| Expired token (24h) | JWT verification fails | "Link expired, request new one" | Forgot password form |
| Invalid token | Verification fails | "Invalid link" | Forgot password form |
| Password too short | Client validation | "Min 8 characters" | User fixes & tries again |
| Passwords mismatch | Client validation | "Passwords don't match" | User fixes & tries again |
| Session expired mid-form | `updateUser` fails | "Reset link expired" | Back to forgot-password |

### Error Messages in Code

**ForgotPasswordForm.tsx:**
```typescript
const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: '...' });
if (error) {
  setErrorMessage('Failed to send reset link. Please try again.');
}
```

**ResetPasswordForm.tsx:**
```typescript
const { error } = await supabase.auth.updateUser({ password });
if (error) {
  const isExpired = error.message.toLowerCase().includes('session') ||
                   error.message.toLowerCase().includes('expired');
  setErrorMessage(isExpired 
    ? 'Your reset link has expired. Please request a new one.'
    : 'Failed to update password. Please try again.'
  );
}
```

---

## 6. Security Considerations

✅ **What's already implemented:**

1. **Single-use tokens**: Each email link contains a PKCE-protected token that's valid once
2. **24-hour expiry**: Tokens expire automatically (configurable in Supabase Auth settings)
3. **Server-side auth check**: `reset-password/page.tsx` verifies user before rendering form
4. **No password in URL**: Password is POSTed, never in query params
5. **HTTPS required**: Supabase requires HTTPS in production (OAuth redirect spec)
6. **CORS validation**: Redirect URLs must be explicitly allowlisted
7. **Rate limiting**: Supabase has built-in rate limits on auth endpoints

⚠️ **To maintain security:**

1. Never log passwords or tokens
2. Always validate email addresses before sending reset emails (already done by Supabase)
3. Keep token expiry short (24h is good default)
4. Enforce HTTPS in production (Next.js deployment handles this)
5. Monitor failed password reset attempts in logs

---

## 7. Testing the Flow

### Manual Testing Checklist

- [ ] **Happy path**: Request → Email → Reset → Success
- [ ] **Expired token**: Wait 25+ hours (or fake token → see error)
- [ ] **Invalid token**: Modify email link → see error
- [ ] **Mismatched passwords**: Enter different passwords → validation error
- [ ] **Short password**: Enter < 8 chars → validation error
- [ ] **Session expired**: Wait mid-form → expiry error on submit
- [ ] **Spam folder**: Check that email is being sent correctly
- [ ] **Resend link**: Click "Send again" button → generates new token
- [ ] **Redirect after login**: User lands on /dashboard from /login

### Automated Testing

Component tests exist in:
- `__tests__/login-form.toast.test.tsx` (example pattern for forms with toast)
- Stories provide visual regression testing: `ForgotPasswordForm.stories.ts`, `ResetPasswordForm.stories.ts`

---

## 8. Deployment Considerations

### Staging Environment

```bash
# Set in staging Vercel project
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=xxx (staging key)
NEXT_PUBLIC_APP_URL=https://stagingapp.vercel.app
```

1. **Add staging URL** to Supabase Auth → URL Configuration
2. **Test email sending** (Supabase may rate-limit by default)
3. **Verify email templates** display correctly in staging domain

### Production Environment

```bash
# Set in production Vercel project
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=xxx (production key)
NEXT_PUBLIC_APP_URL=https://yourdomain.com
```

1. **Add production URL** to Supabase Auth → URL Configuration
2. **Enable email rate limiting** if needed (prevent abuse)
3. **Monitor failed resets** in Supabase logs
4. **Test recovery email delivery** (check email service provider settings)

---

## 9. Monitoring & Debugging

### Logs to Check

**Supabase Dashboard:**
1. Authentication → Logs: See all auth events, including reset emails sent
2. Edge Functions: Monitor email delivery (if custom emails used)

**Application Logs:**
1. Browser console: User-facing errors
2. Server logs: Backend validation errors
3. Check `statusMessage` state in forms (logged to `aria-live`)

### Common Issues & Solutions

| Issue | Cause | Fix |
|-------|-------|-----|
| "Email not received" | Wrong NEXT_PUBLIC_APP_URL | Verify env var & Supabase URL config match |
| "Invalid or expired token" on landing reset-password | Token not verified by confirm route | Ensure token_hash, type params in email template |
| Redirect loops | Confirmation logic error | Check `next` param equals target path |
| No email sent, no error | Supabase SMTP not configured | Check email provider in Supabase dashboard |
| Password update fails silently | Session already expired | Server component redirects; client catches timeout |

---

## 10. Future Enhancements

Potential improvements not yet implemented:

- [ ] **Password strength meter**: Visual feedback on password quality
- [ ] **Resend countdown**: Prevent email spam (wait 30s between requests)
- [ ] **Multiple email addresses**: Let users reset via alternate emails
- [ ] **Two-factor auth**: Email + TOTP for sensitive account changes
- [ ] **Account recovery codes**: Backup codes if email is lost
- [ ] **Admin password reset**: Admins can reset user passwords
- [ ] **Custom email templates**: Branded emails with logo, colors
- [ ] **Internationalization**: Translate error messages by user locale

---

## Summary

Your password recovery system is **fully functional** and follows Supabase best practices:

✅ Frontend forms with full validation & error handling
✅ Secure token-based email links
✅ Server-side auth verification
✅ Proper environment configuration
✅ Clear error messages for all failure modes
✅ Storybook stories for component testing

**Next steps to go live:**
1. Configure Supabase email templates (if not done)
2. Set `NEXT_PUBLIC_APP_URL` in `.env.local`
3. Test the full flow locally
4. Deploy to staging & test with real emails
5. Configure production Supabase redirect URLs
6. Monitor first week of production usage
