# Authentication Implementation Guide

## Overview
Campus Study Spot Finder uses email/password authentication via Supabase. This guide covers the auth flow, form validation, error handling, and session persistence.

## Auth Flow

### Signup
```
1. User visits /signup
2. Fills name, email, password, confirm password
3. Client-side validation triggers on blur
   - Name: required, 2+ chars
   - Email: required, valid format
   - Password: required, 8+ chars
   - Confirm: required, must match
4. Inline errors show below fields if invalid
5. Submit button disabled while errors exist
6. On submit: POST to Supabase Auth API
7. On success: Redirected to /pricing
8. On error: Error message displayed above form
```

### Login
```
1. User visits /login
2. Fills email, password
3. Client-side validation on blur
   - Email: required, valid format
   - Password: required
4. Inline errors below fields
5. Submit button disabled while validating or errors
6. On submit: POST to Supabase Auth API
7. System checks active subscription
   - No subscription → /pricing
   - Has subscription → /dashboard or redirect param
8. Toast notification on success
```

### Logout
```
1. User clicks "Sign out" in Navbar
2. AuthProvider.signOut() called
3. Supabase.auth.signOut() clears session
4. User redirected to /login
5. AuthProvider state cleared
```

## Form Validation

### LoginForm & SignupForm
- **Validation pattern**: Triggered on blur + submit
- **Error display**: Inline below each input (not just toast)
- **Accessibility**: aria-invalid, aria-describedby attributes
- **Submit disabled**: When validation errors exist OR API call in progress

### Validators

#### Email
```typescript
validateEmail = (email: string) => {
  if (!email) return 'Email is required';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Please enter a valid email address';
  return null;
};
```

#### Password (Login)
```typescript
validatePassword = (password: string) => {
  if (!password) return 'Password is required';
  return null;
};
```

#### Password (Signup)
```typescript
validatePassword = (password: string) => {
  if (!password) return 'Password is required';
  if (password.length < 8) return 'Password must be at least 8 characters';
  return null;
};
```

#### Name
```typescript
validateName = (name: string) => {
  if (!name) return 'Full name is required';
  if (name.length < 2) return 'Full name must be at least 2 characters';
  return null;
};
```

#### Password Confirmation
```typescript
validateConfirmPassword = (confirmPassword: string) => {
  if (!confirmPassword) return 'Please confirm your password';
  if (confirmPassword !== formData.password) return 'Passwords do not match';
  return null;
};
```

## Error Handling

### Client-side Errors
- Invalid email format → "Please enter a valid email address"
- Password too short → "Password must be at least 8 characters"
- Passwords don't match → "Passwords do not match"
- Name too short → "Full name must be at least 2 characters"

### Server Errors
- Wrong password → "Invalid email or password. Please try again."
- User not found → "Invalid email or password. Please try again."
- Duplicate email → "Signup failed. Please try again later."
- Network error → "An error occurred... Please try again."

### Error Display
1. **Inline field errors**: Show below input when field is touched and has error
2. **Form error banner**: Shows general form-level errors (above form)
3. **Toast notification**: Shows on success (login successful, account created)
4. **Accessibility**: aria-invalid="true", aria-describedby pointing to error message ID

## Session Persistence

### Session Hydration (Browser)
1. AuthProvider mounts in app layout
2. Calls `supabase.auth.getUser()` to hydrate session
3. Listens to `auth.onAuthStateChange()` for token refresh
4. Stores user state in React context
5. Renders children once loading complete

### Session Duration
- Default Supabase session: 1 hour
- Auto-refresh: Supabase SDK auto-refreshes token before expiry
- No explicit logout needed: Session cleared by Supabase on signOut()

### Protected Routes
- **Proxy/Middleware**: Checks for auth cookie on `/dashboard`, `/profile`, `/admin/dashboard`
- **Layout Guard**: Server component reads user in layout, redirects if unauthenticated
- **Admin Routes**: Additional role check via `isAdminUser()` from `lib/auth/roles.ts`

## Testing

### Test Files
- `__tests__/login-form.toast.test.tsx` — Login toast feedback
- `__tests__/auth-errors.test.tsx` — Field validation + error display

### Manual Testing
```bash
# Signup flow
1. Visit http://localhost:3000/signup
2. Leave email blank, blur field → "Email is required"
3. Type invalid email, blur → "Please enter a valid email address"
4. Type password < 8 chars → "Password must be at least 8 characters"
5. Confirm password mismatch → "Passwords do not match"
6. Fill all fields correctly → Submit enabled
7. Submit → Redirected to /pricing

# Login flow
1. Visit http://localhost:3000/login
2. Submit blank form → validation errors below fields
3. Enter wrong password → "Invalid email or password"
4. Enter correct credentials → Redirected to dashboard
5. Refresh page → Still logged in (session persists)
6. Click Sign out → Logged out, redirected to /login
```

## Architecture

### Files
- `app/(auth)/login/LoginForm.tsx` — Login form with validation
- `app/(auth)/signup/SignupForm.tsx` — Signup form with validation
- `components/layout/AuthProvider.tsx` — Session context + useAuth hook
- `components/layout/Navbar.tsx` — Auth state display + sign out button
- `lib/supabase/client.ts` — Browser Supabase client
- `lib/supabase/server.ts` — Server Supabase client
- `lib/auth/roles.ts` — Role checking utilities
- `proxy.ts` — Route protection (cookies)

### Context
```typescript
interface AuthContextType {
  user: User | null;
  loading: boolean;
  hasSubscription: boolean;
  signOut: () => Promise<void>;
}
```

### Usage
```typescript
import { useAuth } from '@/components/layout/AuthProvider';

export function MyComponent() {
  const { user, loading, signOut } = useAuth();
  
  if (loading) return <Skeleton />;
  if (!user) return <p>Not logged in</p>;
  
  return (
    <div>
      {user.email}
      <button onClick={signOut}>Sign out</button>
    </div>
  );
}
```

## Future Enhancements
- [ ] Email verification flow
- [ ] Password reset / "forgot password"
- [ ] OAuth (Google, GitHub)
- [ ] Two-factor authentication
- [ ] Session timeout warning
- [ ] Email confirmation on signup
