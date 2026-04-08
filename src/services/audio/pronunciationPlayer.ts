import { LANGUAGE_META, SupportedLanguage } from '../../domain/types';

interface PronunciationPlayer {
  canSpeak(): boolean;
  speak(language: SupportedLanguage, text: string, rate?: number): boolean;
}

class BrowserPronunciationPlayer implements PronunciationPlayer {
  canSpeak(): boolean {
    return (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    );
  }

  speak(language: SupportedLanguage, text: string, rate = 0.95): boolean {
    const normalizedText = text.trim();

    if (!this.canSpeak() || !normalizedText) {
      return false;
    }

    const utterance = new SpeechSynthesisUtterance(normalizedText);
    utterance.lang = LANGUAGE_META[language].ttsLocale;
    utterance.rate = language === 'arabic' ? Math.min(rate, 0.92) : rate;
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = voices.find((voice) =>
      voice.lang.toLowerCase().startsWith(utterance.lang.toLowerCase().slice(0, 2)),
    );

    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    return true;
  }
}

export const pronunciationPlayer: PronunciationPlayer =
  new BrowserPronunciationPlayer();
