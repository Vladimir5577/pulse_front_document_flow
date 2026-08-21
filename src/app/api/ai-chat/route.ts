import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent';
const BACKEND_URL = (process.env.NEXT_PUBLIC_BACKEND_URL?.trim() || 'http://localhost:8081').replace(
  /\/+$/,
  '',
);
const MAX_MESSAGES = 20;
const MAX_TEXT = 8000;

type ChatRole = 'user' | 'assistant';

type GeminiResponse = {
  error?: { message?: string };
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
};

function asMessages(body: unknown): { role: ChatRole; text: string }[] | null {
  if (!body || typeof body !== 'object' || !('messages' in body)) return null;
  const raw = (body as { messages: unknown }).messages;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_MESSAGES) return null;

  const messages: { role: ChatRole; text: string }[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const role = (item as { role?: unknown }).role;
    const text = (item as { text?: unknown }).text;
    if ((role !== 'user' && role !== 'assistant') || typeof text !== 'string') return null;
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > MAX_TEXT) return null;
    messages.push({ role, text: trimmed });
  }

  if (messages[messages.length - 1]?.role !== 'user') return null;
  return messages;
}

function extractReply(data: GeminiResponse): string {
  if (data.error?.message) {
    throw new Error(data.error.message);
  }
  const text =
    data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
      .trim() ?? '';
  if (!text) {
    throw new Error('Пустой ответ модели');
  }
  return text;
}

async function isLoggedIn(authorization: string): Promise<boolean> {
  const response = await fetch(`${BACKEND_URL}/spa/api/me`, {
    headers: { Authorization: authorization },
    cache: 'no-store',
  });
  return response.ok;
}

export async function POST(request: NextRequest) {
  const authorization = request.headers.get('authorization') ?? '';
  if (!authorization.startsWith('Bearer ') || authorization.length < 16) {
    return NextResponse.json({ error: 'access_denied' }, { status: 401 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ error: 'ИИ-агент не настроен' }, { status: 503 });
  }

  try {
    if (!(await isLoggedIn(authorization))) {
      return NextResponse.json({ error: 'access_denied' }, { status: 401 });
    }

    const messages = asMessages(await request.json());
    if (!messages) {
      return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 });
    }

    const response = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: messages.map((message) => ({
          role: message.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: message.text }],
        })),
      }),
    });

    const data = (await response.json()) as GeminiResponse;
    if (!response.ok) {
      const detail = data.error?.message?.trim();
      return NextResponse.json(
        { error: detail || 'Не удалось получить ответ' },
        { status: response.status >= 400 && response.status < 500 ? response.status : 502 },
      );
    }

    return NextResponse.json({ text: extractReply(data) });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Не удалось получить ответ';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
