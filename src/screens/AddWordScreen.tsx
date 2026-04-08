import { FormEvent, useState } from 'react';

import {
  LANGUAGE_META,
  SupportedLanguage,
  WordDraft,
  WordSeed,
} from '../domain/types';
import {
  buildSavedNotice,
  wordEnrichmentGateway,
} from '../services/enrichment/wordEnrichmentClient';
import {
  EnrichmentError,
  supportsManualFallback,
} from '../services/enrichment/enrichmentError';
import { useAppModel } from '../state/AppProvider';
import { ValidationError } from '../utils/validation';

function createEmptySeed(language: SupportedLanguage): WordSeed {
  return {
    language,
    term: '',
  };
}

function createManualDraft(language: SupportedLanguage, term = ''): WordDraft {
  return {
    language,
    term,
    translation: '',
    examples: [],
    exampleSentence: '',
    exampleTranslation: '',
    transliteration: '',
    notes: '',
  };
}

export function AddWordScreen() {
  const { addWord, setActiveTab } = useAppModel();
  const [seed, setSeed] = useState<WordSeed>(createEmptySeed('french'));
  const [manualDraft, setManualDraft] = useState<WordDraft>(
    createManualDraft('french'),
  );
  const [message, setMessage] = useState('');
  const [noticeTone, setNoticeTone] = useState<'success' | 'error' | 'subtle'>(
    'subtle',
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isManualFallbackVisible, setIsManualFallbackVisible] = useState(false);

  const meta = LANGUAGE_META[seed.language];

  function switchLanguage(language: SupportedLanguage) {
    setSeed((current) => ({
      ...createEmptySeed(language),
      term: current.term,
    }));
    setManualDraft(createManualDraft(language, seed.term));
    setMessage('');
    setNoticeTone('subtle');
  }

  function syncTerm(term: string) {
    setSeed((current) => ({
      ...current,
      term,
    }));

    setManualDraft((current) => ({
      ...current,
      term,
    }));
  }

  function resetComposer(language: SupportedLanguage) {
    setSeed(createEmptySeed(language));
    setManualDraft(createManualDraft(language));
    setIsManualFallbackVisible(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setIsSubmitting(true);
      setNoticeTone('subtle');
      setMessage(
        'Gemini가 뜻, 예문, 발음 표기, 메모를 자동으로 채우는 중입니다...',
      );

      const draft = await wordEnrichmentGateway.enrich(seed);
      addWord(draft);

      setNoticeTone('success');
      setMessage(buildSavedNotice(draft, seed.language));
      resetComposer(seed.language);
      setActiveTab('study');
    } catch (error) {
      if (error instanceof EnrichmentError && supportsManualFallback(error.reason)) {
        setIsManualFallbackVisible(true);
      }

      if (error instanceof ValidationError) {
        setNoticeTone('error');
        setMessage(error.issues.join(' '));
      } else {
        setNoticeTone('error');
        setMessage('단어 정보를 자동 생성하는 중 문제가 발생했습니다.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function updateManualField<K extends keyof WordDraft>(key: K, value: WordDraft[K]) {
    setManualDraft((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function handleManualSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      addWord(manualDraft);
      setNoticeTone('success');
      setMessage(buildSavedNotice(manualDraft, manualDraft.language));
      resetComposer(manualDraft.language);
      setActiveTab('study');
    } catch (error) {
      if (error instanceof ValidationError) {
        setNoticeTone('error');
        setMessage(error.issues.join(' '));
        return;
      }

      setNoticeTone('error');
      setMessage('수동 저장 중 문제가 발생했습니다.');
    }
  }

  return (
    <div className="screen-stack">
      <section className="panel panel-emphasis">
        <p className="eyebrow">단어 등록</p>
        <h2>단어 하나만 입력하면 됩니다</h2>
        <p className="panel-copy">
          뜻, 예문, 발음 표기, 짧은 메모는 Gemini가 자동으로 채웁니다.
          입력은 언어 선택과 단어 한 개만 하면 됩니다.
        </p>
      </section>

      <form className="screen-stack" onSubmit={handleSubmit}>
        <section className="panel">
          <div className="section-head compact">
            <div>
              <h3>학습 언어</h3>
              <p>프랑스어와 아랍어를 분리해서 관리합니다.</p>
            </div>
          </div>

          <div className="button-grid two">
            <button
              className={`choice-button${seed.language === 'french' ? ' active' : ''}`}
              onClick={() => switchLanguage('french')}
              type="button"
            >
              {LANGUAGE_META.french.label}
            </button>
            <button
              className={`choice-button${seed.language === 'arabic' ? ' active' : ''}`}
              onClick={() => switchLanguage('arabic')}
              type="button"
            >
              {LANGUAGE_META.arabic.label}
            </button>
          </div>
        </section>

        <section className="panel form-panel">
          <div className="section-head compact">
            <div>
              <h3>단어 입력</h3>
              <p>예: bonjour, le livre, مرحبا</p>
            </div>
          </div>

          <label className="field">
            <span>단어</span>
            <input
              autoFocus
              dir={meta.rtl ? 'rtl' : 'ltr'}
              onChange={(event) => syncTerm(event.target.value)}
              placeholder={meta.termPlaceholder}
              value={seed.term}
            />
          </label>
        </section>

        <section className="panel quick-preview">
          <div className="preview-row">
            <strong>Gemini가 자동으로 채우는 항목</strong>
          </div>
          <div className="chip-row">
            <span className="badge-pill">뜻</span>
            <span className="badge-pill">예문</span>
            <span className="badge-pill">예문 해석</span>
            <span className="badge-pill">발음 표기</span>
            <span className="badge-pill">짧은 메모</span>
          </div>
        </section>

        {message ? (
          <section className={`notice ${noticeTone}`}>
            <p>{message}</p>
          </section>
        ) : null}

        <button className="primary-action" disabled={isSubmitting} type="submit">
          {isSubmitting ? 'Gemini로 정보 채우는 중...' : 'Gemini로 채우고 저장'}
        </button>
      </form>

      {isManualFallbackVisible ? (
        <form className="screen-stack" onSubmit={handleManualSave}>
          <section className="panel">
            <div className="section-head compact">
              <div>
                <h3>직접 입력해서 저장</h3>
                <p>
                  자동 보강이 막힌 동안에는 뜻만 입력해도 바로 저장할 수 있습니다.
                </p>
              </div>
            </div>

            <label className="field">
              <span>한국어 뜻</span>
              <input
                onChange={(event) => updateManualField('translation', event.target.value)}
                placeholder={meta.translationPlaceholder}
                value={manualDraft.translation}
              />
            </label>

            <label className="field">
              <span>예문</span>
              <input
                dir={meta.rtl ? 'rtl' : 'ltr'}
                onChange={(event) =>
                  updateManualField('exampleSentence', event.target.value)
                }
                placeholder={meta.examplePlaceholder}
                value={manualDraft.exampleSentence}
              />
            </label>

            <label className="field">
              <span>예문 해석</span>
              <input
                onChange={(event) =>
                  updateManualField('exampleTranslation', event.target.value)
                }
                placeholder="예문의 한국어 해석"
                value={manualDraft.exampleTranslation}
              />
            </label>

            <label className="field">
              <span>발음 표기</span>
              <input
                onChange={(event) =>
                  updateManualField('transliteration', event.target.value)
                }
                placeholder="선택 입력"
                value={manualDraft.transliteration}
              />
            </label>

            <label className="field">
              <span>짧은 메모</span>
              <textarea
                onChange={(event) => updateManualField('notes', event.target.value)}
                placeholder="직접 메모를 남길 수 있습니다."
                value={manualDraft.notes}
              />
            </label>
          </section>

          <button className="secondary-action" type="submit">
            직접 입력한 내용으로 저장
          </button>
        </form>
      ) : null}
    </div>
  );
}
