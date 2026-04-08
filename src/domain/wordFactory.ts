import {
  ExampleTokenDraft,
  ReviewState,
  VocabularyWord,
  WordDraft,
  WordExample,
  WordExampleDraft,
} from './types';
import { buildFallbackExampleTokens } from '../utils/exampleTokens';
import { createId } from '../utils/id';

export function createInitialReviewState(now: Date = new Date()): ReviewState {
  return {
    stage: 0,
    dueAt: now.toISOString(),
    totalReviews: 0,
    totalCorrect: 0,
    consecutiveCorrect: 0,
  };
}

function sanitizeExampleDraft(example: WordExampleDraft): WordExampleDraft {
  return {
    sentence: example.sentence.trim(),
    translation: example.translation.trim(),
    tokens: example.tokens
      .map((token) => sanitizeTokenDraft(token))
      .filter((token) => token.text.length > 0),
  };
}

function sanitizeTokenDraft(token: ExampleTokenDraft): ExampleTokenDraft {
  return {
    text: token.text.trim(),
    gloss: token.gloss.trim(),
  };
}

/**
 * 예전 단일 예문 구조와 새 예문 배열 구조를 모두 받아
 * 현재 앱에서 사용하는 예문 배열 형태로 정규화합니다.
 */
function normalizeExamples(draft: WordDraft): WordExample[] {
  const examplesFromArray = draft.examples
    .map((example) => sanitizeExampleDraft(example))
    .filter((example) => example.sentence.length > 0)
    .map((example) => ({
      id: createId('example'),
      sentence: example.sentence,
      translation: example.translation,
      tokens:
        example.tokens.length > 0
          ? example.tokens.map((token) => ({
              id: createId('token'),
              text: token.text,
              gloss: token.gloss,
            }))
          : buildFallbackExampleTokens(example.sentence),
    }));

  if (examplesFromArray.length > 0) {
    return examplesFromArray;
  }

  const fallbackSentence = draft.exampleSentence.trim();
  if (!fallbackSentence) {
    return [];
  }

  return [
    {
      id: createId('example'),
      sentence: fallbackSentence,
      translation: draft.exampleTranslation.trim(),
      tokens: buildFallbackExampleTokens(fallbackSentence),
    },
  ];
}

export function createWordFromDraft(
  draft: WordDraft,
  now: Date = new Date(),
): VocabularyWord {
  const timestamp = now.toISOString();
  const examples = normalizeExamples(draft);
  const primaryExample = examples[0];

  return {
    id: createId('word'),
    language: draft.language,
    term: draft.term.trim(),
    translation: draft.translation.trim(),
    examples,
    exampleSentence: primaryExample?.sentence ?? draft.exampleSentence.trim(),
    exampleTranslation:
      primaryExample?.translation ?? draft.exampleTranslation.trim(),
    transliteration: draft.transliteration.trim(),
    notes: draft.notes.trim(),
    createdAt: timestamp,
    updatedAt: timestamp,
    review: createInitialReviewState(now),
  };
}
