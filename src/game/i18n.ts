export type GameLanguage = 'pt-BR' | 'en-US';

let currentLanguage: GameLanguage = 'pt-BR';

export function normalizeLanguage(value: unknown): GameLanguage {
  return value === 'en-US' ? 'en-US' : 'pt-BR';
}

export function getLanguage(): GameLanguage {
  return currentLanguage;
}

export function isEnglish(): boolean {
  return currentLanguage === 'en-US';
}

export function setLanguage(lang: GameLanguage): void {
  currentLanguage = normalizeLanguage(lang);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = currentLanguage;
  }
}

export function tx(pt: string, en: string): string {
  return currentLanguage === 'en-US' ? en : pt;
}
