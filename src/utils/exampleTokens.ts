import { ExampleToken, ExampleTokenDraft } from '../domain/types';
import { createId } from './id';

function splitSentenceIntoParts(sentence: string): string[] {
  return sentence
    .split(/\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function buildFallbackExampleTokens(sentence: string): ExampleToken[] {
  return splitSentenceIntoParts(sentence).map((text) => ({
    id: createId('token'),
    text,
    gloss: '',
  }));
}

export function buildFallbackExampleTokenDrafts(
  sentence: string,
): ExampleTokenDraft[] {
  return splitSentenceIntoParts(sentence).map((text) => ({
    text,
    gloss: '',
  }));
}
