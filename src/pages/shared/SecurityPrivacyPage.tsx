// Public Security & Privacy page explaining data protection, anonymity, photos, and location rules.

import { Link } from 'react-router-dom';
import { CivicLensLogo } from '../../components/brand/CivicLensLogo';
import { Button, Card } from '../../components/ui/Primitives';

export function SecurityPrivacyContent() {
  const sections = [
    {
      title: 'Minimal Personal Data',
      body: 'CivicLens collects only what is needed to coordinate civic issue resolution: your full name, email address, and preferred city/area. We never ask for CNIC numbers, banking details, or unnecessary private information.',
    },
    {
      title: 'Anonymous Reporting',
      body: 'When you enable anonymous reporting, your name and account details are hidden from public pages, live maps, and community views. Authorized backend records retain ownership solely for case updates and repair verification.',
    },
    {
      title: 'Location Privacy',
      body: 'GPS permission is never requested just to browse CivicLens. It is only requested when you explicitly choose to detect your location during reporting. Public map markers use rounded coordinates (~110 m precision) to avoid exposing sensitive residential addresses.',
    },
    {
      title: 'AI Image Analysis & Photo Safety',
      body: 'Uploaded images (JPEG, PNG, or WebP, max 5 MB) are validated on both client and server. Gemini AI receives only the compressed issue image and detection instructions—never your name, email, or account ID—and is instructed not to identify people or faces.',
    },
    {
      title: 'Account & Role Security',
      body: 'Public registration always creates Citizen accounts only. Officer and Administrator access require verified server-side authorization and database Row Level Security policies. Secret API keys and database service credentials never leave the server.',
    },
  ];

  return (
    <div className="space-y-4">
      {sections.map((s) => (
        <Card key={s.title}>
          <h2 className="text-base font-bold text-[#14243B]">{s.title}</h2>
          <p className="mt-1.5 text-sm text-[#657184] leading-relaxed">{s.body}</p>
        </Card>
      ))}
    </div>
  );
}

export function SecurityPrivacyPage() {
  return (
    <div className="min-h-screen bg-[#F4F6F8]">
      <header className="bg-white border-b border-[#E2E7EE]">
        <div className="max-w-[960px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/"><CivicLensLogo variant="compact" /></Link>
          <Link to="/login"><Button size="sm" variant="secondary">Sign In</Button></Link>
        </div>
      </header>
      <main className="max-w-[960px] mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-[#14243B]">Security & Privacy</h1>
          <p className="mt-2 text-sm text-[#657184]">How CivicLens protects citizens, uploaded photographs, locations, and platform integrity.</p>
        </div>
        <SecurityPrivacyContent />
      </main>
    </div>
  );
}
