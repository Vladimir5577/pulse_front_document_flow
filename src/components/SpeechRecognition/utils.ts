interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

export interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

export interface SpeechRecognitionResultEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

export interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message?: string;
}

type SpeechAvailabilityStatus = 'available' | 'downloadable' | 'downloading' | 'unavailable';

interface SpeechRecognitionAvailabilityOptions {
  langs: string[];
  processLocally?: boolean;
  quality?: 'command' | 'dictation' | 'conversation';
}

type SpeechRecognitionConstructor = (new () => BrowserSpeechRecognition) & {
  available?: (options: SpeechRecognitionAvailabilityOptions) => Promise<SpeechAvailabilityStatus>;
};

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

export function getSpeechRecognition(): BrowserSpeechRecognition | null {
  if (typeof window === 'undefined') return null;

  const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

// Проверка доступности: SpeechRecognition.available() (Web Speech API).
async function checkCloudSpeechAvailable(lang = 'ru-RU'): Promise<boolean> {
  const Ctor = getSpeechRecognitionConstructor();
  if (!Ctor?.available) return true;

  try {
    const status = await Ctor.available({ langs: [lang], processLocally: false });
    return status === 'available';
  } catch {
    return true;
  }
}

export async function checkSpeechRecognitionAvailable(): Promise<boolean> {
  if (!isSpeechRecognitionSupported()) return false;

  return checkCloudSpeechAvailable();
}

export function getInitialSpeechAvailable(): boolean | null {
  if (typeof window === 'undefined') return false;
  if (!isSpeechRecognitionSupported()) return false;
  return null;
}
