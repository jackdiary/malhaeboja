import { getDueWords } from '../domain/analytics';
import { LANGUAGE_META } from '../domain/types';
import { useAppModel } from '../state/AppProvider';
import { AddWordScreen } from './AddWordScreen';
import { HomeScreen } from './HomeScreen';
import { StudyScreen } from './StudyScreen';
import { WordbookScreen } from './WordbookScreen';

const tabs = [
  { key: 'home', label: '홈', description: '오늘의 학습' },
  { key: 'study', label: '학습', description: '문제 풀기' },
  { key: 'add', label: '추가', description: '단어 등록' },
  { key: 'words', label: '단어장', description: '등록 단어' },
] as const;

export function RootScreen() {
  const { state, setActiveTab, setLanguageFilter } = useAppModel();
  const dueCount = getDueWords(state.words, state.languageFilter).length;

  return (
    <div className="app-shell">
      <div className="app-frame">
        <header className="app-header">
          <div className="header-brand">
            <p className="eyebrow">Mobile web vocab trainer</p>
            <h1>말해보자</h1>
            <p className="header-copy">
              프랑스어 · 아랍어 개인형 문장 학습장
            </p>
          </div>

          <div className="header-status">
            <div className="status-pill status-pill-primary">
              <span className="status-value">{state.words.length}</span>
              <span className="status-label">등록</span>
            </div>
            <div className="status-pill">
              <span className="status-value">{dueCount}</span>
              <span className="status-label">복습</span>
            </div>
          </div>
        </header>

        <section className="language-filter">
          <FilterButton
            active={state.languageFilter === 'all'}
            label="전체"
            onClick={() => setLanguageFilter('all')}
          />
          <FilterButton
            active={state.languageFilter === 'french'}
            label={LANGUAGE_META.french.label}
            onClick={() => setLanguageFilter('french')}
          />
          <FilterButton
            active={state.languageFilter === 'arabic'}
            label={LANGUAGE_META.arabic.label}
            onClick={() => setLanguageFilter('arabic')}
          />
        </section>

        <main className="screen-area">
          {!state.isHydrated ? <LoadingScreen /> : null}
          {state.isHydrated && state.activeTab === 'home' ? <HomeScreen /> : null}
          {state.isHydrated && state.activeTab === 'study' ? <StudyScreen /> : null}
          {state.isHydrated && state.activeTab === 'add' ? <AddWordScreen /> : null}
          {state.isHydrated && state.activeTab === 'words' ? <WordbookScreen /> : null}
        </main>

        <nav className="bottom-nav">
          {tabs.map((tab) => {
            const active = state.activeTab === tab.key;

            return (
              <button
                key={tab.key}
                className={`nav-button${active ? ' active' : ''}`}
                onClick={() => setActiveTab(tab.key)}
                type="button"
              >
                <span className="nav-button-title">{tab.label}</span>
                <span className="nav-button-description">{tab.description}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

function FilterButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={`filter-button${active ? ' active' : ''}`}
      type="button"
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function LoadingScreen() {
  return (
    <section className="panel loading-panel">
      <div className="loading-spinner" />
      <h2>데이터를 불러오는 중</h2>
      <p>등록한 단어와 복습 상태를 브라우저 저장소에서 복구하고 있습니다.</p>
    </section>
  );
}
