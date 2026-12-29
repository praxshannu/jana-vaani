// The chat from PRD section 9, plus Explore and How it works. This file joins the pieces: the chat
// (useChat), the mic (useRecorder) and the voice (useSpeech).
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import ChatPanel from './components/ChatPanel';
import ErrorBoundary from './components/ErrorBoundary';
import Header from './components/Header';
import Typing from './components/Typing';
import { useChat } from './hooks/useChat';
import { useRecorder } from './hooks/useRecorder';
import { useSpeech } from './hooks/useSpeech';
import { useTab } from './hooks/useTab';
import { COPY } from './lib/copy';
import { AppLanguage, ChatMessage, FIXED_ERROR, apiHealth, apiTranscribe } from './lib/janaVaani';
import { formatWhen } from './lib/when';

// The village records come with these two pages, so the chat loads without them.
const Explore = lazy(() => import('./components/Explore'));
const HowItWorks = lazy(() => import('./components/HowItWorks'));
const Reports = lazy(() => import('./components/Reports'));
const Admin = lazy(() => import('./components/Admin'));

const REPORT_VOICE = -1; // no chat message has this number

export default function App() {
  const [language, setLanguage] = useState<AppLanguage>('te');
  const [text, setText] = useState('');
  const [voiceReply, setVoiceReply] = useState(true);
  const [notice, setNotice] = useState('');
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [tab, setTab, detail] = useTab();
  const input = useRef<HTMLInputElement>(null);
  const copy = COPY[language];

  const chat = useChat(language, setLastUpdated);
  const speech = useSpeech();
  const wantsVoice = useRef(voiceReply);
  wantsVoice.current = voiceReply;

  // Speaks a new reply when the voice switch is on. A failure leaves the text on screen.
  const say = (reply: ChatMessage | null) => {
    if (reply && wantsVoice.current) void speech.play(reply.id, reply.text, language);
  };

  const ask = async (question: string) => {
    setText('');
    setNotice('');
    say(await chat.ask(question));
  };

  const mic = useRecorder(
    async (audio) => {
      const mine = chat.session.current;
      chat.setBusy(true);
      try {
        const heard = (await apiTranscribe(audio, language)).text.trim();
        if (mine !== chat.session.current) return;
        if (!heard) throw new Error('Nothing heard');
        await ask(heard);
      } catch {
        if (mine !== chat.session.current) return;
        chat.setBusy(false);
        setNotice(FIXED_ERROR[language]);
      }
    },
    () => setNotice(copy.micUnavailable),
  );

  useEffect(() => {
    apiHealth()
      .then((health) => setLastUpdated(health.lastUpdated))
      .catch(() => {});
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === 'tenglish' ? 'te' : language;
  }, [language]);

  const reset = (next: AppLanguage) => {
    mic.cancel();
    speech.stop();
    chat.clear(next);
    setText('');
    setNotice('');
  };

  const changeLanguage = (next: AppLanguage) => {
    if (next === language) return;
    reset(next);
    setLanguage(next);
  };

  const waiting = chat.busy || mic.recording;

  // A question tapped on another page, or under the greeting.
  const askNow = (question: string) => {
    setTab('ask');
    if (waiting) return setText(question);
    speech.unlock();
    void ask(question);
  };

  const send = () => {
    if (waiting || !text.trim()) return;
    speech.unlock();
    void ask(text.trim());
  };

  const draft = (words: string) => {
    setTab('ask');
    setText(words);
    window.setTimeout(() => input.current?.focus(), 0);
  };

  const toggleMic = () => {
    if (mic.recording) {
      speech.unlock();
      mic.stop();
      return;
    }
    if (chat.busy) return;
    speech.unlock();
    setNotice('');
    void mic.start();
  };

  const listen = async (message: ChatMessage) => {
    if (speech.playing === message.id) return speech.stop();
    if (mic.recording) return; // the mic would hear it
    speech.unlock();
    setNotice('');
    if (!(await speech.play(message.id, message.text, language))) setNotice(copy.voiceUnavailable);
  };

  const listenReport = async (words: string) => {
    if (speech.playing === REPORT_VOICE) return speech.stop();
    if (mic.recording) return;
    speech.unlock();
    setNotice('');
    if (!(await speech.play(REPORT_VOICE, words, language))) setNotice(copy.voiceUnavailable);
  };

  const retry = async (failed: ChatMessage) => {
    if (waiting) return;
    speech.unlock();
    setNotice('');
    say(await chat.retry(failed));
  };

  return (
    <div className="relative flex h-dvh flex-col overflow-clip bg-page text-[18px]">
      <Header language={language} copy={copy} tab={tab} onLanguage={changeLanguage} onTab={setTab} />

      {/* On a wide screen the chat stays beside the other pages. */}
      <div className="flex min-h-0 flex-1 justify-center">
        <div className={`relative min-w-0 flex-1 overflow-y-auto ${tab === 'ask' ? 'hidden lg:block' : ''}`}>
          <div className="mx-auto max-w-[880px]">
            <ErrorBoundary key={tab === 'ask' ? 'how' : tab} message={copy.loadFailed} action={copy.reload}>
              <Suspense fallback={<Typing label={copy.waiting} />}>
                {tab === 'reports' ? (
                  <Reports
                    id={detail}
                    language={language}
                    copy={copy}
                    playing={speech.playing === REPORT_VOICE}
                    onOpen={(id) => setTab('reports', id)}
                    onAsk={(question, memory) => {
                      chat.about(memory);
                      askNow(question);
                    }}
                    onListen={listenReport}
                  />
                ) : tab === 'explore' ? (
                  <Explore language={language} copy={copy} onAsk={askNow} onDraft={draft} />
                ) : tab === 'admin' ? (
                  <Admin />
                ) : (
                  <HowItWorks copy={copy} lastUpdated={lastUpdated} onStart={() => setTab('ask')} onSources={() => setTab('admin')} />
                )}
              </Suspense>
            </ErrorBoundary>
          </div>
        </div>

        <ChatPanel
          language={language}
          copy={copy}
          shown={tab === 'ask'}
          messages={chat.messages}
          busy={chat.busy}
          recording={mic.recording}
          seconds={mic.seconds}
          playing={speech.playing}
          notice={notice}
          text={text}
          voiceReply={voiceReply}
          input={input}
          onText={setText}
          onSend={send}
          onAsk={askNow}
          onMic={toggleMic}
          onListen={listen}
          onRetry={retry}
          onReport={(id) => setTab('reports', id)}
          onNewChat={() => reset(language)}
          onVoiceReply={(on) => {
            setVoiceReply(on);
            if (!on) speech.stop();
          }}
        />
      </div>

      <footer className="shrink-0 border-t border-line bg-white px-3 py-1.5 text-center text-[16px] leading-tight text-muted">
        <p>Records last updated: {lastUpdated ? formatWhen(lastUpdated) : 'not yet'}</p>
        <p>Independent student prototype. Not a government service and not linked to any party. Do not share OTP or Aadhaar.</p>
      </footer>
    </div>
  );
}
