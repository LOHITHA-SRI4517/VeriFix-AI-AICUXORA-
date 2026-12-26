export function CodeDiffView({
  beforeCode,
  afterCode,
  beforeLabel = 'Original Code',
  afterLabel = 'Proposed Fix',
  language,
}: {
  beforeCode: string;
  afterCode: string;
  beforeLabel?: string;
  afterLabel?: string;
  language: string;
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-900/60">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-200">{beforeLabel}</span>
          <span className="text-slate-500 dark:text-slate-400">{language}</span>
        </div>
        <pre className="p-4 text-xs leading-relaxed font-mono text-slate-800 dark:text-slate-200 overflow-x-auto max-h-72">
          <code>{beforeCode || '// No original code snippet provided'}</code>
        </pre>
      </div>

      <div className="rounded-xl border border-blue-200 dark:border-blue-900/70 overflow-hidden bg-blue-50/40 dark:bg-slate-900/80">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-blue-200/80 dark:border-blue-900/60 text-xs">
          <span className="font-semibold text-blue-800 dark:text-blue-300">{afterLabel}</span>
          <span className="text-blue-700/80 dark:text-blue-300/70">{language}</span>
        </div>
        <pre className="p-4 text-xs leading-relaxed font-mono text-slate-900 dark:text-slate-100 overflow-x-auto max-h-72">
          <code>{afterCode || '// No proposed fix generated'}</code>
        </pre>
      </div>
    </div>
  );
}
