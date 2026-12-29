import { useState } from 'react';
import { Download } from 'lucide-react';
import { AndroidPhonePreview } from './components/AndroidPhonePreview';
import { InspectorTab, ProjectInspector } from './components/ProjectInspector';
import { ANDROID_PROJECT_FILES } from './lib/androidProject';
import { buildZipBlob, triggerDownload } from './lib/zipBuilder';

export default function App() {
  const [apiBaseUrl, setApiBaseUrl] = useState('');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('source');
  const [mobileView, setMobileView] = useState<'preview' | 'code'>('preview');
  const [queuedPrompt, setQueuedPrompt] = useState<{
    id: number;
    text: string;
  } | null>(null);

  const handleDownloadZip = () => {
    const zipBlob = buildZipBlob(
      ANDROID_PROJECT_FILES.map((file) => ({
        path: `android/${file.path}`,
        content: file.content,
      }))
    );
    triggerDownload(zipBlob, 'jana-vaani-android.zip');
  };

  const handleQuickAsk = (text: string) => {
    setQueuedPrompt({ id: Date.now(), text });
    setMobileView('preview');
  };

  const openInspectorTab = (tab: InspectorTab) => {
    setInspectorTab(tab);
    setMobileView('code');
  };

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-[#111916] flex flex-col">
      {/* Clean single-row, three-zone top bar */}
      <header className="sticky top-0 z-30 border-b border-[#D5DDD9] bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 h-16">
          <a
            href="#top"
            className="font-[var(--font-display)] text-lg font-bold tracking-tight text-[#0B5D3B] whitespace-nowrap shrink-0"
          >
            జనవాణి Android
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#47544F]">
            <button
              type="button"
              onClick={() => openInspectorTab('source')}
              className="hover:text-[#0B5D3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Kotlin Source
            </button>
            <button
              type="button"
              onClick={() => openInspectorTab('backend')}
              className="hover:text-[#0B5D3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Mock & API
            </button>
            <button
              type="button"
              onClick={() => openInspectorTab('spec')}
              className="hover:text-[#0B5D3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Permissions
            </button>
          </nav>

          <button
            type="button"
            onClick={handleDownloadZip}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B5D3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#08472D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Download Android ZIP</span>
          </button>
        </div>
      </header>

      {/* Mobile view switch */}
      <div className="lg:hidden border-b border-[#D5DDD9] bg-white px-4 py-2">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#E6ECE9] p-1">
          <button
            type="button"
            onClick={() => setMobileView('preview')}
            className={`min-h-[40px] rounded-md text-sm font-semibold transition-colors cursor-pointer ${
              mobileView === 'preview'
                ? 'bg-white text-[#111916] shadow-sm'
                : 'text-[#47544F]'
            }`}
          >
            App Preview
          </button>
          <button
            type="button"
            onClick={() => setMobileView('code')}
            className={`min-h-[40px] rounded-md text-sm font-semibold transition-colors cursor-pointer ${
              mobileView === 'code'
                ? 'bg-white text-[#111916] shadow-sm'
                : 'text-[#47544F]'
            }`}
          >
            Kotlin Project
          </button>
        </div>
      </div>

      {/* Main two-column workspace */}
      <main
        id="top"
        className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 py-6"
      >
        <div className="grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-6 items-start">
          <div className={mobileView === 'preview' ? 'block' : 'hidden lg:block'}>
            <AndroidPhonePreview
              apiBaseUrl={apiBaseUrl}
              queuedPrompt={queuedPrompt}
              onPromptConsumed={() => setQueuedPrompt(null)}
            />
          </div>

          <div className={mobileView === 'code' ? 'block' : 'hidden lg:block'}>
            <ProjectInspector
              apiBaseUrl={apiBaseUrl}
              onApiBaseUrlChange={setApiBaseUrl}
              activeTab={inspectorTab}
              onTabChange={setInspectorTab}
              onQuickAsk={handleQuickAsk}
              onDownloadZip={handleDownloadZip}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
