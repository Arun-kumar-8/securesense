export type Evidence = { label: string; value: string };

export type AgentResult = {
  agentName: string;
  riskContribution: number; // 0-100
  confidence: number; // 0-100
  indicators: string[];
  evidence: Evidence[];
  explanation: string;
  findings: string[];
  status: "completed" | "unavailable" | "error";
  extractedText?: string | undefined;
};

export type FinalAssessment = {
  riskScore: number;
  riskLevel: "SAFE" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  confidence: number;
  threatCategory: string;
  summary: string;
  explanation: string;
  evidence: Evidence[];
  recommendations: string[];
  agentResults: AgentResult[];
  aiUsed: boolean;
  aiStatus: "available" | "unavailable" | "error" | "blocked";
  aiProvider: string;
  aiModel: string;
  aiRunId: string;
  aiCalls: {
    agent: string;
    status: string;
    durationMs: number;
    attempts: number;
    attempts: number;
    httpStatus: number | null;
    failureClass?: string;
    inputTokens: number | null;
    outputTokens: number | null;
    totalTokens: number | null;
  }[];
};

export type AgentInput = { type: string; content: string; image?: string | undefined; apkSummary?: string | undefined; apkScore?: number | undefined; apkIndicators?: string[] | undefined };
