import {
  CandidateExplanation,
  CandidateRecord,
  ColumnStat,
  DataQualityReport,
  FeatureImportanceItem,
  LogisticCoefItem,
  MeritCategory,
  ModelComparisonBundle,
  ModelMetrics,
  RiskBandShort,
  ScoredCandidate,
} from '../types/hr';

export const MANDATORY_COLUMNS = [
  'Candidate_ID',
  'Specialization',
  'Aptitude_Score',
  'Case_Study_Score',
  'Interview_Score',
  'Competing_Offers_Flag',
  'Engagement_Touchpoints',
  'Offered_CTC_INR',
  'Expected_CTC_INR',
  'Joined_Flag',
] as const;

export const SPECIALIZATIONS = [
  'HR',
  'Finance',
  'Marketing',
  'Operations',
  'Business Analytics',
  'Engineering',
] as const;

export const MODEL_FEATURES = [
  'Aptitude_Score',
  'Case_Study_Score',
  'Interview_Score',
  'Competing_Offers_Flag',
  'Engagement_Touchpoints',
  'Offered_CTC_INR',
  'Expected_CTC_INR',
  'CTC_Gap_Pct',
] as const;

export const ENGAGEMENT_SCHEDULE_TEMPLATE = [
  {
    timeline: 'Offer Day',
    activity: 'Welcome Email & Digital Offer Pack',
    objective: 'Build positive first impression and share role clarity',
  },
  {
    timeline: 'Day 3',
    activity: 'HR Follow-up Call',
    objective: 'Confirm formal offer acceptance and address initial queries',
  },
  {
    timeline: 'Day 7',
    activity: 'Hiring Manager Interaction',
    objective: 'Build team connection and discuss Day 1 onboarding project',
  },
  {
    timeline: 'Day 15',
    activity: 'Company & Culture Introduction',
    objective: 'Share alumni stories, buddy assignment, and townhall invite',
  },
  {
    timeline: 'Day 25',
    activity: 'Documentation & BGV Follow-up',
    objective: 'Complete pre-joining compliance and verification formalities',
  },
  {
    timeline: 'Day 30',
    activity: 'Joining Confirmation Check-in',
    objective: 'Reconfirm relocation, travel, and Day 1 joining status',
  },
  {
    timeline: 'Day Before Joining',
    activity: 'Day 1 Logistics Reminder',
    objective: 'Reduce last-minute dropouts with welcome itinerary',
  },
];

// ---------------------------------------------------------------------------
// Deterministic PRNG & Math Helpers
// ---------------------------------------------------------------------------
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randNormal(rng: () => number, mean = 0, std = 1): number {
  const u1 = Math.max(rng(), 1e-12);
  const u2 = rng();
  const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  return mean + z * std;
}

function randPoisson(rng: () => number, lam: number): number {
  const l = Math.exp(-lam);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rng();
  } while (p > l);
  return k - 1;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function sigmoid(z: number): number {
  if (z >= 0) {
    const ez = Math.exp(-z);
    return 1 / (1 + ez);
  }
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

export function formatINR(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return 'N/A';
  const neg = amount < 0;
  const val = Math.round(Math.abs(amount));
  const s = String(val);
  if (s.length <= 3) return `${neg ? '-' : ''}₹${s}`;
  const last3 = s.slice(-3);
  let rest = s.slice(0, -3);
  const groups: string[] = [];
  while (rest.length > 2) {
    groups.unshift(rest.slice(-2));
    rest = rest.slice(0, -2);
  }
  if (rest.length > 0) groups.unshift(rest);
  return `${neg ? '-' : ''}₹${groups.join(',')},${last3}`;
}

export function formatLakhs(amount: number): string {
  return `₹${(amount / 100000).toFixed(2)}L`;
}

// ---------------------------------------------------------------------------
// Synthetic Dataset Generator (150 Indian Campus Candidates)
// ---------------------------------------------------------------------------
export function generateSyntheticDataset(nRecords = 150, seed = 42): CandidateRecord[] {
  const rng = mulberry32(seed);
  const specWeights = [0.16, 0.34, 0.52, 0.66, 0.83, 1.0];
  const baseCtcMap: Record<string, number> = {
    HR: 1150000,
    Finance: 1450000,
    Marketing: 1300000,
    Operations: 1250000,
    'Business Analytics': 1550000,
    Engineering: 1400000,
  };

  const records: CandidateRecord[] = [];
  for (let i = 0; i < nRecords; i++) {
    const r = rng();
    const specIdx = specWeights.findIndex((w) => r <= w);
    const spec = SPECIALIZATIONS[specIdx >= 0 ? specIdx : 0];

    const apt = Number(clamp(randNormal(rng, 73, 11.5), 38, 99).toFixed(1));
    const cs = Number(clamp(randNormal(rng, 71, 12.0), 35, 98).toFixed(1));
    const intv = Number(clamp(randNormal(rng, 74, 11.0), 40, 99).toFixed(1));

    const competing = rng() < 0.36 ? 1 : 0;
    const engagement = Math.round(clamp(randPoisson(rng, 4.2), 0, 9));

    const rawOffered =
      baseCtcMap[spec] + randNormal(rng, 0, 180000) + (apt - 70) * 8000;
    const offeredCtc = Math.round(clamp(Math.round(rawOffered / 10000) * 10000, 850000, 2600000));

    const ctcGapFactor = randNormal(rng, 1.03, 0.11) + competing * 0.08;
    const expectedCtc = Math.round(
      clamp(Math.round((offeredCtc * ctcGapFactor) / 10000) * 10000, 800000, 3000000)
    );

    const ctcRatio = (offeredCtc - expectedCtc) / Math.max(expectedCtc, 1);
    const logit =
      0.55 +
      0.42 * engagement -
      1.65 * competing +
      3.2 * ctcRatio +
      0.015 * (intv - 70) +
      0.01 * (cs - 70) +
      randNormal(rng, 0, 0.45);
    const pJoin = sigmoid(logit);
    const joined: number | null = i >= nRecords - 30 ? null : rng() < pJoin ? 1 : 0;

    records.push({
      Candidate_ID: `CAND_${String(101 + i).padStart(3, '0')}`,
      Specialization: spec,
      Aptitude_Score: apt,
      Case_Study_Score: cs,
      Interview_Score: intv,
      Competing_Offers_Flag: competing,
      Engagement_Touchpoints: engagement,
      Offered_CTC_INR: offeredCtc,
      Expected_CTC_INR: expectedCtc,
      Joined_Flag: joined,
    });
  }
  return records;
}

// ---------------------------------------------------------------------------
// CSV Parsing & Data Quality Verification Engine (Steps 1-3)
// ---------------------------------------------------------------------------
function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsvToRawRows(csvText: string): {
  headers: string[];
  rows: Record<string, string>[];
} {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = splitCsvLine(lines[0]).map((h) => h.trim());
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]);
    const rowObj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rowObj[h] = cells[idx] !== undefined ? cells[idx].trim() : '';
    });
    rows.push(rowObj);
  }
  return { headers, rows };
}

export function recordsToRawRows(records: CandidateRecord[]): {
  headers: string[];
  rows: Record<string, string>[];
} {
  const headers = [...MANDATORY_COLUMNS];
  const rows = records.map((r) => ({
    Candidate_ID: r.Candidate_ID,
    Specialization: String(r.Specialization),
    Aptitude_Score: String(r.Aptitude_Score),
    Case_Study_Score: String(r.Case_Study_Score),
    Interview_Score: String(r.Interview_Score),
    Competing_Offers_Flag: String(r.Competing_Offers_Flag),
    Engagement_Touchpoints: String(r.Engagement_Touchpoints),
    Offered_CTC_INR: String(r.Offered_CTC_INR),
    Expected_CTC_INR: String(r.Expected_CTC_INR),
    Joined_Flag: r.Joined_Flag === null ? '' : String(r.Joined_Flag),
  }));
  return { headers, rows };
}

function calcMedian(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function calcQuantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function pearsonCorr(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const denom = Math.sqrt(dx2 * dy2);
  return denom === 0 ? 0 : num / denom;
}

export function validateAndVerifyData(
  headers: string[],
  rawRows: Record<string, string>[]
): DataQualityReport {
  const missingColumns = MANDATORY_COLUMNS.filter((c) => !headers.includes(c));
  const missingCellsByCol: Record<string, number> = {};
  MANDATORY_COLUMNS.forEach((c) => (missingCellsByCol[c] = 0));

  const report: DataQualityReport = {
    missingColumns,
    errors: [],
    warnings: [],
    duplicateIds: [],
    invalidScoresCount: 0,
    missingCellsByCol,
    outliersSummary: {},
    totalRows: rawRows.length,
    validRows: 0,
    usablePct: 0,
    historicalCount: 0,
    currentPendingCount: 0,
    cleanRecords: [],
    statsTable: [],
    corrCols: [],
    corrMatrix: [],
    unusualCorrelations: [],
    step1Status: 'Failed',
    step2Status: 'Failed',
    step3Status: 'Warning',
  };

  if (missingColumns.length > 0) {
    report.errors.push(`Missing mandatory columns: ${missingColumns.join(', ')}`);
    return report;
  }
  if (rawRows.length === 0) {
    report.errors.push('Dataset contains 0 candidate rows.');
    return report;
  }

  const idCounts: Record<string, number> = {};
  let blankIdCount = 0;
  let coercionIssues = 0;
  let invalidCompetingCount = 0;
  let invalidJoinedCount = 0;
  let invalidCtcCount = 0;

  const seenIds = new Set<string>();
  const validRecords: CandidateRecord[] = [];

  const numParse = (val: string): number | null => {
    if (val === '' || val.toLowerCase() === 'nan' || val.toLowerCase() === 'null') {
      return null;
    }
    const n = Number(val);
    return Number.isFinite(n) ? n : NaN;
  };

  for (const row of rawRows) {
    const cid = (row['Candidate_ID'] || '').trim();
    if (!cid || cid.toLowerCase() === 'nan') {
      blankIdCount++;
      missingCellsByCol['Candidate_ID']++;
    } else {
      idCounts[cid] = (idCounts[cid] || 0) + 1;
    }

    const spec = (row['Specialization'] || '').trim();
    if (!spec) missingCellsByCol['Specialization']++;

    const apt = numParse(row['Aptitude_Score'] ?? '');
    const cs = numParse(row['Case_Study_Score'] ?? '');
    const intv = numParse(row['Interview_Score'] ?? '');
    const comp = numParse(row['Competing_Offers_Flag'] ?? '');
    const eng = numParse(row['Engagement_Touchpoints'] ?? '');
    const offCtc = numParse(row['Offered_CTC_INR'] ?? '');
    const expCtc = numParse(row['Expected_CTC_INR'] ?? '');
    const joined = numParse(row['Joined_Flag'] ?? '');

    const fieldMap: Array<[string, number | null]> = [
      ['Aptitude_Score', apt],
      ['Case_Study_Score', cs],
      ['Interview_Score', intv],
      ['Competing_Offers_Flag', comp],
      ['Engagement_Touchpoints', eng],
      ['Offered_CTC_INR', offCtc],
      ['Expected_CTC_INR', expCtc],
      ['Joined_Flag', joined],
    ];

    let rowHasCoercion = false;
    let rowMissingReq = !cid || !spec;
    for (const [k, v] of fieldMap) {
      if (v === null) {
        missingCellsByCol[k]++;
        if (k !== 'Joined_Flag') rowMissingReq = true;
      } else if (Number.isNaN(v)) {
        missingCellsByCol[k]++;
        rowHasCoercion = true;
        coercionIssues++;
        if (k !== 'Joined_Flag') rowMissingReq = true;
      }
    }

    const scoreOut =
      (apt !== null && !Number.isNaN(apt) && (apt < 0 || apt > 100)) ||
      (cs !== null && !Number.isNaN(cs) && (cs < 0 || cs > 100)) ||
      (intv !== null && !Number.isNaN(intv) && (intv < 0 || intv > 100));
    if (scoreOut) report.invalidScoresCount++;

    const compBad =
      comp !== null && !Number.isNaN(comp) && comp !== 0 && comp !== 1;
    if (compBad) invalidCompetingCount++;

    const joinedBad =
      joined !== null && !Number.isNaN(joined) && joined !== 0 && joined !== 1;
    if (joinedBad) invalidJoinedCount++;

    const ctcBad =
      (offCtc !== null && !Number.isNaN(offCtc) && offCtc <= 0) ||
      (expCtc !== null && !Number.isNaN(expCtc) && expCtc <= 0);
    if (ctcBad) invalidCtcCount++;

    const engBad = eng !== null && !Number.isNaN(eng) && eng < 0;

    const isDup = cid !== '' && seenIds.has(cid);
    if (cid) seenIds.add(cid);

    if (
      !rowHasCoercion &&
      !rowMissingReq &&
      !isDup &&
      !scoreOut &&
      !compBad &&
      !joinedBad &&
      !ctcBad &&
      !engBad
    ) {
      validRecords.push({
        Candidate_ID: cid,
        Specialization: spec,
        Aptitude_Score: apt as number,
        Case_Study_Score: cs as number,
        Interview_Score: intv as number,
        Competing_Offers_Flag: comp as number,
        Engagement_Touchpoints: eng as number,
        Offered_CTC_INR: offCtc as number,
        Expected_CTC_INR: expCtc as number,
        Joined_Flag: joined,
      });
    }
  }

  const dupIds = Object.entries(idCounts)
    .filter(([, cnt]) => cnt > 1)
    .map(([id]) => id)
    .sort();
  report.duplicateIds = dupIds;

  if (blankIdCount > 0) report.warnings.push(`${blankIdCount} rows have blank Candidate_ID.`);
  if (dupIds.length > 0)
    report.warnings.push(`Duplicate Candidate_ID detected (${dupIds.length}): ${dupIds.slice(0, 6).join(', ')}`);
  if (coercionIssues > 0)
    report.warnings.push(`${coercionIssues} non-numeric entries coerced to missing.`);
  if (report.invalidScoresCount > 0)
    report.warnings.push(`${report.invalidScoresCount} records have assessment scores outside 0–100.`);
  if (invalidCompetingCount > 0)
    report.warnings.push(`${invalidCompetingCount} records have Competing_Offers_Flag not in {0, 1}.`);
  if (invalidJoinedCount > 0)
    report.warnings.push(`${invalidJoinedCount} records have Joined_Flag not in {0, 1, blank}.`);
  if (invalidCtcCount > 0)
    report.warnings.push(`${invalidCtcCount} records have non-positive CTC values.`);

  // IQR Outlier Check
  const numericCheckKeys: Array<keyof CandidateRecord> = [
    'Aptitude_Score',
    'Case_Study_Score',
    'Interview_Score',
    'Engagement_Touchpoints',
    'Offered_CTC_INR',
    'Expected_CTC_INR',
  ];
  for (const key of numericCheckKeys) {
    const vals = validRecords.map((r) => Number(r[key])).sort((a, b) => a - b);
    if (vals.length >= 8) {
      const q1 = calcQuantile(vals, 0.25);
      const q3 = calcQuantile(vals, 0.75);
      const iqr = q3 - q1;
      if (iqr > 0) {
        const lo = q1 - 1.5 * iqr;
        const hi = q3 + 1.5 * iqr;
        const cnt = vals.filter((v) => v < lo || v > hi).length;
        if (cnt > 0) report.outliersSummary[key] = cnt;
      }
    }
  }

  report.cleanRecords = validRecords;
  report.validRows = validRecords.length;
  report.usablePct = rawRows.length > 0 ? (validRecords.length / rawRows.length) * 100 : 0;
  report.historicalCount = validRecords.filter((r) => r.Joined_Flag !== null).length;
  report.currentPendingCount = validRecords.filter((r) => r.Joined_Flag === null).length;

  report.step1Status =
    missingColumns.length === 0 && rawRows.length > 0 && coercionIssues === 0 && blankIdCount === 0
      ? 'Passed'
      : validRecords.length > 0
      ? 'Warning'
      : 'Failed';

  report.step2Status =
    validRecords.length > 0 &&
    dupIds.length === 0 &&
    report.invalidScoresCount === 0 &&
    report.usablePct >= 90
      ? 'Passed'
      : validRecords.length > 0 && report.usablePct >= 60
      ? 'Warning'
      : 'Failed';

  // Step 3: Statistical Verification
  if (validRecords.length >= 5) {
    report.statsTable = numericCheckKeys.map((key) => {
      const vals = validRecords.map((r) => Number(r[key])).sort((a, b) => a - b);
      const n = vals.length;
      const mean = vals.reduce((a, b) => a + b, 0) / n;
      const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(n - 1, 1);
      return {
        column: key,
        count: n,
        mean: Number(mean.toFixed(2)),
        median: Number(calcMedian(vals).toFixed(2)),
        std: Number(Math.sqrt(variance).toFixed(2)),
        min: Number(vals[0].toFixed(2)),
        max: Number(vals[n - 1].toFixed(2)),
      };
    });

    const hist = validRecords.filter((r) => r.Joined_Flag !== null);
    const corrCols: string[] = [
      'Aptitude_Score',
      'Case_Study_Score',
      'Interview_Score',
      'Engagement_Touchpoints',
      'Competing_Offers_Flag',
      'Offered_CTC_INR',
      'Expected_CTC_INR',
    ];
    if (hist.length >= 5) corrCols.push('Joined_Flag');
    const sourceForCorr = hist.length >= 5 ? hist : validRecords;

    const matrix: number[][] = corrCols.map((c1) =>
      corrCols.map((c2) => {
        const xs = sourceForCorr.map((r) => Number(r[c1 as keyof CandidateRecord]));
        const ys = sourceForCorr.map((r) => Number(r[c2 as keyof CandidateRecord]));
        return Number(pearsonCorr(xs, ys).toFixed(3));
      })
    );
    report.corrCols = corrCols;
    report.corrMatrix = matrix;

    const unusual: string[] = [];
    const jIdx = corrCols.indexOf('Joined_Flag');
    if (jIdx >= 0) {
      const compIdx = corrCols.indexOf('Competing_Offers_Flag');
      const engIdx = corrCols.indexOf('Engagement_Touchpoints');
      if (matrix[compIdx][jIdx] > 0.15) {
        unusual.push('Positive correlation between Competing_Offers_Flag and Joined_Flag (unusual vs domain baseline).');
      }
      if (matrix[engIdx][jIdx] < -0.1) {
        unusual.push('Negative correlation between Engagement_Touchpoints and Joined_Flag; inspect outreach logs.');
      }
    }
    report.unusualCorrelations = unusual;
    report.step3Status = unusual.length > 0 ? 'Warning' : 'Passed';
  }

  return report;
}

// ---------------------------------------------------------------------------
// Composite Merit Ranking Engine
// ---------------------------------------------------------------------------
export function classifyMerit(score: number): { category: MeritCategory; rec: string } {
  if (score >= 82) return { category: 'Top Talent', rec: 'Fast-Track Offer Recommended' };
  if (score >= 70) return { category: 'Strong Candidate', rec: 'Recommended for Offer' };
  if (score >= 58) return { category: 'Potential Candidate', rec: 'Waitlist / Secondary Pool' };
  return { category: 'Needs Improvement', rec: 'Do Not Shortlist' };
}

export function classifyRiskBand(prob: number): { band: string; short: RiskBandShort } {
  const pct = prob * 100;
  if (pct >= 75) return { band: 'High Joining Probability (Low Risk)', short: 'Low Risk' };
  if (pct >= 45) return { band: 'Moderate Joining Probability (Moderate Risk)', short: 'Moderate Risk' };
  return { band: 'Low Joining Probability (High Risk)', short: 'High Risk' };
}

export function computeMeritScores(
  records: CandidateRecord[],
  wApt: number,
  wCase: number,
  wInt: number
): Array<CandidateRecord & { Composite_Merit_Score: number; Merit_Rank: number; Merit_Category: MeritCategory; Selection_Recommendation: string }> {
  const withScores = records.map((r) => {
    const merit = Number(
      (
        r.Aptitude_Score * (wApt / 100) +
        r.Case_Study_Score * (wCase / 100) +
        r.Interview_Score * (wInt / 100)
      ).toFixed(2)
    );
    const { category, rec } = classifyMerit(merit);
    return {
      ...r,
      Composite_Merit_Score: merit,
      Merit_Rank: 0,
      Merit_Category: category,
      Selection_Recommendation: rec,
    };
  });

  const sorted = [...withScores].sort((a, b) => {
    if (b.Composite_Merit_Score !== a.Composite_Merit_Score) {
      return b.Composite_Merit_Score - a.Composite_Merit_Score;
    }
    return a.Candidate_ID.localeCompare(b.Candidate_ID);
  });

  let currentRank = 1;
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i].Composite_Merit_Score < sorted[i - 1].Composite_Merit_Score) {
      currentRank = i + 1;
    }
    sorted[i].Merit_Rank = currentRank;
  }
  return sorted;
}

// ---------------------------------------------------------------------------
// Predictive Modeling Engine: Logistic Regression + Random Forest (Zero Leakage)
// ---------------------------------------------------------------------------
function extractFeatures(r: CandidateRecord): number[] {
  const ctcGapPct =
    ((r.Offered_CTC_INR - r.Expected_CTC_INR) / Math.max(r.Expected_CTC_INR, 1)) * 100;
  return [
    r.Aptitude_Score,
    r.Case_Study_Score,
    r.Interview_Score,
    r.Competing_Offers_Flag,
    r.Engagement_Touchpoints,
    r.Offered_CTC_INR,
    r.Expected_CTC_INR,
    ctcGapPct,
  ];
}

interface ScalerParams {
  means: number[];
  stds: number[];
}

function fitScaler(X: number[][]): ScalerParams {
  const d = X[0].length;
  const n = X.length;
  const means = new Array(d).fill(0);
  const stds = new Array(d).fill(1);
  for (let j = 0; j < d; j++) {
    const col = X.map((row) => row[j]);
    const m = col.reduce((a, b) => a + b, 0) / n;
    const v = col.reduce((a, b) => a + (b - m) ** 2, 0) / n;
    means[j] = m;
    stds[j] = Math.sqrt(v) || 1;
  }
  return { means, stds };
}

function transformScaler(X: number[][], scaler: ScalerParams): number[][] {
  return X.map((row) => row.map((v, j) => (v - scaler.means[j]) / scaler.stds[j]));
}

function fitLogisticRegression(
  XScaled: number[][],
  y: number[],
  sampleWeights: number[]
): { weights: number[]; bias: number } {
  const n = XScaled.length;
  const d = XScaled[0].length;
  const weights = new Array(d).fill(0);
  let bias = 0;
  const lr = 0.08;
  const l2 = 0.02;
  const totalW = sampleWeights.reduce((a, b) => a + b, 0);

  for (let epoch = 0; epoch < 600; epoch++) {
    const gradW = new Array(d).fill(0);
    let gradB = 0;
    for (let i = 0; i < n; i++) {
      let z = bias;
      for (let j = 0; j < d; j++) z += weights[j] * XScaled[i][j];
      const p = sigmoid(z);
      const err = (p - y[i]) * sampleWeights[i];
      gradB += err;
      for (let j = 0; j < d; j++) gradW[j] += err * XScaled[i][j];
    }
    bias -= (lr * gradB) / totalW;
    for (let j = 0; j < d; j++) {
      weights[j] -= lr * (gradW[j] / totalW + l2 * weights[j]);
    }
  }
  return { weights, bias };
}

function predictLogistic(
  XScaled: number[][],
  model: { weights: number[]; bias: number }
): number[] {
  return XScaled.map((row) => {
    let z = model.bias;
    for (let j = 0; j < row.length; j++) z += model.weights[j] * row[j];
    return sigmoid(z);
  });
}

// Decision Tree & Bagged Random Forest
interface TreeNode {
  leafProb?: number;
  featureIdx?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

function weightedGini(posW: number, negW: number): number {
  const tot = posW + negW;
  if (tot <= 0) return 0;
  const p = posW / tot;
  return 1 - p * p - (1 - p) * (1 - p);
}

function buildTree(
  X: number[][],
  y: number[],
  w: number[],
  indices: number[],
  depth: number,
  maxDepth: number,
  minLeaf: number,
  rng: () => number
): TreeNode {
  let posW = 0;
  let negW = 0;
  for (const idx of indices) {
    if (y[idx] === 1) posW += w[idx];
    else negW += w[idx];
  }
  const totalW = posW + negW;
  const leafProb = totalW > 0 ? posW / totalW : 0.5;

  if (depth >= maxDepth || indices.length < minLeaf * 2 || posW === 0 || negW === 0) {
    return { leafProb };
  }

  const d = X[0].length;
  const numTry = Math.max(2, Math.floor(Math.sqrt(d)));
  const featPerm = Array.from({ length: d }, (_, i) => i).sort(() => rng() - 0.5);
  const candidateFeats = featPerm.slice(0, numTry);

  const parentGini = weightedGini(posW, negW);
  let bestGain = 0;
  let bestFeat = -1;
  let bestThresh = 0;
  let bestLeft: number[] = [];
  let bestRight: number[] = [];

  for (const f of candidateFeats) {
    const vals = Array.from(new Set(indices.map((i) => X[i][f]))).sort((a, b) => a - b);
    if (vals.length <= 1) continue;
    const step = Math.max(1, Math.floor(vals.length / 12));
    for (let tIdx = 0; tIdx < vals.length - 1; tIdx += step) {
      const thresh = (vals[tIdx] + vals[tIdx + 1]) / 2;
      let lPos = 0,
        lNeg = 0,
        rPos = 0,
        rNeg = 0;
      const leftIdx: number[] = [];
      const rightIdx: number[] = [];
      for (const idx of indices) {
        if (X[idx][f] <= thresh) {
          leftIdx.push(idx);
          if (y[idx] === 1) lPos += w[idx];
          else lNeg += w[idx];
        } else {
          rightIdx.push(idx);
          if (y[idx] === 1) rPos += w[idx];
          else rNeg += w[idx];
        }
      }
      if (leftIdx.length < minLeaf || rightIdx.length < minLeaf) continue;
      const lTot = lPos + lNeg;
      const rTot = rPos + rNeg;
      const childGini =
        (lTot / totalW) * weightedGini(lPos, lNeg) +
        (rTot / totalW) * weightedGini(rPos, rNeg);
      const gain = parentGini - childGini;
      if (gain > bestGain) {
        bestGain = gain;
        bestFeat = f;
        bestThresh = thresh;
        bestLeft = leftIdx;
        bestRight = rightIdx;
      }
    }
  }

  if (bestFeat === -1) return { leafProb };

  return {
    featureIdx: bestFeat,
    threshold: bestThresh,
    left: buildTree(X, y, w, bestLeft, depth + 1, maxDepth, minLeaf, rng),
    right: buildTree(X, y, w, bestRight, depth + 1, maxDepth, minLeaf, rng),
  };
}

function predictSingleTree(row: number[], node: TreeNode): number {
  if (node.leafProb !== undefined) return node.leafProb;
  if (row[node.featureIdx!] <= node.threshold!) {
    return predictSingleTree(row, node.left!);
  }
  return predictSingleTree(row, node.right!);
}

function fitRandomForest(
  X: number[][],
  y: number[],
  w: number[],
  nTrees = 35,
  seed = 42
): TreeNode[] {
  const rng = mulberry32(seed);
  const trees: TreeNode[] = [];
  const n = X.length;
  for (let t = 0; t < nTrees; t++) {
    const bootIdx: number[] = [];
    for (let i = 0; i < n; i++) {
      bootIdx.push(Math.floor(rng() * n));
    }
    trees.push(buildTree(X, y, w, bootIdx, 0, 4, 3, rng));
  }
  return trees;
}

function predictForest(X: number[][], trees: TreeNode[]): number[] {
  return X.map((row) => {
    let sum = 0;
    for (const tree of trees) sum += predictSingleTree(row, tree);
    return sum / trees.length;
  });
}

function computeRocAuc(yTrue: number[], yProb: number[]): number | null {
  const pos = yTrue.filter((v) => v === 1).length;
  const neg = yTrue.length - pos;
  if (pos === 0 || neg === 0) return null;

  const pairs = yTrue.map((y, i) => ({ y, p: yProb[i] })).sort((a, b) => b.p - a.p);
  let tp = 0;
  let fp = 0;
  let prevTpr = 0;
  let prevFpr = 0;
  let auc = 0;

  for (let i = 0; i < pairs.length; i++) {
    if (pairs[i].y === 1) tp++;
    else fp++;
    if (i === pairs.length - 1 || pairs[i].p !== pairs[i + 1].p) {
      const tpr = tp / pos;
      const fpr = fp / neg;
      auc += ((fpr - prevFpr) * (tpr + prevTpr)) / 2;
      prevTpr = tpr;
      prevFpr = fpr;
    }
  }
  return Number(auc.toFixed(4));
}

function evaluateBinaryModel(
  modelName: 'Logistic Regression (Baseline)' | 'Random Forest Classifier',
  yTrue: number[],
  yProb: number[]
): ModelMetrics {
  let tp = 0,
    fp = 0,
    tn = 0,
    fn = 0;
  for (let i = 0; i < yTrue.length; i++) {
    const pred = yProb[i] >= 0.5 ? 1 : 0;
    if (yTrue[i] === 1 && pred === 1) tp++;
    else if (yTrue[i] === 0 && pred === 1) fp++;
    else if (yTrue[i] === 0 && pred === 0) tn++;
    else fn++;
  }
  const accuracy = (tp + tn) / Math.max(yTrue.length, 1);
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const rocAuc = computeRocAuc(yTrue, yProb);

  return {
    modelName,
    accuracy: Number(accuracy.toFixed(4)),
    precision: Number(precision.toFixed(4)),
    recall: Number(recall.toFixed(4)),
    f1Score: Number(f1Score.toFixed(4)),
    rocAuc,
    confusionMatrix: [
      [tn, fp],
      [fn, tp],
    ],
  };
}

export function trainAndEvaluateModels(
  rankedRecords: Array<
    CandidateRecord & {
      Composite_Merit_Score: number;
      Merit_Rank: number;
      Merit_Category: MeritCategory;
      Selection_Recommendation: string;
    }
  >
): ModelComparisonBundle {
  const histIndices: number[] = [];
  rankedRecords.forEach((r, idx) => {
    if (r.Joined_Flag !== null) histIndices.push(idx);
  });

  const joinedCount = histIndices.filter((i) => rankedRecords[i].Joined_Flag === 1).length;
  const declinedCount = histIndices.length - joinedCount;

  const fallbackPredictions: ScoredCandidate[] = rankedRecords.map((r) => ({
    ...r,
    Joining_Probability: 0,
    Joining_Probability_Pct: 0,
    Risk_Band: 'Insufficient Data',
    Risk_Short: 'Unverified',
    Cohort_Split: r.Joined_Flag === null ? 'Current Offer (Unlabelled)' : 'Historical Train',
  }));

  if (histIndices.length < 25) {
    return {
      sufficientData: false,
      status: 'Failed',
      warningMessage: `Only ${histIndices.length} labelled historical records found (minimum 25 required for reliable train/test validation).`,
      selectedModelName: null,
      selectionReason: '',
      metricsComparison: [],
      featureImportance: [],
      logisticCoefficients: [],
      predictions: fallbackPredictions,
      testEvaluations: [],
      histCount: histIndices.length,
      trainCount: 0,
      testCount: 0,
      classBalance: { joined: joinedCount, declined: declinedCount },
      baselineJoinedRate: histIndices.length > 0 ? joinedCount / histIndices.length : null,
      predictProbability: () => 0.5,
    };
  }

  if (Math.min(joinedCount, declinedCount) < 5) {
    return {
      sufficientData: false,
      status: 'Failed',
      warningMessage:
        'Historical dataset has fewer than 5 minority-class examples (need at least 5 joined and 5 declined records).',
      selectedModelName: null,
      selectionReason: '',
      metricsComparison: [],
      featureImportance: [],
      logisticCoefficients: [],
      predictions: fallbackPredictions,
      testEvaluations: [],
      histCount: histIndices.length,
      trainCount: 0,
      testCount: 0,
      classBalance: { joined: joinedCount, declined: declinedCount },
      baselineJoinedRate: joinedCount / histIndices.length,
      predictProbability: () => 0.5,
    };
  }

  // Deterministic stratified train/test split
  const rng = mulberry32(42);
  const posIdx = histIndices.filter((i) => rankedRecords[i].Joined_Flag === 1).sort(() => rng() - 0.5);
  const negIdx = histIndices.filter((i) => rankedRecords[i].Joined_Flag === 0).sort(() => rng() - 0.5);
  const testRatio = histIndices.length >= 60 ? 0.25 : 0.3;

  const posTestN = Math.max(1, Math.round(posIdx.length * testRatio));
  const negTestN = Math.max(1, Math.round(negIdx.length * testRatio));

  const testSet = new Set<number>([...posIdx.slice(0, posTestN), ...negIdx.slice(0, negTestN)]);
  const trainIdx = histIndices.filter((i) => !testSet.has(i));
  const testIdx = histIndices.filter((i) => testSet.has(i));

  const XTrain = trainIdx.map((i) => extractFeatures(rankedRecords[i]));
  const yTrain = trainIdx.map((i) => rankedRecords[i].Joined_Flag as number);
  const XTest = testIdx.map((i) => extractFeatures(rankedRecords[i]));
  const yTest = testIdx.map((i) => rankedRecords[i].Joined_Flag as number);

  // Class-balanced sample weights
  const trainPos = yTrain.filter((y) => y === 1).length;
  const trainNeg = yTrain.length - trainPos;
  const wPos = yTrain.length / (2 * Math.max(trainPos, 1));
  const wNeg = yTrain.length / (2 * Math.max(trainNeg, 1));
  const sampleWeights = yTrain.map((y) => (y === 1 ? wPos : wNeg));

  const scaler = fitScaler(XTrain);
  const XTrainScaled = transformScaler(XTrain, scaler);
  const XTestScaled = transformScaler(XTest, scaler);

  // Train Logistic Regression & Random Forest
  const lrModel = fitLogisticRegression(XTrainScaled, yTrain, sampleWeights);
  const lrProbTest = predictLogistic(XTestScaled, lrModel);
  const lrMetrics = evaluateBinaryModel('Logistic Regression (Baseline)', yTest, lrProbTest);

  const rfTrees = fitRandomForest(XTrain, yTrain, sampleWeights, 35, 42);
  const rfProbTest = predictForest(XTest, rfTrees);
  const rfMetrics = evaluateBinaryModel('Random Forest Classifier', yTest, rfProbTest);

  const lrScore = (lrMetrics.rocAuc ?? lrMetrics.f1Score) * 0.6 + lrMetrics.f1Score * 0.4;
  const rfScore = (rfMetrics.rocAuc ?? rfMetrics.f1Score) * 0.6 + rfMetrics.f1Score * 0.4;

  const useRf = rfScore > lrScore + 0.015;
  const selectedModelName = useRf ? 'Random Forest Classifier' : 'Logistic Regression (Baseline)';
  const selectionReason = useRf
    ? `Random Forest achieved higher validation composite score (ROC-AUC: ${rfMetrics.rocAuc?.toFixed(3) ?? 'N/A'}, F1: ${rfMetrics.f1Score.toFixed(3)}) vs Logistic Regression (ROC-AUC: ${lrMetrics.rocAuc?.toFixed(3) ?? 'N/A'}, F1: ${lrMetrics.f1Score.toFixed(3)}).`
    : `Logistic Regression matched or outperformed Random Forest on validation ROC-AUC (${lrMetrics.rocAuc?.toFixed(3) ?? 'N/A'} vs ${rfMetrics.rocAuc?.toFixed(3) ?? 'N/A'}) and F1 (${lrMetrics.f1Score.toFixed(3)} vs ${rfMetrics.f1Score.toFixed(3)}), while providing direct coefficient interpretability.`;

  const logisticCoefficients: LogisticCoefItem[] = MODEL_FEATURES.map((feat, j) => ({
    feature: feat,
    coef: Number(lrModel.weights[j].toFixed(4)),
    absImpact: Number(Math.abs(lrModel.weights[j]).toFixed(4)),
  })).sort((a, b) => b.absImpact - a.absImpact);

  // Permutation Importance on validation holdout set
  const baseAcc = useRf ? rfMetrics.accuracy : lrMetrics.accuracy;
  const permRng = mulberry32(99);
  const featureImportance: FeatureImportanceItem[] = MODEL_FEATURES.map((feat, fIdx) => {
    const drops: number[] = [];
    for (let rep = 0; rep < 10; rep++) {
      const colVals = XTest.map((row) => row[fIdx]).sort(() => permRng() - 0.5);
      const XPerm = XTest.map((row, rIdx) => {
        const copy = [...row];
        copy[fIdx] = colVals[rIdx];
        return copy;
      });
      const probsPerm = useRf
        ? predictForest(XPerm, rfTrees)
        : predictLogistic(transformScaler(XPerm, scaler), lrModel);
      let correct = 0;
      for (let i = 0; i < yTest.length; i++) {
        if ((probsPerm[i] >= 0.5 ? 1 : 0) === yTest[i]) correct++;
      }
      drops.push(baseAcc - correct / yTest.length);
    }
    const meanDrop = drops.reduce((a, b) => a + b, 0) / drops.length;
    const stdDrop = Math.sqrt(
      drops.reduce((a, b) => a + (b - meanDrop) ** 2, 0) / drops.length
    );
    return {
      feature: feat,
      importance: Number(meanDrop.toFixed(4)),
      std: Number(stdDrop.toFixed(4)),
    };
  }).sort((a, b) => b.importance - a.importance);

  const predictProbability = (cand: CandidateRecord): number => {
    const x = [extractFeatures(cand)];
    const rawP = useRf ? predictForest(x, rfTrees)[0] : predictLogistic(transformScaler(x, scaler), lrModel)[0];
    return Number(clamp(rawP, 0.01, 0.99).toFixed(4));
  };

  const predictions: ScoredCandidate[] = rankedRecords.map((r, idx) => {
    const p = predictProbability(r);
    const { band, short } = classifyRiskBand(p);
    const split: ScoredCandidate['Cohort_Split'] =
      r.Joined_Flag === null
        ? 'Current Offer (Unlabelled)'
        : testSet.has(idx)
        ? 'Historical Test Holdout'
        : 'Historical Train';
    return {
      ...r,
      Joining_Probability: p,
      Joining_Probability_Pct: Number((p * 100).toFixed(1)),
      Risk_Band: band,
      Risk_Short: short,
      Cohort_Split: split,
      Predicted_Joined: p >= 0.5 ? 1 : 0,
    };
  });

  const testEvaluations = predictions.filter((_, idx) => testSet.has(idx));
  const bestAuc = useRf ? rfMetrics.rocAuc : lrMetrics.rocAuc;

  let status: 'Passed' | 'Warning' = 'Passed';
  let warningMessage = '';
  if (histIndices.length < 50 || (bestAuc !== null && bestAuc < 0.65)) {
    status = 'Warning';
    warningMessage =
      'Model trained successfully, but sample size or validation discrimination (ROC-AUC < 0.65) warrants cautious interpretation and HR review.';
  }

  return {
    sufficientData: true,
    status,
    warningMessage,
    selectedModelName,
    selectionReason,
    metricsComparison: [lrMetrics, rfMetrics],
    featureImportance,
    logisticCoefficients,
    predictions,
    testEvaluations,
    histCount: histIndices.length,
    trainCount: trainIdx.length,
    testCount: testIdx.length,
    classBalance: { joined: joinedCount, declined: declinedCount },
    baselineJoinedRate: joinedCount / histIndices.length,
    predictProbability,
  };
}

// ---------------------------------------------------------------------------
// AI Explainability & Evidence Builder
// ---------------------------------------------------------------------------
export function buildCandidateExplanation(
  cand: ScoredCandidate,
  bundle: ModelComparisonBundle,
  histCandidates: ScoredCandidate[]
): CandidateExplanation {
  const evidence: string[] = [];
  const similar = histCandidates.filter(
    (h) =>
      h.Competing_Offers_Flag === cand.Competing_Offers_Flag &&
      (cand.Engagement_Touchpoints >= 3
        ? h.Engagement_Touchpoints >= 3
        : h.Engagement_Touchpoints < 3)
  );

  if (similar.length >= 5) {
    const rate =
      (similar.filter((s) => s.Joined_Flag === 1).length / similar.length) * 100;
    evidence.push(
      `Historical candidates with matching competing-offer & engagement tier (n=${similar.length}) joined at an observed rate of ${rate.toFixed(1)}%.`
    );
  } else if (histCandidates.length > 0) {
    const overall =
      (histCandidates.filter((s) => s.Joined_Flag === 1).length / histCandidates.length) *
      100;
    evidence.push(
      `Historical baseline joining rate across ${histCandidates.length} labelled candidates is ${overall.toFixed(1)}%.`
    );
  }

  if (cand.Competing_Offers_Flag === 1) {
    evidence.push('Candidate holds at least one competing offer (Competing_Offers_Flag = 1).');
  } else {
    evidence.push('No competing job offers recorded (Competing_Offers_Flag = 0).');
  }

  if (cand.Engagement_Touchpoints <= 2) {
    evidence.push(`Engagement touchpoints are relatively low (${cand.Engagement_Touchpoints} recorded interactions).`);
  } else if (cand.Engagement_Touchpoints >= 5) {
    evidence.push(`Engagement touchpoints are strong (${cand.Engagement_Touchpoints} recorded interactions).`);
  } else {
    evidence.push(`Engagement touchpoints are moderate (${cand.Engagement_Touchpoints} recorded interactions).`);
  }

  const ctcGap = cand.Offered_CTC_INR - cand.Expected_CTC_INR;
  if (ctcGap < -100000) {
    evidence.push(
      `Offered CTC (${formatINR(cand.Offered_CTC_INR)}) trails Expected CTC (${formatINR(cand.Expected_CTC_INR)}) by ${formatINR(Math.abs(ctcGap))}.`
    );
  } else if (ctcGap >= 0) {
    evidence.push(
      `Offered CTC (${formatINR(cand.Offered_CTC_INR)}) meets or exceeds Expected CTC (${formatINR(cand.Expected_CTC_INR)}).`
    );
  }

  const topFactors = bundle.logisticCoefficients.slice(0, 3).map((c) => c.feature);

  let interpretation = '';
  let hrAction = '';
  if (cand.Joining_Probability_Pct >= 75) {
    interpretation =
      'Candidate profile aligns with strong joining propensity in historical data; this remains a probabilistic estimate, not a guarantee.';
    hrAction =
      'Maintain standard pre-joining onboarding cadence and verify documentation milestones.';
  } else if (cand.Joining_Probability_Pct >= 45) {
    interpretation =
      'Candidate shows moderate joining uncertainty and may be sensitive to competing offers or communication delays.';
    hrAction =
      'Schedule a personalized HR and Hiring Manager connect within 72 hours to address role or growth questions.';
  } else {
    interpretation =
      'Candidate exhibits elevated offer-decline risk based on historical cohort associations; proactive retention intervention advised.';
    hrAction =
      'Prioritize immediate HR intervention, clarify compensation expectations, and incorporate into offer buffer planning.';
  }

  const confidence =
    bundle.histCount >= 80
      ? `Moderate-High (Validated on ${bundle.histCount} historical records)`
      : `Moderate (Limited historical sample n=${bundle.histCount})`;

  return {
    predictionText: `Candidate ${cand.Candidate_ID} has an estimated ${cand.Joining_Probability_Pct.toFixed(1)}% joining probability (${cand.Risk_Short}).`,
    meritScore: cand.Composite_Merit_Score,
    evidence,
    topModelAssociations: topFactors,
    interpretation,
    confidence,
    hrAction,
  };
}

// ---------------------------------------------------------------------------
// Monte Carlo Day 1 Yield Uncertainty Simulation
// ---------------------------------------------------------------------------
export function runMonteCarloYield(
  probs: number[],
  runs = 1000
): { counts: number[]; p10: number; p50: number; p90: number } {
  if (probs.length === 0) return { counts: [], p10: 0, p50: 0, p90: 0 };
  const rng = mulberry32(42);
  const counts: number[] = [];
  for (let r = 0; r < runs; r++) {
    let joined = 0;
    for (let i = 0; i < probs.length; i++) {
      if (rng() < probs[i]) joined++;
    }
    counts.push(joined);
  }
  const sorted = [...counts].sort((a, b) => a - b);
  return {
    counts,
    p10: Math.round(calcQuantile(sorted, 0.1)),
    p50: Math.round(calcQuantile(sorted, 0.5)),
    p90: Math.round(calcQuantile(sorted, 0.9)),
  };
}

// ---------------------------------------------------------------------------
// CSV Download Helper
// ---------------------------------------------------------------------------
export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const escapeCell = (val: string | number | null | undefined): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
