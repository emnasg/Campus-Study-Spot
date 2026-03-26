import type { Metadata } from 'next';
import LoginForm from './LoginForm';

export const metadata: Metadata = {
  title: 'Login — Campus Study Spot Finder',
  description:
    'Log in to Campus Study Spot Finder to book standard and premium study spaces, manage bookings, and track extension tickets.',
};

export default function LoginPage() {
  return <LoginForm />;
}
