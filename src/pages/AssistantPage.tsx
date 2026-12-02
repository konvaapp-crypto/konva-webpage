import { KonvaAiAssistant } from '../components/KonvaAiAssistant.tsx';
import { usePageMeta } from '../hooks/usePageMeta.ts';
import { PublicLayout } from '../layouts/PublicLayout.tsx';

export function AssistantPage() {
  usePageMeta(
    'KONVA AI Assistant & Search — Prestech Innovation',
    'Ask the KONVA Assistant about Android APK installation, HIDIE anonymous messaging, K10 disappearing chats, and live web answers.'
  );

  return (
    <PublicLayout>
      <section className="py-8 sm:py-14 px-4 sm:px-8">
        <div className="w-full max-w-4xl mx-auto space-y-6">
          <div className="space-y-2 text-center sm:text-left">
            <div className="text-xs font-medium tracking-wider uppercase text-[#E6C667]">
              KONVA Help &amp; Intelligence
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white">
              KONVA Assistant
            </h1>
            <p className="text-xs sm:text-sm text-zinc-300 max-w-2xl">
              Get instant help downloading KONVA on Android, explore safety rules, or search live
              information with Google Search grounding.
            </p>
          </div>

          <KonvaAiAssistant />
        </div>
      </section>
    </PublicLayout>
  );
}
