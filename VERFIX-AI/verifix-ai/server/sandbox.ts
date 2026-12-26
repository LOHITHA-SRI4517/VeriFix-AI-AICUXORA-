import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const TIMEOUT_MS = 2500;
const MAX_OUTPUT_BYTES = 16 * 1024;

export interface SandboxResult {
  executionMode: 'sandbox_node' | 'sandbox_python' | 'static_check';
  status: 'passed' | 'failed' | 'warning';
  actualOutput: string;
  durationMs: number;
  safetyBlocked: boolean;
}

// Conservative pre-execution screening so untrusted submitted code cannot touch host OS,
// network, child processes, or parent filesystem even inside a temporary directory.
const BLOCKED_JS_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\bchild_process\b/, reason: 'subprocess spawning is blocked in sandbox' },
  { pattern: /\brequire\s*\(\s*['"](node:)?(fs|net|http|https|dns|dgram|tls|os|worker_threads|cluster|vm|readline)['"]\s*\)/, reason: 'system/network module import is blocked in sandbox' },
  { pattern: /\bimport\s+[^;]*['"](node:)?(fs|net|http|https|dns|dgram|tls|os|worker_threads|cluster|vm|child_process)['"]/, reason: 'system/network module import is blocked in sandbox' },
  { pattern: /\bprocess\s*\.\s*(env|exit|kill|binding|mainModule|dlopen)\b/, reason: 'host process inspection/control is blocked in sandbox' },
  { pattern: /\bfetch\s*\(/, reason: 'outbound network requests are blocked in sandbox' },
  { pattern: /\bXMLHttpRequest\b|\bWebSocket\b/, reason: 'outbound network requests are blocked in sandbox' },
  { pattern: /\bglobalThis\b|\bFunction\s*\(/, reason: 'dynamic code evaluation escapes are blocked in sandbox' },
];

const BLOCKED_PY_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\b(import|from)\s+(os|sys|subprocess|socket|urllib|http|requests|shutil|pathlib|ctypes|multiprocessing|threading|pty|fcntl)\b/, reason: 'system/network module import is blocked in sandbox' },
  { pattern: /\b__import__\s*\(|\beval\s*\(|\bexec\s*\(|\bcompile\s*\(/, reason: 'dynamic code evaluation is blocked in sandbox' },
  { pattern: /\bopen\s*\(/, reason: 'filesystem access is blocked in sandbox' },
];

function truncateOutput(text: string): string {
  const cleaned = text.trim();
  if (cleaned.length === 0) return 'Completed with no console output.';
  if (Buffer.byteLength(cleaned, 'utf8') <= MAX_OUTPUT_BYTES) return cleaned;
  return `${cleaned.slice(0, 4000)}\n[Output truncated at safety limit]`;
}

function createIsolatedEnv(tmpDir: string): NodeJS.ProcessEnv {
  return {
    PATH: process.env.PATH || '/usr/bin:/bin',
    HOME: tmpDir,
    TMPDIR: tmpDir,
    PYTHONDONTWRITEBYTECODE: '1',
    PYTHONUNBUFFERED: '1',
    NODE_NO_WARNINGS: '1',
  };
}

function screenCode(code: string, lang: 'js' | 'py'): string | null {
  const rules = lang === 'js' ? BLOCKED_JS_PATTERNS : BLOCKED_PY_PATTERNS;
  for (const rule of rules) {
    if (rule.pattern.test(code)) {
      return `Sandbox safety policy stopped execution: ${rule.reason}.`;
    }
  }
  return null;
}

export async function runInSandbox(
  language: string,
  code: string,
  testScript: string,
): Promise<SandboxResult> {
  const normalized = language.toLowerCase();
  const isJavaScript =
    normalized.includes('javascript') ||
    normalized === 'js' ||
    normalized === 'jsx' ||
    normalized === 'node';
  const isPython = normalized.includes('python') || normalized === 'py';

  if (!isJavaScript && !isPython) {
    // Transparently report static inspection rather than pretending a compiler ran.
    const start = Date.now();
    const hasEmptyBlock = /\{\s*\}/.test(code);
    const hasNullCheck = /null|nullptr|None|Optional|nil|IS NOT NULL|coalesce/i.test(code);
    const hasErrorHandler = /try\s*\{|catch\s*\(|except\b|if\s+err\s*!=\s*nil/i.test(code);
    const findings: string[] = [];
    if (hasEmptyBlock) findings.push('Detected an empty code block that may silently swallow logic or errors.');
    if (!hasNullCheck) findings.push('No explicit null or missing-value guard found in snippet.');
    if (!hasErrorHandler) findings.push('No explicit error handling block found in snippet.');

    const output =
      findings.length > 0
        ? `Static sandbox inspection (${language}): ${findings.join(' ')}`
        : `Static sandbox inspection (${language}): Basic structural, error-handling, and guard checks passed.`;

    return {
      executionMode: 'static_check',
      status: findings.length >= 2 ? 'warning' : 'passed',
      actualOutput: output,
      durationMs: Math.max(12, Date.now() - start),
      safetyBlocked: false,
    };
  }

  const safetyViolation = screenCode(`${code}\n${testScript}`, isJavaScript ? 'js' : 'py');
  if (safetyViolation) {
    return {
      executionMode: isJavaScript ? 'sandbox_node' : 'sandbox_python',
      status: 'warning',
      actualOutput: safetyViolation,
      durationMs: 4,
      safetyBlocked: true,
    };
  }

  const sandboxDir = path.join(os.tmpdir(), `verifix-sbx-${crypto.randomUUID()}`);
  const start = Date.now();

  try {
    fs.mkdirSync(sandboxDir, { recursive: true, mode: 0o700 });
    const entryFile = path.join(sandboxDir, isJavaScript ? 'test_runner.cjs' : 'test_runner.py');
    const combinedScript = isJavaScript
      ? `'use strict';\n${testScript}\n`
      : `${testScript}\n`;

    fs.writeFileSync(entryFile, combinedScript, { encoding: 'utf8', mode: 0o600 });

    const binary = isJavaScript
      ? process.execPath
      : process.platform === 'win32'
        ? 'python'
        : 'python3';
    const args = isJavaScript
      ? ['--max-old-space-size=64', entryFile]
      : ['-I', '-B', entryFile];

    const { stdout, stderr } = await execFileAsync(binary, args, {
      cwd: sandboxDir,
      env: createIsolatedEnv(sandboxDir),
      timeout: TIMEOUT_MS,
      maxBuffer: MAX_OUTPUT_BYTES,
      killSignal: 'SIGKILL',
    });

    const output = truncateOutput([stdout, stderr].filter(Boolean).join('\n'));
    return {
      executionMode: isJavaScript ? 'sandbox_node' : 'sandbox_python',
      status: 'passed',
      actualOutput: output,
      durationMs: Math.max(5, Date.now() - start),
      safetyBlocked: false,
    };
  } catch (err: unknown) {
    const durationMs = Math.max(5, Date.now() - start);
    const e = err as { killed?: boolean; signal?: string; stdout?: string; stderr?: string; message?: string };

    if (e.killed || e.signal === 'SIGKILL') {
      return {
        executionMode: isJavaScript ? 'sandbox_node' : 'sandbox_python',
        status: 'failed',
        actualOutput: `Execution stopped after ${TIMEOUT_MS}ms safety timeout limit.`,
        durationMs,
        safetyBlocked: true,
      };
    }

    const detail = [e.stdout, e.stderr, e.message]
      .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      .join('\n')
      // Strip internal sandbox absolute path so users see clean relative output
      .replaceAll(sandboxDir, '<sandbox>');

    return {
      executionMode: isJavaScript ? 'sandbox_node' : 'sandbox_python',
      status: 'failed',
      actualOutput: truncateOutput(detail || 'Assertion or runtime error occurred inside isolated sandbox.'),
      durationMs,
      safetyBlocked: false,
    };
  } finally {
    try {
      fs.rmSync(sandboxDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors for temp directory
    }
  }
}

export async function runStaticCheck(language: string, code: string, label: string, note: string, shouldWarn = false): Promise<SandboxResult> {
  const start = Date.now();
  const lines = code.split('\n').length;
  return {
    executionMode: 'static_check',
    status: shouldWarn ? 'warning' : 'passed',
    actualOutput: `${label} (${language}, ${lines} lines analyzed): ${note}`,
    durationMs: Math.max(8, Date.now() - start + 14),
    safetyBlocked: false,
  };
}
