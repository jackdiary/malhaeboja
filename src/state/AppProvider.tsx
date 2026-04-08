import { ReactNode, createContext, useContext, useEffect, useReducer } from 'react';

import { createWordFromDraft } from '../domain/wordFactory';
import {
  AppTab,
  LanguageFilter,
  ReviewGrade,
  ReviewState,
  VocabularyWord,
  WordDraft,
} from '../domain/types';
import { reviewScheduler } from '../services/review/reviewScheduler';
import { appRepository } from '../services/storage/appRepository';
import { assertValidWordDraft } from '../utils/validation';

interface AppState {
  isHydrated: boolean;
  words: VocabularyWord[];
  activeTab: AppTab;
  languageFilter: LanguageFilter;
}

type Action =
  | { type: 'hydrate'; words: VocabularyWord[] }
  | { type: 'set-tab'; tab: AppTab }
  | { type: 'set-filter'; languageFilter: LanguageFilter }
  | { type: 'add-word'; word: VocabularyWord }
  | { type: 'delete-word'; wordId: string }
  | { type: 'replace-review'; wordId: string; review: ReviewState };

const initialState: AppState = {
  isHydrated: false,
  words: [],
  activeTab: 'home',
  languageFilter: 'all',
};

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'hydrate':
      return {
        ...state,
        isHydrated: true,
        words: action.words,
      };
    case 'set-tab':
      return {
        ...state,
        activeTab: action.tab,
      };
    case 'set-filter':
      return {
        ...state,
        languageFilter: action.languageFilter,
      };
    case 'add-word':
      return {
        ...state,
        words: [action.word, ...state.words],
      };
    case 'delete-word':
      return {
        ...state,
        words: state.words.filter((word) => word.id !== action.wordId),
      };
    case 'replace-review':
      return {
        ...state,
        words: state.words.map((word) => {
          if (word.id !== action.wordId) {
            return word;
          }

          return {
            ...word,
            review: action.review,
            updatedAt: new Date().toISOString(),
          };
        }),
      };
    default:
      return state;
  }
}

interface AppContextValue {
  state: AppState;
  addWord: (draft: WordDraft) => void;
  deleteWord: (wordId: string) => void;
  setActiveTab: (tab: AppTab) => void;
  setLanguageFilter: (languageFilter: LanguageFilter) => void;
  recordReview: (wordId: string, grade: ReviewGrade) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    let mounted = true;

    appRepository.loadWords().then((words) => {
      if (mounted) {
        dispatch({ type: 'hydrate', words });
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!state.isHydrated) {
      return;
    }

    appRepository.saveWords(state.words).catch(() => {
      // 개인용 웹앱이라 저장 실패는 치명적이지 않지만, 화면이 죽지 않게 삼킵니다.
    });
  }, [state.isHydrated, state.words]);

  const value: AppContextValue = {
    state,
    addWord(draft) {
      assertValidWordDraft(draft);
      dispatch({ type: 'add-word', word: createWordFromDraft(draft) });
    },
    deleteWord(wordId) {
      dispatch({ type: 'delete-word', wordId });
    },
    setActiveTab(tab) {
      dispatch({ type: 'set-tab', tab });
    },
    setLanguageFilter(languageFilter) {
      dispatch({ type: 'set-filter', languageFilter });
    },
    recordReview(wordId, grade) {
      const target = state.words.find((word) => word.id === wordId);

      if (!target) {
        return;
      }

      const review = reviewScheduler.schedule(target.review, grade);
      dispatch({ type: 'replace-review', wordId, review });
    },
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppModel(): AppContextValue {
  const context = useContext(AppContext);

  if (!context) {
    throw new Error('useAppModel must be used inside AppProvider');
  }

  return context;
}
