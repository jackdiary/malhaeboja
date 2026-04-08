import { PronunciationButton } from '../components/PronunciationButton';
import { filterWords, formatDueLabel } from '../domain/analytics';
import { LANGUAGE_META } from '../domain/types';
import { useAppModel } from '../state/AppProvider';

export function WordbookScreen() {
  const { state, deleteWord } = useAppModel();
  const words = filterWords(state.words, state.languageFilter);

  return (
    <div className="screen-stack">
      <section className="panel panel-emphasis">
        <p className="eyebrow">단어장</p>
        <h2>{words.length}개의 등록 단어</h2>
        <p className="panel-copy">
          이 목록의 단어만 문제 생성과 자동 복습에 사용됩니다. 삭제하면
          학습 큐에서도 바로 제외됩니다.
        </p>
      </section>

      {words.length === 0 ? (
        <section className="panel empty-state">
          <h3>표시할 단어가 없습니다</h3>
          <p>
            먼저 단어를 등록하면 복습 시점과 예문, 발음 듣기를 확인할 수
            있어요.
          </p>
        </section>
      ) : (
        <section className="word-list">
          {words.map((word) => (
            <article className="panel word-card" key={word.id}>
              <div className="word-card-head">
                <div className="word-card-stack">
                  <strong>{word.term}</strong>
                  <p>{word.translation}</p>
                  <div className="word-card-actions">
                    <PronunciationButton
                      language={word.language}
                      text={word.term}
                      title="단어 발음 듣기"
                    />
                    <span className="badge-pill subtle">
                      {`예문 ${word.examples.length || (word.exampleSentence ? 1 : 0)}개`}
                    </span>
                  </div>
                </div>
                <span className="badge-pill">{LANGUAGE_META[word.language].label}</span>
              </div>

              {word.transliteration ? (
                <InfoBlock label="발음" value={word.transliteration} />
              ) : null}

              {word.examples.length > 0 ? (
                <div className="example-list">
                  {word.examples.map((example, index) => (
                    <article className="example-card" key={example.id}>
                      <span className="example-index">{index + 1}</span>
                      <div className="example-card-copy">
                        <div className="example-card-head">
                          <span>예문</span>
                          <PronunciationButton
                            language={word.language}
                            text={example.sentence}
                            title="예문 듣기"
                          />
                        </div>
                        <p>{example.sentence}</p>
                        {example.translation ? (
                          <div className="info-block">
                            <span>해석</span>
                            <p>{example.translation}</p>
                          </div>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              ) : word.exampleSentence ? (
                <>
                  <InfoBlock label="예문" value={word.exampleSentence} />
                  {word.exampleTranslation ? (
                    <InfoBlock label="예문 해석" value={word.exampleTranslation} />
                  ) : null}
                </>
              ) : null}

              {word.notes ? <InfoBlock label="메모" value={word.notes} /> : null}

              <div className="word-card-foot">
                <div>
                  <p>다음 복습: {formatDueLabel(word.review.dueAt)}</p>
                  <p>단계 {word.review.stage + 1} · 정답 {word.review.totalCorrect}회</p>
                </div>
                <button
                  className="danger-action"
                  onClick={() => {
                    if (window.confirm('이 단어를 정말 삭제할까요?')) {
                      deleteWord(word.id);
                    }
                  }}
                  type="button"
                >
                  삭제
                </button>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

function InfoBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-block">
      <span>{label}</span>
      <p>{value}</p>
    </div>
  );
}
