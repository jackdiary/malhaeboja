import {
  ExampleTokenDraft,
  SupportedLanguage,
  WordDraft,
  WordExampleDraft,
  WordSeed,
} from '../../domain/types';
import { ValidationError, assertValidWordSeed } from '../../utils/validation';
import { EnrichmentError, EnrichmentFailureReason } from './enrichmentError';

interface EnrichmentGateway {
  enrich(seed: WordSeed): Promise<WordDraft>;
}

interface EnrichmentResponseBody {
  translation?: string;
  examples?: Array<{
    sentence?: string;
    translation?: string;
    tokens?: Array<{
      text?: string;
      gloss?: string;
    }>;
  }>;
  exampleSentence?: string;
  exampleTranslation?: string;
  transliteration?: string;
  notes?: string;
  error?: string;
  code?: string;
}

function sanitizeField(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function sanitizeTokens(value: unknown): ExampleTokenDraft[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) => ({
      text:
        typeof entry === 'object' && entry !== null
          ? sanitizeField(entry.text)
          : '',
      gloss:
        typeof entry === 'object' && entry !== null
          ? sanitizeField(entry.gloss)
          : '',
    }))
    .filter((entry) => entry.text.length > 0);
}

function sanitizeExamples(value: unknown): WordExampleDraft[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) => ({
      sentence:
        typeof entry === 'object' && entry !== null
          ? sanitizeField(entry.sentence)
          : '',
      translation:
        typeof entry === 'object' && entry !== null
          ? sanitizeField(entry.translation)
          : '',
      tokens:
        typeof entry === 'object' && entry !== null
          ? sanitizeTokens(entry.tokens)
          : [],
    }))
    .filter((entry) => entry.sentence.length > 0);
}

function buildDraft(seed: WordSeed, payload: EnrichmentResponseBody): WordDraft {
  const examples = sanitizeExamples(payload.examples);
  const fallbackExampleSentence = sanitizeField(payload.exampleSentence);
  const fallbackExampleTranslation = sanitizeField(payload.exampleTranslation);

  return {
    language: seed.language,
    term: seed.term.trim(),
    translation: sanitizeField(payload.translation),
    examples:
      examples.length > 0
        ? examples
        : fallbackExampleSentence
          ? [
              {
                sentence: fallbackExampleSentence,
                translation: fallbackExampleTranslation,
                tokens: [],
              },
            ]
          : [],
    exampleSentence: examples[0]?.sentence ?? fallbackExampleSentence,
    exampleTranslation: examples[0]?.translation ?? fallbackExampleTranslation,
    transliteration: sanitizeField(payload.transliteration),
    notes: sanitizeField(payload.notes),
  };
}

function isMeaningfulDraft(draft: WordDraft): boolean {
  return Boolean(draft.translation);
}

function resolveFailureReason(code: string | undefined): EnrichmentFailureReason {
  if (
    code === 'quota_exceeded' ||
    code === 'rate_limited' ||
    code === 'service_unavailable'
  ) {
    return code;
  }

  return 'unknown';
}

/**
 * 단어 한 개만 받아 서버 함수가 Gemini로 보강한 필드를 반환하는 게이트웨이입니다.
 * 브라우저에서는 서버 함수만 호출하므로 API 키가 클라이언트 번들에 노출되지 않습니다.
 */
class HttpWordEnrichmentGateway implements EnrichmentGateway {
  async enrich(seed: WordSeed): Promise<WordDraft> {
    assertValidWordSeed(seed);

    const response = await fetch('/api/enrich-word', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(seed),
    });

    let payload: EnrichmentResponseBody | null = null;

    try {
      payload = (await response.json()) as EnrichmentResponseBody;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const issue =
        payload?.error ||
        '단어 정보를 자동 생성하지 못했습니다. 잠시 후 다시 시도해 주세요.';

      throw new EnrichmentError([issue], resolveFailureReason(payload?.code));
    }

    const draft = buildDraft(seed, payload ?? {});

    if (!isMeaningfulDraft(draft)) {
      throw new ValidationError([
        'Gemini가 단어 정보를 충분히 만들지 못했습니다. 다시 시도해 주세요.',
      ]);
    }

    return draft;
  }
}

export const wordEnrichmentGateway: EnrichmentGateway =
  new HttpWordEnrichmentGateway();

export function buildSavedNotice(
  draft: WordDraft,
  language: SupportedLanguage,
): string {
  const languageLabel = language === 'french' ? '프랑스어' : '아랍어';
  return `${languageLabel} 단어 "${draft.term}"를 저장했습니다. 뜻은 "${draft.translation}"로 등록됐어요.`;
}
