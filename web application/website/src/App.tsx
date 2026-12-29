import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  askQuestion,
  fetchHealth,
  speakText,
  transcribeAudio,
} from "./api";
import { AIVoiceInput } from "./components/ui/ai-voice-input";
import { CinematicHero } from "./components/ui/cinematic-hero";
import { API_BASE_URL } from "./config";

gsap.registerPlugin(ScrollTrigger);
import {
  GREETING_BY_LANG,
  LANGUAGE_OPTIONS,
  UI_LABELS,
  formatINR,
} from "./copy";
import type { ChatMessage, HistoryMessage, Language } from "./types";

const MAX_RECORDING_SECONDS = 25;
const STORAGE_PREFIX = "jana-vaani-chat-v1-";

function loadStoredMessages(language: Language): ChatMessage[] {
  try {
    const raw = window.sessionStorage.getItem(`${STORAGE_PREFIX}${language}`);
    if (!raw) return [createGreeting(language)];
    const parsed = JSON.parse(raw) as ChatMessage[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createGreeting(language)];
    }
    return parsed;
  } catch {
    return [createGreeting(language)];
  }
}

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createGreeting(language: Language): ChatMessage {
  return {
    id: makeId(),
    role: "assistant",
    text: GREETING_BY_LANG[language],
    status: "answered",
  };
}

function formatUpdatedTimestamp(iso: string | null): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function App() {
  // Default language is Telugu per Spec Section 8; restore session memory if present
  const [language, setLanguage] = useState<Language>("te");
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    typeof window !== "undefined" ? loadStoredMessages("te") : [createGreeting("te")],
  );
  const [inputText, setInputText] = useState("");
  const [voiceReply, setVoiceReply] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [recordsCount, setRecordsCount] = useState<number>(0);
  const [isAssistantVisible, setIsAssistantVisible] = useState(false);
  const assistantRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const labels = UI_LABELS[language];

  useEffect(() => {
    let active = true;
    fetchHealth().then((health) => {
      if (!active || !health) return;
      if (health.lastUpdated) setLastUpdated(health.lastUpdated);
      if (typeof health.records === "number") setRecordsCount(health.records);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const el = assistantRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsAssistantVisible(entry.isIntersecting);
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Scroll-linked 3D elevation + mouse-tracking sheen matching CinematicHero
  useEffect(() => {
    const section = assistantRef.current;
    const shell = shellRef.current;
    if (!section || !shell) return;

    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(
        shell,
        { y: 64, scale: 0.94, rotationX: 5, opacity: 0.25 },
        {
          y: 0,
          scale: 1,
          rotationX: 0,
          opacity: 1,
          ease: "power3.out",
          scrollTrigger: {
            trigger: section,
            start: "top 92%",
            end: "top 35%",
            scrub: 0.8,
          },
        },
      );
    });

    const handleMove = (e: MouseEvent) => {
      const rect = shell.getBoundingClientRect();
      shell.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
      shell.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
    };

    shell.addEventListener("mousemove", handleMove);
    return () => {
      shell.removeEventListener("mousemove", handleMove);
      mm.revert();
    };
  }, []);

  function scrollToAssistant(e?: React.MouseEvent) {
    e?.preventDefault();
    assistantRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending, isTranscribing]);

  // Persist conversational memory per language for the active browser session
  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        `${STORAGE_PREFIX}${language}`,
        JSON.stringify(messages.slice(-40)),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [language, messages]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioRef.current?.pause();
    };
  }, []);

  function handleLanguageSwitch(nextLang: Language) {
    if (nextLang === language) return;
    stopRecordingSilently();
    audioRef.current?.pause();
    setLanguage(nextLang);
    // Switching language clears the chat per Spec Section 8
    try {
      window.sessionStorage.removeItem(`${STORAGE_PREFIX}${nextLang}`);
    } catch {
      // Ignore storage errors
    }
    setMessages([createGreeting(nextLang)]);
    setInputText("");
    setStatusNotice(null);
  }

  function handleClearChat() {
    stopRecordingSilently();
    audioRef.current?.pause();
    try {
      window.sessionStorage.removeItem(`${STORAGE_PREFIX}${language}`);
    } catch {
      // Ignore storage errors
    }
    setMessages([createGreeting(language)]);
    setInputText("");
    setStatusNotice(null);
  }

  function stopRecordingSilently() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setIsRecording(false);
    setRecordSeconds(0);
  }

  async function maybeSpeakReply(text: string, lang: Language) {
    if (!voiceReply || !API_BASE_URL) return;
    try {
      const { audioBase64, mimeType } = await speakText({ text, language: lang });
      audioRef.current?.pause();
      const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
      audioRef.current = audio;
      await audio.play();
    } catch {
      // On TTS error, keep text visible (Spec Section 8)
      setStatusNotice({ text: UI_LABELS[lang].ttsError, isError: false });
    }
  }

  async function submitQuestion(rawQuestion: string) {
    const question = rawQuestion.trim();
    if (!question || isSending) return;

    setStatusNotice(null);
    setInputText("");

    // Skip initial greeting so all 6 history slots hold real conversational turns
    const priorHistory: HistoryMessage[] = messages
      .slice(1)
      .slice(-6)
      .map((m) => ({
        role: m.role,
        text: m.text,
      }));

    const userMsg: ChatMessage = {
      id: makeId(),
      role: "user",
      text: question,
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);

    try {
      const res = await askQuestion({
        question,
        language,
        history: priorHistory,
      });

      if (res.lastUpdated) {
        setLastUpdated(res.lastUpdated);
      }

      const assistantMsg: ChatMessage = {
        id: makeId(),
        role: "assistant",
        text: res.reply,
        amounts: res.amounts,
        sources: res.sources,
        office: res.office,
        shareText: res.shareText,
        status: res.status,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (res.reply) {
        void maybeSpeakReply(res.reply, language);
      }
    } finally {
      setIsSending(false);
    }
  }

  async function handleMicClick() {
    if (isSending || isTranscribing) return;

    if (isRecording) {
      mediaRecorderRef.current?.stop();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setStatusNotice({ text: labels.micUnsupported, isError: true });
      return;
    }

    setStatusNotice(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setIsRecording(false);
        setRecordSeconds(0);

        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size === 0) return;

        setIsTranscribing(true);
        try {
          const text = await transcribeAudio({ audioBlob: blob, language });
          setIsTranscribing(false);
          await submitQuestion(text);
        } catch {
          setIsTranscribing(false);
          setStatusNotice({ text: labels.transcribeError, isError: true });
        }
      };

      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);

      let elapsed = 0;
      timerRef.current = window.setInterval(() => {
        elapsed += 1;
        setRecordSeconds(elapsed);
        if (elapsed >= MAX_RECORDING_SECONDS) {
          recorder.stop();
        }
      }, 1000);
    } catch {
      setStatusNotice({ text: labels.micDenied, isError: true });
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitQuestion(inputText);
  }

  const showQuickPrompts = messages.length === 1 && !isSending && !isTranscribing;

  return (
    <div className="w-full min-h-screen bg-background overflow-x-clip">
      <a
        href="#assistant"
        onClick={scrollToAssistant}
        className={`floating-skip-btn${isAssistantVisible ? " is-hidden" : ""}`}
      >
        <span>ప్రశ్న అడగండి · Open Chat ↓</span>
      </a>

      <CinematicHero
        brandName="Jana Vaani"
        tagline1="Ask your government,"
        tagline2="in your own voice."
        cardHeading="Records, verified."
        cardDescription={
          <>
            <span className="text-white font-semibold">Jana Vaani (జనవాణి)</span>{" "}
            searches official government reports, checks every digit before
            speaking, and replies in Telugu, English, Hindi, and Tenglish.
          </>
        }
        metricValue={recordsCount > 0 ? recordsCount : 4}
        metricLabel="Indexed Records"
        metricSublabel="Supabase + FTS + Sarvam AI"
        phoneEyebrow="Live Records"
        phoneTitle="జనవాణి"
        phoneAvatar="JV"
        ctaHeading="Ready to ask?"
        ctaDescription="Speak or type in Telugu, English, Hindi, or Tenglish — every answer is strictly grounded in official government records."
        primaryCta={{
          sublabel: "Start Asking",
          label: "Open Jana Vaani",
          href: "#assistant",
          onClick: scrollToAssistant,
          icon: (
            <svg
              className="w-7 h-7"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" x2="12" y1="19" y2="22" />
            </svg>
          ),
        }}
        secondaryCta={{
          sublabel: "Official Data",
          label: "View API Health",
          href: API_BASE_URL ? `${API_BASE_URL}/api/health` : "#assistant",
          target: API_BASE_URL ? "_blank" : undefined,
          icon: (
            <svg
              className="w-6 h-6"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
            </svg>
          ),
        }}
        showDitherWave
        ctaButtonsVariant="modern"
        scrollDistancePx={2800}
      />

      <div id="assistant" ref={assistantRef} className="app-viewport">
        <div ref={shellRef} className="phone-shell">
          <div className="assistant-sheen" aria-hidden="true" />
        {/* 1. Header */}
        <header className="app-header">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" x2="12" y1="19" y2="22" />
              </svg>
            </div>
            <h1 className="brand-title">జనవాణి · Jana Vaani</h1>
          </div>
          <div className="flex items-center gap-2">
            {messages.length > 1 && (
              <button
                type="button"
                onClick={handleClearChat}
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/10 border border-white/20 text-emerald-50 hover:bg-white/20 transition cursor-pointer"
                title="New chat"
                aria-label="Start new conversation"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            {!API_BASE_URL ? (
              <span className="mode-pill">{labels.mockModeHint}</span>
            ) : (
              <span className="live-status-pill">
                <span className="live-dot" aria-hidden="true" />
                {recordsCount > 0 ? `${recordsCount} records` : "Live"}
              </span>
            )}
          </div>
        </header>

        {/* 2. Language switcher */}
        <nav className="lang-bar" aria-label="Language switcher">
          {LANGUAGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`lang-btn${language === opt.id ? " active" : ""}`}
              onClick={() => handleLanguageSwitch(opt.id)}
              aria-pressed={language === opt.id}
            >
              {opt.label}
            </button>
          ))}
        </nav>

        {/* 3. Chat list */}
        <main className="chat-list" aria-live="polite">
          {messages.map((msg) => (
            <div key={msg.id} className={`msg-row ${msg.role}`}>
              <div
                className={`bubble${msg.status === "error" ? " error" : ""}`}
              >
                {msg.text}
              </div>

              {/* 4. Exact card order: Amounts -> Source -> Office -> WhatsApp */}
              {msg.role === "assistant" &&
                (msg.amounts ||
                  (msg.sources && msg.sources.length > 0) ||
                  msg.office ||
                  msg.shareText) && (
                  <div className="card-stack">
                    {/* Amounts card */}
                    {msg.amounts && (
                      <section className="card" aria-label="Amounts">
                        <div className="amounts-grid">
                          <div className="amount-cell">
                            <span className="amount-label">
                              {labels.planned}
                            </span>
                            <span className="amount-value">
                              {formatINR(msg.amounts.planned)}
                            </span>
                          </div>
                          <div className="amount-cell">
                            <span className="amount-label">{labels.spent}</span>
                            <span className="amount-value">
                              {formatINR(msg.amounts.spent)}
                            </span>
                          </div>
                          <div className="amount-cell">
                            <span className="amount-label">
                              {labels.balance}
                            </span>
                            <span className="amount-value balance">
                              {formatINR(msg.amounts.balance)}
                            </span>
                          </div>
                        </div>
                      </section>
                    )}

                    {/* Source card(s) */}
                    {msg.sources &&
                      msg.sources.map((src, idx) => (
                        <section
                          key={`${src.url}-${idx}`}
                          className="card"
                          aria-label="Source"
                        >
                          <div className="source-header">
                            <h2 className="source-title">{src.title}</h2>
                            {src.isDemo && (
                              <span className="demo-badge">
                                {labels.demoBadge}
                              </span>
                            )}
                          </div>
                          <p className="source-meta">{src.issuer}</p>
                          <p className="source-meta">
                            {labels.lastChecked}: {src.checkedOn}
                          </p>
                          <a
                            className="source-link"
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {labels.openSource} ↗
                          </a>
                        </section>
                      ))}

                    {/* Office card */}
                    {msg.office && (
                      <section className="card" aria-label="Office contact">
                        <h2 className="office-name">{msg.office.name}</h2>
                        {msg.office.carry.length > 0 && (
                          <>
                            <p className="office-carry-title">{labels.carry}:</p>
                            <ul className="carry-list">
                              {msg.office.carry.map((item, i) => (
                                <li key={i}>{item}</li>
                              ))}
                            </ul>
                          </>
                        )}
                        {msg.office.phone !== null && (
                          <a
                            className="call-btn"
                            href={`tel:${msg.office.phone}`}
                          >
                            {labels.call}: {msg.office.phone}
                          </a>
                        )}
                      </section>
                    )}

                    {/* Green WhatsApp button */}
                    {msg.shareText && (
                      <a
                        className="whatsapp-btn"
                        href={`https://wa.me/?text=${encodeURIComponent(msg.shareText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <svg
                          width="22"
                          height="22"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                          aria-hidden="true"
                        >
                          <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.79 14.13c-.24.68-1.42 1.31-1.96 1.38-.5.07-1.13.1-1.83-.12-.42-.13-.96-.31-1.66-.61-2.92-1.26-4.82-4.2-4.96-4.39-.14-.2-1.18-1.57-1.18-2.99 0-1.43.75-2.13 1.01-2.42.27-.29.58-.36.78-.36h.56c.18 0 .42-.07.66.5.24.58.82 2 .9 2.14.07.14.12.31.02.5-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.09.97 2.02 1.28 2.31 1.42.29.14.46.12.63-.07.17-.2.73-.85.92-1.14.19-.29.39-.24.66-.14.27.1 1.71.81 2 .95.29.15.49.22.56.34.07.12.07.7-.17 1.38Z" />
                        </svg>
                        {labels.whatsapp}
                      </a>
                    )}
                  </div>
                )}
            </div>
          ))}

          {showQuickPrompts && (
            <div className="quick-prompts">
              {labels.quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="chip-btn"
                  onClick={() => void submitQuestion(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {(isSending || isTranscribing) && (
            <div className="msg-row assistant">
              <div className="bubble">
                {isTranscribing ? (
                  labels.transcribing
                ) : (
                  <span className="typing-dots" aria-label="Loading">
                    <span />
                    <span />
                    <span />
                  </span>
                )}
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </main>

        {statusNotice && (
          <div
            className={`status-banner${statusNotice.isError ? " error" : ""}`}
            role="status"
          >
            <span>{statusNotice.text}</span>
          </div>
        )}

        {/* 5. Bottom composer */}
        <form className="composer" onSubmit={handleFormSubmit}>
          <div className="composer-row">
            <AIVoiceInput
              isRecording={isRecording}
              elapsedSeconds={recordSeconds}
              maxSeconds={MAX_RECORDING_SECONDS}
              onToggle={() => void handleMicClick()}
              disabled={isSending || isTranscribing}
              listeningLabel={labels.recording}
              idleLabel={labels.placeholder}
            />

            {!isRecording && (
              <>
                <input
                  type="text"
                  className="text-input"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={labels.placeholder}
                  maxLength={500}
                  disabled={isSending || isTranscribing}
                  aria-label={labels.placeholder}
                />

                <button
                  type="submit"
                  className="send-btn"
                  disabled={!inputText.trim() || isSending || isTranscribing}
                >
                  {labels.send}
                </button>
              </>
            )}
          </div>

          <div className="voice-toggle-row">
            <label className="switch">
              <span>{labels.voiceReply}</span>
              <input
                type="checkbox"
                checked={voiceReply}
                onChange={(e) => setVoiceReply(e.target.checked)}
              />
              <span className="switch-track">
                <span className="switch-thumb" />
              </span>
            </label>
          </div>
        </form>

        {/* 6. Footer */}
        <footer className="app-footer">
          <p>
            {labels.recordsUpdated}: {formatUpdatedTimestamp(lastUpdated)}
          </p>
          <p>{labels.disclaimer}</p>
        </footer>
        </div>
      </div>
    </div>
  );
}
