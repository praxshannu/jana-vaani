// The one page in PRD section 9. It shows what the backend returns and never answers by itself.
import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import {
  AppLanguage,
  ChatMessage,
  FIXED_ERROR,
  FIXED_GREETING,
  LANGUAGES,
  MAX_RECORD_SECONDS,
  apiAsk,
  apiHealth,
  apiSpeak,
  apiTranscribe,
  buildWhatsAppUrl,
  formatInr,
  historyFrom,
} from './lib/janaVaani';

const greeting = (language: AppLanguage): ChatMessage => ({
  id: 0,
  role: 'assistant',
  text: FIXED_GREETING[language],
  greeting: true,
});

// A silent clip: playing it during a tap lets phones play the spoken reply later.
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

export default function App() {
  const [language, setLanguage] = useState<AppLanguage>('te');
  const [messages, setMessages] = useState<ChatMessage[]>([greeting('te')]);
  const [text, setText] = useState('');
  const [voiceReply, setVoiceReply] = useState(true);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [notice, setNotice] = useState('');
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const nextId = useRef(1);
  const chat = useRef(0); // changes when the chat is cleared, so late replies are dropped
  const recorder = useRef<MediaRecorder | null>(null);
  const stopTimer = useRef(0);
  const player = useRef<HTMLAudioElement | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiHealth()
      .then((health) => setLastUpdated(health.lastUpdated))
      .catch(() => {});
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages, busy]);

  const unlockAudio = () => {
    player.current ??= new Audio();
    player.current.src = SILENCE;
    void player.current.play().catch(() => {});
  };

  const stopRecording = () => {
    window.clearTimeout(stopTimer.current);
    setRecording(false);
    if (recorder.current?.state === 'recording') recorder.current.stop();
  };

  const changeLanguage = (next: AppLanguage) => {
    if (next === language) return;
    chat.current += 1;
    player.current?.pause();
    stopRecording();
    setLanguage(next);
    setMessages([greeting(next)]);
    setText('');
    setNotice('');
    setBusy(false);
  };

  const ask = async (raw: string) => {
    const question = raw.trim();
    if (!question) return;
    const mine = chat.current;
    const history = historyFrom(messages);
    setMessages((all) => [...all, { id: nextId.current++, role: 'user', text: question }]);
    setText('');
    setNotice('');
    setBusy(true);

    const answer = await apiAsk(question, language, history);
    if (mine !== chat.current) return;
    setMessages((all) => [
      ...all,
      {
        id: nextId.current++,
        role: 'assistant',
        text: answer.reply,
        amounts: answer.amounts,
        sources: answer.sources,
        office: answer.office,
        shareText: answer.shareText,
      },
    ]);
    if (answer.lastUpdated) setLastUpdated(answer.lastUpdated);
    setBusy(false);

    if (!voiceReply || !player.current) return;
    try {
      const speech = await apiSpeak(answer.reply, language);
      if (mine !== chat.current) return;
      player.current.src = `data:${speech.mimeType};base64,${speech.audioBase64}`;
      await player.current.play();
    } catch {
      // The text reply stays on screen.
    }
  };

  const send = () => {
    if (busy || recording || !text.trim()) return;
    unlockAudio();
    void ask(text);
  };

  const toggleMic = async () => {
    if (recording) {
      unlockAudio();
      stopRecording();
      return;
    }
    if (busy) return;
    unlockAudio();
    const mine = chat.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ['audio/webm', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (event) => chunks.push(event.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        if (mine !== chat.current) return;
        setBusy(true);
        try {
          const audio = new Blob(chunks, { type: rec.mimeType || type });
          const heard = (await apiTranscribe(audio, language)).text.trim();
          if (mine !== chat.current) return;
          if (!heard) throw new Error('Nothing heard');
          await ask(heard);
        } catch {
          if (mine !== chat.current) return;
          setBusy(false);
          setNotice(FIXED_ERROR[language]);
        }
      };
      recorder.current = rec;
      rec.start();
      setRecording(true);
      setNotice('');
      stopTimer.current = window.setTimeout(stopRecording, MAX_RECORD_SECONDS * 1000);
    } catch {
      setNotice('Microphone is not available. Please type your question.');
    }
  };

  return (
    <div className="mx-auto flex h-dvh max-w-[480px] flex-col bg-white text-[18px]">
      <header className="shrink-0 bg-brand px-4 py-3 text-white">
        <h1 className="text-[22px] font-bold">జనవాణి · Jana Vaani</h1>
      </header>

      <div className="grid shrink-0 grid-cols-4 gap-1 border-b border-line p-2" role="group" aria-label="Language">
        {LANGUAGES.map(({ code, label }) => (
          <button
            key={code}
            type="button"
            aria-pressed={language === code}
            onClick={() => changeLanguage(code)}
            className={`min-h-12 rounded-lg border text-[18px] ${
              language === code ? 'border-brand bg-brand font-bold text-white' : 'border-line bg-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <main className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {messages.map((message) => (
          <Message key={message.id} message={message} />
        ))}
        {busy && <p aria-label="Waiting for the reply">…</p>}
        <div ref={end} />
      </main>

      <div className="shrink-0 space-y-2 border-t border-line p-3">
        {notice && (
          <p role="alert" className="text-demo">
            {notice}
          </p>
        )}
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          <button
            type="button"
            onClick={toggleMic}
            disabled={busy && !recording}
            aria-label={recording ? 'Stop recording' : 'Record a question'}
            className={`flex size-14 shrink-0 items-center justify-center rounded-full text-white disabled:opacity-40 ${
              recording ? 'animate-pulse bg-demo' : 'bg-brand'
            }`}
          >
            {recording ? <Square size={28} /> : <Mic size={30} />}
          </button>
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={500}
            aria-label="Your question"
            className="min-h-12 min-w-0 flex-1 rounded-lg border border-line px-3 text-[18px]"
          />
          <button type="submit" disabled={busy || recording} className="min-h-12 rounded-lg bg-brand px-4 font-bold text-white disabled:opacity-40">
            Send
          </button>
        </form>
        <label className="flex min-h-12 items-center justify-between">
          Voice reply
          <input
            type="checkbox"
            role="switch"
            checked={voiceReply}
            onChange={(event) => {
              setVoiceReply(event.target.checked);
              if (!event.target.checked) player.current?.pause();
            }}
            className="size-7 accent-brand"
          />
        </label>
      </div>

      <footer className="shrink-0 border-t border-line px-3 py-2 text-center text-[18px] leading-snug text-muted">
        <p>Records last updated: {lastUpdated ?? 'not yet'}</p>
        <p>Independent student prototype. Not a government service and not linked to any party. Do not share OTP or Aadhaar.</p>
      </footer>
    </div>
  );
}

function Message({ message }: { message: ChatMessage }) {
  const { role, text, amounts, sources, office, shareText } = message;
  if (role === 'user') {
    return <p className="ml-auto w-fit max-w-[85%] rounded-2xl bg-brand-soft px-4 py-2 break-words">{text}</p>;
  }
  return (
    <div className="max-w-[92%] space-y-2">
      <p className="w-fit rounded-2xl border border-line px-4 py-2 break-words">{text}</p>

      {amounts && (
        <dl className="rounded-xl border border-line p-3">
          {(
            [
              ['Planned', amounts.planned],
              ['Spent', amounts.spent],
              ['Balance', amounts.balance],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt>{label}</dt>
              <dd className="font-bold">{formatInr(value)}</dd>
            </div>
          ))}
        </dl>
      )}

      {sources?.map((source) => (
        <div key={source.url + source.title} className="rounded-xl border border-line p-3 break-words">
          {source.isDemo && <p className="font-bold text-demo">DEMO DATA</p>}
          <p className="font-bold">{source.title}</p>
          <p>{source.issuer}</p>
          <p className="text-muted">Last checked {source.checkedOn}</p>
          <a href={source.url} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center text-brand underline">
            Open source
          </a>
        </div>
      ))}

      {office && (
        <div className="rounded-xl border border-brand p-3">
          <p className="font-bold">{office.name}</p>
          <ul className="list-disc pl-5">
            {office.carry.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {office.phone && (
            <a href={`tel:${office.phone}`} className="mt-2 flex min-h-12 items-center justify-center rounded-lg bg-brand font-bold text-white">
              Call {office.phone}
            </a>
          )}
        </div>
      )}

      {shareText && (
        <a
          href={buildWhatsAppUrl(shareText)}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-12 items-center justify-center rounded-lg bg-whatsapp font-bold text-white"
        >
          WhatsApp
        </a>
      )}
    </div>
  );
}
