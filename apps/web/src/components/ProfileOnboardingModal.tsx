import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Badge, Button } from './ui';

export function ProfileOnboardingModal() {
  const { session, updateProfile, notify } = useAuth();
  const user = session?.user;
  const activeWorkspace = session?.activeWorkspace;

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [country, setCountry] = useState(user?.country ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [companyName, setCompanyName] = useState(user?.companyName ?? activeWorkspace?.organizationName ?? '');
  const [title, setTitle] = useState(user?.title ?? 'Organization Owner');
  const [industry, setIndustry] = useState(user?.industry ?? activeWorkspace?.industryName ?? 'Real Estate');
  const [website, setWebsite] = useState(user?.website ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user || user.onboardingCompleted !== false) {
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || !city.trim() || !country.trim()) {
      setError('Full name, city, and country are required to personalize your LeadPilot workspace.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await updateProfile({
        fullName: fullName.trim(),
        city: city.trim(),
        country: country.trim(),
        phone: phone.trim() || undefined,
        companyName: companyName.trim() || undefined,
        title: title.trim() || undefined,
        industry: industry.trim() || undefined,
        website: website.trim() || undefined,
        onboardingCompleted: true,
      });
      notify(`Welcome, ${updated.fullName}! Your profile is saved across Web and Mobile.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile details.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-xl rounded-3xl border border-[#292929] bg-[#0B0B0B] p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <Badge tone="neutral">FIRST-TIME PROFILE SETUP</Badge>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#A1A1A1]">
            <ShieldCheck className="h-3.5 w-3.5 text-white" /> Synced to PostgreSQL
          </span>
        </div>

        <h2 id="onboarding-title" className="mt-4 text-2xl font-semibold tracking-tight text-white">
          Complete Your LeadPilot Profile
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1A1]">
          Tell us where you operate so your dashboard greeting, AI outreach drafts, and mobile app stay personalized everywhere you sign in.
        </p>

        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-white/40 bg-[#181818] px-3.5 py-2.5 text-xs text-white">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs text-[#A1A1A1] space-y-1 sm:col-span-2">
              <span>Full Name *</span>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                placeholder="e.g., Jordan Vance"
                className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3.5 py-2.5 text-xs text-white placeholder-[#737373]"
              />
            </label>
            <label className="block text-xs text-[#A1A1A1] space-y-1">
              <span>City *</span>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
                placeholder="e.g., Austin"
                className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3.5 py-2.5 text-xs text-white placeholder-[#737373]"
              />
            </label>
            <label className="block text-xs text-[#A1A1A1] space-y-1">
              <span>Country *</span>
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                required
                placeholder="e.g., United States"
                className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3.5 py-2.5 text-xs text-white placeholder-[#737373]"
              />
            </label>
            <label className="block text-xs text-[#A1A1A1] space-y-1">
              <span>Phone Number (Optional)</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 512 555 0199"
                className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3.5 py-2.5 text-xs text-white placeholder-[#737373]"
              />
            </label>
            <label className="block text-xs text-[#A1A1A1] space-y-1">
              <span>Job Title (Optional)</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Managing Broker / Advisor"
                className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3.5 py-2.5 text-xs text-white placeholder-[#737373]"
              />
            </label>
            <label className="block text-xs text-[#A1A1A1] space-y-1">
              <span>Company Name (Optional)</span>
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Vance Residential Group"
                className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3.5 py-2.5 text-xs text-white placeholder-[#737373]"
              />
            </label>
            <label className="block text-xs text-[#A1A1A1] space-y-1">
              <span>Industry (Optional)</span>
              <input
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="Real Estate"
                className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3.5 py-2.5 text-xs text-white placeholder-[#737373]"
              />
            </label>
            <label className="block text-xs text-[#A1A1A1] space-y-1 sm:col-span-2">
              <span>Business Website (Optional)</span>
              <input
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://vancerealty.example"
                className="w-full rounded-xl border border-[#292929] bg-[#111111] px-3.5 py-2.5 text-xs text-white placeholder-[#737373]"
              />
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving Profile...' : 'Save & Continue to Dashboard'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
