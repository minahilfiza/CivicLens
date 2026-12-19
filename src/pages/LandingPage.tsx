// Public CivicLens landing page showcasing platform purpose, workflow, portals, and categories.

import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, MapPin, Shield, Users } from 'lucide-react';
import { CivicLensLogo } from '../components/brand/CivicLensLogo';
import { Button, Input } from '../components/ui/Primitives';
import { CATEGORY_LABELS, SEVERITY_LEVELS } from '../lib/constants/civic';
import { CATEGORY_CODES } from '../types/database';

export function LandingPage() {
  const [trackingCode, setTrackingCode] = useState('');
  const navigate = useNavigate();

  const handleTrack = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = trackingCode.trim().toUpperCase();
    if (cleaned) navigate(`/track/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] text-[#14243B]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E2E7EE]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="shrink-0 whitespace-nowrap" aria-label="CivicLens Home">
            <CivicLensLogo variant="compact" />
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#657184]">
            <Link to="/citizen/explore" className="hover:text-[#14243B] transition-colors whitespace-nowrap shrink-0">Explore</Link>
            <Link to="/citizen/map" className="hover:text-[#14243B] transition-colors whitespace-nowrap shrink-0">Live Map</Link>
            <Link to="/track" className="hover:text-[#14243B] transition-colors whitespace-nowrap shrink-0">Track Report</Link>
            <Link to="/privacy" className="hover:text-[#14243B] transition-colors whitespace-nowrap shrink-0">Privacy</Link>
            <Link to="/login" className="hover:text-[#14243B] transition-colors whitespace-nowrap shrink-0">Sign In</Link>
          </nav>

          <div className="shrink-0">
            <Link to="/citizen/report">
              <Button size="sm">Report a Problem</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Split */}
      <section className="bg-white border-b border-[#E2E7EE]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 lg:py-20 grid lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-semibold text-[#F47721]">Public Infrastructure Reporting for Pakistan</p>
            <h1 className="mt-3 text-4xl sm:text-5xl font-extrabold tracking-tight text-[#14243B] leading-[1.08] [text-wrap:balance]">
              See it. Report it. Get it fixed.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#657184] leading-relaxed max-w-xl">
              CivicLens connects citizens, municipal departments, and administrators on one platform—combining photo reporting, AI hazard detection, map location, and verified repairs.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/citizen">
                <Button size="lg">
                  Preview Citizen Portal
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link to="/signup">
                <Button size="lg" variant="secondary">Create Account</Button>
              </Link>
              <Link to="/login">
                <Button size="lg" variant="ghost">Sign In</Button>
              </Link>
            </div>

            <form onSubmit={handleTrack} className="mt-8 pt-6 border-t border-[#E2E7EE] flex flex-col sm:flex-row gap-2.5 max-w-md">
              <Input
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
                placeholder="Track code (e.g. CL-ISB-2026-000123)"
                aria-label="Tracking code"
              />
              <Button type="submit" variant="navy">Track</Button>
            </form>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] overflow-hidden rounded-xl border border-[#E2E7EE] bg-[#14243B]">
              <img
                src="/src/assets/images/hero_pakistan_boulevard_1797613958835.jpg"
                alt="Tree-lined boulevard in Islamabad, Pakistan with Margalla Hills"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#14243B]">From street photo to verified repair</h2>
          <p className="mt-2 text-sm sm:text-base text-[#657184]">
            Every case follows a clear eight-stage lifecycle backed by real database records, before-and-after photos, and citizen confirmation.
          </p>
        </div>

        <div className="mt-10 grid md:grid-cols-2 gap-8 items-stretch">
          <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden flex flex-col">
            <img
              src="/src/assets/images/citizen_reporting_phone_1797613960906.jpg"
              alt="Citizen photographing a civic issue outdoors on a smartphone"
              referrerPolicy="no-referrer"
              className="h-56 w-full object-cover"
            />
            <div className="p-6 flex-1 space-y-2">
              <h3 className="text-lg font-bold text-[#14243B]">01. Capture, Detect, Pin</h3>
              <p className="text-sm text-[#657184] leading-relaxed">
                Upload a photo or use your camera. Gemini AI identifies visible hazards with bounding boxes across 11 categories, while you stay in control to edit category, severity, anonymity, and exact map pin.
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden flex flex-col">
            <img
              src="/src/assets/images/civic_road_inspection_1797613959936.jpg"
              alt="Municipal engineer inspecting a newly repaired city road curb"
              referrerPolicy="no-referrer"
              className="h-56 w-full object-cover"
            />
            <div className="p-6 flex-1 space-y-2">
              <h3 className="text-lg font-bold text-[#14243B]">02. Route, Repair, Verify</h3>
              <p className="text-sm text-[#657184] leading-relaxed">
                Reports route automatically by city, area, and category. Officers record inspections and upload mandatory after-repair photos before citizens verify the fix—or reopen if unresolved.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Three Portals */}
      <section className="bg-white border-y border-[#E2E7EE]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#14243B]">Three connected portals</h2>
          <p className="mt-2 text-sm sm:text-base text-[#657184]">Strict server-side role verification separates citizen, department officer, and administrator access.</p>

          <div className="mt-8 grid md:grid-cols-3 gap-6">
            <div className="border border-[#E2E7EE] rounded-xl p-6 space-y-3">
              <Users className="h-5 w-5 text-[#F47721]" aria-hidden="true" />
              <h3 className="text-lg font-bold text-[#14243B]">Citizen Portal</h3>
              <p className="text-sm text-[#657184]">Report problems with the five-step wizard, support neighbourhood cases, track progress, and verify completed repairs.</p>
              <Link to="/citizen" className="inline-flex items-center gap-1 text-sm font-semibold text-[#F47721] hover:underline">
                Go to Citizen Portal <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="border border-[#E2E7EE] rounded-xl p-6 space-y-3">
              <MapPin className="h-5 w-5 text-[#14243B]" aria-hidden="true" />
              <h3 className="text-lg font-bold text-[#14243B]">Government Officer Portal</h3>
              <p className="text-sm text-[#657184]">Authorized staff manage department-scoped queues, inspections, internal remarks, and after-repair photo evidence.</p>
              <Link to="/officer" className="inline-flex items-center gap-1 text-sm font-semibold text-[#14243B] hover:underline">
                Go to Officer Portal <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="border border-[#E2E7EE] rounded-xl p-6 space-y-3">
              <Shield className="h-5 w-5 text-[#218653]" aria-hidden="true" />
              <h3 className="text-lg font-bold text-[#14243B]">Administrator Portal</h3>
              <p className="text-sm text-[#657184]">Manage accounts, departments, routing rules, categories, moderation, news, analytics, and immutable audit logs.</p>
              <Link to="/admin" className="inline-flex items-center gap-1 text-sm font-semibold text-[#218653] hover:underline">
                Go to Admin Portal <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 11 Categories & Severity Overview */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16 grid lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7">
          <h2 className="text-2xl font-bold text-[#14243B]">Eleven covered civic categories</h2>
          <p className="mt-2 text-sm text-[#657184]">Initial coverage spans Islamabad, Lahore, and Karachi across 16 configurable neighbourhoods.</p>
          <ul className="mt-6 grid sm:grid-cols-2 gap-x-6 gap-y-3">
            {CATEGORY_CODES.map((code) => (
              <li key={code} className="flex items-center gap-2.5 text-sm text-[#14243B] border-b border-[#E2E7EE] pb-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#F47721] shrink-0" aria-hidden="true" />
                <span>{CATEGORY_LABELS[code]}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-5">
          <h2 className="text-2xl font-bold text-[#14243B]">Five-level severity scale</h2>
          <p className="mt-2 text-sm text-[#657184]">Administrators configure minimum severity floors for public-safety categories.</p>
          <div className="mt-6 bg-white border border-[#E2E7EE] rounded-xl divide-y divide-[#E2E7EE]">
            {[1, 2, 3, 4, 5].map((lvl) => (
              <div key={lvl} className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
                <span className="font-semibold tabular-nums" style={{ color: SEVERITY_LEVELS[lvl].color }}>
                  Level {lvl} · {SEVERITY_LEVELS[lvl].name}
                </span>
                <span className="text-xs text-[#657184] text-right">{SEVERITY_LEVELS[lvl].meaning}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#14243B] text-white/80">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <CivicLensLogo variant="white" className="h-7" />
            <p className="text-xs text-white/60">See it. Report it. Get it fixed. Independent civic coordination platform for Pakistan.</p>
          </div>
          <div className="flex flex-wrap gap-5 text-xs">
            <Link to="/track" className="hover:text-white">Track Report</Link>
            <Link to="/citizen/map" className="hover:text-white">Live Map</Link>
            <Link to="/privacy" className="hover:text-white">Security & Privacy</Link>
            <Link to="/login" className="hover:text-white">Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
