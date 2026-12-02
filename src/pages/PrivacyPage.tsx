import { usePageMeta } from '../hooks/usePageMeta.ts';
import { PublicLayout } from '../layouts/PublicLayout.tsx';

export function PrivacyPage() {
  usePageMeta(
    'Privacy Policy — KONVA',
    'Read the KONVA Privacy Policy by Prestech Innovation covering data stewardship, K10 disappearing chats, soft-deletion recovery, and safety disclosures.'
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
              Privacy Policy
            </h1>
            <p className="text-xs text-zinc-400">
              Operated by Prestech Innovation · Contact: konva.app@gmail.com
            </p>
          </header>

          <div className="space-y-8 text-sm text-zinc-300 leading-relaxed">
            <section className="space-y-2.5">
              <h2 className="font-display text-xl font-semibold text-white">
                1. Information We Process
              </h2>
              <p>
                KONVA processes account registration details, user-generated posts, Stories,
                HIDIE interactions, Plug creator verification records, and diagnostic logs strictly
                needed to operate the service safely and reliably.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-xl font-semibold text-white">
                2. K10 Ephemeral Messaging
              </h2>
              <p>
                Private conversations inside K10 follow an automatic 6-hour disappearance rule
                measured from the most recent conversation activity, except where narrow records
                must be preserved under an active legal hold or an authorized safety investigation.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-xl font-semibold text-white">
                3. Account Deactivation & 30-Day Recovery
              </h2>
              <p>
                When you request account deletion, your account enters a 30-day soft-deletion
                recovery period prior to permanent erasure, unless an active legal preservation
                hold prevents deletion.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-xl font-semibold text-white">
                4. HIDIE Delivery & Comment Boundaries
              </h2>
              <p>
                Outbound WhatsApp delivery for HIDIE messages only occurs when explicitly chosen
                by the sender. Unregistered recipients are restricted from viewing KONVA post
                comments.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-xl font-semibold text-white">
                5. Safety Monitoring & Parental Disclosures
              </h2>
              <p>
                Where authorized minor-safety or guardian investigations apply, access is strictly
                limited to Super Admin governance with a documented investigation reason, immutable
                audit records, and applicable user safety-monitoring disclosure.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="font-display text-xl font-semibold text-white">
                6. Public APK Downloads
              </h2>
              <p>
                Downloading the official KONVA Android APK from this website does not require
                registration. We record aggregate download counts and error rates per release to
                maintain release reliability without collecting unnecessary personal information.
              </p>
            </section>
          </div>
        </div>
      </article>
    </PublicLayout>
  );
}
