import { ReviewGrade, ReviewState } from '../../domain/types';

const REVIEW_STEPS_IN_MINUTES = [0, 10, 60 * 24, 60 * 24 * 3, 60 * 24 * 8, 60 * 24 * 20, 60 * 24 * 45, 60 * 24 * 90];

function addMinutes(base: Date, minutes: number): string {
  return new Date(base.getTime() + minutes * 60000).toISOString();
}

/**
 * 말해보자의 복습 스케줄러입니다.
 * 사용자가 직접 넣은 단어만 오래 기억하도록, 복습 단계를 단순한 단계형 시퀀스로 관리합니다.
 * 이 방식은 개인용 앱에서도 튜닝이 쉽고, 저장 포맷이 단순해 디버깅이 쉽습니다.
 */
class ReviewScheduler {
  isDue(review: ReviewState, now: Date = new Date()): boolean {
    return new Date(review.dueAt).getTime() <= now.getTime();
  }

  schedule(
    review: ReviewState,
    grade: ReviewGrade,
    now: Date = new Date(),
  ): ReviewState {
    if (grade === 'again') {
      return {
        ...review,
        stage: 0,
        dueAt: addMinutes(now, 10),
        lastReviewedAt: now.toISOString(),
        totalReviews: review.totalReviews + 1,
        totalCorrect: review.totalCorrect,
        consecutiveCorrect: 0,
      };
    }

    if (grade === 'hard') {
      const stage = Math.max(1, review.stage);
      const interval = Math.max(30, Math.round(REVIEW_STEPS_IN_MINUTES[stage] / 2));

      return {
        ...review,
        stage,
        dueAt: addMinutes(now, interval),
        lastReviewedAt: now.toISOString(),
        totalReviews: review.totalReviews + 1,
        totalCorrect: review.totalCorrect + 1,
        consecutiveCorrect: review.consecutiveCorrect + 1,
      };
    }

    if (grade === 'easy') {
      const stage = Math.min(review.stage + 2, REVIEW_STEPS_IN_MINUTES.length - 1);

      return {
        ...review,
        stage,
        dueAt: addMinutes(now, REVIEW_STEPS_IN_MINUTES[stage]),
        lastReviewedAt: now.toISOString(),
        totalReviews: review.totalReviews + 1,
        totalCorrect: review.totalCorrect + 1,
        consecutiveCorrect: review.consecutiveCorrect + 1,
      };
    }

    const nextStage = Math.min(review.stage + 1, REVIEW_STEPS_IN_MINUTES.length - 1);

    return {
      ...review,
      stage: nextStage,
      dueAt: addMinutes(now, REVIEW_STEPS_IN_MINUTES[nextStage]),
      lastReviewedAt: now.toISOString(),
      totalReviews: review.totalReviews + 1,
      totalCorrect: review.totalCorrect + 1,
      consecutiveCorrect: review.consecutiveCorrect + 1,
    };
  }
}

export const reviewScheduler = new ReviewScheduler();
