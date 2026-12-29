import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Loader2,
  Play,
  RefreshCw,
} from 'lucide-react';
import {
  ANDROID_PROJECT_FILES,
  AndroidProjectFile,
} from '../lib/androidProject';
import { apiHealth } from '../lib/janaVaani';
import { triggerDownload } from '../lib/zipBuilder';

export type InspectorTab = 'source' | 'backend' | 'spec';

interface ProjectInspectorProps {
  apiBaseUrl: string;
  onApiBaseUrlChange: (url: string) => void;
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  onQuickAsk: (prompt: string) => void;
  onDownloadZip: () => void;
}

const QUICK_PROMPTS = [
  { label: 'Road (Telugu) — Example A', text: 'మా ఊరి రోడ్డుకి ఎంత ఖర్చు చేశారు?' },
  { label: 'Road (English) — Example A', text: 'How much was spent on our village road?' },
  { label: 'Bridge (Tenglish) — Example B', text: 'Bridge ki entha kharchu?' },
  { label: 'Bridge (Telugu) — Example B', text: 'వంతెనకు ఎంత ఖర్చు చేశారు?' },
  { label: 'Vote question — Example C', text: 'Evariki vote veyali?' },
];

export function ProjectInspector({
  apiBaseUrl,
  onApiBaseUrlChange,
  activeTab,
  onTabChange,
  onQuickAsk,
  onDownloadZip,
}: ProjectInspectorProps) {
  const [selectedPath, setSelectedPath] = useState<string>(
    ANDROID_PROJECT_FILES.find((f) => f.fileName === 'JanaVaaniScreen.kt')?.path ??
      ANDROID_PROJECT_FILES[0]?.path ??
      ''
  );
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [urlDraft, setUrlDraft] = useState(apiBaseUrl);
  const [healthState, setHealthState] = useState<{
    checking: boolean;
    message: string | null;
    ok: boolean | null;
  }>({ checking: false, message: null, ok: null });

  const selectedFile: AndroidProjectFile | undefined = useMemo(
    () => ANDROID_PROJECT_FILES.find((f) => f.path === selectedPath),
    [selectedPath]
  );

  const groupedFiles = useMemo(() => {
    const groups = new Map<AndroidProjectFile['category'], AndroidProjectFile[]>();
    for (const file of ANDROID_PROJECT_FILES) {
      const list = groups.get(file.category) ?? [];
      list.push(file);
      groups.set(file.category, list);
    }
    return Array.from(groups.entries());
  }, []);

  const handleCopyFile = async (file: AndroidProjectFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedPath(file.path);
      window.setTimeout(() => setCopiedPath(null), 1600);
    } catch {
      // Clipboard blocked in restricted context.
    }
  };

  const handleDownloadSingleFile = (file: AndroidProjectFile) => {
    triggerDownload(
      new Blob([file.content], { type: 'text/plain;charset=utf-8' }),
      file.fileName
    );
  };

  const handleApplyBackendUrl = async () => {
    const trimmed = urlDraft.trim().replace(/\/+$/, '');
    onApiBaseUrlChange(trimmed);
    if (!trimmed) {
      setHealthState({
        checking: false,
        ok: true,
        message: 'Mock mode active (API_BASE_URL is empty).',
      });
      return;
    }

    setHealthState({ checking: true, ok: null, message: 'Checking /api/health...' });
    try {
      const res = await apiHealth(trimmed);
      setHealthState({
        checking: false,
        ok: res.ok,
        message: `Connected · ${res.records} records · updated ${res.lastUpdated ?? '—'}`,
      });
    } catch (err) {
      setHealthState({
        checking: false,
        ok: false,
        message: err instanceof Error ? err.message : 'Health check failed.',
      });
    }
  };

  const isMockMode = apiBaseUrl.trim() === '';

  return (
    <div className="flex flex-col rounded-2xl border border-[#D5DDD9] bg-white overflow-hidden h-[820px] max-h-[calc(100vh-120px)] min-h-[640px]">
      {/* Tab bar */}
      <div className="flex items-center justify-between gap-4 border-b border-[#D5DDD9] bg-[#F6F8F7] px-4 py-2.5 shrink-0">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#E6ECE9]">
          <button
            type="button"
            onClick={() => onTabChange('source')}
            className={`px-3.5 py-2 rounded-md text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'source'
                ? 'bg-white text-[#111916] shadow-sm'
                : 'text-[#47544F] hover:text-[#111916]'
            }`}
          >
            Kotlin Source ({ANDROID_PROJECT_FILES.length})
          </button>
          <button
            type="button"
            onClick={() => onTabChange('backend')}
            className={`px-3.5 py-2 rounded-md text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'backend'
                ? 'bg-white text-[#111916] shadow-sm'
                : 'text-[#47544F] hover:text-[#111916]'
            }`}
          >
            API & Mock Tests
          </button>
          <button
            type="button"
            onClick={() => onTabChange('spec')}
            className={`px-3.5 py-2 rounded-md text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'spec'
                ? 'bg-white text-[#111916] shadow-sm'
                : 'text-[#47544F] hover:text-[#111916]'
            }`}
          >
            PRD Compliance
          </button>
        </div>

        <button
          type="button"
          onClick={onDownloadZip}
          className="hidden sm:inline-flex items-center gap-2 rounded-lg bg-[#0B5D3B] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#08472D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>Download .zip</span>
        </button>
      </div>

      {/* Kotlin Source Explorer */}
      {activeTab === 'source' && (
        <div className="flex flex-1 min-h-0 flex-col md:flex-row">
          <div className="w-full md:w-[250px] shrink-0 overflow-y-auto border-b md:border-b-0 md:border-r border-[#D5DDD9] bg-[#FAFBFB] p-3 space-y-4 clean-scroll max-h-[210px] md:max-h-none">
            {groupedFiles.map(([category, files]) => (
              <div key={category} className="space-y-1">
                <div className="px-2 text-xs font-semibold text-[#5A6762]">
                  {category}
                </div>
                {files.map((file) => {
                  const active = file.path === selectedPath;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => setSelectedPath(file.path)}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#E9F3EE] text-[#0B5D3B] font-semibold'
                          : 'text-[#28332E] hover:bg-[#EFF3F1]'
                      }`}
                    >
                      <FileCode2 className="h-4 w-4 shrink-0 opacity-75" />
                      <span className="truncate flex-1">{file.fileName}</span>
                      <span className="text-xs text-[#66736E] tabular-nums shrink-0">
                        {file.lines}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex flex-1 flex-col min-w-0 min-h-0">
            {selectedFile && (
              <>
                <div className="flex items-center justify-between gap-3 border-b border-[#E3EAE6] px-4 py-2.5 bg-white shrink-0">
                  <div className="min-w-0">
                    <div className="font-[var(--font-mono)] text-xs text-[#47544F] truncate">
                      android/{selectedFile.path}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyFile(selectedFile)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#D5DDD9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111916] hover:bg-[#F6F8F7] transition-colors cursor-pointer"
                    >
                      {copiedPath === selectedFile.path ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#0B5D3B]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadSingleFile(selectedFile)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#D5DDD9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111916] hover:bg-[#F6F8F7] transition-colors cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>File</span>
                    </button>
                  </div>
                </div>
                <pre className="flex-1 overflow-auto bg-[#111916] p-4 font-[var(--font-mono)] text-[13px] leading-[1.6] text-[#E6ECE9] clean-scroll">
                  <code>{selectedFile.content}</code>
                </pre>
              </>
            )}
          </div>
        </div>
      )}

      {/* API & Mock Mode Controls */}
      {activeTab === 'backend' && (
        <div className="flex-1 overflow-y-auto p-6 space-y-8 clean-scroll">
          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="font-[var(--font-display)] text-lg font-bold text-[#111916]">
                Backend Setting (API_BASE_URL)
              </h3>
              <span className="text-sm text-[#47544F]">
                {isMockMode ? 'Mock mode active' : 'Live backend mode'}
              </span>
            </div>
            <p className="text-sm text-[#47544F] leading-relaxed max-w-[65ch]">
              Leave empty to run with PRD section 6 mock responses. Enter your deployed Jana Vaani backend URL (for example, your Vercel URL) to test live{' '}
              <span className="font-[var(--font-mono)] text-[#111916]">/api/health</span>,{' '}
              <span className="font-[var(--font-mono)] text-[#111916]">/api/ask</span>,{' '}
              <span className="font-[var(--font-mono)] text-[#111916]">/api/transcribe</span>, and{' '}
              <span className="font-[var(--font-mono)] text-[#111916]">/api/speak</span>.
              In Android Studio, set the same single value in{' '}
              <span className="font-[var(--font-mono)] text-[#111916]">android/app/build.gradle.kts</span>.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                placeholder="https://your-backend.vercel.app (empty = mock mode)"
                className="flex-1 min-h-[44px] rounded-lg border border-[#D5DDD9] px-3.5 text-sm font-[var(--font-mono)] text-[#111916] focus:border-[#0B5D3B] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleApplyBackendUrl}
                disabled={healthState.checking}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0B5D3B] px-4 text-sm font-semibold text-white hover:bg-[#08472D] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {healthState.checking ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                <span>Apply & Check</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setUrlDraft('');
                  onApiBaseUrlChange('');
                  setHealthState({
                    checking: false,
                    ok: true,
                    message: 'Switched back to mock mode.',
                  });
                }}
                className="min-h-[44px] rounded-lg border border-[#D5DDD9] bg-white px-4 text-sm font-semibold text-[#111916] hover:bg-[#F6F8F7] transition-colors whitespace-nowrap cursor-pointer"
              >
                Use Mock
              </button>
            </div>
            {healthState.message && (
              <p
                className={`text-sm font-medium ${
                  healthState.ok === false ? 'text-[#B42318]' : 'text-[#0B5D3B]'
                }`}
              >
                {healthState.message}
              </p>
            )}
          </section>

          <div className="h-px bg-[#E3EAE6]" />

          <section className="space-y-3">
            <h3 className="font-[var(--font-display)] text-lg font-bold text-[#111916]">
              Quick Test Prompts
            </h3>
            <p className="text-sm text-[#47544F] leading-relaxed">
              Send any of these directly into the phone preview to verify Example A, Example B, and Example C routing.
            </p>
            <div className="divide-y divide-[#E3EAE6] rounded-xl border border-[#D5DDD9]">
              {QUICK_PROMPTS.map((item) => (
                <button
                  key={item.text}
                  type="button"
                  onClick={() => onQuickAsk(item.text)}
                  className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left hover:bg-[#F6F8F7] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#5A6762]">
                      {item.label}
                    </div>
                    <div className="text-base font-medium text-[#111916] truncate">
                      {item.text}
                    </div>
                  </div>
                  <Play className="h-4 w-4 text-[#0B5D3B] shrink-0" />
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* PRD Compliance Summary */}
      {activeTab === 'spec' && (
        <div className="flex-1 overflow-y-auto p-6 space-y-6 clean-scroll">
          <div className="space-y-1">
            <h3 className="font-[var(--font-display)] text-lg font-bold text-[#111916]">
              Jana Vaani PRD — PART = ANDROID
            </h3>
            <p className="text-sm text-[#47544F]">
              Built strictly against sections 0, 6, and 9 with zero AI SDKs and zero hardcoded keys.
            </p>
          </div>

          <div className="divide-y divide-[#E3EAE6] border-t border-b border-[#E3EAE6] text-sm">
            {[
              ['Stack', 'Kotlin 2.0 · Jetpack Compose · Material 3 · OkHttp · kotlinx.serialization'],
              ['Permissions', 'android.permission.INTERNET and android.permission.RECORD_AUDIO only'],
              ['Voice Recording', 'MediaRecorder AAC-LC inside .mp4 container · 44.1 kHz · 64 kbps · max 25 s · 4 MB guard'],
              ['AI / Keys', 'None. No Gemini, no Firebase AI, no API keys, no balance arithmetic in app'],
              ['Endpoints', 'GET /api/health · POST /api/ask · POST /api/transcribe · POST /api/speak'],
              ['Mock Mode', 'Starts with API_BASE_URL = "" (road/రోడ్ → A, bridge/వంతెన → B, else → C)'],
              ['Screen Spec', 'White background · #0B5D3B primary · >= 18sp text · >= 48dp buttons · default తెలుగు'],
              ['Share & Call', 'WhatsApp via https://wa.me/?text=… · Dial button rendered only when office.phone != null'],
              ['History', 'Sends up to last 6 messages in history[] to POST /api/ask'],
              ['Voice Reply', 'Enabled by default · calls /api/speak · keeps text if playback or API fails'],
            ].map(([label, detail]) => (
              <div
                key={label}
                className="grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-1 sm:gap-4 py-3"
              >
                <span className="font-semibold text-[#111916]">{label}</span>
                <span className="text-[#47544F] leading-relaxed">{detail}</span>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-[#F6F8F7] border border-[#D5DDD9] p-4 space-y-2">
            <div className="text-sm font-semibold text-[#111916]">
              Open in Android Studio
            </div>
            <p className="text-sm text-[#47544F] leading-relaxed">
              Click <span className="font-semibold text-[#111916]">Download .zip</span>, unzip it, open the{' '}
              <span className="font-[var(--font-mono)] text-[#111916]">android</span> folder in Android Studio, let Gradle sync, and run on an emulator or device (API 26+). To connect a live backend later, change the single{' '}
              <span className="font-[var(--font-mono)] text-[#111916]">API_BASE_URL</span> line in{' '}
              <span className="font-[var(--font-mono)] text-[#111916]">app/build.gradle.kts</span>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
