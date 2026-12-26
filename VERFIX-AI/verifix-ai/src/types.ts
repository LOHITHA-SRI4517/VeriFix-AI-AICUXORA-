export type PageRoute =
  | 'dashboard'
  | 'new-bug'
  | 'workspace'
  | 'verification'
  | 'reports';

export type InvestigationStage =
  | 'submitted'
  | 'reproducing'
  | 'hypothesizing'
  | 'testing'
  | 'verifying'
  | 'fix_recommended'
  | 'rollback_required'
  | 'conflict_detected'
  | 'resolved'
  | 'rolled_back';

export type AnalysisMode = 'gemini' | 'demo';
export type ReproductionStatus = 'reproduced' | 'partially_reproduced' | 'not_reproduced' | 'pending';
export type VerificationStatus =
  | 'pending'
  | 'verified'
  | 'conflict'
  | 'failed'
  | 'approved'
  | 'rollback_recommended'
  | 'rolled_back';

export type AgentName =
  | 'Bug Reproduction Agent'
  | 'Hypothesis Agent'
  | 'Testing Agent'
  | 'Verification Agent'
  | 'Recovery Agent';

export interface UploadedFileRecord {
  name: string;
  size: number;
  language: string;
  content: string;
}

export interface AgentEvent {
  id: string;
  investigationId: string;
  agentName: AgentName;
  stage: string;
  status: 'running' | 'completed' | 'warning' | 'failed';
  summary: string;
  detail: string;
  createdAt: string;
}

export interface Hypothesis {
  id: string;
  investigationId: string;
  title: string;
  explanation: string;
  confidence: number;
  evidenceSummary: string;
  status: 'leading' | 'competing' | 'refuted' | 'supported';
  proposedFixSummary: string;
}

export interface TestCase {
  id: string;
  investigationId: string;
  name: string;
  description: string;
  executionMode: 'sandbox_node' | 'sandbox_python' | 'static_check';
  status: 'passed' | 'failed' | 'warning' | 'skipped';
  expectedOutcome: string;
  actualOutput: string;
  durationMs: number;
  codePreview: string;
  createdAt: string;
}

export interface ConflictRecord {
  id: string;
  investigationId: string;
  title: string;
  agentA: AgentName;
  conclusionA: string;
  agentB: AgentName;
  conclusionB: string;
  explanation: string;
  resolutionRequirement: string;
  status: 'unresolved' | 'resolved';
  resolutionNote: string | null;
  createdAt: string;
}

export interface SnapshotVersion {
  id: string;
  investigationId: string;
  versionLabel: string;
  note: string;
  codeContent: string;
  isActive: boolean;
  isRollbackTarget: boolean;
  createdAt: string;
}

export interface ReportRecord {
  id: string;
  investigationId: string;
  title: string;
  executiveSummary: string;
  reproductionSummary: string;
  rootCauseSummary: string;
  testingSummary: string;
  conflictSummary: string;
  recommendedFixExplanation: string;
  verificationSummary: string;
  rollbackRecommendation: string;
  generatedAt: string;
}

export interface InvestigationSummary {
  id: string;
  projectName: string;
  title: string;
  description: string;
  errorMessage: string;
  language: string;
  stage: InvestigationStage;
  analysisMode: AnalysisMode;
  reproductionStatus: ReproductionStatus;
  verificationStatus: VerificationStatus;
  confidenceScore: number;
  conflictCount: number;
  unresolvedConflictCount: number;
  passedTests: number;
  failedTests: number;
  rollbackRecommended: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InvestigationDetail extends InvestigationSummary {
  codeSnippet: string;
  proposedFixCode: string;
  proposedFixExplanation: string;
  uploadedFiles: UploadedFileRecord[];
  reproductionDetail: string;
  reproductionSteps: string[];
  finalResultSummary: string;
  events: AgentEvent[];
  hypotheses: Hypothesis[];
  testCases: TestCase[];
  conflicts: ConflictRecord[];
  snapshots: SnapshotVersion[];
  report: ReportRecord | null;
}

export interface DashboardStats {
  totalInvestigations: number;
  reproducedCount: number;
  verifiedFixesCount: number;
  pendingCount: number;
  conflictCount: number;
  rollbackCount: number;
  totalTestsExecuted: number;
  passedTestsTotal: number;
}

export interface DashboardPayload {
  stats: DashboardStats;
  recent: InvestigationSummary[];
  geminiConfigured: boolean;
}

export interface NewBugPayload {
  projectName: string;
  title: string;
  description: string;
  errorMessage?: string;
  language: string;
  codeSnippet?: string;
  uploadedFiles?: UploadedFileRecord[];
  mode?: AnalysisMode;
}
