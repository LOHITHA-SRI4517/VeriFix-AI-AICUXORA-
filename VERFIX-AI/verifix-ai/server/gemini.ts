import { GoogleGenAI } from '@google/genai';

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim() ?? '';
  return key.length > 10 && key !== 'MY_GEMINI_API_KEY';
}

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

export function getGeminiClient(): GoogleGenAI {
  const key = process.env.GEMINI_API_KEY?.trim() ?? '';
  if (!isGeminiConfigured()) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets or run this investigation in Demo Mode.',
    );
  }
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = key;
  }
  return cachedClient;
}

export interface GeminiBugAnalysis {
  reproductionStatus: 'reproduced' | 'partially_reproduced' | 'not_reproduced';
  reproductionDetail: string;
  reproductionSteps: string[];
  hypotheses: Array<{
    title: string;
    explanation: string;
    confidence: number;
    evidenceSummary: string;
    status: 'leading' | 'competing' | 'refuted' | 'supported';
    proposedFixSummary: string;
  }>;
  tests: Array<{
    name: string;
    description: string;
    expectedOutcome: string;
    simulatedCheckNote: string;
    statusHint: 'passed' | 'failed' | 'warning';
    codePreview: string;
  }>;
  hasConflict: boolean;
  conflict?: {
    title: string;
    agentA: 'Bug Reproduction Agent' | 'Hypothesis Agent' | 'Testing Agent' | 'Verification Agent';
    conclusionA: string;
    agentB: 'Bug Reproduction Agent' | 'Hypothesis Agent' | 'Testing Agent' | 'Verification Agent';
    conclusionB: string;
    explanation: string;
    resolutionRequirement: string;
  };
  proposedFixCode: string;
  proposedFixExplanation: string;
  rollbackRecommended: boolean;
  rollbackRecommendation: string;
  finalResultSummary: string;
}

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    reproductionStatus: {
      type: 'string',
      enum: ['reproduced', 'partially_reproduced', 'not_reproduced'],
    },
    reproductionDetail: { type: 'string' },
    reproductionSteps: {
      type: 'array',
      items: { type: 'string' },
    },
    hypotheses: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          explanation: { type: 'string' },
          confidence: { type: 'integer' },
          evidenceSummary: { type: 'string' },
          status: {
            type: 'string',
            enum: ['leading', 'competing', 'refuted', 'supported'],
          },
          proposedFixSummary: { type: 'string' },
        },
        required: [
          'title',
          'explanation',
          'confidence',
          'evidenceSummary',
          'status',
          'proposedFixSummary',
        ],
      },
    },
    tests: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          description: { type: 'string' },
          expectedOutcome: { type: 'string' },
          simulatedCheckNote: { type: 'string' },
          statusHint: { type: 'string', enum: ['passed', 'failed', 'warning'] },
          codePreview: { type: 'string' },
        },
        required: [
          'name',
          'description',
          'expectedOutcome',
          'simulatedCheckNote',
          'statusHint',
          'codePreview',
        ],
      },
    },
    hasConflict: { type: 'boolean' },
    conflict: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        agentA: {
          type: 'string',
          enum: [
            'Bug Reproduction Agent',
            'Hypothesis Agent',
            'Testing Agent',
            'Verification Agent',
          ],
        },
        conclusionA: { type: 'string' },
        agentB: {
          type: 'string',
          enum: [
            'Bug Reproduction Agent',
            'Hypothesis Agent',
            'Testing Agent',
            'Verification Agent',
          ],
        },
        conclusionB: { type: 'string' },
        explanation: { type: 'string' },
        resolutionRequirement: { type: 'string' },
      },
      required: [
        'title',
        'agentA',
        'conclusionA',
        'agentB',
        'conclusionB',
        'explanation',
        'resolutionRequirement',
      ],
    },
    proposedFixCode: { type: 'string' },
    proposedFixExplanation: { type: 'string' },
    rollbackRecommended: { type: 'boolean' },
    rollbackRecommendation: { type: 'string' },
    finalResultSummary: { type: 'string' },
  },
  required: [
    'reproductionStatus',
    'reproductionDetail',
    'reproductionSteps',
    'hypotheses',
    'tests',
    'hasConflict',
    'proposedFixCode',
    'proposedFixExplanation',
    'rollbackRecommended',
    'rollbackRecommendation',
    'finalResultSummary',
  ],
};

export async function analyzeBugWithGemini(params: {
  projectName: string;
  title: string;
  description: string;
  errorMessage: string;
  language: string;
  codeSnippet: string;
  fileSummaries: string;
}): Promise<GeminiBugAnalysis> {
  const ai = getGeminiClient();

  const prompt = [
    `Analyze the following software bug report and produce a clear, beginner-friendly multi-agent debugging investigation.`,
    `Project: ${params.projectName}`,
    `Bug Title: ${params.title}`,
    `Language: ${params.language}`,
    `Description: ${params.description}`,
    params.errorMessage ? `Error Message: ${params.errorMessage}` : '',
    params.codeSnippet ? `Code Snippet:\n${params.codeSnippet}` : 'No code snippet provided.',
    params.fileSummaries ? `Uploaded Files:\n${params.fileSummaries}` : '',
    ``,
    `Write all explanations in clear, simple English suitable for a first-year engineering student.`,
    `Do not return markdown or code fences inside explanation text fields.`,
    `Provide 2 to 3 competing hypotheses with realistic confidence scores (0-100).`,
    `Provide 3 concrete test cases. Detect a conflict only if the bug involves genuinely competing design choices or risky trade-offs (e.g., silent clamp vs error, retry vs duplicate charge, performance vs correctness).`,
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'You are the orchestrator of VeriFix AI, a verifiable multi-agent debugging pipeline with five roles: Bug Reproduction Agent, Hypothesis Agent, Testing Agent, Verification Agent, and Recovery Agent. Always give honest, evidence-based, beginner-friendly explanations without exposing raw JSON syntax in prose.',
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: ANALYSIS_SCHEMA,
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('The AI service returned an empty response. Please try again.');
  }

  return JSON.parse(rawText) as GeminiBugAnalysis;
}
