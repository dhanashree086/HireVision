import React, { useState } from 'react';
import { Check, Copy, Download, FileCode2, X } from 'lucide-react';
import appPyRaw from '../../app.py?raw';
import requirementsRaw from '../../requirements.txt?raw';
import { downloadTextFile } from '../utils/hrEngine';

export function StreamlitExportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<'app' | 'reqs' | 'deploy'>('app');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const contentToCopy = activeTab === 'app' ? appPyRaw : requirementsRaw;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(contentToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded-xl border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FileCode2 className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-bold text-slate-900">
              Streamlit Python Deliverable (app.py & requirements.txt)
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setActiveTab('app')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                activeTab === 'app'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              app.py
            </button>
            <button
              onClick={() => setActiveTab('reqs')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                activeTab === 'reqs'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              requirements.txt
            </button>
            <button
              onClick={() => setActiveTab('deploy')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                activeTab === 'deploy'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              Streamlit Cloud Deploy Guide
            </button>
          </div>

          <div className="flex items-center gap-2">
            {activeTab !== 'deploy' && (
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Code'}
              </button>
            )}
            <button
              onClick={() => downloadTextFile('app.py', appPyRaw)}
              className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Download className="h-3.5 w-3.5" />
              Download app.py
            </button>
            <button
              onClick={() => downloadTextFile('requirements.txt', requirementsRaw)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              requirements.txt
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-5">
          {activeTab === 'deploy' ? (
            <div className="space-y-4 text-xs leading-relaxed text-slate-700">
              <h3 className="text-sm font-bold text-slate-900">
                Deploying HR-16 on Streamlit Community Cloud
              </h3>
              <ol className="list-decimal space-y-2 pl-5">
                <li>
                  Create a new GitHub repository and upload <code className="font-mono-num font-semibold">app.py</code> and <code className="font-mono-num font-semibold">requirements.txt</code> to the root directory.
                </li>
                <li>
                  To test locally before pushing, run:
                  <pre className="mt-1 rounded bg-slate-900 p-2.5 font-mono-num text-slate-100">
                    pip install -r requirements.txt{'\n'}streamlit run app.py
                  </pre>
                </li>
                <li>
                  Sign in to <strong>share.streamlit.io</strong> with your GitHub account and click <strong>New app</strong>.
                </li>
                <li>
                  Select your repository, branch (<code className="font-mono-num">main</code>), and set the main file path to <code className="font-mono-num font-semibold">app.py</code>.
                </li>
                <li>
                  Click <strong>Deploy!</strong> — Streamlit Community Cloud automatically installs all dependencies from <code className="font-mono-num">requirements.txt</code> with zero external API keys required.
                </li>
              </ol>
            </div>
          ) : (
            <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-950 p-4 font-mono-num text-[11.5px] leading-relaxed text-slate-100">
              {activeTab === 'app' ? appPyRaw : requirementsRaw}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
