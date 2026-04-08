import { FormEvent, useEffect, useState } from 'react';

import { PronunciationButton } from '../components/PronunciationButton';
import { getDueWords } from '../domain/analytics';
import {
  ExampleToken,
  GeneratedExercise,
  LANGUAGE_META,
  LanguageFilter,
  ReviewGrade,
  VocabularyWord,
} from '../domain/types';
import { pronunciationPlayer } from '../services/audio/pronunciationPlayer';
import { exerciseFactory } from '../services/exercises/exerciseFactory';
import { useAppModel } from '../state/AppProvider';
import { isCorrectAnswer, normalizeAnswer } from '../utils/text';

interface FeedbackState {
  kind: 'correct' | 'wrong';
  expectedAnswer: string;
  message: string;
}

function createNextExercise(
  words: VocabularyWord[],
  languageFilter: LanguageFilter,
): GeneratedExercise | null {
  return exerciseFactory.createNext(words, languageFilter);
}

function buildAvailableTokens(
  shuffledTokens: ExampleToken[],
  selectedTokens: ExampleToken[],
): ExampleToken[] {
  const selectedIds = new Set(selectedTokens.map((token) => token.id));
  return shuffledTokens.filter((token) => !selectedIds.has(token.id));
}

function buildTokenMismatchMessage(
  clickedToken: ExampleToken,
  expectedToken: ExampleToken,
): string {
  const gloss = clickedToken.gloss.trim();
  const glossPrefix = gloss
    ? `"${clickedToken.text}"는 "${gloss}" 뜻이지만, `
    : '';

  return `${glossPrefix}지금 자리에는 "${expectedToken.text}"가 먼저 와야 해요.`;
}

function buildWrongAnswerMessage(
  input: string,
  exercise: GeneratedExercise,
  words: VocabularyWord[],
): string {
  const trimmedInput = input.trim();

  if (!trimmedInput) {
    return '정답이 비어 있어요. 다시 한 번 입력해 주세요.';
  }

  const relatedWord = words.find((candidate) => {
    if (candidate.id === exercise.wordId || candidate.language !== exercise.language) {
      return false;
    }

    return (
      normalizeAnswer(candidate.language, candidate.term) ===
      normalizeAnswer(candidate.language, trimmedInput)
    );
  });

  if (relatedWord) {
    return `"${relatedWord.term}"는 "${relatedWord.translation}" 뜻이지만, 이 문장 빈칸에는 맞지 않아요.`;
  }

  return '문장 흐름과 맞지 않는 단어예요. 다시 듣고 가장 자연스러운 표현을 골라 보세요.';
}

function isExerciseStillVisible(
  word: VocabularyWord | undefined,
  languageFilter: LanguageFilter,
): boolean {
  if (!word) {
    return false;
  }

  return languageFilter === 'all' || word.language === languageFilter;
}

export function StudyScreen() {
  const { state, recordReview, setActiveTab } = useAppModel();
  const [exercise, setExercise] = useState<GeneratedExercise | null>(null);
  const [answer, setAnswer] = useState('');
  const [hintVisible, setHintVisible] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [selectedTokens, setSelectedTokens] = useState<ExampleToken[]>([]);
  const [availableTokens, setAvailableTokens] = useState<ExampleToken[]>([]);
  const [tokenFeedback, setTokenFeedback] = useState('');

  const currentWord = exercise
    ? state.words.find((entry) => entry.id === exercise.wordId)
    : undefined;
  const orderedTokens = exercise?.orderedTokens ?? [];
  const shuffledTokens = exercise?.shuffledTokens ?? [];
  const dueCount = getDueWords(state.words, state.languageFilter).length;

  function resetInteraction(nextExercise: GeneratedExercise | null) {
    setExercise(nextExercise);
    setAnswer('');
    setHintVisible(false);
    setFeedback(null);
    setTokenFeedback('');
    setSelectedTokens([]);
    setAvailableTokens(nextExercise?.shuffledTokens ?? []);
  }

  function moveToNextExercise() {
    resetInteraction(createNextExercise(state.words, state.languageFilter));
  }

  useEffect(() => {
    if (!state.isHydrated) {
      return;
    }

    if (!exercise) {
      resetInteraction(createNextExercise(state.words, state.languageFilter));
      return;
    }

    if (!isExerciseStillVisible(currentWord, state.languageFilter)) {
      resetInteraction(createNextExercise(state.words, state.languageFilter));
    }
  }, [
    currentWord,
    exercise,
    state.isHydrated,
    state.languageFilter,
    state.words,
  ]);

  useEffect(() => {
    if (!exercise?.sourceSentence) {
      return;
    }

    pronunciationPlayer.speak(exercise.language, exercise.sourceSentence, 0.95);
  }, [exercise?.id, exercise?.language, exercise?.sourceSentence]);

  if (!exercise) {
    return (
      <div className="screen-stack">
        <section className="panel empty-state">
          <h3>학습할 단어가 아직 없어요</h3>
          <p>
            단어를 등록하면 문장 듣기, 순서 맞추기, 빈칸 채우기 문제가
            자동으로 열립니다.
          </p>
          <button
            className="primary-action"
            onClick={() => setActiveTab('add')}
            type="button"
          >
            단어 등록하러 가기
          </button>
        </section>
      </div>
    );
  }

  if (!currentWord) {
    return null;
  }

  const activeExercise = exercise;
  const activeWord = currentWord;
  const expectsMeaning = activeExercise.type === 'reverse-recall';
  const isSentenceBuild = activeExercise.type === 'sentence-build';
  const meta = LANGUAGE_META[activeExercise.language];
  const stageDots = Math.min(activeWord.review.stage + 1, 5);
  const audioText = activeExercise.sourceSentence || activeWord.term;
  const canSubmitSentence =
    isSentenceBuild &&
    orderedTokens.length > 0 &&
    selectedTokens.length === orderedTokens.length;

  function handleTokenClick(token: ExampleToken) {
    if (!isSentenceBuild || feedback) {
      return;
    }

    const expectedToken = orderedTokens[selectedTokens.length];

    if (!expectedToken) {
      return;
    }

    if (token.text === expectedToken.text) {
      const nextSelectedTokens = [...selectedTokens, token];
      setSelectedTokens(nextSelectedTokens);
      setAvailableTokens(buildAvailableTokens(shuffledTokens, nextSelectedTokens));
      setTokenFeedback('');
      return;
    }

    setTokenFeedback(buildTokenMismatchMessage(token, expectedToken));
  }

  function handleSelectedTokenClick(index: number) {
    if (!isSentenceBuild || feedback) {
      return;
    }

    const nextSelectedTokens = selectedTokens.slice(0, index);
    setSelectedTokens(nextSelectedTokens);
    setAvailableTokens(buildAvailableTokens(shuffledTokens, nextSelectedTokens));
    setTokenFeedback('');
  }

  function handleResetSentence() {
    setSelectedTokens([]);
    setAvailableTokens(shuffledTokens);
    setTokenFeedback('');
  }

  function toggleHint() {
    setHintVisible((current) => !current);
  }

  function getReviewGrade(result: 'correct' | 'wrong'): ReviewGrade {
    if (result === 'wrong') {
      return 'again';
    }

    return hintVisible ? 'hard' : 'good';
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSentenceBuild) {
      if (!canSubmitSentence) {
        setTokenFeedback('문장을 끝까지 완성한 뒤 확인해 주세요.');
        return;
      }

      recordReview(activeWord.id, getReviewGrade('correct'));
      setFeedback({
        kind: 'correct',
        expectedAnswer: activeExercise.answer,
        message: '문장을 올바른 순서로 완성했어요. 다음 문제로 넘어가 볼까요?',
      });
      setTokenFeedback('');
      return;
    }

    const isCorrect = isCorrectAnswer(
      activeExercise.language,
      answer,
      activeExercise.answer,
      expectsMeaning,
    );

    recordReview(activeWord.id, getReviewGrade(isCorrect ? 'correct' : 'wrong'));
    setFeedback({
      kind: isCorrect ? 'correct' : 'wrong',
      expectedAnswer: activeExercise.answer,
      message: isCorrect
        ? '정답입니다. 다음 복습 시점이 자동으로 조정됩니다.'
        : buildWrongAnswerMessage(answer, activeExercise, state.words),
    });
  }

  function playSentence(rate: number) {
    pronunciationPlayer.speak(activeExercise.language, audioText, rate);
  }

  return (
    <div className="screen-stack">
      <section className="panel study-banner">
        <div className="section-head">
          <div>
            <p className="eyebrow">오늘의 학습</p>
            <h2>{meta.label} 문장 퀴즈</h2>
            <p>
              문장을 듣고, 순서대로 누르고, 자연스러운 표현인지 확인하는
              흐름으로 복습합니다.
            </p>
          </div>

          <div className="status-pill status-pill-primary">
            <span className="status-value">{dueCount}</span>
            <span className="status-label">대기</span>
          </div>
        </div>

        <div className="chip-row">
          <span className="badge-pill">
            {activeExercise.type === 'sentence-build'
              ? '문장 조립'
              : activeExercise.type === 'cloze'
                ? '빈칸 채우기'
                : '뜻 입력'}
          </span>
          <span className="badge-pill">{meta.label}</span>
          <span className="badge-pill">단계 {activeWord.review.stage + 1}</span>
        </div>

        <div className="progress-dots">
          {Array.from({ length: 5 }).map((_, index) => (
            <span
              key={index}
              className={`progress-dot${index < stageDots ? ' active' : ''}`}
            />
          ))}
        </div>
      </section>

      <form className="panel study-card" onSubmit={handleSubmit}>
        <div className="question-copy">
          <div className="title-row">
            <div className="question-copy-main">
              <p className="question-label">{activeExercise.promptLabel}</p>
              <p className="translation-lead">{activeExercise.prompt}</p>
            </div>
            <PronunciationButton
              language={activeExercise.language}
              text={audioText}
              title="문장 듣기"
            />
          </div>

          <p className="muted-note">{activeExercise.helperText}</p>

          {isSentenceBuild ? (
            <div className="sentence-builder">
              <div className="sentence-dropzone">
                {selectedTokens.length > 0 ? (
                  selectedTokens.map((token, index) => (
                    <button
                      className="sentence-chip selected"
                      key={token.id}
                      onClick={() => handleSelectedTokenClick(index)}
                      type="button"
                    >
                      {token.text}
                    </button>
                  ))
                ) : (
                  <span className="dropzone-placeholder">
                    문장을 떠올리며 단어를 순서대로 눌러 보세요.
                  </span>
                )}
              </div>

              <div className="sentence-bank">
                {availableTokens.map((token) => (
                  <button
                    className="sentence-chip"
                    key={token.id}
                    onClick={() => handleTokenClick(token)}
                    type="button"
                  >
                    {token.text}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="title-row">
                <h3 dir={meta.rtl && !expectsMeaning ? 'rtl' : 'ltr'}>
                  {activeExercise.sourceSentence ?? activeExercise.prompt}
                </h3>
              </div>

              {activeWord.transliteration && !expectsMeaning ? (
                <p className="question-hint-primary">{activeWord.transliteration}</p>
              ) : null}
            </>
          )}

          {activeExercise.sourceSentenceTranslation ? (
            <p>{activeExercise.sourceSentenceTranslation}</p>
          ) : activeExercise.exampleTranslation ? (
            <p>{activeExercise.exampleTranslation}</p>
          ) : null}
        </div>

        {isSentenceBuild ? (
          <>
            {tokenFeedback ? (
              <div className="notice error">
                <strong>여기에는 맞지 않아요</strong>
                <p>{tokenFeedback}</p>
              </div>
            ) : null}

            {hintVisible && activeExercise.hint ? (
              <div className="notice subtle">
                <strong>힌트</strong>
                <p>{activeExercise.hint}</p>
              </div>
            ) : null}

            {feedback ? (
              <div className={`notice ${feedback.kind === 'correct' ? 'success' : 'error'}`}>
                <strong>
                  {feedback.kind === 'correct' ? '정답입니다' : '다시 복습합니다'}
                </strong>
                <p>{feedback.message}</p>
                <p>{feedback.expectedAnswer}</p>
              </div>
            ) : null}

            <div className="audio-actions">
              <button
                className="secondary-action"
                onClick={() => playSentence(0.8)}
                type="button"
              >
                0.8x 듣기
              </button>
              <button
                className="secondary-action"
                onClick={() => playSentence(0.95)}
                type="button"
              >
                다시 듣기
              </button>
              <button className="secondary-action" onClick={toggleHint} type="button">
                {hintVisible ? '힌트 숨기기' : '힌트 보기'}
              </button>
            </div>

            {!feedback ? (
              <div className="button-grid two">
                <button
                  className="secondary-action"
                  onClick={handleResetSentence}
                  type="button"
                >
                  전체 지우기
                </button>
                <button className="primary-action" disabled={!canSubmitSentence} type="submit">
                  확인
                </button>
              </div>
            ) : (
              <button className="primary-action" onClick={moveToNextExercise} type="button">
                다음 문제
              </button>
            )}
          </>
        ) : (
          <>
            <div className="field">
              <span>정답 입력</span>
              {expectsMeaning ? (
                <input
                  autoFocus
                  disabled={Boolean(feedback)}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder={activeExercise.placeholder}
                  value={answer}
                />
              ) : (
                <input
                  autoFocus
                  dir={meta.rtl ? 'rtl' : 'ltr'}
                  disabled={Boolean(feedback)}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder={activeExercise.placeholder}
                  value={answer}
                />
              )}
            </div>

            {hintVisible && activeExercise.hint ? (
              <div className="notice subtle">
                <strong>힌트</strong>
                <p>{activeExercise.hint}</p>
              </div>
            ) : null}

            {feedback ? (
              <div className={`notice ${feedback.kind === 'correct' ? 'success' : 'error'}`}>
                <strong>
                  {feedback.kind === 'correct' ? '정답입니다' : '다시 복습합니다'}
                </strong>
                <p>{feedback.message}</p>
                <p>정답: {feedback.expectedAnswer}</p>
              </div>
            ) : null}

            <div className="audio-actions">
              <button
                className="secondary-action"
                onClick={() => playSentence(0.8)}
                type="button"
              >
                0.8x 듣기
              </button>
              <button
                className="secondary-action"
                onClick={() => playSentence(0.95)}
                type="button"
              >
                다시 듣기
              </button>
              <button className="secondary-action" onClick={toggleHint} type="button">
                {hintVisible ? '힌트 숨기기' : '힌트 보기'}
              </button>
            </div>

            {!feedback ? (
              <div className="button-grid">
                <button className="primary-action" type="submit">
                  채점하기
                </button>
              </div>
            ) : (
              <button className="primary-action" onClick={moveToNextExercise} type="button">
                다음 문제
              </button>
            )}
          </>
        )}
      </form>
    </div>
  );
}
