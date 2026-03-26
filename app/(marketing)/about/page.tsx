// =============================================================================
// ABOUT PAGE
// =============================================================================
// Tells visitors about your product, team, and mission.
//
// STUDENT: Replace ALL placeholder content with your actual information:
//   - Mission and vision statements
//   - Team member names, roles, and photos
//   - Your product's origin story
// =============================================================================

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About — Campus Study Spot Finder',
  description:
    'Learn about Campus Study Spot Finder — our mission, team, and story. A trusted campus utility for finding and reserving study spaces.',
};

// STUDENT: Replace with your actual team members
const team = [
  {
    name: 'Allura Langille',
    role: 'Team Leader / FullStack Engineer',
    bio: 'Leads the vision and development of Campus Study Spot Finder, balancing product strategy with hands-on engineering.',
  },
  {
    name: 'Darius Naugler',
    role: 'Product Owner / FullStack Engineer',
    bio: 'Drives product decisions and user experience, ensuring every feature solves real student problems.',
  },
  {
    name: 'Noah Jennex',
    role: 'FullStack Engineer',
    bio: 'Builds the technical foundation and features that keep students connected to the campus study-space system.',
  },
  {
    name: 'Emmanuel Asiegbu',
    role: 'UX/FullStack Engineer',
    bio: 'Shapes how students interact with the platform, ensuring clarity and fairness in every design decision.',
  },
];

export default function AboutPage() {
  return (
    <div className="px-4 py-20 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        {/* --- Mission / Vision --- */}
        <section className="text-center">
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            About Campus Study Spot Finder
          </h1>
          <p className="mt-6 text-lg text-muted-foreground">
            Help students find and secure the right study space quickly, fairly, and confidently.
            We&apos;re building a trusted campus utility that removes booking friction and supports
            real student schedules.
          </p>
        </section>

        {/* --- Story --- */}
        <section className="mt-20">
          <h2 className="text-2xl font-bold text-foreground">Our Story</h2>
          <div className="mt-6 space-y-4 text-muted-foreground">
            <p>
              Campus Study Spot Finder was born from a simple observation: students spend precious
              time and focus navigating unclear booking systems, rigid time slots, and unclear
              availability. We built this tool to solve that friction.
            </p>
            <p>
              We&apos;re not replacing NSCC&apos;s study-space system — we&apos;re improving it. We
              layer on clarity, speed, and fairness. Students now see available spots instantly,
              book with transparent rules, and manage their sessions without guesswork. Admins keep
              full control over spot definitions and extension policies.
            </p>
            <p>
              Our goal is to become the trusted campus utility that removes friction from an
              everyday student need. We focus on boring, reliable, simple — not hype. Every feature
              solves a real problem. Every interaction respects your time.
            </p>
          </div>
        </section>

        {/* --- Team --- */}
        <section className="mt-20">
          <h2 className="text-center text-2xl font-bold text-foreground">Meet the Team</h2>
          <p className="mt-4 text-center text-muted-foreground">
            Four developers building a tool to remove friction from student study-space access. We
            bring different skills and perspectives — all focused on clarity, fairness, and
            reliability.
          </p>

          <div className="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-2">
            {team.map((member) => (
              <div key={member.name} className="rounded-xl border border-border p-6 text-center">
                {/* STUDENT: Replace this placeholder with actual team photos */}
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-muted text-2xl">
                  👤
                </div>
                <h3 className="mt-4 text-lg font-semibold text-foreground">{member.name}</h3>
                <p className="text-sm font-medium text-primary">{member.role}</p>
                <p className="mt-2 text-sm text-muted-foreground">{member.bio}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
