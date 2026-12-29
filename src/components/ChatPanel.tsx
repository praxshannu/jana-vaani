// The chat from PRD section 9: messages, then the mic, text box, Send and the voice switch.
import { ReactNode, RefObject, useEffect, useRef } from 'react';
import { Mic, RotateCcw, SendHorizontal, Square } from 'lucide-react';
import Message from './Message';
import Typing from './Typing';
import type { Copy } from '../lib/copy';
import { SUGGESTIONS } from '../lib/examples';
import { AppLanguage, ChatMessage, MAX_RECORD_SECONDS } from '../lib/janaVaani';

interface Props {
  language: AppLanguage;
  copy: Copy;
  shown: boolean;
  messages: ChatMessage[];
  busy: boolean;
  recording: boolean;
  seconds: number;
  playing: number | null;
  notice: string;
  text: string;
  voiceReply: boolean;
  input: RefObject<HTMLInputElement | null>;
  onText: (text: string) => void;
  onSend: () => void;
  onAsk: (question: string) => void;
  onMic: () => void;
  onListen: (message: ChatMessage) => void;
  onRetry: (message: ChatMessage) => void;
  onReport: (id: string) => void;
  onNewChat: () => void;
  onVoiceReply: (on: boolean) => void;
}

export default function ChatPanel(props: Props) {
  const { language, copy, shown, messages, busy, recording, seconds, notice, text, voiceReply } = props;
  const box = useRef<HTMLElement>(null);

  // Scrolls only the chat, never the whole page. A new reply is shown from its first line.
  useEffect(() => {
    const chat = box.current;
    const last = messages.at(-1);
    if (!chat || !last) return;
    if (messages.length === 1) chat.scrollTop = 0;
    else if (last.role === 'assistant' && !busy) {
      const reply = chat.querySelector(`[data-id="${last.id}"]`);
      if (reply) chat.scrollTop += reply.getBoundingClientRect().top - chat.getBoundingClientRect().top - 12;
    } else chat.scrollTop = chat.scrollHeight;
  }, [messages, busy, shown]);

  const wrap = (children: ReactNode) => (
    <div className={`min-h-0 w-full max-w-[560px] flex-col bg-white lg:flex lg:w-[460px] lg:shrink-0 lg:border-l lg:border-line ${shown ? 'flex' : 'hidden'}`}>{children}</div>
  );

  return wrap(
    <>
      <main ref={box} className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-page p-4" role="log" aria-live="polite">
        {messages.map((message) => (
          <div key={message.id} data-id={message.id}>
            <Message
              message={message}
              copy={copy}
              language={language}
              onReport={props.onReport}
              playing={props.playing === message.id}
              onListen={props.onListen}
              onRetry={busy ? undefined : props.onRetry}
            />
          </div>
        ))}
        {messages.length === 1 && !busy && (
          <div className="rise pt-2">
            <p className="mb-2 text-[16px] text-muted">{copy.tryAsking}</p>
            <div className="flex flex-col items-start gap-2">
              {SUGGESTIONS[language].map((question) => (
                <button key={question} type="button" onClick={() => props.onAsk(question)} className="chip text-left text-[18px]!">
                  {question}
                </button>
              ))}
            </div>
          </div>
        )}
        {busy && <Typing label={copy.waiting} />}
      </main>

      <div className="shrink-0 space-y-1 border-t border-line p-3">
        {notice && (
          <p role="alert" className="text-demo">
            {notice}
          </p>
        )}
        {recording && (
          <p className="text-center text-[16px] text-demo tabular-nums" aria-hidden>
            {seconds}s / {MAX_RECORD_SECONDS}s
          </p>
        )}
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            props.onSend();
          }}
        >
          <button
            type="button"
            onClick={props.onMic}
            disabled={busy && !recording}
            aria-label={recording ? copy.stopRecording : copy.record}
            className={`flex size-14 shrink-0 items-center justify-center rounded-full text-white shadow-card disabled:opacity-40 ${
              recording ? 'ringing bg-demo' : 'bg-brand'
            }`}
          >
            {recording ? <Square size={28} aria-hidden /> : <Mic size={30} aria-hidden />}
          </button>
          <input
            ref={props.input}
            value={text}
            onChange={(event) => props.onText(event.target.value)}
            maxLength={500}
            aria-label={copy.yourQuestion}
            placeholder={copy.placeholder}
            enterKeyHint="send"
            className="min-h-12 min-w-0 flex-1 rounded-full border border-line px-4"
          />
          <button
            type="submit"
            disabled={busy || recording || !text.trim()}
            aria-label={copy.send}
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand text-white disabled:opacity-40"
          >
            <SendHorizontal size={22} aria-hidden />
          </button>
        </form>
        <div className="flex min-h-12 items-center justify-between gap-3 px-1">
          <button
            type="button"
            onClick={props.onNewChat}
            className={`inline-flex min-h-12 items-center gap-1.5 text-[16px] text-brand ${messages.length > 1 ? '' : 'invisible'}`}
          >
            <RotateCcw size={18} aria-hidden />
            {copy.newChat}
          </button>
          <label className="flex min-h-12 items-center gap-3">
            {copy.voice}
            <input type="checkbox" role="switch" checked={voiceReply} onChange={(event) => props.onVoiceReply(event.target.checked)} className="switch" />
          </label>
        </div>
      </div>
    </>,
  );
}
