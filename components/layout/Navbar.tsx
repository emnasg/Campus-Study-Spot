// =============================================================================
// NAVBAR COMPONENT
// =============================================================================
// The main navigation bar displayed at the top of every page.
//
// STUDENT: Update this component with your app's branding and navigation:
//   - Replace the placeholder logo with your own
//   - Update navigation links to match your routes
//   - Style to match your design system
//   - The mobile menu uses a checkbox hack — no JavaScript required!
//     (You may replace this with a React state-based menu if you prefer)
//
// This is a Client Component because it uses interactive state for the
// mobile menu. See /docs/performance.md for Server vs Client Components.
// =============================================================================

'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import AiRecommendationsPanel from '@/components/recommendations/AiRecommendationsPanel';
import { isAdminUser } from '@/lib/auth/roles';
import { adminDashboardNavItems } from '@/lib/navigation/admin-dashboard';
import { studentDashboardNavItems } from '@/lib/navigation/student-dashboard';
import { Badge } from '@/components/ui/badge';
import { useAuth } from './AuthProvider';

type AdminViewMode = 'admin' | 'student';

const ADMIN_VIEW_MODE_KEY = 'campus-admin-view-mode';
const ADMIN_VIEW_MODE_EVENT = 'admin-view-mode-updated';

const getAdminViewModeSnapshot = (): AdminViewMode => {
  if (typeof window === 'undefined') {
    return 'admin';
  }

  return window.localStorage.getItem(ADMIN_VIEW_MODE_KEY) === 'student' ? 'student' : 'admin';
};

const subscribeAdminViewMode = (onStoreChange: () => void): (() => void) => {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  const handleChange = (): void => {
    onStoreChange();
  };

  window.addEventListener('storage', handleChange);
  window.addEventListener(ADMIN_VIEW_MODE_EVENT, handleChange);

  return () => {
    window.removeEventListener('storage', handleChange);
    window.removeEventListener(ADMIN_VIEW_MODE_EVENT, handleChange);
  };
};

const setAdminViewModeCookie = (mode: AdminViewMode): void => {
  document.cookie = `${ADMIN_VIEW_MODE_KEY}=${mode}; path=/; max-age=2592000; samesite=lax`;
};

const clearAdminViewModeCookie = (): void => {
  document.cookie = `${ADMIN_VIEW_MODE_KEY}=; path=/; max-age=0; samesite=lax`;
};

const marketingNavItems = [
  { label: 'Home', href: '/' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const adminViewMode = useSyncExternalStore<AdminViewMode>(
    subscribeAdminViewMode,
    getAdminViewModeSnapshot,
    () => 'admin'
  );
  const router = useRouter();
  const { user, loading, hasSubscription, subscriptionPlan, ticketBalance, signOut } = useAuth();
  const isAdmin = user ? isAdminUser(user) : false;
  const isStudent = user ? !isAdmin : false;
  const resolvedAdminViewMode: AdminViewMode = isAdmin ? adminViewMode : 'admin';
  const isAdminViewingAsStudent = isAdmin && resolvedAdminViewMode === 'student';
  const isStudentExperience = isStudent || isAdminViewingAsStudent;
  const showUpgradeCta = isStudent && subscriptionPlan === 'free';
  const isPremiumUser = isStudentExperience && subscriptionPlan === 'premium';
  const displayedTicketBalance = Number.isFinite(ticketBalance) ? ticketBalance : 0;
  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === 'string' ? user.user_metadata.avatar_url : null;
  const avatarFallback =
    typeof user?.email === 'string' && user.email.length > 0
      ? user.email.charAt(0).toUpperCase()
      : 'U';

  const desktopLinks = loading
    ? []
    : isAdmin && !isAdminViewingAsStudent
      ? adminDashboardNavItems
      : isStudentExperience
        ? studentDashboardNavItems
        : marketingNavItems;
  const adminPostSpotLink =
    !loading && isAdmin && !isAdminViewingAsStudent
      ? adminDashboardNavItems.find((link) => link.href === '/admin/dashboard/post-spot')
      : undefined;
  const desktopNavLinks = adminPostSpotLink
    ? desktopLinks.filter((link) => link.href !== adminPostSpotLink.href)
    : desktopLinks;
  const logoHref = loading ? '/' : isAdmin && !isAdminViewingAsStudent ? '/admin/dashboard' : '/';

  const handleNavClick = (
    event: React.MouseEvent,
    link: { href: string; requiresSubscription?: boolean }
  ): void => {
    if (link.requiresSubscription && !hasSubscription && !isAdminViewingAsStudent) {
      event.preventDefault();
      router.push('/pricing?reason=subscription-required');
    }
  };

  const handleSignOut = async (): Promise<void> => {
    window.localStorage.removeItem(ADMIN_VIEW_MODE_KEY);
    window.dispatchEvent(new Event(ADMIN_VIEW_MODE_EVENT));
    clearAdminViewModeCookie();
    await signOut();
    setMobileMenuOpen(false);
  };

  const handleAdminViewToggle = (): void => {
    if (!isAdmin) return;

    if (isAdminViewingAsStudent) {
      window.localStorage.setItem(ADMIN_VIEW_MODE_KEY, 'admin');
      window.dispatchEvent(new Event(ADMIN_VIEW_MODE_EVENT));
      setAdminViewModeCookie('admin');
      setMobileMenuOpen(false);
      router.push('/admin/dashboard');
      return;
    }

    window.localStorage.setItem(ADMIN_VIEW_MODE_KEY, 'student');
    window.dispatchEvent(new Event(ADMIN_VIEW_MODE_EVENT));
    setAdminViewModeCookie('student');
    setMobileMenuOpen(false);
    router.push('/dashboard');
  };

  const renderAccountMenu = (align: 'start' | 'end'): React.ReactElement => (
    <div className="inline-flex items-center gap-2">
      {isStudentExperience ? (
        <Link
          href="/profile#subscription-details"
          aria-label={`View ticket balance: ${displayedTicketBalance} tickets`}
          className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <Badge variant="secondary" className="inline-flex items-center gap-1">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              className="h-3.5 w-3.5"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 7.5a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 7.5v9A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-9Z"
              />
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 9.5h8M8 13h8" />
            </svg>
            <span>{displayedTicketBalance}</span>
          </Badge>
        </Link>
      ) : null}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Open account menu"
            className="rounded-full text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <Avatar className="h-8 w-8 bg-muted transition-colors hover:bg-muted/80">
              {avatarUrl ? (
                <AvatarImage src={avatarUrl} alt="Profile avatar" className="object-cover" />
              ) : null}
              <AvatarFallback>{avatarFallback}</AvatarFallback>
            </Avatar>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={align} className="w-64 bg-background text-foreground">
          <DropdownMenuLabel className="truncate px-2 py-1 text-xs text-muted-foreground">
            {user?.email ?? 'Signed in'}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/profile">Profile Settings</Link>
          </DropdownMenuItem>
          {isAdmin && (
            <DropdownMenuItem onSelect={handleAdminViewToggle}>
              {isAdminViewingAsStudent ? 'Go to Admin Dashboard' : 'View as Student'}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => {
              void handleSignOut();
            }}
          >
            Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <>
      <nav className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            {/* --- Logo --- */}
            <Link
              href={logoHref}
              className="relative block h-12 w-16 shrink-0 text-primary"
              aria-label="Campus Study Spot Finder home"
            >
              <svg
                viewBox="0 0 575 227"
                xmlns="http://www.w3.org/2000/svg"
                className="h-full w-full"
                role="img"
                aria-label="Campus Study Spot Finder"
                preserveAspectRatio="xMinYMid meet"
              >
                <g clipPath="url(#csf-logo-clip)">
                  <path
                    d="M44.3233 142.137C47.542 141.881 52.5968 142.197 55.8645 142.476C75.4959 144.148 89.7644 150.203 104.507 163.244C108.678 166.934 116.029 175.065 119.796 177.995L120.057 178.195C123.688 174.74 127.592 170.382 131.241 166.799C144.667 153.617 158.728 145.262 177.707 143.022C192.906 141.364 209.189 142.019 224.061 145.741C227.055 146.49 231.579 147.278 232.288 150.744C233.624 157.281 234.453 163.971 235.333 170.588C237.092 183.312 238.642 196.064 239.984 208.839C240.433 213.283 240.559 217.62 241.09 222.071C235.003 221.604 227.373 220.24 221.324 219.27C195.948 216.289 173.32 215.198 147.986 219.984C143.17 220.934 138.381 222.015 133.625 223.226C131.482 223.792 121.835 226.653 120.402 226.498C113.76 225.787 104.699 222.839 98.0572 221.192C91.9913 219.726 85.8367 218.654 79.6325 217.982C61.3216 216.077 42.856 216.205 24.5733 218.364C16.7445 219.265 7.62697 221.182 0.132812 221.703C0.739855 217.607 0.759927 213.26 1.16387 209.111C1.86984 201.861 6.92233 151.172 9.55781 148.315C13.7799 143.739 37.7649 142.467 44.3233 142.137Z"
                    fill="currentColor"
                  />
                  <path
                    d="M115.516 0.759766C134.425 1.00984 149.372 4.4494 163.564 18.0515C174.816 28.7444 181.268 43.5329 181.452 59.0553C182.165 99.0516 148.174 139.9 121.859 167.154L120 168.815L119.283 168.189C82.9945 136.28 31.5644 66.2711 72.7185 20.1662C84.1518 7.35735 98.7043 1.71888 115.516 0.759766ZM121.831 82.2177C134.452 80.9377 143.69 69.7349 142.544 57.1001C141.397 44.4657 130.293 35.1094 117.648 36.123C109.348 36.7885 102.046 41.8608 98.5254 49.4063C95.0046 56.9518 95.8083 65.807 100.63 72.595C105.452 79.383 113.548 83.0578 121.831 82.2177Z"
                    fill="currentColor"
                  />
                  <path
                    d="M433.939 83.1037C446.033 82.5424 461.1 85.5823 471.39 92.199C472.541 92.9386 473.5 93.6119 474.233 94.7863C474.832 97.169 466.631 110.27 464.827 113.876C457.159 107.462 432.356 100.986 422.62 107.526C418.751 110.124 419.386 116.442 424.333 118.557C440.681 125.546 461.603 125.197 474.39 139.227C479.192 144.493 481.314 152.92 480.463 160.054C477.275 186.75 449.778 192.207 427.572 190.497C410.986 188.22 403.793 184.508 390.754 174.922C393.209 169.771 399.297 161.178 402.561 155.993C414.727 165.708 424.248 169.003 440.221 168.483C443.972 168.361 449.839 167.103 452.418 164.142C453.78 162.549 454.461 160.482 454.307 158.391C453.762 150.973 439.779 148.349 433.878 147.116C416.29 143.44 393.893 137.497 392.495 115.743C392.004 108.088 394.232 100.767 399.539 95.1306C408.873 85.4143 421.227 83.7437 433.939 83.1037Z"
                    fill="currentColor"
                  />
                  <path
                    d="M331.628 83.4231C351.939 82.9157 366.67 85.5724 381.383 100.747C379.599 103.221 376.929 106.181 374.98 108.652C372.643 111.62 370.063 115.141 367.532 117.869C349.841 100.285 314.333 101.095 308.763 129.571C307.061 138.315 308.914 147.377 313.909 154.753C323.348 168.495 344.87 169.86 358.572 162.306C361.98 160.428 365.08 157.969 368.295 155.781L372.422 159.762C376.43 163.473 380.75 167.836 384.54 171.769C373.242 183.641 361.181 189.572 344.803 190.703C312.329 192.946 281.032 172.392 279.517 138.006C278.981 124.49 283.782 111.304 292.881 101.296C302.911 90.4294 316.852 83.999 331.628 83.4231Z"
                    fill="currentColor"
                  />
                  <path
                    d="M493.74 84.4686C512.93 84.1461 532.366 84.5809 551.574 84.4116C559.146 84.345 567.023 84.576 574.561 84.3384C574.331 91.1754 574.591 99.7312 574.558 106.795C563.747 107.079 552.095 106.786 541.215 106.821C535.345 106.84 525.524 107.15 520.045 106.747C520.023 112.103 520.226 122.324 519.557 127.442L566.448 127.487C566.408 130.41 566.445 133.403 566.451 136.333C566.402 141.156 566.439 145.979 566.554 150.801L536.165 150.819C532.227 150.831 523.744 151.087 520.096 150.648C520.326 163.182 520.051 176.002 520.15 188.579C512.004 188.836 501.796 188.782 493.658 188.499C494.073 183.977 493.864 177.117 493.867 172.435L493.852 142.968L493.906 104.041C493.897 98.0013 494.091 90.361 493.74 84.4686Z"
                    fill="currentColor"
                  />
                </g>
                <defs>
                  <clipPath id="csf-logo-clip">
                    <rect width="575" height="227" fill="white" />
                  </clipPath>
                </defs>
              </svg>
            </Link>

            {/* --- Desktop Navigation --- */}
            <div className="hidden items-center gap-5 lg:flex">
              {desktopNavLinks.map((link) => (
                <Link
                  key={`${link.label}-${link.href}`}
                  href={link.href}
                  onClick={(event) => handleNavClick(event, link)}
                  className="rounded-md px-2 py-1 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {link.label}
                </Link>
              ))}
            </div>

            {/* --- Desktop Auth Buttons --- */}
            <div className="hidden items-center gap-2 md:flex lg:gap-3">
              {loading ? null : user ? (
                <>
                  <span className="hidden max-w-44 truncate text-sm font-medium text-muted-foreground xl:inline">
                    Welcome{user.email ? `, ${user.email}` : ''}!
                  </span>
                  {showUpgradeCta && (
                    <button
                      type="button"
                      onClick={() => router.push('/pricing')}
                      className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      Upgrade to Premium
                    </button>
                  )}
                  {adminPostSpotLink && (
                    <Link
                      href={adminPostSpotLink.href}
                      className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      {adminPostSpotLink.label}
                    </Link>
                  )}
                  {renderAccountMenu('end')}
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Log in
                  </Link>
                  <Link
                    href="/signup"
                    className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:brightness-110"
                  >
                    Sign up
                  </Link>
                </>
              )}
            </div>

            {/* --- Mobile Menu Button --- */}
            <button
              type="button"
              className="inline-flex items-center justify-center rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground md:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? (
                // X icon
                <svg
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                // Hamburger icon
                <svg
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
                  />
                </svg>
              )}
            </button>
          </div>

          {/* --- Mobile Menu --- */}
          {mobileMenuOpen && (
            <div className="border-t border-border pb-4 md:hidden">
              <div className="flex flex-col gap-2 pt-4">
                {desktopLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                    onClick={(event) => {
                      handleNavClick(event, link);
                      setMobileMenuOpen(false);
                    }}
                  >
                    {link.label}
                  </Link>
                ))}
                <hr className="my-2 border-border" />
                {loading ? null : user ? (
                  <>
                    <span className="px-3 py-2 text-sm font-medium text-muted-foreground">
                      Welcome{user.email ? `, ${user.email}` : ''}!
                    </span>
                    {showUpgradeCta && (
                      <button
                        type="button"
                        className="mx-3 rounded-lg bg-primary px-4 py-2 text-center text-sm font-medium text-primary-foreground transition-colors hover:brightness-110"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          router.push('/pricing');
                        }}
                      >
                        Upgrade to Premium
                      </button>
                    )}
                    <Link
                      href="/profile"
                      className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Profile Settings
                    </Link>
                    {isAdmin && (
                      <button
                        type="button"
                        className="rounded-md px-3 py-2 text-left text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                        onClick={() => {
                          handleAdminViewToggle();
                        }}
                      >
                        {isAdminViewingAsStudent ? 'Go to Admin Dashboard' : 'View as Student'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="rounded-md px-3 py-2 text-left text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                      onClick={() => {
                        void handleSignOut();
                      }}
                    >
                      Log out
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/login"
                      className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Log in
                    </Link>
                    <Link
                      href="/signup"
                      className="mx-3 rounded-lg bg-primary px-4 py-2 text-center text-sm font-medium text-primary-foreground transition-colors hover:brightness-110"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Sign up
                    </Link>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </nav>
      {user && isStudentExperience && <AiRecommendationsPanel isPremiumUser={isPremiumUser} />}
    </>
  );
}
