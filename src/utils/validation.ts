import {
  ExampleTokenDraft,
  WordDraft,
  WordExampleDraft,
  WordSeed,
} from '../domain/types';
import { buildFallbackExampleTokenDrafts } from './exampleTokens';

export class ValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(issues.join('\n'));
    this.name = 'ValidationError';
  }
}

function sanitizeToken(token: ExampleTokenDraft): ExampleTokenDraft {
  return {
    text: token.text.trim(),
    gloss: token.gloss.trim(),
  };
}

function sanitizeExample(example: WordExampleDraft): WordExampleDraft {
  return {
    sentence: example.sentence.trim(),
    translation: example.translation.trim(),
    tokens: example.tokens
      .map((token) => sanitizeToken(token))
      .filter((token) => token.text.length > 0),
  };
}

function collectExamples(draft: WordDraft): WordExampleDraft[] {
  const fromExamples = draft.examples
    .map((example) => sanitizeExample(example))
    .filter((example) => example.sentence.length > 0);

  if (fromExamples.length > 0) {
    return fromExamples;
  }

  const fallbackSentence = draft.exampleSentence.trim();
  if (!fallbackSentence) {
    return [];
  }

  return [
    {
      sentence: fallbackSentence,
      translation: draft.exampleTranslation.trim(),
      tokens: buildFallbackExampleTokenDrafts(fallbackSentence),
    },
  ];
}

export function assertValidWordSeed(seed: WordSeed): void {
  const issues: string[] = [];

  if (!seed.term.trim()) {
    issues.push('학습할 단어를 입력해야 합니다.');
  }

  if (seed.term.trim().length > 80) {
    issues.push('단어 길이가 너무 깁니다. 80자 이하로 줄여 주세요.');
  }

  if (issues.length > 0) {
    throw new ValidationError(issues);
  }
}

export function assertValidWordDraft(draft: WordDraft): void {
  const issues: string[] = [];
  const examples = collectExamples(draft);

  if (!draft.term.trim()) {
    issues.push('학습할 외국어 단어를 입력해야 합니다.');
  }

  if (!draft.translation.trim()) {
    issues.push('한국어 뜻을 입력해야 합니다.');
  }

  if (draft.term.trim().length > 80) {
    issues.push('단어 길이가 너무 깁니다. 80자 이하로 줄여 주세요.');
  }

  if (draft.translation.trim().length > 120) {
    issues.push('뜻 길이가 너무 깁니다. 120자 이하로 줄여 주세요.');
  }

  if (examples.length > 5) {
    issues.push('예문은 최대 5개까지만 저장할 수 있습니다.');
  }

  for (const example of examples) {
    if (example.sentence.length > 180) {
      issues.push('예문은 180자 이하로 입력해 주세요.');
      break;
    }

    if (example.translation.length > 180) {
      issues.push('예문 해석은 180자 이하로 입력해 주세요.');
      break;
    }

    if (example.tokens.length > 24) {
      issues.push('예문 토큰 수가 너무 많습니다. 더 짧은 문장으로 저장해 주세요.');
      break;
    }
  }

  if (draft.notes.trim().length > 240) {
    issues.push('메모는 240자 이하로 입력해 주세요.');
  }

  if (issues.length > 0) {
    throw new ValidationError(issues);
  }
}
