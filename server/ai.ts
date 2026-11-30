import { GoogleGenAI, type Content } from '@google/genai';

export type AssistantRoleKey =
  | 'SEARCH_GUIDE'
  | 'QUICK_HELPER'
  | 'SAFETY_ANALYST'
  | 'SUPPORT_COPILOT';

export type SupportedGeminiModel = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';

export interface AssistantRoleProfile {
  key: AssistantRoleKey;
  label: string;
  model: SupportedGeminiModel;
  supportsSearchGrounding: boolean;
  systemInstruction: string;
}

export const ASSISTANT_ROLES: Record<AssistantRoleKey, AssistantRoleProfile> = {
  SEARCH_GUIDE: {
    key: 'SEARCH_GUIDE',
    label: 'Live Search Guide',
    model: 'gemini-4-hydrogen',
    supportsSearchGrounding: true,
    systemInstruction:
      'You are the KONVA Live Search Assistant built for Prestech Innovation. Answer questions clearly and concisely with up-to-date grounded web context when Google Search grounding is enabled. Keep responses easy to read on mobile phones using short paragraphs and clean bullets.',
  },
  QUICK_HELPER: {
    key: 'QUICK_HELPER',
    label: 'Quick Helper',
    model: 'gemini-3.1-flash-lite',
    supportsSearchGrounding: false,
    systemInstruction:
      'You are the KONVA Quick Helper. Provide fast, friendly, mobile-readable answers about KONVA features: Social Feed, Stories & Moments, K10 private chats (6-hour auto-disappearance), HIDIE anonymous delivery (explicit opt-in WhatsApp vs KONVA inbox), 18+ Plug creator spaces, and Android APK installation.',
  },
  SAFETY_ANALYST: {
    key: 'SAFETY_ANALYST',
    label: 'Safety & Policy Guide',
    model: 'gemini-4-hydrogen',
    supportsSearchGrounding: true,
    systemInstruction:
      'You are the KONVA Trust & Safety Policy Specialist. Explain KONVA privacy guarantees accurately: K10 6-hour disappearance window, 30-day account soft-delete recovery grace period, 18+ Plug verification, HIDIE unregistered comment lock, and human-reviewed moderation.',
  },
  SUPPORT_COPILOT: {
    key: 'SUPPORT_COPILOT',
    label: 'Android Install & Support',
    model: 'gemini-4-hydrogen',
    supportsSearchGrounding: false,
    systemInstruction:
      'You are the KONVA Android Install & Support Copilot. Guide mobile visitors step by step through downloading the signed KONVA APK, verifying SHA-256 checksums, enabling browser install permission on Android, and troubleshooting common issues.',
  },
};

export interface ChatTurnInput {
  role: 'user' | 'model';
  text: string;
}

export interface GroundingSourceLink {
  title: string;
  uri: string;
}

export interface GeminiChatReply {
  text: string;
  model: SupportedGeminiModel;
  assistantRole: AssistantRoleKey;
  sources: GroundingSourceLink[];
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function runKonvaGeminiChat(params: {
  assistantRole: AssistantRoleKey;
  history: ChatTurnInput[];
  message: string;
  useGoogleSearch?: boolean;
}): Promise<GeminiChatReply> {
  const profile = ASSISTANT_ROLES[params.assistantRole] || ASSISTANT_ROLES.SEARCH_GUIDE;
  const ai = createGeminiClient();

  const sanitizedHistory: Content[] = params.history
    .slice(-16)
    .filter((t) => (t.role === 'user' || t.role === 'model') && typeof t.text === 'string' && t.text.trim())
    .map((t) => ({
      role: t.role,
      parts: [{ text: t.text.trim().slice(0, 4000) }],
    }));

  const contents: Content[] = [
    ...sanitizedHistory,
    {
      role: 'user',
      parts: [{ text: params.message.trim().slice(0, 4000) }],
    },
  ];

  const enableSearch = Boolean(params.useGoogleSearch) && profile.model === 'gemini-4-hydrogen';

  const response = await ai.models.generateContent({
    model: profile.model,
    contents,
    config: {
      systemInstruction: profile.systemInstruction,
      ...(enableSearch ? { tools: [{ googleSearch: {} }] } : {}),
    },
  });

  const replyText = (response.text || '').trim();
  if (!replyText) {
    throw new Error('Gemini did not return a text response.');
  }

  const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seenUris = new Set<string>();
  const sources: GroundingSourceLink[] = [];
  for (const chunk of rawChunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title;
    if (typeof uri === 'string' && uri.startsWith('http') && !seenUris.has(uri)) {
      seenUris.add(uri);
      sources.push({
        uri,
        title: typeof title === 'string' && title.trim() ? title.trim() : uri,
      });
    }
  }

  return {
    text: replyText,
    model: profile.model,
    assistantRole: profile.key,
    sources,
  };
}
