export const SUPPORTED_LANGUAGES = ['french', 'arabic'] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];
export type LanguageFilter = SupportedLanguage | 'all';
export type AppTab = 'home' | 'study' | 'add' | 'words';
export type ReviewGrade = 'again' | 'hard' | 'good' | 'easy';
export type ExerciseType = 'sentence-build' | 'reverse-recall' | 'cloze';

export interface WordExample {
  id: string;
  sentence: string;
  translation: string;
  tokens: ExampleToken[];
}

export interface WordExampleDraft {
  sentence: string;
  translation: string;
  tokens: ExampleTokenDraft[];
}

export interface ExampleToken {
  id: string;
  text: string;
  gloss: string;
}

export interface ExampleTokenDraft {
  text: string;
  gloss: string;
}

export interface ReviewState {
  stage: number;
  dueAt: string;
  lastReviewedAt?: string;
  totalReviews: number;
  totalCorrect: number;
  consecutiveCorrect: number;
}

export interface VocabularyWord {
  id: string;
  language: SupportedLanguage;
  term: string;
  translation: string;
  examples: WordExample[];
  exampleSentence: string;
  exampleTranslation: string;
  transliteration: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  review: ReviewState;
}

export interface WordDraft {
  language: SupportedLanguage;
  term: string;
  translation: string;
  examples: WordExampleDraft[];
  exampleSentence: string;
  exampleTranslation: string;
  transliteration: string;
  notes: string;
}

export interface WordSeed {
  language: SupportedLanguage;
  term: string;
}

export interface GeneratedExercise {
  id: string;
  wordId: string;
  type: ExerciseType;
  language: SupportedLanguage;
  promptLabel: string;
  prompt: string;
  answer: string;
  placeholder: string;
  helperText: string;
  sourceSentence?: string;
  sourceSentenceTranslation?: string;
  shuffledTokens?: ExampleToken[];
  orderedTokens?: ExampleToken[];
  hint?: string;
  exampleTranslation?: string;
}

export const LANGUAGE_META: Record<
  SupportedLanguage,
  {
    label: string;
    accentHelp: string;
    termPlaceholder: string;
    translationPlaceholder: string;
    examplePlaceholder: string;
    rtl: boolean;
    ttsLocale: string;
  }
> = {
  french: {
    label: '프랑스어',
    accentHelp:
      '악상 기호까지 포함해 입력하면 실제 입력 훈련에 더 가깝습니다.',
    termPlaceholder: 'bonjour',
    translationPlaceholder: '안녕하세요',
    examplePlaceholder: 'Bonjour, Marie.',
    rtl: false,
    ttsLocale: 'fr-FR',
  },
  arabic: {
    label: '아랍어',
    accentHelp:
      '필요하면 발음 확인을 위해 로마자 표기를 메모에 함께 적어 두세요.',
    termPlaceholder: 'مرحبا',
    translationPlaceholder: '안녕하세요',
    examplePlaceholder: 'مرحبا يا صديقي',
    rtl: true,
    ttsLocale: 'ar-SA',
  },
};
