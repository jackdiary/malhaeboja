import {
  getDueWords,
  getLanguageCount,
  getLatestWords,
  getReviewedTodayCount,
} from '../domain/analytics';
import { LANGUAGE_META } from '../domain/types';
import { useAppModel } from '../state/AppProvider';

export function HomeScreen() {
  const { state, setActiveTab } = useAppModel();
  const dueWords = getDueWords(state.words, state.languageFilter);
  const reviewedToday = getReviewedTodayCount(state.words, state.languageFilter);
  const recentWords = getLatestWords(state.words, state.languageFilter, 4);
  const visibleWordCount =
    state.languageFilter === 'all'
      ? state.words.length
      : state.words.filter((word) => word.language === state.languageFilter).length;

  return (
    <div className="screen-stack">
      <section className="hero-banner">
        <div className="hero-copy">
          <p className="eyebrow">오늘의 학습</p>
          <h3>등록한 단어만으로 바로 문장 복습</h3>
        </div>

        <div className="hero-meta">
          <div className="hero-ring">
            <strong>{dueWords.length}</strong>
            <span>지금 복습</span>
          </div>
        </div>

        <div className="metric-grid">
          <MetricCard label="현재 단어" value={`${visibleWordCount}개`} />
          <MetricCard label="오늘 학습" value={`${reviewedToday}개`} />
          <MetricCard label="대기 복습" value={`${dueWords.length}개`} />
        </div>

        <button className="primary-action" onClick={() => setActiveTab('study')} type="button">
          오늘의 학습 시작
        </button>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h3>지금 나오는 문제</h3>
            <p>등록한 단어의 예문과 복습 단계에 따라 문제 유형이 자동으로 섞입니다.</p>
          </div>
          <button className="link-action" onClick={() => setActiveTab('study')} type="button">
            바로풀기
          </button>
        </div>

        <div className="mode-list">
          <ModeRow
            badge="1"
            title="문장 먼저 듣기"
            description="예문 전체 음성을 먼저 듣고 의미를 떠올리며 문제를 시작합니다."
          />
          <ModeRow
            badge="2"
            title="단어 순서 맞추기"
            description="문장 단어가 랜덤으로 섞여 나오고, 올바른 순서대로 눌러 완전한 문장을 만듭니다."
          />
          <ModeRow
            badge="3"
            title="빈칸 채우기"
            description="예문이 충분한 단어는 문장 빈칸 문제로 이어져 문맥에 맞는 단어를 다시 확인합니다."
          />
        </div>
      </section>

      <section className="dual-summary">
        <article className="tone-card tone-card-peach">
          <p className="tone-label">{LANGUAGE_META.french.label}</p>
          <strong>{getLanguageCount(state.words, 'french')}개</strong>
          <span>문장 듣기와 말하기에 바로 쓸 표현을 쌓아갑니다.</span>
        </article>
        <article className="tone-card tone-card-mint">
          <p className="tone-label">{LANGUAGE_META.arabic.label}</p>
          <strong>{getLanguageCount(state.words, 'arabic')}개</strong>
          <span>발음 표기와 예문 음성을 함께 보며 감각을 익힙니다.</span>
        </article>
      </section>

      <section className="panel">
        <div className="section-head">
          <div>
            <h3>최근 추가한 단어</h3>
            <p>최근에 넣은 단어는 바로 문제 생성 대상에 반영됩니다.</p>
          </div>
          <button className="link-action" onClick={() => setActiveTab('words')} type="button">
            단어장 보기
          </button>
        </div>

        {recentWords.length === 0 ? (
          <div className="empty-state">
            <h4>아직 등록한 단어가 없습니다</h4>
            <p>
              프랑스어 또는 아랍어 단어를 직접 등록하면 바로 학습을 시작할 수
              있습니다.
            </p>
            <button className="secondary-action" onClick={() => setActiveTab('add')} type="button">
              첫 단어 등록하기
            </button>
          </div>
        ) : (
          <div className="word-list">
            {recentWords.map((word) => (
              <article key={word.id} className="word-list-item">
                <div>
                  <strong>{word.term}</strong>
                  <p>{word.translation}</p>
                </div>
                <span className="badge-pill">{LANGUAGE_META[word.language].label}</span>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <article className="metric-card">
      <strong>{value}</strong>
      <span>{label}</span>
    </article>
  );
}

function ModeRow({
  badge,
  title,
  description,
}: {
  badge: string;
  title: string;
  description: string;
}) {
  return (
    <article className="mode-row">
      <div className="mode-badge">{badge}</div>
      <div className="mode-copy">
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
    </article>
  );
}
