import { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Loader2,
  Mic,
  Phone,
  Send,
  Share2,
  Square,
} from 'lucide-react';
import {
  AppLanguage,
  ChatMessage,
  FIXED_GREETING,
  LANGUAGES,
  MAX_HISTORY_MESSAGES,
  MAX_RECORD_SECONDS,
  apiAsk,
  apiHealth,
  apiSpeak,
  apiTranscribe,
  buildWhatsAppUrl,
  formatInr,
} from '../lib/janaVaani';

interface AndroidPhonePreviewProps {
  apiBaseUrl: string;
  queuedPrompt: { id: number; text: string } | null;
  onPromptConsumed: () => void;
}

export function AndroidPhonePreview({
  apiBaseUrl,
  queuedPrompt,
  onPromptConsumed,
}: AndroidPhonePreviewProps) {
  const [language, setLanguage] = useState<AppLanguage>('te');
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 1, role: 'assistant', text: FIXED_GREETING.te },
  ]);
  const [inputText, setInputText] = useState('');
  const [voiceReply, setVoiceReply] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const nextIdRef = useRef(2);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isMockMode = apiBaseUrl.trim() === '';

  useEffect(() => {
    let active = true;
    apiHealth(apiBaseUrl)
      .then((res) => {
        if (active) setLastUpdated(res.lastUpdated);
      })
      .catch(() => {
        // Keep previous lastUpdated if backend is unreachable.
      });
    return () => {
      active = false;
    };
  }, [apiBaseUrl]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isLoading]);

  useEffect(() => {
    return () => {
      stopTimer();
      stopPlayback();
      const rec = mediaRecorderRef.current;
      if (rec && rec.state !== 'inactive') {
        rec.stop();
      }
    };
  }, []);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const stopPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
  };

  const handleLanguageChange = (nextLang: AppLanguage) => {
    if (nextLang === language) return;
    stopPlayback();
    if (isRecording) {
      stopRecording(true);
    }
    const greetingId = nextIdRef.current++;
    setLanguage(nextLang);
    setMessages([
      { id: greetingId, role: 'assistant', text: FIXED_GREETING[nextLang] },
    ]);
    setInputText('');
    setNotice(null);
    setIsLoading(false);
  };

  const playBase64Audio = (audioBase64: string, mimeType: string) => {
    try {
      stopPlayback();
      const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => {
        if (audioRef.current === audio) audioRef.current = null;
      };
      void audio.play().catch(() => {
        // Keep text reply if autoplay or audio fails.
      });
    } catch {
      // Keep text reply on failure.
    }
  };

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || isLoading) return;

    const historySnapshot = messages
      .slice(-MAX_HISTORY_MESSAGES)
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg: ChatMessage = {
      id: nextIdRef.current++,
      role: 'user',
      text: question,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setNotice(null);
    setIsLoading(true);

    const response = await apiAsk(apiBaseUrl, question, language, historySnapshot);

    const replyMsg: ChatMessage = {
      id: nextIdRef.current++,
      role: 'assistant',
      text: response.reply,
      amounts: response.amounts,
      sources: response.sources,
      office: response.office,
      shareText: response.shareText,
      status: response.status,
    };

    setMessages((prev) => [...prev, replyMsg]);
    setLastUpdated(response.lastUpdated ?? lastUpdated);
    setIsLoading(false);

    if (voiceReply && response.reply && !isMockMode) {
      try {
        const audio = await apiSpeak(apiBaseUrl, response.reply, language);
        playBase64Audio(audio.audioBase64, audio.mimeType);
      } catch {
        // Speaking failure keeps text reply intact per PRD section 9.
      }
    }
  };

  useEffect(() => {
    if (!queuedPrompt) return;
    onPromptConsumed();
    void sendQuestion(queuedPrompt.text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queuedPrompt]);

  const stopRecording = (discard = false) => {
    stopTimer();
    setIsRecording(false);
    setRecordSeconds(0);
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (discard) {
      rec.ondataavailable = null;
      rec.onstop = null;
    }
    if (rec.state !== 'inactive') {
      rec.stop();
    }
  };

  const handleMicToggle = async () => {
    if (isLoading) return;
    if (isRecording) {
      stopRecording(false);
      return;
    }
    stopPlayback();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setNotice('Microphone is unavailable in this browser. Please type your question.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredType = MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = preferredType
        ? new MediaRecorder(stream, { mimeType: preferredType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        mediaRecorderRef.current = null;

        const blob = new Blob(chunksRef.current, {
          type: preferredType || 'audio/mp4',
        });
        chunksRef.current = [];

        if (blob.size === 0) {
          setNotice('No audio was captured. Please try again or type.');
          return;
        }

        if (isMockMode) {
          setNotice(
            'Audio recorded. Set API_BASE_URL to enable /api/transcribe, or type your question.'
          );
          return;
        }

        setIsLoading(true);
        setNotice(null);
        try {
          const result = await apiTranscribe(apiBaseUrl, blob, language);
          const clean = result.text.trim();
          if (!clean) {
            setIsLoading(false);
            setNotice('Could not hear speech clearly. Please try again or type.');
            return;
          }
          setInputText(clean);
          setIsLoading(false);
          await sendQuestion(clean);
        } catch {
          setIsLoading(false);
          setNotice('Voice transcription failed. Please type your question.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      setNotice(null);

      let elapsed = 0;
      timerRef.current = window.setInterval(() => {
        elapsed += 1;
        setRecordSeconds(elapsed);
        if (elapsed >= MAX_RECORD_SECONDS) {
          stopRecording(false);
        }
      }, 1000);
    } catch {
      setNotice('Microphone permission was refused. Please type your question below.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[430px] overflow-hidden rounded-[28px] border border-[#CBD4CF] bg-white shadow-[0_18px_45px_rgba(17,25,22,0.08)] flex flex-col h-[820px] max-h-[calc(100vh-120px)] min-h-[640px]">
      {/* 1. Header: జనవాణి · Jana Vaani */}
      <div className="bg-[#0B5D3B] px-4 py-3.5 text-white shrink-0">
        <h2 className="font-[var(--font-display)] text-[22px] leading-tight font-bold tracking-tight whitespace-nowrap truncate">
          జనవాణి · Jana Vaani
        </h2>
      </div>

      {/* 2. Language switch: తెలుగు | English | हिन्दी | Tenglish */}
      <div
        className="flex items-center gap-2 overflow-x-auto bg-[#F6F8F7] px-3 py-2 border-b border-[#D5DDD9] shrink-0 clean-scroll"
        role="tablist"
        aria-label="Language"
      >
        {LANGUAGES.map((lang) => {
          const active = language === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleLanguageChange(lang.code)}
              className={`min-h-[48px] px-3.5 rounded-lg text-[18px] whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0B5D3B] text-white border-[#0B5D3B] font-bold'
                  : 'bg-white text-[#111916] border-[#D5DDD9] font-medium hover:bg-[#E9F3EE]'
              }`}
            >
              {lang.label}
            </button>
          );
        })}
      </div>

      {/* 3. Chat stream */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-white clean-scroll">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex flex-col gap-2.5 ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`rounded-xl px-3.5 py-3 text-[18px] leading-[1.45] ${
                  isUser
                    ? 'max-w-[86%] bg-[#0B5D3B] text-white'
                    : 'max-w-[96%] bg-[#E9F3EE] text-[#111916]'
                }`}
              >
                {msg.text}
              </div>

              {/* 4. Exact card order under each reply */}
              {!isUser && msg.amounts && (
                <div className="w-[96%] rounded-xl border border-[#D5DDD9] bg-white px-3.5 py-3 space-y-2">
                  <div className="flex items-center justify-between text-[18px]">
                    <span className="text-[#47544F]">Planned</span>
                    <span className="font-bold text-[#111916] tabular-nums">
                      {formatInr(msg.amounts.planned)}
                    </span>
                  </div>
                  <div className="h-px bg-[#E3EAE6]" />
                  <div className="flex items-center justify-between text-[18px]">
                    <span className="text-[#47544F]">Spent</span>
                    <span className="font-bold text-[#111916] tabular-nums">
                      {formatInr(msg.amounts.spent)}
                    </span>
                  </div>
                  <div className="h-px bg-[#E3EAE6]" />
                  <div className="flex items-center justify-between text-[18px]">
                    <span className="font-bold text-[#111916]">Balance</span>
                    <span className="font-bold text-[#0B5D3B] tabular-nums">
                      {formatInr(msg.amounts.balance)}
                    </span>
                  </div>
                </div>
              )}

              {!isUser &&
                msg.sources &&
                msg.sources.length > 0 &&
                msg.sources.map((src, idx) => (
                  <div
                    key={`${msg.id}-src-${idx}`}
                    className={`w-[96%] rounded-xl border px-3.5 py-3 space-y-1.5 text-[18px] ${
                      src.isDemo
                        ? 'border-[#B42318] bg-[#FEF3F2]'
                        : 'border-[#D5DDD9] bg-[#F6F8F7]'
                    }`}
                  >
                    {src.isDemo && (
                      <div className="font-bold text-[#B42318]">DEMO DATA</div>
                    )}
                    <div className="font-semibold text-[#111916] leading-snug">
                      {src.title}
                    </div>
                    <div className="text-[#47544F]">{src.issuer}</div>
                    <div className="text-[#47544F] tabular-nums">
                      Last checked: {src.checkedOn}
                    </div>
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[48px] max-w-full items-center gap-1.5 text-[#0B5D3B] underline underline-offset-2"
                    >
                      <span className="truncate">{src.url}</span>
                      <ExternalLink className="h-4 w-4 shrink-0" />
                    </a>
                  </div>
                ))}

              {!isUser && msg.office && (
                <div className="w-[96%] rounded-xl border border-[#D5DDD9] bg-[#F6F8F7] px-3.5 py-3 space-y-2 text-[18px]">
                  <div className="font-bold text-[#111916] leading-snug">
                    {msg.office.name}
                  </div>
                  {msg.office.carry.length > 0 && (
                    <div className="text-[#47544F]">
                      Carry: {msg.office.carry.join(', ')}
                    </div>
                  )}
                  {msg.office.phone && (
                    <a
                      href={`tel:${msg.office.phone}`}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#0B5D3B] px-4 text-[18px] font-semibold text-white hover:bg-[#08472D] transition-colors"
                    >
                      <Phone className="h-5 w-5" />
                      <span className="tabular-nums">{msg.office.phone}</span>
                    </a>
                  )}
                </div>
              )}

              {!isUser && msg.shareText && (
                <a
                  href={buildWhatsAppUrl(msg.shareText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[48px] w-[96%] items-center justify-center gap-2 rounded-lg bg-[#1B873F] px-4 text-[18px] font-semibold text-white hover:bg-[#156E33] transition-colors"
                >
                  <Share2 className="h-5 w-5 shrink-0" />
                  <span>WhatsApp</span>
                </a>
              )}
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-center gap-2.5 py-2 text-[18px] text-[#47544F]">
            <Loader2 className="h-5 w-5 animate-spin text-[#0B5D3B]" />
            <span>Loading...</span>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {notice && (
        <div className="border-t border-[#D5DDD9] bg-[#F6F8F7] px-4 py-2.5 text-[18px] leading-snug text-[#111916] shrink-0">
          {notice}
        </div>
      )}

      {/* 5. Bottom controls */}
      <div className="border-t border-[#D5DDD9] bg-white px-3 py-3 space-y-2.5 shrink-0">
        <button
          type="button"
          onClick={handleMicToggle}
          disabled={isLoading}
          className={`flex min-h-[54px] w-full items-center justify-center gap-2 rounded-lg px-4 text-[18px] font-semibold text-white transition-colors cursor-pointer disabled:opacity-60 ${
            isRecording
              ? 'bg-[#B42318] hover:bg-[#912018]'
              : 'bg-[#0B5D3B] hover:bg-[#08472D]'
          }`}
        >
          {isRecording ? (
            <>
              <Square className="h-5 w-5 fill-white" />
              <span className="tabular-nums">
                Stop ({recordSeconds}s / {MAX_RECORD_SECONDS}s)
              </span>
            </>
          ) : (
            <>
              <Mic className="h-5 w-5" />
              <span>Speak</span>
            </>
          )}
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(inputText);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              if (notice) setNotice(null);
            }}
            placeholder="Ask about works, funds, RTI"
            className="min-h-[48px] flex-1 min-w-0 rounded-lg border border-[#D5DDD9] bg-white px-3 text-[18px] text-[#111916] placeholder:text-[#66736E] focus:border-[#0B5D3B] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || isLoading}
            className="flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#0B5D3B] px-4 text-[18px] font-semibold text-white hover:bg-[#08472D] transition-colors cursor-pointer disabled:opacity-50"
          >
            <Send className="h-5 w-5" />
            <span>Send</span>
          </button>
        </form>

        <label className="flex items-center justify-between cursor-pointer select-none min-h-[40px]">
          <span className="text-[18px] font-medium text-[#111916]">
            Voice reply
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={voiceReply}
            onClick={() => {
              const next = !voiceReply;
              if (!next) stopPlayback();
              setVoiceReply(next);
            }}
            className={`relative h-8 w-14 rounded-full transition-colors cursor-pointer ${
              voiceReply ? 'bg-[#0B5D3B]' : 'bg-[#CBD4CF]'
            }`}
          >
            <span
              className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white shadow transition-transform ${
                voiceReply ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </label>
      </div>

      {/* 6. Footer (exact wording from PRD section 9) */}
      <div className="border-t border-[#D5DDD9] bg-[#F6F8F7] px-4 py-2.5 text-[18px] leading-snug text-[#47544F] shrink-0">
        <div className="tabular-nums truncate">
          Records last updated: {lastUpdated ?? '—'}
        </div>
        <div className="text-[14px] leading-snug mt-1 text-[#47544F]">
          Independent student prototype. Not a government service and not linked to any party. Do not share OTP or Aadhaar.
        </div>
      </div>
    </div>
  );
}
