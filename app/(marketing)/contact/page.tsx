import type { Metadata } from 'next';
import ContactForm from './ContactForm';

export const metadata: Metadata = {
  title: 'Contact — Campus Study Spot Finder',
  description:
    'Contact Campus Study Spot Finder for help with booking rules, premium access, ticket extensions, or account support.',
};

export default function ContactPage() {
  return <ContactForm />;
}
