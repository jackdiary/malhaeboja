import { getStudyQueue } from '../../domain/analytics';
import {
  ExampleToken,
  ExerciseType,
  GeneratedExercise,
  LanguageFilter,
  VocabularyWord,
  WordExample,
} from '../../domain/types';
import { createId } from '../../utils/id';
import { buildClozeSentence } from '../../utils/text';

interface ExerciseGenerationStrategy {
  readonly type: ExerciseType;
  canCreate(word: VocabularyWord): boolean;
  create(word: VocabularyWord): GeneratedExercise;
}

function getExamples(word: VocabularyWord): WordExample[] {
  if (word.examples.length > 0) {
    return word.examples;
  }

  if (!word.exampleSentence) {
    return [];
  }

  return [
    {
      id: `${word.id}-legacy-example`,
      sentence: word.exampleSentence,
      translation: word.exampleTranslation,
      tokens: word.exampleSentence
        .split(/\s+/)
        .map((part) => part.trim())
        .filter((part) => part.length > 0)
        .map((part) => ({
          id: createId('token'),
          text: part,
          gloss: '',
        })),
    },
  ];
}

function selectExample(
  word: VocabularyWord,
  offset: number,
  predicate?: (example: WordExample) => boolean,
): WordExample | null {
  const examples = getExamples(word);

  if (examples.length === 0) {
    return null;
  }

  const startIndex = (word.review.totalReviews + offset) % examples.length;

  for (let index = 0; index < examples.length; index += 1) {
    const candidate = examples[(startIndex + index) % examples.length];

    if (!predicate || predicate(candidate)) {
      return candidate;
    }
  }

  return null;
}

function shuffleTokens(tokens: ExampleToken[], offset: number): ExampleToken[] {
  const cloned = [...tokens];

  for (let index = cloned.length - 1; index > 0; index -= 1) {
    const swapIndex = (index + offset) % (index + 1);
    [cloned[index], cloned[swapIndex]] = [cloned[swapIndex], cloned[index]];
  }

  return cloned;
}

function buildHint(value: string): string {
  if (!value) {
    return '';
  }

  if (value.length === 1) {
    return `${value} 로 시작합니다.`;
  }

  return `${value[0]}... (${value.length}자)`;
}

function buildHintFromSentence(sentence: string): string {
  const tokenCount = sentence.split(/\s+/).filter(Boolean).length;
  return `총 ${tokenCount}개의 토큰으로 완성하는 문장입니다.`;
}

class SentenceBuildStrategy implements ExerciseGenerationStrategy {
  readonly type: ExerciseType = 'sentence-build';

  canCreate(word: VocabularyWord): boolean {
    const example = selectExample(word, 0);
    return Boolean(example && example.tokens.length > 1);
  }

  create(word: VocabularyWord): GeneratedExercise {
    const example = selectExample(word, 0);

    if (!example) {
      throw new Error('Sentence build strategy requires at least one example.');
    }

    return {
      id: createId('exercise'),
      wordId: word.id,
      type: this.type,
      language: word.language,
      promptLabel: '문장을 듣고 순서대로 눌러 완성하세요',
      prompt: example.translation || word.translation,
      answer: example.sentence,
      placeholder: '',
      helperText: '듣고 떠오른 순서대로 단어 칩을 눌러 문장을 완성해 보세요.',
      sourceSentence: example.sentence,
      sourceSentenceTranslation: example.translation,
      orderedTokens: example.tokens,
      shuffledTokens: shuffleTokens(example.tokens, word.review.totalReviews + 1),
      hint: buildHintFromSentence(example.sentence),
      exampleTranslation: example.translation,
    };
  }
}

class ReverseRecallStrategy implements ExerciseGenerationStrategy {
  readonly type: ExerciseType = 'reverse-recall';

  canCreate(): boolean {
    return true;
  }

  create(word: VocabularyWord): GeneratedExercise {
    return {
      id: createId('exercise'),
      wordId: word.id,
      type: this.type,
      language: word.language,
      promptLabel: '단어를 보고 뜻을 입력하세요',
      prompt: word.term,
      answer: word.translation,
      placeholder: '뜻 입력',
      helperText: '예문 정보가 부족한 단어는 뜻 입력 문제로 복습합니다.',
      hint: buildHint(word.translation),
    };
  }
}

class ClozeStrategy implements ExerciseGenerationStrategy {
  readonly type: ExerciseType = 'cloze';

  canCreate(word: VocabularyWord): boolean {
    return (
      selectExample(word, 1, (example) =>
        buildClozeSentence(example.sentence, word.term).success,
      ) !== null
    );
  }

  create(word: VocabularyWord): GeneratedExercise {
    const example = selectExample(word, 1, (candidate) =>
      buildClozeSentence(candidate.sentence, word.term).success,
    );

    if (!example) {
      throw new Error('Cloze strategy requires a valid example sentence.');
    }

    const cloze = buildClozeSentence(example.sentence, word.term);

    return {
      id: createId('exercise'),
      wordId: word.id,
      type: this.type,
      language: word.language,
      promptLabel: '빈칸을 채워 문장을 완성하세요',
      prompt: example.translation || cloze.text,
      answer: word.term,
      placeholder: '빈칸 정답 입력',
      helperText: '문장 흐름을 보고 가장 자연스러운 단어를 채워 보세요.',
      sourceSentence: cloze.text,
      sourceSentenceTranslation: example.translation,
      hint: buildHint(word.term),
      exampleTranslation: example.translation,
    };
  }
}

/**
 * 예문 기반 문장 문제를 우선 생성하고, 데이터가 부족한 경우에만
 * 뜻 입력 복습으로 안전하게 폴백합니다.
 */
class ExerciseFactory {
  private readonly strategies: ExerciseGenerationStrategy[] = [
    new SentenceBuildStrategy(),
    new ClozeStrategy(),
    new ReverseRecallStrategy(),
  ];

  createNext(
    words: VocabularyWord[],
    languageFilter: LanguageFilter,
    now: Date = new Date(),
  ): GeneratedExercise | null {
    const queue = getStudyQueue(words, languageFilter, now);

    if (queue.length === 0) {
      return null;
    }

    const word = queue[0];
    const strategy = this.pickStrategy(word);

    return strategy.create(word);
  }

  private pickStrategy(word: VocabularyWord): ExerciseGenerationStrategy {
    const available = this.strategies.filter((strategy) => strategy.canCreate(word));

    if (word.review.totalReviews % 4 === 3) {
      const cloze = available.find((strategy) => strategy.type === 'cloze');

      if (cloze) {
        return cloze;
      }
    }

    return available[0];
  }
}

export const exerciseFactory = new ExerciseFactory();
