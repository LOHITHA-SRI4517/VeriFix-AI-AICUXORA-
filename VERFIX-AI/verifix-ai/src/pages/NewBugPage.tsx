import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  FileCode2,
  Loader2,
  Play,
  Upload,
  X,
} from 'lucide-react';
import { BUG_SAMPLE_PRESETS, type BugSamplePreset } from '../data/samples';
import type { AnalysisMode, NewBugPayload, UploadedFileRecord } from '../types';

const LANGUAGES = [
  'JavaScript',
  'Python',
  'TypeScript',
  'Java',
  'C++',
  'C',
  'Go',
  'SQL',
  'HTML / CSS',
  'Other',
];

const AGENT_STEPS = [
  'Starting isolated workspace',
  'Bug Reproduction Agent checking reported symptoms',
  'Hypothesis Agent ranking possible root causes',
  'Testing Agent executing safe sandbox checks',
  'Verification Agent checking for conflicting outputs',
  'Recovery Agent saving baseline snapshot',
];

function inferLanguageFromFilename(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.py')) return 'Python';
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'TypeScript';
  if (lower.endsWith('.js') || lower.endsWith('.jsx') || lower.endsWith('.mjs')) return 'JavaScript';
  if (lower.endsWith('.java')) return 'Java';
  if (lower.endsWith('.cpp') || lower.endsWith('.cc')) return 'C++';
  if (lower.endsWith('.c') || lower.endsWith('.h')) return 'C';
  if (lower.endsWith('.go')) return 'Go';
  if (lower.endsWith('.sql')) return 'SQL';
  if (lower.endsWith('.html') || lower.endsWith('.css')) return 'HTML / CSS';
  return 'Other';
}

export function NewBugPage({
  geminiConfigured,
  initialPreset,
  onClearPreset,
  onSubmitBug,
}: {
  geminiConfigured: boolean;
  initialPreset: BugSamplePreset | null;
  onClearPreset: () => void;
  onSubmitBug: (payload: NewBugPayload) => Promise<void>;
}) {
  const [projectName, setProjectName] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [language, setLanguage] = useState('JavaScript');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFileRecord[]>([]);
  const [analysisMode, setAnalysisMode] = useState<AnalysisMode>(
    geminiConfigured ? 'gemini' : 'demo',
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [progressStepIdx, setProgressStepIdx] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setAnalysisMode(geminiConfigured ? 'gemini' : 'demo');
  }, [geminiConfigured]);

  useEffect(() => {
    if (!initialPreset) return;
    setProjectName(initialPreset.projectName);
    setTitle(initialPreset.title);
    setDescription(initialPreset.description);
    setErrorMessage(initialPreset.errorMessage);
    setLanguage(initialPreset.language);
    setCodeSnippet(initialPreset.codeSnippet);
    setFormError(null);
    onClearPreset();
  }, [initialPreset, onClearPreset]);

  useEffect(() => {
    if (!isSubmitting) {
      setProgressStepIdx(0);
      return;
    }
    const interval = window.setInterval(() => {
      setProgressStepIdx((prev) => (prev < AGENT_STEPS.length - 1 ? prev + 1 : prev));
    }, 650);
    return () => window.clearInterval(interval);
  }, [isSubmitting]);

  const applyPreset = (preset: BugSamplePreset) => {
    setProjectName(preset.projectName);
    setTitle(preset.title);
    setDescription(preset.description);
    setErrorMessage(preset.errorMessage);
    setLanguage(preset.language);
    setCodeSnippet(preset.codeSnippet);
    setFormError(null);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    if (uploadedFiles.length + files.length > 5) {
      setFormError('You can attach up to 5 project files per investigation.');
      return;
    }

    const next: UploadedFileRecord[] = [];
    for (const file of files) {
      if (file.size > 120_000) {
        setFormError(`"${file.name}" is larger than the 120 KB safe inspection limit.`);
        continue;
      }
      const text = await file.text();
      const guessedLang = inferLanguageFromFilename(file.name);
      next.push({
        name: file.name,
        size: file.size,
        language: guessedLang,
        content: text,
      });
      if (!codeSnippet.trim() && next.length === 1) {
        setCodeSnippet(text.slice(0, 12000));
        if (LANGUAGES.includes(guessedLang)) {
          setLanguage(guessedLang);
        }
      }
    }

    setUploadedFiles((prev) => [...prev, ...next]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeFile = (name: string) => {
    setUploadedFiles((prev) => prev.filter((f) => f.name !== name));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (projectName.trim().length < 2) {
      setFormError('Please enter a project name (at least 2 characters).');
      return;
    }
    if (title.trim().length < 4) {
      setFormError('Please enter a clear bug title (at least 4 characters).');
      return;
    }
    if (description.trim().length < 10) {
      setFormError('Please describe what goes wrong in at least 10 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmitBug({
        projectName: projectName.trim(),
        title: title.trim(),
        description: description.trim(),
        errorMessage: errorMessage.trim(),
        language,
        codeSnippet,
        uploadedFiles,
        mode: analysisMode,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to analyze bug report right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const lineCount = Math.max(8, codeSnippet.split('\n').length);

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Submit a bug for multi-agent analysis
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Share the problem details, error message, or code file. Five specialized agents will
            reproduce, test, verify, and safeguard the fix.
          </p>
        </div>
      </div>

      {/* Quick Sample Presets */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400 font-medium mr-1">
          Load sample:
        </span>
        {BUG_SAMPLE_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => applyPreset(preset)}
            disabled={isSubmitting}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-700 dark:hover:text-blue-300 transition-colors whitespace-nowrap"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 sm:p-8 space-y-6"
      >
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm text-rose-800 dark:text-rose-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="space-y-1.5">
            <label
              htmlFor="projectName"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              Project name
            </label>
            <input
              id="projectName"
              type="text"
              required
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g., CampusPortal Web"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="language"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              Programming language
            </label>
            <select
              id="language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="bugTitle"
            className="block text-sm font-medium text-slate-800 dark:text-slate-200"
          >
            Bug title
          </label>
          <input
            id="bugTitle"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Login button is not responding on click"
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="description"
            className="block text-sm font-medium text-slate-800 dark:text-slate-200"
          >
            Description of the issue
          </label>
          <textarea
            id="description"
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Explain what happens, what you expected instead, and steps to trigger the problem."
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/40 resize-y"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="errorMessage"
            className="block text-sm font-medium text-slate-800 dark:text-slate-200"
          >
            Error message <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <input
            id="errorMessage"
            type="text"
            value={errorMessage}
            onChange={(e) => setErrorMessage(e.target.value)}
            placeholder="Paste any console or terminal error message"
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
          />
        </div>

        {/* Code editor input */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="codeSnippet"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              Code snippet <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {codeSnippet ? `${codeSnippet.split('\n').length} lines` : 'Ready for code'}
            </span>
          </div>
          <div className="flex rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-950 text-slate-100 overflow-hidden focus-within:ring-2 focus-within:ring-blue-600/50">
            <div
              aria-hidden="true"
              className="select-none py-3 px-3 bg-slate-900/90 border-r border-slate-800 text-right font-mono text-xs leading-6 text-slate-500 tabular-nums"
            >
              {Array.from({ length: lineCount }).map((_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <textarea
              id="codeSnippet"
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              spellCheck={false}
              rows={8}
              placeholder="Paste the relevant function or code block here..."
              className="flex-1 p-3 bg-transparent font-mono text-xs leading-6 text-slate-100 placeholder:text-slate-500 focus:outline-none resize-y"
            />
          </div>
        </div>

        {/* File upload */}
        <div className="space-y-2">
          <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
            Upload project files <span className="text-slate-400 font-normal">(optional, up to 5 text/code files)</span>
          </span>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".js,.jsx,.ts,.tsx,.py,.java,.c,.cpp,.h,.go,.sql,.html,.css,.txt,.log,.md,.json"
              onChange={handleFileChange}
              className="hidden"
              id="projectFilesInput"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-300 hover:border-blue-500 hover:text-blue-700 dark:hover:text-blue-300 transition-colors self-start"
            >
              <Upload className="w-4 h-4" />
              <span>Choose code or log files</span>
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Max 120 KB per file · Files stay isolated and are screened before sandbox checks
            </span>
          </div>

          {uploadedFiles.length > 0 && (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800 pt-1">
              {uploadedFiles.map((file) => (
                <li key={file.name} className="flex items-center justify-between py-2 text-xs">
                  <span className="flex items-center gap-2 text-slate-800 dark:text-slate-200 min-w-0">
                    <FileCode2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span className="font-medium truncate">{file.name}</span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      · {file.language} · {(file.size / 1024).toFixed(1)} KB
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeFile(file.name)}
                    className="p-1 text-slate-400 hover:text-rose-600"
                    aria-label={`Remove ${file.name}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Transparent Analysis Mode */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Analysis engine
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {geminiConfigured
                ? 'Choose live Gemini AI orchestration or the local deterministic demo engine.'
                : 'No server AI API key is currently configured. Running transparently in Demo Mode with isolated Node/Python sandbox testing.'}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 shrink-0 self-start sm:self-center">
            <button
              type="button"
              disabled={!geminiConfigured}
              onClick={() => setAnalysisMode('gemini')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                analysisMode === 'gemini'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-40 disabled:cursor-not-allowed'
              }`}
            >
              Gemini AI
            </button>
            <button
              type="button"
              onClick={() => setAnalysisMode('demo')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                analysisMode === 'demo'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Demo Mode
            </button>
          </div>
        </div>

        {/* Submit & live agent progress */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isSubmitting ? (
              <span className="inline-flex items-center gap-2 text-blue-700 dark:text-blue-300 font-medium">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>{AGENT_STEPS[progressStepIdx]}…</span>
              </span>
            ) : (
              <span>Results, tests, and snapshots are saved automatically to SQLite.</span>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Running Agents…</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                <span>Analyze Bug</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
