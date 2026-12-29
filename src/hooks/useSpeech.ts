// Plays replies aloud. Only the newest request may play, so an old reply never talks over a new one.
import { useRef, useState } from 'react';
import { AppLanguage, apiSpeak } from '../lib/janaVaani';

// A silent clip: playing it during a tap lets phones play the spoken reply later.
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

export function useSpeech() {
  const player = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);
  const heard = useRef(new Map<string, string>()); // already fetched, so "Listen" again is free
  const [playing, setPlaying] = useState<number | null>(null);

  const stop = () => {
    turn.current += 1;
    player.current?.pause();
    setPlaying(null);
  };

  // Call this from a tap.
  const unlock = () => {
    stop();
    player.current ??= new Audio();
    player.current.src = SILENCE;
    void player.current.play().catch(() => {});
  };

  // False when the voice could not be fetched or played.
  const play = async (id: number, text: string, language: AppLanguage): Promise<boolean> => {
    if (!player.current) return false;
    stop();
    const mine = turn.current;
    setPlaying(id);
    try {
      const key = `${language} ${text}`;
      let source = heard.current.get(key);
      if (!source) {
        const speech = await apiSpeak(text, language);
        source = `data:${speech.mimeType};base64,${speech.audioBase64}`;
        heard.current.set(key, source);
      }
      if (mine !== turn.current) return true;
      player.current.src = source;
      player.current.onended = () => mine === turn.current && setPlaying(null);
      await player.current.play();
      return true;
    } catch {
      if (mine !== turn.current) return true;
      setPlaying(null);
      return false;
    }
  };

  return { playing, play, stop, unlock };
}
