// One recording at a time, stopped by a tap or after the longest length the backend takes.
import { useEffect, useRef, useState } from 'react';
import { MAX_RECORD_SECONDS } from '../lib/janaVaani';

export function useRecorder(onRecorded: (audio: Blob) => void, onUnavailable: () => void) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const starting = useRef(false); // the permission prompt is open: a second tap must not start another
  const session = useRef(0);
  const timer = useRef(0);

  const stop = () => {
    window.clearInterval(timer.current);
    setRecording(false);
    if (recorder.current?.state === 'recording') recorder.current.stop();
  };

  // Stops and throws the sound away.
  const cancel = () => {
    session.current += 1;
    stop();
  };

  const start = async () => {
    if (starting.current || recorder.current?.state === 'recording') return;
    starting.current = true;
    const mine = session.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((track) => track.stop());
      if (mine !== session.current) return release();
      const type = ['audio/webm', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (event) => chunks.push(event.data);
      rec.onstop = () => {
        release();
        if (mine === session.current) onRecorded(new Blob(chunks, { type: rec.mimeType || type }));
      };
      recorder.current = rec;
      rec.start();
      setRecording(true);
      setSeconds(0);
      const began = Date.now();
      timer.current = window.setInterval(() => {
        const passed = Math.floor((Date.now() - began) / 1000);
        setSeconds(passed);
        if (passed >= MAX_RECORD_SECONDS) stop();
      }, 250);
    } catch {
      if (mine === session.current) onUnavailable();
    } finally {
      starting.current = false;
    }
  };

  useEffect(() => cancel, []);

  return { recording, seconds, start, stop, cancel };
}
