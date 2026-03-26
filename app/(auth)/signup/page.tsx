import type { Metadata } from 'next';
import SignupForm from './SignupForm';

export const metadata: Metadata = {
  title: 'Sign Up — Campus Study Spot Finder',
  description:
    'Create your Campus Study Spot Finder account to browse, book, and manage study spaces with free and premium options.',
};

export default function SignupPage() {
  return <SignupForm />;
}
