"use client";

import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AIVoiceInputProps {
  /** Controlled recording state wired to MediaRecorder in App.tsx */
  isRecording: boolean;
  /** Elapsed recording seconds (0..maxSeconds) */
  elapsedSeconds: number;
  /** Max allowed recording duration (Spec Section 8: 25 s) */
  maxSeconds?: number;
  /** Toggle start/stop recording */
  onToggle: () => void;
  disabled?: boolean;
  visualizerBars?: number;
  listeningLabel?: string;
  idleLabel?: string;
  className?: string;
}

function barPeakPercent(index: number, total: number): number {
  const center = (total - 1) / 2;
  const dist = Math.abs(index - center) / Math.max(center, 1);
  const envelope = Math.max(0.28, 1 - dist * 0.72);
  const wave = 0.6 + 0.4 * Math.abs(Math.sin(index * 1.37));
  return Math.round(envelope * wave * 100);
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export function AIVoiceInput({
  isRecording,
  elapsedSeconds,
  maxSeconds = 25,
  onToggle,
  disabled = false,
  visualizerBars = 36,
  listeningLabel = "Listening...",
  idleLabel = "Tap mic to speak",
  className,
}: AIVoiceInputProps) {
  return (
    <div
      className={cn(
        "jv-voice-strip",
        isRecording && "jv-voice-strip--active",
        className,
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-label={isRecording ? "Stop recording" : idleLabel}
        aria-pressed={isRecording}
        className={cn(
          "jv-voice-btn",
          isRecording ? "jv-voice-btn--recording" : "jv-voice-btn--idle",
        )}
      >
        {isRecording ? (
          <span className="jv-stop-square" aria-hidden="true" />
        ) : (
          <Mic className="w-6 h-6" strokeWidth={2.2} aria-hidden="true" />
        )}
      </button>

      {isRecording && (
        <div className="jv-voice-live" role="status" aria-live="polite">
          <div className="jv-voice-bars" aria-hidden="true">
            {Array.from({ length: visualizerBars }).map((_, i) => (
              <span
                key={i}
                className="jv-voice-bar"
                style={{
                  height: `${barPeakPercent(i, visualizerBars)}%`,
                  animationDelay: `${(i % 12) * 0.06}s`,
                }}
              />
            ))}
          </div>
          <div className="jv-voice-meta">
            <span className="jv-voice-label">{listeningLabel}</span>
            <span className="jv-voice-timer">
              {formatTime(elapsedSeconds)} / {formatTime(maxSeconds)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
