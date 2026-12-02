import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, Send, ShieldCheck } from 'lucide-react';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import { PublicLayout } from '../layouts/PublicLayout.tsx';

export function ContactPage() {
  usePageMeta(
    'Contact KONVA — Prestech Innovation',
    'Contact KONVA support, safety compliance, or Prestech Innovation inquiries.'
  );

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('BUG_REPORT');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketConfirmation, setTicketConfirmation] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setTicketConfirmation(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, category, subject, message }),
      });
      const json = (await res.json()) as { ticketNumber?: string; message?: string; error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Unable to submit message.');
      }
      setTicketConfirmation(
        `${json.message || 'Inquiry received.'} Reference: ${json.ticketNumber}`
      );
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <section className="py-16 sm:py-24 px-5 sm:px-8">
        <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-6">
            <div className="text-xs font-medium tracking-wider uppercase text-[#E6C667]">
              Contact &amp; Support
            </div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-white">
              Get in touch with KONVA.
            </h1>
            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
              Send general questions, account recovery requests, safety reports, or creator
              inquiries directly to the Prestech Innovation support team.
            </p>

            <div className="konva-obsidian-glass rounded-3xl p-6 space-y-4 text-xs sm:text-sm">
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#E6C667] shrink-0 mt-1" />
                <div>
                  <div className="font-semibold text-white">Official Email</div>
                  <a
                    href="mailto:konva.app@gmail.com"
                    className="text-[#E6C667] hover:text-white transition-colors"
                  >
                    konva.app@gmail.com
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-[#E6C667] shrink-0 mt-1" />
                <div>
                  <div className="font-semibold text-white">Operator</div>
                  <div className="text-zinc-300">Prestech Innovation</div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 konva-obsidian-glass-gold rounded-3xl p-7 sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-white">Send a Message</h2>

              {ticketConfirmation && (
                <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-100 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{ticketConfirmation}</span>
                </div>
              )}

              {error && (
                <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name or handle"
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-black/55 border border-white/15 text-base sm:text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-black/55 border border-white/15 text-base sm:text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Topic</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-black/75 border border-white/15 text-base sm:text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  >
                    <option value="BUG_REPORT">General Support / Technical Issue</option>
                    <option value="ACCOUNT_RECOVERY">Account Recovery</option>
                    <option value="HIDIE_DELIVERY">HIDIE Question</option>
                    <option value="PLUG_PAYOUT">Plug Creator Support</option>
                    <option value="SAFETY_DISCLOSURE">Trust, Safety or Content Report</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Subject</label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Brief summary"
                    className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl bg-black/55 border border-white/15 text-base sm:text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Message</label>
                <textarea
                  rows={5}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can we help?"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/55 border border-white/15 text-base sm:text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl text-sm sm:text-xs font-semibold konva-gold-btn inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Sending...' : 'Submit Inquiry'}</span>
              </button>
            </form>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
