// The chat from PRD section 9, plus Explore and How it works. The chat shows what the backend
// returns and never answers by itself.
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { BookOpen, Compass, MessageCircle, Mic, SendHorizontal, Square } from 'lucide-react';
import Message from './components/Message';
import { COPY } from './lib/copy';
import { SUGGESTIONS } from './lib/examples';
import { formatWhen } from './lib/when';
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
  historyFrom,
} from './lib/janaVaani';

// The village records come with these two pages, so the chat loads without them.
const Explore = lazy(() => import('./components/Explore'));
const HowItWorks = lazy(() => import('./components/HowItWorks'));

const TABS = [
  { id: 'ask', Icon: MessageCircle },
  { id: 'explore', Icon: Compass },
  { id: 'how', Icon: BookOpen },
] as const;
type Tab = (typeof TABS)[number]['id'];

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
  const [tab, setTab] = useState<Tab>('ask');
  const copy = COPY[language];

  const nextId = useRef(1);
  const chat = useRef(0); // changes when the chat is cleared, so late replies are dropped
  const recorder = useRef<MediaRecorder | null>(null);
  const stopTimer = useRef(0);
  const player = useRef<HTMLAudioElement | null>(null);
  const chatBox = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    apiHealth()
      .then((health) => setLastUpdated(health.lastUpdated))
      .catch(() => {});
  }, []);

  // Scrolls only the chat, never the whole page. Runs again when the chat tab is shown.
  useEffect(() => {
    const box = chatBox.current;
    if (box) box.scrollTop = messages.length > 1 ? box.scrollHeight : 0;
  }, [messages, busy, tab]);

  useEffect(() => {
    document.documentElement.lang = language === 'tenglish' ? 'te' : language;
  }, [language]);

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

  // A question tapped on another page, or under the greeting.
  const askNow = (question: string) => {
    setTab('ask');
    if (busy || recording) {
      setText(question);
      return;
    }
    unlockAudio();
    void ask(question);
  };

  const draft = (words: string) => {
    setTab('ask');
    setText(words);
    window.setTimeout(() => input.current?.focus(), 0);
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
    <div className="relative flex h-dvh flex-col overflow-clip bg-page text-[18px]">
      <header className="muggu shrink-0 bg-brand-deep px-4 pt-3 pb-3 text-white lg:flex lg:items-center lg:justify-between lg:px-8">
        <div>
          <h1 className="display text-[24px] leading-tight">జనవాణి · Jana Vaani</h1>
          <p className="text-[16px] leading-snug text-white/85 max-sm:hidden">{copy.tagline}</p>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-1 rounded-2xl bg-black/25 p-1 lg:mt-0 lg:w-[440px]" role="group" aria-label="Language">
          {LANGUAGES.map(({ code, label }) => (
            <button
              key={code}
              type="button"
              aria-pressed={language === code}
              onClick={() => changeLanguage(code)}
              className="min-h-12 rounded-xl aria-pressed:bg-white aria-pressed:font-bold aria-pressed:text-brand"
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <nav className="grid shrink-0 grid-cols-3 border-b border-line bg-white lg:flex lg:px-6" aria-label="Pages">
        {TABS.map(({ id, Icon }) => (
          <button
            key={id}
            type="button"
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => setTab(id)}
            className={`flex min-h-12 items-center justify-center gap-1.5 border-b-4 px-2 leading-tight lg:px-5 ${
              tab === id ? 'border-brand font-bold text-brand' : 'border-transparent text-muted'
            } ${id === 'ask' ? 'lg:hidden' : ''} ${id === 'how' && tab === 'ask' ? 'lg:border-brand lg:font-bold lg:text-brand' : ''}`}
          >
            <Icon size={20} className="shrink-0 max-sm:hidden" aria-hidden />
            {copy.tabs[id]}
          </button>
        ))}
      </nav>

      {/* On a wide screen the chat stays beside the other pages. */}
      <div className="flex min-h-0 flex-1 justify-center">
        <div className={`relative min-w-0 flex-1 overflow-y-auto ${tab === 'ask' ? 'hidden lg:block' : ''}`}>
          <div className="mx-auto max-w-[880px]">
            <Suspense fallback={<Typing />}>
              {tab === 'explore' ? (
                <Explore language={language} copy={copy} onAsk={askNow} onDraft={draft} />
              ) : (
                <HowItWorks copy={copy} lastUpdated={lastUpdated} onStart={() => setTab('ask')} />
              )}
            </Suspense>
          </div>
        </div>

        <div
          className={`min-h-0 w-full max-w-[560px] flex-col bg-white lg:flex lg:w-[460px] lg:shrink-0 lg:border-l lg:border-line ${
            tab === 'ask' ? 'flex' : 'hidden'
          }`}
        >
          <main ref={chatBox} className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-page p-4" aria-live="polite">
            {messages.map((message) => (
              <Message key={message.id} message={message} copy={copy} />
            ))}
            {messages.length === 1 && !busy && (
              <div className="rise pt-2">
                <p className="mb-2 text-[16px] text-muted">{copy.tryAsking}</p>
                <div className="flex flex-col items-start gap-2">
                  {SUGGESTIONS[language].map((question) => (
                    <button key={question} type="button" onClick={() => askNow(question)} className="chip text-left text-[18px]!">
                      {question}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {busy && <Typing />}
          </main>

          <div className="shrink-0 space-y-1 border-t border-line p-3">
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
                className={`flex size-14 shrink-0 items-center justify-center rounded-full text-white shadow-card disabled:opacity-40 ${
                  recording ? 'ringing bg-demo' : 'bg-brand'
                }`}
              >
                {recording ? <Square size={28} /> : <Mic size={30} />}
              </button>
              <input
                ref={input}
                value={text}
                onChange={(event) => setText(event.target.value)}
                maxLength={500}
                aria-label="Your question"
                placeholder={copy.placeholder}
                className="min-h-12 min-w-0 flex-1 rounded-full border border-line px-4"
              />
              <button type="submit" disabled={busy || recording} aria-label={copy.send} className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand text-white disabled:opacity-40">
                <SendHorizontal size={22} aria-hidden />
              </button>
            </form>
            <label className="flex min-h-12 items-center justify-between px-1">
              {copy.voice}
              <input
                type="checkbox"
                role="switch"
                checked={voiceReply}
                onChange={(event) => {
                  setVoiceReply(event.target.checked);
                  if (!event.target.checked) player.current?.pause();
                }}
                className="switch"
              />
            </label>
          </div>
        </div>
      </div>

      <footer className="shrink-0 border-t border-line bg-white px-3 py-1.5 text-center text-[16px] leading-tight text-muted">
        <p>Records last updated: {lastUpdated ? formatWhen(lastUpdated) : 'not yet'}</p>
        <p>Independent student prototype. Not a government service and not linked to any party. Do not share OTP or Aadhaar.</p>
      </footer>
    </div>
  );
}

function Typing() {
  return (
    <p aria-label="Waiting for the reply" className="flex w-fit gap-1.5 rounded-3xl border border-line bg-white px-4 py-4">
      {[0, 150, 300].map((delay) => (
        <i key={delay} className="dot size-2 rounded-full bg-brand" style={{ animationDelay: `${delay}ms` }} />
      ))}
    </p>
  );
}
