import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type {
  AgentEvent,
  ConflictRecord,
  DashboardStats,
  Hypothesis,
  InvestigationDetail,
  InvestigationSummary,
  ReportRecord,
  SnapshotVersion,
  TestCase,
  UploadedFileRecord,
} from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'verifix.db');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  seedIfEmpty(db);
  dbInstance = db;
  return db;
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS investigations (
      id TEXT PRIMARY KEY,
      project_name TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      error_message TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL,
      code_snippet TEXT NOT NULL DEFAULT '',
      proposed_fix_code TEXT NOT NULL DEFAULT '',
      proposed_fix_explanation TEXT NOT NULL DEFAULT '',
      uploaded_files_json TEXT NOT NULL DEFAULT '[]',
      stage TEXT NOT NULL,
      analysis_mode TEXT NOT NULL,
      reproduction_status TEXT NOT NULL,
      reproduction_detail TEXT NOT NULL DEFAULT '',
      reproduction_steps_json TEXT NOT NULL DEFAULT '[]',
      verification_status TEXT NOT NULL,
      confidence_score INTEGER NOT NULL DEFAULT 0,
      rollback_recommended INTEGER NOT NULL DEFAULT 0,
      final_result_summary TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agent_events (
      id TEXT PRIMARY KEY,
      investigation_id TEXT NOT NULL,
      agent_name TEXT NOT NULL,
      stage TEXT NOT NULL,
      status TEXT NOT NULL,
      summary TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS hypotheses (
      id TEXT PRIMARY KEY,
      investigation_id TEXT NOT NULL,
      title TEXT NOT NULL,
      explanation TEXT NOT NULL,
      confidence INTEGER NOT NULL,
      evidence_summary TEXT NOT NULL,
      status TEXT NOT NULL,
      proposed_fix_summary TEXT NOT NULL,
      FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS test_cases (
      id TEXT PRIMARY KEY,
      investigation_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      execution_mode TEXT NOT NULL,
      status TEXT NOT NULL,
      expected_outcome TEXT NOT NULL,
      actual_output TEXT NOT NULL,
      duration_ms INTEGER NOT NULL,
      code_preview TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS conflicts (
      id TEXT PRIMARY KEY,
      investigation_id TEXT NOT NULL,
      title TEXT NOT NULL,
      agent_a TEXT NOT NULL,
      conclusion_a TEXT NOT NULL,
      agent_b TEXT NOT NULL,
      conclusion_b TEXT NOT NULL,
      explanation TEXT NOT NULL,
      resolution_requirement TEXT NOT NULL,
      status TEXT NOT NULL,
      resolution_note TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS snapshots (
      id TEXT PRIMARY KEY,
      investigation_id TEXT NOT NULL,
      version_label TEXT NOT NULL,
      note TEXT NOT NULL,
      code_content TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 0,
      is_rollback_target INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      investigation_id TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      executive_summary TEXT NOT NULL,
      reproduction_summary TEXT NOT NULL,
      root_cause_summary TEXT NOT NULL,
      testing_summary TEXT NOT NULL,
      conflict_summary TEXT NOT NULL,
      recommended_fix_explanation TEXT NOT NULL,
      verification_summary TEXT NOT NULL,
      rollback_recommendation TEXT NOT NULL,
      generated_at TEXT NOT NULL,
      FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE
    );
  `);
}

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function insertInvestigationGraph(db: DatabaseSync, data: InvestigationDetail): void {
  const insertInv = db.prepare(`
    INSERT INTO investigations (
      id, project_name, title, description, error_message, language,
      code_snippet, proposed_fix_code, proposed_fix_explanation, uploaded_files_json,
      stage, analysis_mode, reproduction_status, reproduction_detail, reproduction_steps_json,
      verification_status, confidence_score, rollback_recommended, final_result_summary,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertInv.run(
    data.id,
    data.projectName,
    data.title,
    data.description,
    data.errorMessage,
    data.language,
    data.codeSnippet,
    data.proposedFixCode,
    data.proposedFixExplanation,
    JSON.stringify(data.uploadedFiles),
    data.stage,
    data.analysisMode,
    data.reproductionStatus,
    data.reproductionDetail,
    JSON.stringify(data.reproductionSteps),
    data.verificationStatus,
    data.confidenceScore,
    data.rollbackRecommended ? 1 : 0,
    data.finalResultSummary,
    data.createdAt,
    data.updatedAt,
  );

  const insertEvent = db.prepare(`
    INSERT INTO agent_events (id, investigation_id, agent_name, stage, status, summary, detail, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const ev of data.events) {
    insertEvent.run(ev.id, data.id, ev.agentName, ev.stage, ev.status, ev.summary, ev.detail, ev.createdAt);
  }

  const insertHyp = db.prepare(`
    INSERT INTO hypotheses (id, investigation_id, title, explanation, confidence, evidence_summary, status, proposed_fix_summary)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const h of data.hypotheses) {
    insertHyp.run(h.id, data.id, h.title, h.explanation, h.confidence, h.evidenceSummary, h.status, h.proposedFixSummary);
  }

  const insertTest = db.prepare(`
    INSERT INTO test_cases (id, investigation_id, name, description, execution_mode, status, expected_outcome, actual_output, duration_ms, code_preview, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const t of data.testCases) {
    insertTest.run(t.id, data.id, t.name, t.description, t.executionMode, t.status, t.expectedOutcome, t.actualOutput, t.durationMs, t.codePreview, t.createdAt);
  }

  const insertConflict = db.prepare(`
    INSERT INTO conflicts (id, investigation_id, title, agent_a, conclusion_a, agent_b, conclusion_b, explanation, resolution_requirement, status, resolution_note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of data.conflicts) {
    insertConflict.run(
      c.id,
      data.id,
      c.title,
      c.agentA,
      c.conclusionA,
      c.agentB,
      c.conclusionB,
      c.explanation,
      c.resolutionRequirement,
      c.status,
      c.resolutionNote,
      c.createdAt,
    );
  }

  const insertSnapshot = db.prepare(`
    INSERT INTO snapshots (id, investigation_id, version_label, note, code_content, is_active, is_rollback_target, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of data.snapshots) {
    insertSnapshot.run(s.id, data.id, s.versionLabel, s.note, s.codeContent, s.isActive ? 1 : 0, s.isRollbackTarget ? 1 : 0, s.createdAt);
  }

  if (data.report) {
    const r = data.report;
    db.prepare(`
      INSERT INTO reports (
        id, investigation_id, title, executive_summary, reproduction_summary,
        root_cause_summary, testing_summary, conflict_summary, recommended_fix_explanation,
        verification_summary, rollback_recommendation, generated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      r.id,
      data.id,
      r.title,
      r.executiveSummary,
      r.reproductionSummary,
      r.rootCauseSummary,
      r.testingSummary,
      r.conflictSummary,
      r.recommendedFixExplanation,
      r.verificationSummary,
      r.rollbackRecommendation,
      r.generatedAt,
    );
  }
}

export function getDashboardStats(): DashboardStats {
  const db = getDb();
  const invRow = db.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN reproduction_status IN ('reproduced', 'partially_reproduced') THEN 1 ELSE 0 END) AS reproduced,
      SUM(CASE WHEN verification_status IN ('verified', 'approved') THEN 1 ELSE 0 END) AS verified,
      SUM(CASE WHEN verification_status IN ('pending', 'conflict', 'rollback_recommended') THEN 1 ELSE 0 END) AS pending,
      SUM(CASE WHEN verification_status IN ('rollback_recommended', 'rolled_back') THEN 1 ELSE 0 END) AS rollbacks
    FROM investigations
  `).get() as Record<string, number | null>;

  const conflictRow = db.prepare(`
    SELECT COUNT(*) AS cnt FROM conflicts WHERE status = 'unresolved'
  `).get() as Record<string, number | null>;

  const testRow = db.prepare(`
    SELECT
      COUNT(*) AS total_tests,
      SUM(CASE WHEN status = 'passed' THEN 1 ELSE 0 END) AS passed_tests
    FROM test_cases
  `).get() as Record<string, number | null>;

  return {
    totalInvestigations: Number(invRow?.total ?? 0),
    reproducedCount: Number(invRow?.reproduced ?? 0),
    verifiedFixesCount: Number(invRow?.verified ?? 0),
    pendingCount: Number(invRow?.pending ?? 0),
    conflictCount: Number(conflictRow?.cnt ?? 0),
    rollbackCount: Number(invRow?.rollbacks ?? 0),
    totalTestsExecuted: Number(testRow?.total_tests ?? 0),
    passedTestsTotal: Number(testRow?.passed_tests ?? 0),
  };
}

export function listInvestigations(): InvestigationSummary[] {
  const db = getDb();
  const rows = db.prepare(`
    SELECT
      i.id, i.project_name, i.title, i.description, i.error_message, i.language,
      i.stage, i.analysis_mode, i.reproduction_status, i.verification_status,
      i.confidence_score, i.rollback_recommended, i.created_at, i.updated_at,
      (SELECT COUNT(*) FROM conflicts c WHERE c.investigation_id = i.id) AS conflict_count,
      (SELECT COUNT(*) FROM conflicts c WHERE c.investigation_id = i.id AND c.status = 'unresolved') AS unresolved_conflict_count,
      (SELECT COUNT(*) FROM test_cases t WHERE t.investigation_id = i.id AND t.status = 'passed') AS passed_tests,
      (SELECT COUNT(*) FROM test_cases t WHERE t.investigation_id = i.id AND t.status = 'failed') AS failed_tests
    FROM investigations i
    ORDER BY i.created_at DESC
  `).all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    projectName: String(r.project_name),
    title: String(r.title),
    description: String(r.description),
    errorMessage: String(r.error_message ?? ''),
    language: String(r.language),
    stage: r.stage as InvestigationSummary['stage'],
    analysisMode: r.analysis_mode as InvestigationSummary['analysisMode'],
    reproductionStatus: r.reproduction_status as InvestigationSummary['reproductionStatus'],
    verificationStatus: r.verification_status as InvestigationSummary['verificationStatus'],
    confidenceScore: Number(r.confidence_score ?? 0),
    conflictCount: Number(r.conflict_count ?? 0),
    unresolvedConflictCount: Number(r.unresolved_conflict_count ?? 0),
    passedTests: Number(r.passed_tests ?? 0),
    failedTests: Number(r.failed_tests ?? 0),
    rollbackRecommended: Number(r.rollback_recommended ?? 0) === 1,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function getInvestigationById(id: string): InvestigationDetail | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM investigations WHERE id = ?`).get(id) as Record<string, unknown> | undefined;
  if (!row) return null;

  const eventsRows = db.prepare(`
    SELECT * FROM agent_events WHERE investigation_id = ? ORDER BY created_at ASC, rowid ASC
  `).all(id) as Array<Record<string, unknown>>;

  const hypRows = db.prepare(`
    SELECT * FROM hypotheses WHERE investigation_id = ? ORDER BY confidence DESC
  `).all(id) as Array<Record<string, unknown>>;

  const testRows = db.prepare(`
    SELECT * FROM test_cases WHERE investigation_id = ? ORDER BY created_at ASC, rowid ASC
  `).all(id) as Array<Record<string, unknown>>;

  const conflictRows = db.prepare(`
    SELECT * FROM conflicts WHERE investigation_id = ? ORDER BY created_at ASC
  `).all(id) as Array<Record<string, unknown>>;

  const snapshotRows = db.prepare(`
    SELECT * FROM snapshots WHERE investigation_id = ? ORDER BY created_at ASC
  `).all(id) as Array<Record<string, unknown>>;

  const reportRow = db.prepare(`
    SELECT * FROM reports WHERE investigation_id = ?
  `).get(id) as Record<string, unknown> | undefined;

  const events: AgentEvent[] = eventsRows.map((e) => ({
    id: String(e.id),
    investigationId: String(e.investigation_id),
    agentName: e.agent_name as AgentEvent['agentName'],
    stage: String(e.stage),
    status: e.status as AgentEvent['status'],
    summary: String(e.summary),
    detail: String(e.detail),
    createdAt: String(e.created_at),
  }));

  const hypotheses: Hypothesis[] = hypRows.map((h) => ({
    id: String(h.id),
    investigationId: String(h.investigation_id),
    title: String(h.title),
    explanation: String(h.explanation),
    confidence: Number(h.confidence),
    evidenceSummary: String(h.evidence_summary),
    status: h.status as Hypothesis['status'],
    proposedFixSummary: String(h.proposed_fix_summary),
  }));

  const testCases: TestCase[] = testRows.map((t) => ({
    id: String(t.id),
    investigationId: String(t.investigation_id),
    name: String(t.name),
    description: String(t.description),
    executionMode: t.execution_mode as TestCase['executionMode'],
    status: t.status as TestCase['status'],
    expectedOutcome: String(t.expected_outcome),
    actualOutput: String(t.actual_output),
    durationMs: Number(t.duration_ms),
    codePreview: String(t.code_preview ?? ''),
    createdAt: String(t.created_at),
  }));

  const conflicts: ConflictRecord[] = conflictRows.map((c) => ({
    id: String(c.id),
    investigationId: String(c.investigation_id),
    title: String(c.title),
    agentA: c.agent_a as ConflictRecord['agentA'],
    conclusionA: String(c.conclusion_a),
    agentB: c.agent_b as ConflictRecord['agentB'],
    conclusionB: String(c.conclusion_b),
    explanation: String(c.explanation),
    resolutionRequirement: String(c.resolution_requirement),
    status: c.status as ConflictRecord['status'],
    resolutionNote: c.resolution_note ? String(c.resolution_note) : null,
    createdAt: String(c.created_at),
  }));

  const snapshots: SnapshotVersion[] = snapshotRows.map((s) => ({
    id: String(s.id),
    investigationId: String(s.investigation_id),
    versionLabel: String(s.version_label),
    note: String(s.note),
    codeContent: String(s.code_content),
    isActive: Number(s.is_active) === 1,
    isRollbackTarget: Number(s.is_rollback_target) === 1,
    createdAt: String(s.created_at),
  }));

  const report: ReportRecord | null = reportRow
    ? {
        id: String(reportRow.id),
        investigationId: String(reportRow.investigation_id),
        title: String(reportRow.title),
        executiveSummary: String(reportRow.executive_summary),
        reproductionSummary: String(reportRow.reproduction_summary),
        rootCauseSummary: String(reportRow.root_cause_summary),
        testingSummary: String(reportRow.testing_summary),
        conflictSummary: String(reportRow.conflict_summary),
        recommendedFixExplanation: String(reportRow.recommended_fix_explanation),
        verificationSummary: String(reportRow.verification_summary),
        rollbackRecommendation: String(reportRow.rollback_recommendation),
        generatedAt: String(reportRow.generated_at),
      }
    : null;

  const passedTests = testCases.filter((t) => t.status === 'passed').length;
  const failedTests = testCases.filter((t) => t.status === 'failed').length;
  const unresolvedConflictCount = conflicts.filter((c) => c.status === 'unresolved').length;

  return {
    id: String(row.id),
    projectName: String(row.project_name),
    title: String(row.title),
    description: String(row.description),
    errorMessage: String(row.error_message ?? ''),
    language: String(row.language),
    codeSnippet: String(row.code_snippet ?? ''),
    proposedFixCode: String(row.proposed_fix_code ?? ''),
    proposedFixExplanation: String(row.proposed_fix_explanation ?? ''),
    uploadedFiles: safeJsonParse<UploadedFileRecord[]>(String(row.uploaded_files_json ?? '[]'), []),
    stage: row.stage as InvestigationDetail['stage'],
    analysisMode: row.analysis_mode as InvestigationDetail['analysisMode'],
    reproductionStatus: row.reproduction_status as InvestigationDetail['reproductionStatus'],
    reproductionDetail: String(row.reproduction_detail ?? ''),
    reproductionSteps: safeJsonParse<string[]>(String(row.reproduction_steps_json ?? '[]'), []),
    verificationStatus: row.verification_status as InvestigationDetail['verificationStatus'],
    confidenceScore: Number(row.confidence_score ?? 0),
    rollbackRecommended: Number(row.rollback_recommended ?? 0) === 1,
    finalResultSummary: String(row.final_result_summary ?? ''),
    conflictCount: conflicts.length,
    unresolvedConflictCount,
    passedTests,
    failedTests,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    events,
    hypotheses,
    testCases,
    conflicts,
    snapshots,
    report,
  };
}

export function deleteInvestigationById(id: string): boolean {
  const db = getDb();
  const res = db.prepare(`DELETE FROM investigations WHERE id = ?`).run(id);
  return res.changes > 0;
}

export function addAgentEvent(
  investigationId: string,
  agentName: AgentEvent['agentName'],
  stage: string,
  status: AgentEvent['status'],
  summary: string,
  detail: string,
): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO agent_events (id, investigation_id, agent_name, stage, status, summary, detail, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(`evt_${crypto.randomUUID().slice(0, 8)}`, investigationId, agentName, stage, status, summary, detail, new Date().toISOString());
}

export function addTestCase(testCase: TestCase): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO test_cases (id, investigation_id, name, description, execution_mode, status, expected_outcome, actual_output, duration_ms, code_preview, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    testCase.id,
    testCase.investigationId,
    testCase.name,
    testCase.description,
    testCase.executionMode,
    testCase.status,
    testCase.expectedOutcome,
    testCase.actualOutput,
    testCase.durationMs,
    testCase.codePreview,
    testCase.createdAt,
  );
}

export function updateReportVerification(
  investigationId: string,
  verificationSummary: string,
  conflictSummary: string,
  rollbackRecommendation: string,
): void {
  const db = getDb();
  db.prepare(`
    UPDATE reports
    SET verification_summary = ?, conflict_summary = ?, rollback_recommendation = ?, generated_at = ?
    WHERE investigation_id = ?
  `).run(verificationSummary, conflictSummary, rollbackRecommendation, new Date().toISOString(), investigationId);
}

function seedIfEmpty(db: DatabaseSync): void {
  const countRow = db.prepare(`SELECT COUNT(*) AS cnt FROM investigations`).get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const base = Date.now();
  const iso = (minutesAgo: number) => new Date(base - minutesAgo * 60_000).toISOString();

  // Sample 1: Verified Fix — Login button not responding
  const inv1: InvestigationDetail = {
    id: 'inv_login_01',
    projectName: 'CampusPortal Web',
    title: 'Login button is not responding on click',
    description: 'Students enter their email and password on the sign-in screen, but clicking the Login button does nothing and shows no message.',
    errorMessage: 'TypeError: Cannot read properties of null (reading "addEventListener")',
    language: 'JavaScript',
    codeSnippet: `const loginBtn = document.querySelector('#login-submit');\nloginBtn.addEventListener('click', () => {\n  submitCredentials();\n});`,
    proposedFixCode: `document.addEventListener('DOMContentLoaded', () => {\n  const loginBtn = document.querySelector('#login-submit');\n  if (!loginBtn) {\n    console.warn('Login button element not found on this page.');\n    return;\n  }\n  loginBtn.addEventListener('click', () => {\n    submitCredentials();\n  });\n});`,
    proposedFixExplanation: 'Wait for the page HTML to finish loading before searching for the Login button, and add a safe check so the code does not crash if the button is absent.',
    uploadedFiles: [],
    stage: 'fix_recommended',
    analysisMode: 'demo',
    reproductionStatus: 'reproduced',
    reproductionDetail: 'Simulated missing DOM element at script startup inside the isolated sandbox. Calling addEventListener on null immediately threw the reported TypeError.',
    reproductionSteps: [
      'Load the login handler script before the HTML button element is rendered.',
      'Execute document.querySelector("#login-submit"), which returns null.',
      'Attempt to attach the click event listener to null and observe the runtime crash.',
    ],
    verificationStatus: 'verified',
    confidenceScore: 92,
    rollbackRecommended: false,
    finalResultSummary: 'Your login button issue appears to be related to an event listener running before the button exists on the page. The investigation confirmed the likely cause, all verification tests passed, and the proposed fix is ready for your approval.',
    conflictCount: 0,
    unresolvedConflictCount: 0,
    passedTests: 3,
    failedTests: 0,
    createdAt: iso(180),
    updatedAt: iso(172),
    events: [
      {
        id: 'evt_101',
        investigationId: 'inv_login_01',
        agentName: 'Bug Reproduction Agent',
        stage: 'reproducing',
        status: 'completed',
        summary: 'Issue reproduced in isolated sandbox.',
        detail: 'Running the click listener attachment before the button exists produced the exact TypeError reported by the user.',
        createdAt: iso(179),
      },
      {
        id: 'evt_102',
        investigationId: 'inv_login_01',
        agentName: 'Hypothesis Agent',
        stage: 'hypothesizing',
        status: 'completed',
        summary: 'Identified 3 possible causes ranked by confidence.',
        detail: 'Top cause (92%): script runs before DOMContentLoaded so the button lookup returns null.',
        createdAt: iso(177),
      },
      {
        id: 'evt_103',
        investigationId: 'inv_login_01',
        agentName: 'Testing Agent',
        stage: 'testing',
        status: 'completed',
        summary: 'Executed 3 sandboxed test cases — all passed on proposed fix.',
        detail: 'Verified null-safety guard, DOMContentLoaded registration order, and normal click callback trigger.',
        createdAt: iso(175),
      },
      {
        id: 'evt_104',
        investigationId: 'inv_login_01',
        agentName: 'Verification Agent',
        stage: 'verifying',
        status: 'completed',
        summary: 'Evidence supports the leading hypothesis with no conflicts.',
        detail: 'All test cases agree with the reproduction results and confirm the proposed fix eliminates the crash.',
        createdAt: iso(173),
      },
      {
        id: 'evt_105',
        investigationId: 'inv_login_01',
        agentName: 'Recovery Agent',
        stage: 'fix_recommended',
        status: 'completed',
        summary: 'Snapshot saved. No rollback required.',
        detail: 'Previous version v1.0 is preserved safely in case you ever want to revert after approval.',
        createdAt: iso(172),
      },
    ],
    hypotheses: [
      {
        id: 'hyp_101',
        investigationId: 'inv_login_01',
        title: 'Script runs before the Login button exists',
        explanation: 'If the JavaScript file runs in the page header before the browser creates the Login button, querySelector returns nothing (null), so the click listener never attaches.',
        confidence: 92,
        evidenceSummary: 'Directly matches the TypeError reading "addEventListener" on null.',
        status: 'supported',
        proposedFixSummary: 'Wrap listener setup inside DOMContentLoaded and check that loginBtn exists before attaching.',
      },
      {
        id: 'hyp_102',
        investigationId: 'inv_login_01',
        title: 'Button ID typo in HTML markup',
        explanation: 'The HTML button might use a slightly different id such as "loginBtn" instead of "login-submit".',
        confidence: 48,
        evidenceSummary: 'Could cause the same null value, though the snippet expects #login-submit.',
        status: 'competing',
        proposedFixSummary: 'Double-check that the HTML button includes id="login-submit".',
      },
      {
        id: 'hyp_103',
        investigationId: 'inv_login_01',
        title: 'Form submit handler blocks click event',
        explanation: 'A parent form or CSS overlay might intercept pointer clicks before the button hears them.',
        confidence: 18,
        evidenceSummary: 'Would not throw a null addEventListener TypeError at startup.',
        status: 'refuted',
        proposedFixSummary: 'No change required based on current evidence.',
      },
    ],
    testCases: [
      {
        id: 'tst_101',
        investigationId: 'inv_login_01',
        name: 'Early script load null safety',
        description: 'Ensures setup does not crash when the button is not yet rendered.',
        executionMode: 'sandbox_node',
        status: 'passed',
        expectedOutcome: 'Zero errors thrown; warning logged cleanly.',
        actualOutput: 'PASS: Guard skipped listener attachment safely without throwing TypeError.',
        durationMs: 38,
        codePreview: 'assert.doesNotThrow(() => bindLoginButton(null));',
        createdAt: iso(175),
      },
      {
        id: 'tst_102',
        investigationId: 'inv_login_01',
        name: 'Click handler triggers submitCredentials',
        description: 'Verifies clicking the rendered button calls the login submission function once.',
        executionMode: 'sandbox_node',
        status: 'passed',
        expectedOutcome: 'submitCredentials invoked exactly 1 time.',
        actualOutput: 'PASS: Event listener attached and fired submitCredentials (count = 1).',
        durationMs: 31,
        codePreview: 'mockBtn.click(); assert.strictEqual(called, 1);',
        createdAt: iso(175),
      },
      {
        id: 'tst_103',
        investigationId: 'inv_login_01',
        name: 'Duplicate listener regression check',
        description: 'Confirms listener registration happens once after DOMContentLoaded.',
        executionMode: 'sandbox_node',
        status: 'passed',
        expectedOutcome: 'Exactly 1 click listener registered.',
        actualOutput: 'PASS: Single listener registered on #login-submit.',
        durationMs: 29,
        codePreview: 'assert.strictEqual(mockBtn.listenerCount("click"), 1);',
        createdAt: iso(174),
      },
    ],
    conflicts: [],
    snapshots: [
      {
        id: 'snp_101',
        investigationId: 'inv_login_01',
        versionLabel: 'v1.0 (Original)',
        note: 'Original submitted snippet before proposed fix.',
        codeContent: `const loginBtn = document.querySelector('#login-submit');\nloginBtn.addEventListener('click', () => {\n  submitCredentials();\n});`,
        isActive: true,
        isRollbackTarget: true,
        createdAt: iso(180),
      },
      {
        id: 'snp_102',
        investigationId: 'inv_login_01',
        versionLabel: 'v1.1 (Proposed Fix)',
        note: 'Waits for DOMContentLoaded and validates element exists.',
        codeContent: `document.addEventListener('DOMContentLoaded', () => {\n  const loginBtn = document.querySelector('#login-submit');\n  if (!loginBtn) {\n    console.warn('Login button element not found on this page.');\n    return;\n  }\n  loginBtn.addEventListener('click', () => {\n    submitCredentials();\n  });\n});`,
        isActive: false,
        isRollbackTarget: false,
        createdAt: iso(172),
      },
    ],
    report: {
      id: 'rpt_101',
      investigationId: 'inv_login_01',
      title: 'Final Bug Report — Login button not responding',
      executiveSummary: 'The Login button failed to respond because the click listener script attempted to attach to the button before it existed in the page DOM.',
      reproductionSummary: 'Successfully reproduced the TypeError in an isolated Node sandbox environment by simulating an early script load.',
      rootCauseSummary: 'Primary cause (92% confidence): missing DOMContentLoaded guard caused document.querySelector("#login-submit") to return null.',
      testingSummary: '3 of 3 sandboxed test cases passed on the proposed fix, including null safety, click dispatch, and duplicate-listener checks.',
      conflictSummary: 'No conflicting tool or agent conclusions were detected during this investigation.',
      recommendedFixExplanation: 'Wait for DOMContentLoaded before looking up #login-submit, and exit cleanly with a warning if the element is missing.',
      verificationSummary: 'Verified and ready for developer approval inside the Verification Center.',
      rollbackRecommendation: 'No rollback required. Original version v1.0 is preserved safely as a backup snapshot.',
      generatedAt: iso(172),
    },
  };

  // Sample 2: Conflict Detected — Shopping Cart Discount Calculation
  const inv2: InvestigationDetail = {
    id: 'inv_cart_02',
    projectName: 'FreshCart Checkout',
    title: 'Discount coupon returns negative total on small orders',
    description: 'Applying a flat 250 INR festival coupon to an item priced at 180 INR produces a payable amount of -70 INR, while rounding checks show inconsistent totals.',
    errorMessage: 'AssertionError: Expected total >= 0, received -70',
    language: 'Python',
    codeSnippet: `def calculate_total(subtotal, coupon_value):\n    discount = coupon_value\n    return round(subtotal - discount, 2)`,
    proposedFixCode: `def calculate_total(subtotal, coupon_value):\n    safe_subtotal = max(0.0, float(subtotal))\n    safe_discount = max(0.0, float(coupon_value))\n    return round(max(0.0, safe_subtotal - safe_discount), 2)`,
    proposedFixExplanation: 'Clamp the final payable total at zero so a flat coupon can never make a customer bill negative, and confirm decimal rounding policy for percentage coupons.',
    uploadedFiles: [],
    stage: 'conflict_detected',
    analysisMode: 'demo',
    reproductionStatus: 'reproduced',
    reproductionDetail: 'Executed calculate_total(180, 250) inside the isolated Python sandbox and reproduced the exact negative total of -70.0.',
    reproductionSteps: [
      'Pass subtotal = 180 and coupon_value = 250 into calculate_total().',
      'Observe function returns -70 instead of 0.',
      'Compare decimal behavior across percentage and flat discount rules.',
    ],
    verificationStatus: 'conflict',
    confidenceScore: 68,
    rollbackRecommended: false,
    finalResultSummary: 'Two agents reached conflicting conclusions about how invalid coupon inputs should behave (clamp to zero vs reject coupon with an error). Automatic approval is paused until additional boundary tests are executed and reviewed.',
    conflictCount: 1,
    unresolvedConflictCount: 1,
    passedTests: 2,
    failedTests: 1,
    createdAt: iso(95),
    updatedAt: iso(84),
    events: [
      {
        id: 'evt_201',
        investigationId: 'inv_cart_02',
        agentName: 'Bug Reproduction Agent',
        stage: 'reproducing',
        status: 'completed',
        summary: 'Issue reproduced: calculate_total(180, 250) returned -70.',
        detail: 'Confirmed negative payable amount in isolated Python sandbox.',
        createdAt: iso(94),
      },
      {
        id: 'evt_202',
        investigationId: 'inv_cart_02',
        agentName: 'Hypothesis Agent',
        stage: 'hypothesizing',
        status: 'completed',
        summary: 'Generated 2 competing root causes.',
        detail: 'Proposed either clamping final bill to 0 or raising a minimum-order validation error.',
        createdAt: iso(92),
      },
      {
        id: 'evt_203',
        investigationId: 'inv_cart_02',
        agentName: 'Testing Agent',
        stage: 'testing',
        status: 'warning',
        summary: '2 passed, 1 failed — minimum order policy test failed.',
        detail: 'The clamp-to-zero fix passed negative total prevention, but the business rule test expected a rejected coupon message when subtotal < coupon value.',
        createdAt: iso(89),
      },
      {
        id: 'evt_204',
        investigationId: 'inv_cart_02',
        agentName: 'Verification Agent',
        stage: 'conflict_detected',
        status: 'warning',
        summary: 'Conflict detected between Hypothesis Agent and Testing Agent.',
        detail: 'Blocked automatic fix approval because agents disagree on clamping versus rejecting oversized coupons.',
        createdAt: iso(86),
      },
      {
        id: 'evt_205',
        investigationId: 'inv_cart_02',
        agentName: 'Recovery Agent',
        stage: 'conflict_detected',
        status: 'completed',
        summary: 'Preserved original snapshot v1.0. Holding changes safely.',
        detail: 'No unverified fix will be applied until conflict is resolved with additional testing.',
        createdAt: iso(84),
      },
    ],
    hypotheses: [
      {
        id: 'hyp_201',
        investigationId: 'inv_cart_02',
        title: 'Missing lower bound clamp on total amount',
        explanation: 'Subtracting a flat coupon without wrapping in max(0, ...) lets the payable amount drop below zero.',
        confidence: 74,
        evidenceSummary: 'Reproduced directly with subtotal=180 and coupon_value=250.',
        status: 'competing',
        proposedFixSummary: 'Use max(0.0, subtotal - discount) to guarantee a non-negative bill.',
      },
      {
        id: 'hyp_202',
        investigationId: 'inv_cart_02',
        title: 'Missing minimum-order validation check',
        explanation: 'Coupons may require rejecting checkout instead of silently discounting the order to free.',
        confidence: 61,
        evidenceSummary: 'Supported by the failing business-policy assertion test.',
        status: 'competing',
        proposedFixSummary: 'Reject coupon codes whose value exceeds the cart subtotal.',
      },
    ],
    testCases: [
      {
        id: 'tst_201',
        investigationId: 'inv_cart_02',
        name: 'Standard coupon calculation',
        description: 'Checks normal order where subtotal is greater than coupon value.',
        executionMode: 'sandbox_python',
        status: 'passed',
        expectedOutcome: 'Returns 750.0 for subtotal=1000, coupon=250.',
        actualOutput: 'PASS: Returned 750.0 as expected.',
        durationMs: 42,
        codePreview: 'assert calculate_total(1000, 250) == 750.0',
        createdAt: iso(90),
      },
      {
        id: 'tst_202',
        investigationId: 'inv_cart_02',
        name: 'Prevent negative total output',
        description: 'Ensures total is never less than zero.',
        executionMode: 'sandbox_python',
        status: 'passed',
        expectedOutcome: 'Returns 0.0 when coupon exceeds subtotal.',
        actualOutput: 'PASS: Proposed fix returned 0.0 (no negative balance).',
        durationMs: 39,
        codePreview: 'assert calculate_total(180, 250) >= 0.0',
        createdAt: iso(89),
      },
      {
        id: 'tst_203',
        investigationId: 'inv_cart_02',
        name: 'Minimum-order rejection check',
        description: 'Checks whether coupons larger than the cart subtotal raise a validation error.',
        executionMode: 'sandbox_python',
        status: 'failed',
        expectedOutcome: 'Raise ValueError("Coupon exceeds order subtotal").',
        actualOutput: 'FAIL: Returned 0.0 silently instead of raising a validation warning.',
        durationMs: 45,
        codePreview: 'expect_error(lambda: calculate_total(180, 250))',
        createdAt: iso(89),
      },
    ],
    conflicts: [
      {
        id: 'cnf_201',
        investigationId: 'inv_cart_02',
        title: 'Disagreement: Clamp total to zero vs. reject coupon',
        agentA: 'Hypothesis Agent',
        conclusionA: 'Clamp the final order total to 0.0 so checkout succeeds without showing a negative price.',
        agentB: 'Testing Agent',
        conclusionB: 'Business rule test failed because returning 0.0 silently gives away free orders without checking minimum spend.',
        explanation: 'Both conclusions prevent negative charges, but they lead to very different customer behavior. Applying the wrong one could either break checkout UX or cause unintended revenue loss.',
        resolutionRequirement: 'Run additional boundary verification tests and explicitly choose whether to approve clamping or request a rejection rule.',
        status: 'unresolved',
        resolutionNote: null,
        createdAt: iso(86),
      },
    ],
    snapshots: [
      {
        id: 'snp_201',
        investigationId: 'inv_cart_02',
        versionLabel: 'v1.0 (Original)',
        note: 'Original discount function prior to modification.',
        codeContent: `def calculate_total(subtotal, coupon_value):\n    discount = coupon_value\n    return round(subtotal - discount, 2)`,
        isActive: true,
        isRollbackTarget: true,
        createdAt: iso(95),
      },
    ],
    report: {
      id: 'rpt_201',
      investigationId: 'inv_cart_02',
      title: 'Final Bug Report — Negative discount total',
      executiveSummary: 'A flat discount coupon larger than the cart subtotal produced -70 INR. Agents disagree on whether to clamp the total to zero or reject the coupon with an error message.',
      reproductionSummary: 'Successfully reproduced using calculate_total(180, 250) in the Python sandbox.',
      rootCauseSummary: 'Missing guard condition when coupon_value > subtotal.',
      testingSummary: '2 of 3 tests passed; the minimum-order rejection policy test failed.',
      conflictSummary: 'UNRESOLVED CONFLICT: Hypothesis Agent recommends clamping to 0.0; Testing Agent flagged a business-rule rejection failure.',
      recommendedFixExplanation: 'Do not auto-apply yet. Decide whether orders should clamp to 0 or enforce minimum subtotal validation.',
      verificationSummary: 'Paused pending conflict resolution and additional verification testing.',
      rollbackRecommendation: 'No rollback needed yet because original code v1.0 remains safely untouched.',
      generatedAt: iso(84),
    },
  };

  // Sample 3: Rollback Required — Retry Queue Regression
  const inv3: InvestigationDetail = {
    id: 'inv_retry_03',
    projectName: 'PayFlow Worker',
    title: 'Retry patch caused duplicate charge risk under load',
    description: 'After deploying a quick retry helper to fix intermittent gateway timeouts, the duplicate-transaction check failed in staging simulation.',
    errorMessage: 'DuplicateIdempotencyKeyError: payment processed twice within 150ms',
    language: 'JavaScript',
    codeSnippet: `async function processPayment(order, gateway) {\n  try {\n    return await gateway.charge(order.amount);\n  } catch {\n    return await gateway.charge(order.amount);\n  }\n}`,
    proposedFixCode: `async function processPayment(order, gateway) {\n  if (!order.idempotencyKey) {\n    throw new Error('Missing idempotency key for safe retry.');\n  }\n  return await gateway.charge(order.amount, { key: order.idempotencyKey });\n}`,
    proposedFixExplanation: 'Roll back the unsafe blind retry immediately to snapshot v1.2, then introduce an idempotency key before retrying any network timeout.',
    uploadedFiles: [],
    stage: 'rollback_required',
    analysisMode: 'demo',
    reproductionStatus: 'reproduced',
    reproductionDetail: 'Simulated a timed-out gateway response where the first charge succeeded silently. The unguarded catch block executed a second charge.',
    reproductionSteps: [
      'Simulate gateway charge completing server-side but returning a timeout error.',
      'Observe catch block calls gateway.charge() a second time without an idempotency key.',
      'Count total charges recorded: 2 charges for 1 order.',
    ],
    verificationStatus: 'rollback_recommended',
    confidenceScore: 89,
    rollbackRecommended: true,
    finalResultSummary: 'The recent blind-retry change causes a double-charge regression during timeouts. The Recovery Agent recommends an approved rollback to Snapshot v1.2 (Last Known Safe) before introducing idempotency keys.',
    conflictCount: 1,
    unresolvedConflictCount: 0,
    passedTests: 1,
    failedTests: 2,
    createdAt: iso(45),
    updatedAt: iso(35),
    events: [
      {
        id: 'evt_301',
        investigationId: 'inv_retry_03',
        agentName: 'Bug Reproduction Agent',
        stage: 'reproducing',
        status: 'completed',
        summary: 'Reproduced double charge during simulated timeout.',
        detail: 'Two charge calls reached the mock gateway for a single order.',
        createdAt: iso(44),
      },
      {
        id: 'evt_302',
        investigationId: 'inv_retry_03',
        agentName: 'Hypothesis Agent',
        stage: 'hypothesizing',
        status: 'completed',
        summary: 'Flagged blind retry without idempotency key as high risk.',
        detail: 'Retrying non-idempotent financial operations amplifies transient timeouts into duplicate charges.',
        createdAt: iso(42),
      },
      {
        id: 'evt_303',
        investigationId: 'inv_retry_03',
        agentName: 'Testing Agent',
        stage: 'testing',
        status: 'failed',
        summary: '2 critical safety tests failed on current retry patch.',
        detail: 'Timeout-after-commit and concurrent retry tests both recorded duplicate charges.',
        createdAt: iso(39),
      },
      {
        id: 'evt_304',
        investigationId: 'inv_retry_03',
        agentName: 'Verification Agent',
        stage: 'verifying',
        status: 'warning',
        summary: 'Blocked release and escalated to Recovery Agent.',
        detail: 'Earlier quick-fix resolved timeout errors locally, but failed production safety verification.',
        createdAt: iso(37),
      },
      {
        id: 'evt_305',
        investigationId: 'inv_retry_03',
        agentName: 'Recovery Agent',
        stage: 'rollback_required',
        status: 'warning',
        summary: 'Safe rollback snapshot v1.2 prepared for user approval.',
        detail: 'Rollback removes blind retry immediately while keeping timeout logs visible. Waiting for explicit approval.',
        createdAt: iso(35),
      },
    ],
    hypotheses: [
      {
        id: 'hyp_301',
        investigationId: 'inv_retry_03',
        title: 'Blind catch-block retry lacks idempotency protection',
        explanation: 'A timeout does not guarantee the payment failed. Calling charge() again without a unique order key risks billing the customer twice.',
        confidence: 89,
        evidenceSummary: 'Reproduced in sandbox: mock gateway received 2 charges for 1 order.',
        status: 'supported',
        proposedFixSummary: 'Roll back to v1.2 and require an idempotencyKey before retrying.',
      },
    ],
    testCases: [
      {
        id: 'tst_301',
        investigationId: 'inv_retry_03',
        name: 'Single successful charge path',
        description: 'Ensures healthy gateway calls succeed normally.',
        executionMode: 'sandbox_node',
        status: 'passed',
        expectedOutcome: 'Exactly 1 charge executed.',
        actualOutput: 'PASS: Healthy charge executed once.',
        durationMs: 26,
        codePreview: 'assert.strictEqual(gateway.charges, 1);',
        createdAt: iso(40),
      },
      {
        id: 'tst_302',
        investigationId: 'inv_retry_03',
        name: 'Timeout-after-commit safety test',
        description: 'Ensures a timeout after server commit never triggers a second charge.',
        executionMode: 'sandbox_node',
        status: 'failed',
        expectedOutcome: 'Exactly 1 charge executed.',
        actualOutput: 'FAIL: Mock gateway received 2 charges (duplicate charge detected).',
        durationMs: 41,
        codePreview: 'assert.strictEqual(gateway.charges, 1); // received 2',
        createdAt: iso(39),
      },
      {
        id: 'tst_303',
        investigationId: 'inv_retry_03',
        name: 'Idempotency key propagation test',
        description: 'Checks whether unique order key is sent with every payment call.',
        executionMode: 'sandbox_node',
        status: 'failed',
        expectedOutcome: 'Every charge request carries order.idempotencyKey.',
        actualOutput: 'FAIL: Gateway charge called with no idempotency key parameter.',
        durationMs: 33,
        codePreview: 'assert.ok(lastCall.options?.key);',
        createdAt: iso(39),
      },
    ],
    conflicts: [
      {
        id: 'cnf_301',
        investigationId: 'inv_retry_03',
        title: 'Timeout recovery vs. payment safety invariant',
        agentA: 'Bug Reproduction Agent',
        conclusionA: 'Retry patch reduced single-request timeout failures in happy-path retry mocks.',
        agentB: 'Testing Agent',
        conclusionB: 'Retry patch failed duplicate-charge safety verification when timeouts occur after commit.',
        explanation: 'Prioritizing immediate retry without idempotency creates a worse production incident than the original timeout.',
        resolutionRequirement: 'Verified rollback to Snapshot v1.2 resolved the conflict and protects customers.',
        status: 'resolved',
        resolutionNote: 'Escalated to Recovery Agent with Snapshot v1.2 staged for human-approved rollback.',
        createdAt: iso(37),
      },
    ],
    snapshots: [
      {
        id: 'snp_301',
        investigationId: 'inv_retry_03',
        versionLabel: 'v1.2 (Last Known Safe)',
        note: 'Stable version without blind retry; logs timeout cleanly for manual reconciliation.',
        codeContent: `async function processPayment(order, gateway) {\n  return await gateway.charge(order.amount);\n}`,
        isActive: false,
        isRollbackTarget: true,
        createdAt: iso(240),
      },
      {
        id: 'snp_302',
        investigationId: 'inv_retry_03',
        versionLabel: 'v1.3 (Current Buggy Patch)',
        note: 'Added unguarded catch-block retry that causes duplicate charge risk.',
        codeContent: `async function processPayment(order, gateway) {\n  try {\n    return await gateway.charge(order.amount);\n  } catch {\n    return await gateway.charge(order.amount);\n  }\n}`,
        isActive: true,
        isRollbackTarget: false,
        createdAt: iso(45),
      },
    ],
    report: {
      id: 'rpt_301',
      investigationId: 'inv_retry_03',
      title: 'Final Bug Report — Retry queue duplicate charge risk',
      executiveSummary: 'A quick-fix retry patch introduced a severe risk of charging customers twice after gateway timeouts. Safe rollback to Snapshot v1.2 is recommended.',
      reproductionSummary: 'Reproduced duplicate charges in the isolated Node sandbox under simulated post-commit timeout.',
      rootCauseSummary: 'Blind catch-block retry executes charge() again without an idempotency key.',
      testingSummary: '1 passed, 2 critical safety tests failed.',
      conflictSummary: 'Resolved by prioritizing payment safety invariant and escalating to Recovery Agent.',
      recommendedFixExplanation: 'Approve rollback to v1.2 immediately, then re-implement retries using a unique idempotency key.',
      verificationSummary: 'Rollback target v1.2 verified clean and waiting for explicit user approval.',
      rollbackRecommendation: 'Rollback Recommended: Restore Snapshot v1.2 (Last Known Safe) from Verification Center.',
      generatedAt: iso(35),
    },
  };

  insertInvestigationGraph(db, inv1);
  insertInvestigationGraph(db, inv2);
  insertInvestigationGraph(db, inv3);
}
