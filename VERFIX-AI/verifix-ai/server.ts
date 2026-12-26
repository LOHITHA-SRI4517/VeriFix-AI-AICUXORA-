import 'dotenv/config';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  deleteInvestigationById,
  getDashboardStats,
  getDb,
  getInvestigationById,
  listInvestigations,
} from './server/db.ts';
import { isGeminiConfigured } from './server/gemini.ts';
import {
  approveProposedFix,
  executeVerifiedRollback,
  runAdditionalVerificationTests,
  runInvestigationPipeline,
} from './server/pipeline.ts';
import type { NewBugPayload, UploadedFileRecord } from './server/types.ts';

const execFileAsync = promisify(execFile);

const PORT = Number(process.env.PORT || 3000);
const MAX_FILES = 5;
const MAX_FILE_BYTES = 120_000;

const ALLOWED_LANGUAGES = new Set([
  'JavaScript',
  'TypeScript',
  'Python',
  'Java',
  'C++',
  'C',
  'Go',
  'SQL',
  'HTML / CSS',
  'Other',
]);

function validateNewBugBody(body: unknown): { ok: true; data: NewBugPayload } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Please submit a valid bug report form.' };
  }
  const b = body as Record<string, unknown>;
  const projectName = typeof b.projectName === 'string' ? b.projectName.trim() : '';
  const title = typeof b.title === 'string' ? b.title.trim() : '';
  const description = typeof b.description === 'string' ? b.description.trim() : '';
  const errorMessage = typeof b.errorMessage === 'string' ? b.errorMessage.trim() : '';
  const languageRaw = typeof b.language === 'string' ? b.language.trim() : 'JavaScript';
  const language = ALLOWED_LANGUAGES.has(languageRaw) ? languageRaw : 'Other';
  const codeSnippet = typeof b.codeSnippet === 'string' ? b.codeSnippet : '';
  const mode = b.mode === 'gemini' ? 'gemini' : 'demo';

  if (projectName.length < 2 || projectName.length > 80) {
    return { ok: false, error: 'Project name must be between 2 and 80 characters.' };
  }
  if (title.length < 4 || title.length > 140) {
    return { ok: false, error: 'Bug title must be between 4 and 140 characters.' };
  }
  if (description.length < 10 || description.length > 4000) {
    return { ok: false, error: 'Please describe the issue in at least 10 characters.' };
  }
  if (errorMessage.length > 2000) {
    return { ok: false, error: 'Error message is too long (maximum 2,000 characters).' };
  }
  if (codeSnippet.length > 25000) {
    return { ok: false, error: 'Code snippet is too large (maximum 25,000 characters).' };
  }

  const uploadedFiles: UploadedFileRecord[] = [];
  if (Array.isArray(b.uploadedFiles)) {
    if (b.uploadedFiles.length > MAX_FILES) {
      return { ok: false, error: `You can attach at most ${MAX_FILES} files per investigation.` };
    }
    for (const item of b.uploadedFiles) {
      if (!item || typeof item !== 'object') continue;
      const f = item as Record<string, unknown>;
      const rawName = typeof f.name === 'string' ? path.basename(f.name.trim()) : '';
      const content = typeof f.content === 'string' ? f.content : '';
      if (!rawName || content.length > MAX_FILE_BYTES) {
        return { ok: false, error: `File "${rawName || 'attachment'}" exceeds the safe upload size limit.` };
      }
      uploadedFiles.push({
        name: rawName.slice(0, 120),
        size: Buffer.byteLength(content, 'utf8'),
        language: typeof f.language === 'string' ? f.language.slice(0, 32) : language,
        content,
      });
    }
  }

  return {
    ok: true,
    data: {
      projectName,
      title,
      description,
      errorMessage,
      language,
      codeSnippet,
      uploadedFiles,
      mode,
    },
  };
}

function getHttpErrorMessage(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 502,
      message: 'The AI service rejected the configured key. Please check Settings > Secrets or run in Demo Mode.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'The AI service quota has been reached. Please try again later or run in Demo Mode.',
    };
  }
  if (msg.toLowerCase().includes('not found')) {
    return { status: 404, message: msg };
  }
  if (msg.includes('Cannot approve fix') || msg.includes('not configured')) {
    return { status: 400, message: msg };
  }
  return { status: 500, message: msg };
}

async function startServer(): Promise<void> {
  // Initialize SQLite database and seed initial examples
  getDb();

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // API endpoints
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      geminiConfigured: isGeminiConfigured(),
      sandboxRuntime: 'isolated-subprocess',
      database: 'sqlite',
    });
  });

  app.get('/api/dashboard', (_req: Request, res: Response) => {
    try {
      const stats = getDashboardStats();
      const recent = listInvestigations();
      res.json({
        stats,
        recent,
        geminiConfigured: isGeminiConfigured(),
      });
    } catch (err) {
      const e = getHttpErrorMessage(err);
      res.status(e.status).json({ error: e.message });
    }
  });

  app.get('/api/investigations', (_req: Request, res: Response) => {
    try {
      res.json({ investigations: listInvestigations() });
    } catch (err) {
      const e = getHttpErrorMessage(err);
      res.status(e.status).json({ error: e.message });
    }
  });

  app.get('/api/investigations/:id', (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const investigation = getInvestigationById(id);
      if (!investigation) {
        res.status(404).json({ error: 'Investigation not found.' });
        return;
      }
      res.json({ investigation });
    } catch (err) {
      const e = getHttpErrorMessage(err);
      res.status(e.status).json({ error: e.message });
    }
  });

  app.post('/api/investigations', async (req: Request, res: Response) => {
    const validated = validateNewBugBody(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    try {
      const investigation = await runInvestigationPipeline(validated.data);
      res.status(201).json({ investigation });
    } catch (err) {
      const e = getHttpErrorMessage(err);
      res.status(e.status).json({ error: e.message });
    }
  });

  app.delete('/api/investigations/:id', (req: Request, res: Response) => {
    try {
      const removed = deleteInvestigationById(String(req.params.id));
      if (!removed) {
        res.status(404).json({ error: 'Investigation not found.' });
        return;
      }
      res.json({ deleted: true });
    } catch (err) {
      const e = getHttpErrorMessage(err);
      res.status(e.status).json({ error: e.message });
    }
  });

  app.post('/api/investigations/:id/additional-tests', async (req: Request, res: Response) => {
    try {
      const investigation = await runAdditionalVerificationTests(String(req.params.id));
      res.json({ investigation });
    } catch (err) {
      const e = getHttpErrorMessage(err);
      res.status(e.status).json({ error: e.message });
    }
  });

  app.post('/api/investigations/:id/approve-fix', (req: Request, res: Response) => {
    try {
      const note = typeof req.body?.note === 'string' ? req.body.note.slice(0, 500) : '';
      const investigation = approveProposedFix(String(req.params.id), note);
      res.json({ investigation });
    } catch (err) {
      const e = getHttpErrorMessage(err);
      res.status(e.status).json({ error: e.message });
    }
  });

  app.post('/api/investigations/:id/rollback', (req: Request, res: Response) => {
    try {
      const snapshotId = typeof req.body?.snapshotId === 'string' ? req.body.snapshotId.trim() : '';
      const reason = typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 500) : '';
      if (!snapshotId) {
        res.status(400).json({ error: 'Please select a valid snapshot version to restore.' });
        return;
      }
      const investigation = executeVerifiedRollback(String(req.params.id), snapshotId, reason);
      res.json({ investigation });
    } catch (err) {
      const e = getHttpErrorMessage(err);
      res.status(e.status).json({ error: e.message });
    }
  });

  app.get('/api/export-project', async (_req: Request, res: Response) => {
    const projectRoot = path.resolve(process.cwd());
    const tmpZip = path.join(os.tmpdir(), `verifix-ai-export-${crypto.randomUUID()}.zip`);
    const pyBin = process.platform === 'win32' ? 'python' : 'python3';

    const pyScript = `
import os, sys, zipfile
root = os.path.abspath(sys.argv[1])
out_zip = os.path.abspath(sys.argv[2])
allowed_files = {
  'server.ts', 'package.json', 'tsconfig.json', 'vite.config.ts',
  'index.html', 'metadata.json', '.env.example', '.gitignore',
  'README.md', 'favicon.ico'
}
allowed_dirs = {'src', 'server', 'public', '.vscode'}
prefix = 'verifix-ai'

with zipfile.ZipFile(out_zip, 'w', zipfile.ZIP_DEFLATED) as zf:
  for name in sorted(allowed_files):
    full = os.path.abspath(os.path.join(root, name))
    if full.startswith(root + os.sep) and os.path.isfile(full):
      zf.write(full, os.path.join(prefix, name))
  for dname in sorted(allowed_dirs):
    dpath = os.path.abspath(os.path.join(root, dname))
    if not (dpath.startswith(root + os.sep) and os.path.isdir(dpath)):
      continue
    for cur, dirs, files in os.walk(dpath):
      dirs[:] = sorted(d for d in dirs if d not in {'node_modules', 'dist', '.git', '__pycache__'})
      for fname in sorted(files):
        if fname.startswith('.env') and fname != '.env.example':
          continue
        full = os.path.abspath(os.path.join(cur, fname))
        if full.startswith(root + os.sep) and os.path.isfile(full):
          rel = os.path.relpath(full, root)
          zf.write(full, os.path.join(prefix, rel))
`;

    try {
      await execFileAsync(pyBin, ['-I', '-c', pyScript, projectRoot, tmpZip], {
        timeout: 10000,
      });

      const cleanup = () => {
        try {
          if (fs.existsSync(tmpZip)) fs.unlinkSync(tmpZip);
        } catch {
          // Ignore temp file cleanup errors
        }
      };

      res.download(tmpZip, 'verifix-ai-vscode.zip', (err) => {
        cleanup();
        if (err && !res.headersSent) {
          res.status(500).json({ error: 'Unable to download project archive.' });
        }
      });
    } catch {
      try {
        if (fs.existsSync(tmpZip)) fs.unlinkSync(tmpZip);
      } catch {
        // Ignore cleanup errors
      }
      res.status(500).json({ error: 'Unable to package project folder right now.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VeriFix AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VeriFix AI server:', err);
  process.exit(1);
});
