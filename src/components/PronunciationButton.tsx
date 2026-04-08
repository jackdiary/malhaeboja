import { SupportedLanguage } from '../domain/types';
import { pronunciationPlayer } from '../services/audio/pronunciationPlayer';

export function PronunciationButton({
  language,
  text,
  title = '발음 듣기',
  rate = 0.95,
}: {
  language: SupportedLanguage;
  text: string;
  title?: string;
  rate?: number;
}) {
  const disabled = !pronunciationPlayer.canSpeak() || !text.trim();

  return (
    <button
      aria-label={title}
      className="icon-action"
      disabled={disabled}
      onClick={() => {
        pronunciationPlayer.speak(language, text, rate);
      }}
      title={
        disabled
          ? '이 브라우저에서는 음성 재생을 사용할 수 없습니다.'
          : title
      }
      type="button"
    >
      <span aria-hidden="true">🔊</span>
    </button>
  );
}
