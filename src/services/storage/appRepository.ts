import {
  ExampleToken,
  SUPPORTED_LANGUAGES,
  VocabularyWord,
  WordExample,
} from '../../domain/types';
import { createInitialReviewState } from '../../domain/wordFactory';
import { createId } from '../../utils/id';

const STORAGE_KEY = 'malhaeboja/v2/words';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function sanitizeText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isSupportedLanguage(value: unknown): value is VocabularyWord['language'] {
  return typeof value === 'string' && SUPPORTED_LANGUAGES.includes(value as never);
}

function parseExamples(value: unknown): WordExample[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) => {
      if (!isRecord(entry)) {
        return null;
      }

      const sentence = sanitizeText(entry.sentence);
      if (!sentence) {
        return null;
      }

      const tokens = parseTokens(entry.tokens, sentence);

      return {
        id: typeof entry.id === 'string' ? entry.id : createId('example'),
        sentence,
        translation: sanitizeText(entry.translation),
        tokens,
      };
    })
    .filter((entry): entry is WordExample => entry !== null);
}

function parseTokens(value: unknown, sentence: string): ExampleToken[] {
  if (!Array.isArray(value)) {
    return buildFallbackTokens(sentence);
  }

  const tokens = value
    .map((entry) => {
      if (!isRecord(entry)) {
        return null;
      }

      const text = sanitizeText(entry.text);
      if (!text) {
        return null;
      }

      return {
        id: typeof entry.id === 'string' ? entry.id : createId('token'),
        text,
        gloss: sanitizeText(entry.gloss),
      };
    })
    .filter((entry): entry is ExampleToken => entry !== null);

  return tokens.length > 0 ? tokens : buildFallbackTokens(sentence);
}

function buildFallbackTokens(sentence: string): ExampleToken[] {
  return sentence
    .split(/\s+/)
    .map((part) => sanitizeText(part))
    .filter((part) => part.length > 0)
    .map((part) => ({
      id: createId('token'),
      text: part,
      gloss: '',
    }));
}

/**
 * 브라우저 저장소에 손상된 값이 남아 있어도 앱이 죽지 않도록
 * 허용 가능한 필드만 선별 복구합니다.
 */
function parseWord(value: unknown): VocabularyWord | null {
  if (!isRecord(value)) {
    return null;
  }

  if (!isSupportedLanguage(value.language) || typeof value.id !== 'string') {
    return null;
  }

  const now = new Date();
  const reviewRecord = isRecord(value.review) ? value.review : {};
  const fallbackReview = createInitialReviewState(now);
  const examples = parseExamples(value.examples);
  const legacyExampleSentence = sanitizeText(value.exampleSentence);
  const legacyExampleTranslation = sanitizeText(value.exampleTranslation);
  const normalizedExamples =
    examples.length > 0
      ? examples
      : legacyExampleSentence
        ? [
            {
              id: createId('example'),
              sentence: legacyExampleSentence,
              translation: legacyExampleTranslation,
              tokens: buildFallbackTokens(legacyExampleSentence),
            },
          ]
        : [];
  const primaryExample = normalizedExamples[0];

  return {
    id: value.id,
    language: value.language,
    term: sanitizeText(value.term),
    translation: sanitizeText(value.translation),
    examples: normalizedExamples,
    exampleSentence: primaryExample?.sentence ?? legacyExampleSentence,
    exampleTranslation: primaryExample?.translation ?? legacyExampleTranslation,
    transliteration: sanitizeText(value.transliteration),
    notes: sanitizeText(value.notes),
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : now.toISOString(),
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : now.toISOString(),
    review: {
      stage:
        typeof reviewRecord.stage === 'number'
          ? Math.max(0, reviewRecord.stage)
          : fallbackReview.stage,
      dueAt:
        typeof reviewRecord.dueAt === 'string'
          ? reviewRecord.dueAt
          : fallbackReview.dueAt,
      lastReviewedAt:
        typeof reviewRecord.lastReviewedAt === 'string'
          ? reviewRecord.lastReviewedAt
          : undefined,
      totalReviews:
        typeof reviewRecord.totalReviews === 'number'
          ? Math.max(0, reviewRecord.totalReviews)
          : fallbackReview.totalReviews,
      totalCorrect:
        typeof reviewRecord.totalCorrect === 'number'
          ? Math.max(0, reviewRecord.totalCorrect)
          : fallbackReview.totalCorrect,
      consecutiveCorrect:
        typeof reviewRecord.consecutiveCorrect === 'number'
          ? Math.max(0, reviewRecord.consecutiveCorrect)
          : fallbackReview.consecutiveCorrect,
    },
  };
}

class AppRepository {
  async loadWords(): Promise<VocabularyWord[]> {
    if (typeof window === 'undefined') {
      return [];
    }

    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return [];
    }

    try {
      const parsed = JSON.parse(raw);

      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed
        .map((entry) => parseWord(entry))
        .filter((entry): entry is VocabularyWord => entry !== null);
    } catch {
      return [];
    }
  }

  async saveWords(words: VocabularyWord[]): Promise<void> {
    if (typeof window === 'undefined') {
      return;
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(words));
  }
}

export const appRepository = new AppRepository();
