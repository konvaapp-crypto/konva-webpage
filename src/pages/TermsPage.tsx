import { usePageMeta } from '../hooks/usePageMeta.ts';
import { PublicLayout } from '../layouts/PublicLayout.tsx';

export function TermsPage() {
  usePageMeta(
    'Terms and Conditions — KONVA',
    'Review the KONVA Terms and Conditions governed by Prestech Innovation, including community conduct, 18+ Plug eligibility, and APK distribution.'
  );

  return (
    <PublicLayout>
      <article className="py-16 sm:py-24 px-5 sm:px-8">
        <div className="w-full max-w-4xl mx-auto konva-obsidian-glass rounded-3xl p-7 sm:p-12 space-y-10">
          <header className="space-y-3 border-b border-white/10 pb-8">
            <div className="text-xs font-medium tracking-wider uppercase text-[#E6C667]">
              Legal &amp; Compliance
            </div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-white">
              Terms and Conditions
            </h1>
            <p className="text-xs text-zinc-400">
              KONVA — A platform by Prestech Innovation · Contact: konva.app@gmail.com
            </p>
          </header>

          <div className="space-y-8 text-sm text-zinc-300 leading-relaxed">
            <section className="space-y-2.5">
              <h2 className="font-display text-xl font-semibold text-white">
                1. Acceptance of Terms
              </h2>
              <p>
                By downloading, installing, or using KONVA, you agree to comply with these Terms
                and Conditions and applicable community safety standards established by Prestech
                Innovation.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-xl font-semibold text-white">
                2. Plug (18+) Eligibility
              </h2>
              <p>
                Access to Plug creator features, adult creator profiles, and subscriber content is
                strictly restricted to individuals aged 18 years or older. Accounts found
                misrepresenting age eligibility are subject to immediate suspension.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-xl font-semibold text-white">
                3. Acceptable Expression & HIDIE Conduct
              </h2>
              <p>
                Anonymous expression on KONVA and HIDIE must not be used for harassment, spam,
                impersonation, threats, or unlawful solicitation. Reported items undergo AI safety
                triage followed by human moderation review.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-xl font-semibold text-white">
                4. Official Application Distribution
              </h2>
              <p>
                The official Android installation package is distributed solely through Prestech
                Innovation’s verified release pipeline. Do not tamper with, decompile, or
                redistribute modified APK packages.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-xl font-semibold text-white">
                5. Enforcement & Appeals
              </h2>
              <p>
                Prestech Innovation reserves the right to restrict visibility, suspend accounts, or
                preserve safety records where required by policy or law. Users may request review
                through in-app appeals or via{' '}
                <a
                  href="mailto:konva.app@gmail.com"
                  className="text-[#E6C667] hover:text-white underline"
                >
                  konva.app@gmail.com
                </a>
                .
              </p>
            </section>
          </div>
        </div>
      </article>
    </PublicLayout>
  );
}
