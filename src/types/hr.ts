export type Specialization =
  | 'HR'
  | 'Finance'
  | 'Marketing'
  | 'Operations'
  | 'Business Analytics'
  | 'Engineering'
  | string;

export type MeritCategory =
  | 'Top Talent'
  | 'Strong Candidate'
  | 'Potential Candidate'
  | 'Needs Improvement';

export type RiskBandShort = 'Low Risk' | 'Moderate Risk' | 'High Risk' | 'Unverified';

export type VerificationStatus =
  | 'Passed'
  | 'Warning'
  | 'Failed'
  | 'Pending Human Approval';

export interface CandidateRecord {
  Candidate_ID: string;
  Specialization: Specialization;
  Aptitude_Score: number;
  Case_Study_Score: number;
  Interview_Score: number;
  Competing_Offers_Flag: number; // 0 or 1
  Engagement_Touchpoints: number;
  Offered_CTC_INR: number;
  Expected_CTC_INR: number;
  Joined_Flag: number | null; // 0, 1, or null for active unlabelled offers
}

export interface ScoredCandidate extends CandidateRecord {
  Composite_Merit_Score: number;
  Merit_Rank: number;
  Merit_Category: MeritCategory;
  Selection_Recommendation: string;
  Joining_Probability: number; // 0 to 1
  Joining_Probability_Pct: number; // 0 to 100
  Risk_Band: string;
  Risk_Short: RiskBandShort;
  Cohort_Split: 'Current Offer (Unlabelled)' | 'Historical Test Holdout' | 'Historical Train';
  Predicted_Joined?: number;
}

export interface ColumnStat {
  column: string;
  count: number;
  mean: number;
  median: number;
  std: number;
  min: number;
  max: number;
}

export interface DataQualityReport {
  missingColumns: string[];
  errors: string[];
  warnings: string[];
  duplicateIds: string[];
  invalidScoresCount: number;
  missingCellsByCol: Record<string, number>;
  outliersSummary: Record<string, number>;
  totalRows: number;
  validRows: number;
  usablePct: number;
  historicalCount: number;
  currentPendingCount: number;
  cleanRecords: CandidateRecord[];
  statsTable: ColumnStat[];
  corrCols: string[];
  corrMatrix: number[][];
  unusualCorrelations: string[];
  step1Status: VerificationStatus;
  step2Status: VerificationStatus;
  step3Status: VerificationStatus;
}

export interface ModelMetrics {
  modelName: 'Logistic Regression (Baseline)' | 'Random Forest Classifier';
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  rocAuc: number | null;
  confusionMatrix: [[number, number], [number, number]]; // [[TN, FP], [FN, TP]]
}

export interface FeatureImportanceItem {
  feature: string;
  importance: number;
  std: number;
}

export interface LogisticCoefItem {
  feature: string;
  coef: number;
  absImpact: number;
}

export interface ModelComparisonBundle {
  sufficientData: boolean;
  status: VerificationStatus;
  warningMessage: string;
  selectedModelName: 'Logistic Regression (Baseline)' | 'Random Forest Classifier' | null;
  selectionReason: string;
  metricsComparison: ModelMetrics[];
  featureImportance: FeatureImportanceItem[];
  logisticCoefficients: LogisticCoefItem[];
  predictions: ScoredCandidate[];
  testEvaluations: ScoredCandidate[];
  histCount: number;
  trainCount: number;
  testCount: number;
  classBalance: { joined: number; declined: number };
  baselineJoinedRate: number | null;
  predictProbability: (cand: CandidateRecord) => number;
}

export interface CandidateExplanation {
  predictionText: string;
  meritScore: number;
  evidence: string[];
  topModelAssociations: string[];
  interpretation: string;
  confidence: string;
  hrAction: string;
}

export interface EngagementTrackingEntry {
  assignedActivity: string;
  status: 'Planned' | 'Scheduled' | 'Completed' | 'Escalated';
  hrOwner: string;
  notes: string;
}

export interface AuditLevelItem {
  level: string;
  status: VerificationStatus;
  supportingEvidence: string;
  identifiedIssues: string;
  requiredAction: string;
}

export interface HumanAuditSignoff {
  status: VerificationStatus;
  decisionLabel: 'Approve Recommendation' | 'Review Required' | 'Reject Recommendation' | 'Pending';
  reviewer: string;
  justification: string;
  timestamp: string;
}

export type NavSectionId =
  | 'overview'
  | 'data-quality'
  | 'merit-ranking'
  | 'prediction'
  | 'simulator'
  | 'yield-forecast'
  | 'engagement'
  | 'fairness'
  | 'audit-trail'
  | 'summary';
