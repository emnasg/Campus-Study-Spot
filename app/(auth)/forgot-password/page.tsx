import type { Metadata } from 'next';
import { Suspense } from 'react';
import ForgotPasswordForm from './ForgotPasswordForm';

export const metadata: Metadata = {
  title: 'Forgot Password — Campus Study Spot Finder',
  description:
    'Reset your Campus Study Spot Finder password via a secure, time-limited email link.',
};

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotPasswordForm />
    </Suspense>
  );
}
