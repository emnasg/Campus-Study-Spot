import type { Metadata } from 'next';
import CheckEmailNotice from './CheckEmailNotice';

export const metadata: Metadata = {
  title: 'Check Your Email — Campus Study Spot Finder',
  description: 'We sent a link to your email address. Click it to continue.',
};

interface CheckEmailPageProps {
  searchParams: Promise<{ type?: string; email?: string }>;
}

export default async function CheckEmailPage({ searchParams }: CheckEmailPageProps) {
  const { type, email } = await searchParams;
  return <CheckEmailNotice type={type ?? 'signup'} email={email} />;
}
