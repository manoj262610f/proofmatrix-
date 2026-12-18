export type DecisionValue = 'eligible' | 'ineligible' | 'insufficient_info';

export interface PlacementDocument {
  id: string;
  content: string;
}

export interface ContextWarRequest {
  question: string;
  documents: PlacementDocument[];
  evaluationDate?: string;
}

/**
 * Exact public hackathon API response contract.
 * Must contain EXACTLY these two properties and nothing else.
 */
export interface ContextWarResponse {
  decision: DecisionValue;
  evidence: string[];
}

export type DocumentAuthority =
  | 'official_correction'
  | 'approved_waiver'
  | 'final_policy'
  | 'tentative_notice'
  | 'draft_policy'
  | 'rejected_spoof'
  | 'student_record'
  | 'noise';

export type DocumentTemporalStatus =
  | 'active'
  | 'expired'
  | 'future_effective'
  | 'superseded'
  | 'undated_active';

export type CriterionKey =
  | 'min_cgpa'
  | 'max_backlogs'
  | 'allowed_branches'
  | 'min_attendance'
  | 'max_active_offers'
  | 'allowed_grad_years'
  | 'no_disciplinary_hold'
  | 'internship_required';

export interface ExtractedCriterion {
  criterion: CriterionKey;
  value: number | string[] | boolean;
  rawText: string;
  sourceDocId: string;
  authority: DocumentAuthority;
  authorityRank: number;
  issuedDate?: string;
  effectiveDate?: string;
  expiryDate?: string;
  driveScope?: string;
  supersedesIds: string[];
}

export interface ExtractedStudentFacts {
  studentId?: string;
  studentName?: string;
  cgpa?: number;
  activeBacklogs?: number;
  branch?: string;
  attendance?: number;
  activeOffers?: number;
  gradYear?: number;
  disciplinaryHold?: boolean;
  internshipCompleted?: boolean;
  factDocIds: Partial<Record<CriterionKey | 'identity', string[]>>;
}

export interface ParsedDocument {
  id: string;
  content: string;
  title: string;
  authority: DocumentAuthority;
  authorityRank: number;
  temporalStatus: DocumentTemporalStatus;
  issuedDate?: string;
  effectiveDate?: string;
  expiryDate?: string;
  driveScope?: string;
  studentIds: string[];
  studentNames: string[];
  supersedesIds: string[];
  supersededByIds: string[];
  isDraft: boolean;
  isSpoof: boolean;
  isExpired: boolean;
  isFuture: boolean;
  isWaiver: boolean;
  waivedCriteria: CriterionKey[];
  waiverRelaxedCgpa?: number;
  waiverMaxBacklogs?: number;
  waiverTargetStudent?: string;
  waiverTargetDrive?: string;
  waiverRejectedReason?: string;
  criteria: ExtractedCriterion[];
  facts: Partial<ExtractedStudentFacts>;
  roleSummary: string;
}

export interface CriterionEvaluation {
  criterion: CriterionKey;
  label: string;
  status: 'pass' | 'fail' | 'waived' | 'missing_fact' | 'conflict' | 'not_specified';
  requiredDisplay: string;
  actualDisplay: string;
  policyDocIds: string[];
  factDocIds: string[];
  waiverDocIds: string[];
  conflictDocIds: string[];
  note: string;
}

export interface ConflictRecord {
  criterion: CriterionKey;
  label: string;
  docIds: string[];
  values: string[];
  resolved: boolean;
  resolutionRule?: string;
  winnerDocId?: string;
  loserDocIds: string[];
}

export interface GraphNode {
  id: string;
  label: string;
  authority: DocumentAuthority;
  temporalStatus: DocumentTemporalStatus;
  inEvidence: boolean;
  roleSummary: string;
  tier: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: 'supersedes' | 'contradicts' | 'waives' | 'supports' | 'overrides_draft' | 'rejected_by';
  label: string;
}

export interface TimelineEntry {
  docId: string;
  title: string;
  authority: DocumentAuthority;
  temporalStatus: DocumentTemporalStatus;
  sortDate: string;
  issuedDate?: string;
  effectiveDate?: string;
  expiryDate?: string;
  supersededByIds: string[];
  inEvidence: boolean;
  summary: string;
}

export interface EvidenceContribution {
  docId: string;
  role: 'policy' | 'correction' | 'waiver' | 'student_fact' | 'conflict';
  necessity: 'required' | 'ignored' | 'superseded' | 'noise';
  reason: string;
}

export type InsufficiencyReason =
  | 'missing_evidence'
  | 'unresolved_conflict'
  | 'ambiguous_multi_student'
  | 'ambiguous_multi_drive'
  | 'no_active_policy'
  | 'missing_student_record';

export interface InvestigationResult {
  id: string;
  timestamp: string;
  evaluationDate: string;
  question: string;
  targetStudent?: string;
  targetDrive?: string;
  decision: DecisionValue;
  evidence: string[];
  contractResponse: ContextWarResponse;
  explanation: string;
  insufficiencyReason?: InsufficiencyReason;
  reasoningSteps: string[];
  criteriaEvaluations: CriterionEvaluation[];
  conflicts: ConflictRecord[];
  parsedDocuments: ParsedDocument[];
  graph: {
    nodes: GraphNode[];
    edges: GraphEdge[];
  };
  timeline: TimelineEntry[];
  contributions: EvidenceContribution[];
  minimizationStats: {
    totalDocuments: number;
    relevantCandidates: number;
    evidenceCount: number;
    reductionPercent: number;
    durationMs: number;
    method: 'exact_combinatorial_bfs';
  };
}

export interface InvestigationHistoryEntry {
  id: string;
  timestamp: string;
  question: string;
  documentCount: number;
  decision: DecisionValue;
  evidence: string[];
  durationMs: number;
  source: 'manual' | 'benchmark' | 'counterfactual';
  targetStudent?: string;
  targetDrive?: string;
  explanation: string;
  evaluationDate?: string;
  documents?: PlacementDocument[];
}

export interface BenchmarkCase {
  id: string;
  name: string;
  category:
    | 'precedence'
    | 'correction'
    | 'disqualification'
    | 'missing_info'
    | 'conflict'
    | 'temporal'
    | 'waiver'
    | 'identity'
    | 'ambiguity'
    | 'canonical_30';
  description: string;
  question: string;
  evaluationDate?: string;
  documents: PlacementDocument[];
  expectedDecision: DecisionValue;
  expectedEvidence?: string[];
  acceptableEvidenceSets?: string[][];
  maxEvidence?: number;
  requiredEvidenceIncludes?: string[];
  forbiddenEvidenceIds?: string[];
}

export interface TestCaseResult {
  id: string;
  name: string;
  category: string;
  expectedDecision: DecisionValue;
  actualDecision: DecisionValue;
  expectedEvidence?: string[];
  actualEvidence: string[];
  decisionPassed: boolean;
  evidencePassed: boolean;
  contractPassed: boolean;
  passed: boolean;
  durationMs: number;
  reason?: string;
  attackVector?: string;
  blocked?: boolean;
}

export interface TestSuiteResponse {
  suiteName: string;
  executedAt: string;
  total: number;
  passed: number;
  failed: number;
  decisionAccuracy: number;
  evidenceAccuracy: number;
  contractCompliance: number;
  durationMs: number;
  results: TestCaseResult[];
  categorySummary: {
    category: string;
    total: number;
    passed: number;
    failed: number;
    passRate: number;
  }[];
}

export interface CounterfactualRequest {
  question: string;
  originalDocuments: PlacementDocument[];
  modifiedDocuments: PlacementDocument[];
  modifiedQuestion?: string;
  evaluationDate?: string;
  changeLabel?: string;
}

export interface CounterfactualResponse {
  changeLabel: string;
  originalDecision: DecisionValue;
  modifiedDecision: DecisionValue;
  originalEvidence: string[];
  modifiedEvidence: string[];
  reversed: boolean;
  addedEvidence: string[];
  removedEvidence: string[];
  changedDocumentIds: string[];
  explanation: string;
  originalInvestigation: InvestigationResult;
  modifiedInvestigation: InvestigationResult;
}

export interface ReliabilityRunRequest {
  seed?: number;
  trials?: number;
}

export interface ReliabilityTrialResult {
  trial: number;
  seed: number;
  caseId: string;
  perturbation: 'order_shuffle' | 'id_relabel' | 'noise_injection' | 'combined_stress';
  expectedDecision: DecisionValue;
  actualDecision: DecisionValue;
  invariantDecision: boolean;
  evidenceValid: boolean;
  evidenceCount: number;
  durationMs: number;
  passed: boolean;
}

export interface ReliabilityResponse {
  executedAt: string;
  seed: number;
  totalTrials: number;
  passedTrials: number;
  failedTrials: number;
  decisionAccuracy: number;
  evidenceValidityRate: number;
  invarianceRate: number;
  avgDurationMs: number;
  maxEvidenceObserved: number;
  perturbationSummary: {
    perturbation: string;
    total: number;
    passed: number;
    rate: number;
  }[];
  trials: ReliabilityTrialResult[];
}

export interface RuntimeEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  APP_NAME?: string;
}

export type AiFactClassification =
  | 'confirmed'
  | 'inferred'
  | 'uncertain'
  | 'missing'
  | 'contradictory';

export interface AiStatusResponse {
  configured: boolean;
  provider: 'gemini';
  model: string | null;
  configuredModelDefault: string;
  status: 'configured' | 'not_configured';
  message: string;
}

export interface AiAnalysisPayload {
  summary: string;
  groundedExplanation: string;
  extractedFacts: Array<{
    documentId: string;
    statement: string;
    classification: AiFactClassification;
  }>;
  policyObservations: Array<{
    documentId: string;
    relationship: string;
    note: string;
  }>;
  contradictions: Array<{
    documentIds: string[];
    description: string;
    severity: 'high' | 'medium' | 'low';
  }>;
  missingInformation: string[];
  potentialExceptions: Array<{
    documentId: string;
    description: string;
  }>;
  riskIndicators: Array<{
    documentId: string;
    type: string;
    description: string;
  }>;
  confidenceLimitations: string;
  droppedUnverifiedReferences: number;
}

export interface AiAnalyzeResponse {
  configured: boolean;
  available: boolean;
  provider: 'gemini';
  model: string | null;
  generatedAt?: string;
  deterministicDecision: DecisionValue;
  deterministicEvidence: string[];
  deterministicExplanation: string;
  deterministicInvestigation: InvestigationResult;
  aiAnalysis?: AiAnalysisPayload;
  error?: string;
  code?: string;
}

export interface HealthResponse {
  status: 'ok';
  service: 'PROOFMATRIX AI';
  version: string;
  aiConfigured: boolean;
  aiModel: string | null;
}

