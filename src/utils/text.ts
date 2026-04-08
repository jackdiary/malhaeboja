import { SupportedLanguage } from '../domain/types';

function collapseSpaces(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function stripFrenchDiacritics(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function stripArabicMarks(value: string): string {
  return value.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');
}

export function normalizeAnswer(
  language: SupportedLanguage,
  value: string,
): string {
  const collapsed = collapseSpaces(value);

  if (language === 'french') {
    return stripFrenchDiacritics(collapsed.toLocaleLowerCase());
  }

  return stripArabicMarks(collapsed);
}

export function normalizeGenericText(value: string): string {
  return collapseSpaces(value).toLocaleLowerCase();
}

export function isCorrectAnswer(
  language: SupportedLanguage,
  actual: string,
  expected: string,
  expectsKoreanMeaning: boolean,
): boolean {
  if (expectsKoreanMeaning) {
    return normalizeGenericText(actual) === normalizeGenericText(expected);
  }

  return normalizeAnswer(language, actual) === normalizeAnswer(language, expected);
}

export function buildClozeSentence(
  sentence: string,
  term: string,
): { success: boolean; text: string } {
  if (!sentence || !term) {
    return { success: false, text: sentence };
  }

  const lowerSentence = sentence.toLocaleLowerCase();
  const lowerTerm = term.toLocaleLowerCase();
  const index = lowerSentence.indexOf(lowerTerm);

  if (index === -1) {
    return { success: false, text: sentence };
  }

  return {
    success: true,
    text: `${sentence.slice(0, index)}_____ ${sentence.slice(index + term.length)}`.trim(),
  };
}
