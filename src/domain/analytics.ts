import { LanguageFilter, SupportedLanguage, VocabularyWord } from './types';
import { reviewScheduler } from '../services/review/reviewScheduler';

export function filterWords(
  words: VocabularyWord[],
  languageFilter: LanguageFilter,
): VocabularyWord[] {
  if (languageFilter === 'all') {
    return words;
  }

  return words.filter((word) => word.language === languageFilter);
}

export function getDueWords(
  words: VocabularyWord[],
  languageFilter: LanguageFilter,
  now: Date = new Date(),
): VocabularyWord[] {
  return filterWords(words, languageFilter)
    .filter((word) => reviewScheduler.isDue(word.review, now))
    .sort((left, right) => {
      const dueGap =
        new Date(left.review.dueAt).getTime() - new Date(right.review.dueAt).getTime();

      if (dueGap !== 0) {
        return dueGap;
      }

      return left.review.stage - right.review.stage;
    });
}

export function getStudyQueue(
  words: VocabularyWord[],
  languageFilter: LanguageFilter,
  now: Date = new Date(),
): VocabularyWord[] {
  const dueWords = getDueWords(words, languageFilter, now);

  if (dueWords.length > 0) {
    return dueWords;
  }

  return filterWords(words, languageFilter).sort((left, right) => {
    if (left.review.totalReviews !== right.review.totalReviews) {
      return left.review.totalReviews - right.review.totalReviews;
    }

    return new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime();
  });
}

export function getLanguageCount(
  words: VocabularyWord[],
  language: SupportedLanguage,
): number {
  return words.filter((word) => word.language === language).length;
}

export function getLatestWords(
  words: VocabularyWord[],
  languageFilter: LanguageFilter,
  limit: number,
): VocabularyWord[] {
  return filterWords(words, languageFilter)
    .slice()
    .sort((left, right) => {
      return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
    })
    .slice(0, limit);
}

export function getReviewedTodayCount(
  words: VocabularyWord[],
  languageFilter: LanguageFilter,
  now: Date = new Date(),
): number {
  const today = now.toISOString().slice(0, 10);

  return filterWords(words, languageFilter).filter((word) => {
    return word.review.lastReviewedAt?.slice(0, 10) === today;
  }).length;
}

export function formatDueLabel(
  dueAt: string,
  now: Date = new Date(),
): string {
  const gap = new Date(dueAt).getTime() - now.getTime();

  if (gap <= 0) {
    return '지금 복습 가능';
  }

  const minutes = Math.ceil(gap / 60000);

  if (minutes < 60) {
    return `${minutes}분 후`;
  }

  const hours = Math.ceil(minutes / 60);

  if (hours < 24) {
    return `${hours}시간 후`;
  }

  const days = Math.ceil(hours / 24);
  return `${days}일 후`;
}
