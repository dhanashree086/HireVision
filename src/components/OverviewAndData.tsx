import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import {
  CandidateRecord,
  DataQualityReport,
  ModelComparisonBundle,
  ScoredCandidate,
} from '../types/hr';
import { formatINR } from '../utils/hrEngine';
import {
  BoxStat,
  BoxSummaryChart,
  FunnelChart,
  GroupedBarChart,
  HistogramChart,
  LineTrendChart,
} from './Charts';
import { StatusText } from './StatusText';

function computeBoxStat(label: string, values: number[], color: string): BoxStat {
  const s = [...values].sort((a, b) => a - b);
  if (s.length === 0) return { label, min: 0, q1: 0, median: 0, q3: 0, max: 0, color };
  const q = (p: number) => {
    const pos = (s.length - 1) * p;
    const base = Math.floor(pos);
    const rest = pos - base;
    return s[base + 1] !== undefined ? s[base] + rest * (s[base + 1] - s[base]) : s[base];
  };
  return {
    label,
    min: s[0],
    q1: q(0.25),
    median: q(0.5),
    q3: q(0.75),
    max: s[s.length - 1],
    color,
  };
}

export function OverviewSection({
  filtered,
  dqReport,
  modelBundle,
  weights,
}: {
  filtered: ScoredCandidate[];
  dqReport: DataQualityReport;
  modelBundle: ModelComparisonBundle;
  weights: { apt: number; cs: number; intv: number };
}) {
  const totalAssessed = filtered.length;
  const avgMerit =
    totalAssessed > 0
      ? filtered.reduce((acc, c) => acc + c.Composite_Merit_Score, 0) / totalAssessed
      : 0;
  const expectedYield =
    modelBundle.sufficientData && totalAssessed > 0
      ? filtered.reduce((acc, c) => acc + c.Joining_Probability, 0)
      : 0;
  const expectedPct = totalAssessed > 0 ? (expectedYield / totalAssessed) * 100 : 0;
  const highProbCount = modelBundle.sufficientData
    ? filtered.filter((c) => c.Joining_Probability_Pct >= 75).length
    : 0;

  const pipelineSteps = [
    'Candidate Data',
    'Data Verification',
    'Merit Assessment',
    'Joining Prediction',
    'Evidence Validation',
    'HR Intervention',
    'Human Approval',
    'Final Decision',
  ];

  // Chart data derivations
  const meritSeries = [
    {
      label: 'Top Talent',
      color: '#0F766E',
      values: filtered
        .filter((c) => c.Merit_Category === 'Top Talent')
        .map((c) => c.Composite_Merit_Score),
    },
    {
      label: 'Strong',
      color: '#0284C7',
      values: filtered
        .filter((c) => c.Merit_Category === 'Strong Candidate')
        .map((c) => c.Composite_Merit_Score),
    },
    {
      label: 'Potential',
      color: '#D97706',
      values: filtered
        .filter((c) => c.Merit_Category === 'Potential Candidate')
        .map((c) => c.Composite_Merit_Score),
    },
    {
      label: 'Needs Imp.',
      color: '#94A3B8',
      values: filtered
        .filter((c) => c.Merit_Category === 'Needs Improvement')
        .map((c) => c.Composite_Merit_Score),
    },
  ].filter((s) => s.values.length > 0);

  const probSeries = [
    {
      label: 'Low Risk (≥75%)',
      color: '#16A34A',
      values: filtered
        .filter((c) => c.Risk_Short === 'Low Risk')
        .map((c) => c.Joining_Probability_Pct),
    },
    {
      label: 'Moderate (45–74%)',
      color: '#D97706',
      values: filtered
        .filter((c) => c.Risk_Short === 'Moderate Risk')
        .map((c) => c.Joining_Probability_Pct),
    },
    {
      label: 'High Risk (<45%)',
      color: '#DC2626',
      values: filtered
        .filter((c) => c.Risk_Short === 'High Risk')
        .map((c) => c.Joining_Probability_Pct),
    },
  ].filter((s) => s.values.length > 0);

  // Specialization grouping
  const specMap = new Map<string, ScoredCandidate[]>();
  filtered.forEach((c) => {
    const arr = specMap.get(c.Specialization) || [];
    arr.push(c);
    specMap.set(c.Specialization, arr);
  });
  const specData = Array.from(specMap.entries()).map(([spec, list]) => ({
    category: spec,
    bars: [
      {
        label: 'Avg Merit',
        value: list.reduce((a, b) => a + b.Composite_Merit_Score, 0) / list.length,
        color: '#0F172A',
        suffix: ' pts',
      },
      ...(modelBundle.sufficientData
        ? [
            {
              label: 'Avg Join Prob %',
              value:
                list.reduce((a, b) => a + b.Joining_Probability_Pct, 0) / list.length,
              color: '#0F766E',
              suffix: '%',
            },
          ]
        : []),
    ],
  }));

  // Competing offers vs historical outcome
  const histFiltered = filtered.filter((c) => c.Joined_Flag !== null);
  const compOutcomes = [
    {
      category: 'No Competing Offer',
      bars: [
        {
          label: 'Joined',
          value: histFiltered.filter((c) => c.Competing_Offers_Flag === 0 && c.Joined_Flag === 1).length,
          color: '#16A34A',
        },
        {
          label: 'Declined',
          value: histFiltered.filter((c) => c.Competing_Offers_Flag === 0 && c.Joined_Flag === 0).length,
          color: '#DC2626',
        },
      ],
    },
    {
      category: 'Has Competing Offer',
      bars: [
        {
          label: 'Joined',
          value: histFiltered.filter((c) => c.Competing_Offers_Flag === 1 && c.Joined_Flag === 1).length,
          color: '#16A34A',
        },
        {
          label: 'Declined',
          value: histFiltered.filter((c) => c.Competing_Offers_Flag === 1 && c.Joined_Flag === 0).length,
          color: '#DC2626',
        },
      ],
    },
  ];

  // Engagement touchpoints vs joining rate
  const touchMap = new Map<number, { joined: number; total: number }>();
  histFiltered.forEach((c) => {
    const cur = touchMap.get(c.Engagement_Touchpoints) || { joined: 0, total: 0 };
    cur.total++;
    if (c.Joined_Flag === 1) cur.joined++;
    touchMap.set(c.Engagement_Touchpoints, cur);
  });
  const touchPoints = Array.from(touchMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([tp, stats]) => ({
      xLabel: String(tp),
      yValue: (stats.joined / stats.total) * 100,
      nCount: stats.total,
    }));

  // Assessment score comparison boxes
  const scoreBoxes: BoxStat[] = [
    computeBoxStat(
      'Aptitude',
      filtered.map((c) => c.Aptitude_Score),
      '#0284C7'
    ),
    computeBoxStat(
      'Case Study',
      filtered.map((c) => c.Case_Study_Score),
      '#0F766E'
    ),
    computeBoxStat(
      'Interview',
      filtered.map((c) => c.Interview_Score),
      '#0F172A'
    ),
    computeBoxStat(
      'Composite Merit',
      filtered.map((c) => c.Composite_Merit_Score),
      '#D97706'
    ),
  ];

  // Predicted vs Actual on test holdout
  const evalSet = modelBundle.testEvaluations;
  const predVsActual = [
    {
      category: 'Actual Joined (1)',
      bars: [
        {
          label: 'Predicted Join',
          value: evalSet.filter((c) => c.Joined_Flag === 1 && c.Predicted_Joined === 1).length,
          color: '#0F766E',
        },
        {
          label: 'Predicted Decline',
          value: evalSet.filter((c) => c.Joined_Flag === 1 && c.Predicted_Joined === 0).length,
          color: '#DC2626',
        },
      ],
    },
    {
      category: 'Actual Declined (0)',
      bars: [
        {
          label: 'Predicted Join',
          value: evalSet.filter((c) => c.Joined_Flag === 0 && c.Predicted_Joined === 1).length,
          color: '#0F766E',
        },
        {
          label: 'Predicted Decline',
          value: evalSet.filter((c) => c.Joined_Flag === 0 && c.Predicted_Joined === 0).length,
          color: '#DC2626',
        },
      ],
    },
  ];

  const funnelStages = [
    { stage: 'Total Candidates Assessed', count: totalAssessed, color: '#0F172A' },
    {
      stage: 'Offer-Eligible Pool (Merit ≥ 58)',
      count: filtered.filter((c) => c.Composite_Merit_Score >= 58).length,
      color: '#334155',
    },
    {
      stage: 'High-Merit Pool (Merit ≥ 70)',
      count: filtered.filter((c) => c.Composite_Merit_Score >= 70).length,
      color: '#0284C7',
    },
    {
      stage: 'Expected Day 1 Joiners',
      count: Math.round(expectedYield),
      color: '#0F766E',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Campus Hiring Assessment & Offer-to-Joining Yield Predictor
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Evidence-Based HR Decision Support System · PGDM HR Capstone Project (Campus Recruitment Day 3)
        </p>
      </div>

      {/* 8-Step Evidence-Based Pipeline */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-2.5 text-xs font-semibold text-slate-500">
          Evidence-Based Recruitment Decision Pipeline
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pipelineSteps.map((step, i) => (
            <React.Fragment key={step}>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 whitespace-nowrap">
                {i + 1}. {step}
              </div>
              {i < pipelineSteps.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 4 Main KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total Candidates Assessed</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-slate-900">
            {totalAssessed}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Valid usable data: {dqReport.usablePct.toFixed(1)}% ({dqReport.historicalCount} hist · {dqReport.currentPendingCount} active)
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Average Composite Merit Score</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-slate-900">
            {avgMerit.toFixed(1)} <span className="text-sm font-normal text-slate-500">/ 100</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Weights: {weights.apt}% Apt · {weights.cs}% Case · {weights.intv}% Int
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Expected Day 1 Joining Yield</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-teal-700">
            {modelBundle.sufficientData ? `${expectedYield.toFixed(1)} (${expectedPct.toFixed(1)}%)` : 'Unavailable'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Sum of estimated individual probabilities
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">High Joining Probability Candidates</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-slate-900">
            {highProbCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Estimated probability ≥ 75% (Low Risk)
          </div>
        </div>
      </div>

      {totalAssessed === 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
          No candidates match your active sidebar filters. Reset Specialization or Merit Category filters to view dashboard analytics.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <HistogramChart
            title="Candidate Merit Score Distribution"
            subtitle="Standardized academic & interview composite score (0–100)"
            series={meritSeries}
            minVal={30}
            maxVal={100}
            bins={14}
          />

          {modelBundle.sufficientData ? (
            <HistogramChart
              title="Joining Probability Distribution (%)"
              subtitle="Estimated offer-to-joining likelihood grouped by risk band"
              series={probSeries}
              minVal={0}
              maxVal={100}
              bins={10}
              xUnit="%"
            />
          ) : (
            <div className="flex items-center justify-center rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500">
              Joining probability distribution requires at least 25 historical labelled candidates.
            </div>
          )}

          <GroupedBarChart
            title="Specialization-wise Merit & Joining Readiness"
            subtitle="Mean composite merit and estimated joining probability by track"
            data={specData}
          />

          <GroupedBarChart
            title="Competing Offers vs Observed Joining Outcomes"
            subtitle={`Observed outcomes across ${histFiltered.length} filtered historical candidates`}
            data={compOutcomes}
          />

          <LineTrendChart
            title="Engagement Touchpoints vs Observed Joining Rate"
            subtitle="Historical Day 1 conversion rate by HR pre-joining touchpoints"
            points={touchPoints}
          />

          <FunnelChart
            title="Campus Recruitment Yield Funnel"
            subtitle="Assessment stage conversion down to expected Day 1 headcount"
            stages={funnelStages}
          />

          <BoxSummaryChart
            title="Assessment Score Comparison"
            subtitle="Min, Q1, Median, Q3, and Max distribution across stages"
            boxes={scoreBoxes}
          />

          {modelBundle.sufficientData && evalSet.length > 0 ? (
            <GroupedBarChart
              title="Predicted vs Actual Outcomes (Validation Holdout Set)"
              subtitle={`Evaluated strictly on ${evalSet.length} unseen historical holdout records`}
              data={predVsActual}
            />
          ) : (
            <div className="flex items-center justify-center rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-500">
              Holdout validation comparison requires an active predictive model.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// SECTION 2: DATA UPLOAD & QUALITY CHECK
// ---------------------------------------------------------------------------
export function DataQualitySection({
  dqReport,
  dataMode,
  onSwitchMode,
  onUploadCsv,
  onDownloadSample,
  rawPreviewRecords,
}: {
  dqReport: DataQualityReport;
  dataMode: 'synthetic' | 'custom';
  onSwitchMode: (mode: 'synthetic' | 'custom') => void;
  onUploadCsv: (csvText: string, fileName: string) => void;
  onDownloadSample: () => void;
  rawPreviewRecords: CandidateRecord[];
}) {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadCsv(reader.result, file.name);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Data Upload & Quality Verification Engine
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Executes Input Verification (Step 1), Data Quality Verification (Step 2), and Statistical Verification (Step 3) without silently modifying candidate records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => onSwitchMode('synthetic')}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              dataMode === 'synthetic'
                ? 'border-teal-700 bg-teal-700 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            Mode A: Synthetic (150)
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap">
            <Upload className="h-3.5 w-3.5" />
            Mode B: Upload CSV
            <input type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
          </label>
          <button
            onClick={onDownloadSample}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download Sample CSV
          </button>
        </div>
      </div>

      {/* Verification Chain Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Raw Records</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-slate-900">
            {dqReport.totalRows}
          </div>
          <div className="mt-1">
            <StatusText status={dqReport.step1Status} />
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Valid Usable Records</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-slate-900">
            {dqReport.validRows}{' '}
            <span className="text-sm font-normal text-slate-500">
              ({dqReport.usablePct.toFixed(1)}%)
            </span>
          </div>
          <div className="mt-1">
            <StatusText status={dqReport.step2Status} />
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Historical Labelled Records</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-slate-900">
            {dqReport.historicalCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">Used exclusively for ML training</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Current Offers (Blank Joined_Flag)</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-teal-700">
            {dqReport.currentPendingCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">Scored for Day 1 joining yield</div>
        </div>
      </div>

      {/* Errors / Warnings */}
      {dqReport.errors.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <div className="font-semibold">Critical Input Verification Errors</div>
          <ul className="mt-1 list-disc pl-5">
            {dqReport.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {dqReport.warnings.length > 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" />
            Data Quality Warnings Detected
          </div>
          <ul className="mt-1.5 list-disc pl-5 text-xs">
            {dqReport.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      ) : (
        dqReport.errors.length === 0 && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            Step 1 & Step 2 Verification Passed: Mandatory schema, ID uniqueness, data types, and score ranges [0–100] are intact.
          </div>
        )
      )}

      {/* Missing Values & Outliers */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">
            Missing Value Audit by Column
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Column</th>
                  <th className="py-2 pr-3 text-right font-medium">Missing</th>
                  <th className="py-2 font-medium">Policy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {Object.entries(dqReport.missingCellsByCol).map(([col, cnt]) => (
                  <tr key={col}>
                    <td className="py-1.5 pr-3 font-mono-num text-slate-800">{col}</td>
                    <td className="py-1.5 pr-3 text-right font-mono-num text-slate-900">
                      {cnt}
                    </td>
                    <td className="py-1.5 text-slate-500">
                      {col === 'Joined_Flag'
                        ? 'Blank permitted for active Day 3 offers'
                        : 'Mandatory predictor'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">
            Step 3: IQR Outlier & Correlation Check
          </h3>
          {Object.keys(dqReport.outliersSummary).length > 0 ? (
            <div className="mb-4 space-y-1.5 text-xs">
              {Object.entries(dqReport.outliersSummary).map(([k, cnt]) => (
                <div
                  key={k}
                  className="flex items-center justify-between border-b border-slate-100 py-1"
                >
                  <span className="font-mono-num text-slate-700">{k}</span>
                  <span className="font-mono-num font-medium text-amber-700">
                    {cnt} IQR outliers flagged (retained for review)
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mb-4 text-xs text-slate-600">
              No extreme univariate IQR outliers detected across scores, touchpoints, or INR CTC fields.
            </p>
          )}

          <div className="border-t border-slate-200 pt-3">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">
                Unusual Correlation Verification
              </span>
              <StatusText status={dqReport.step3Status} />
            </div>
            {dqReport.unusualCorrelations.length > 0 ? (
              <ul className="list-disc pl-4 text-xs text-amber-800">
                {dqReport.unusualCorrelations.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-600">
                Variable correlations align with standard campus recruitment dynamics (no unexpected sign inversions).
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Step 3 Statistical Verification Table */}
      {dqReport.statsTable.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">
            Step 3: Descriptive Statistical Verification
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-4 font-medium">Variable</th>
                  <th className="py-2 pr-4 text-right font-medium">N</th>
                  <th className="py-2 pr-4 text-right font-medium">Mean</th>
                  <th className="py-2 pr-4 text-right font-medium">Median</th>
                  <th className="py-2 pr-4 text-right font-medium">Std Dev</th>
                  <th className="py-2 pr-4 text-right font-medium">Min</th>
                  <th className="py-2 text-right font-medium">Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dqReport.statsTable.map((st) => {
                  const isCtc = st.column.includes('CTC');
                  const fmt = (v: number) => (isCtc ? formatINR(v) : v.toFixed(2));
                  return (
                    <tr key={st.column} className="hover:bg-slate-50">
                      <td className="py-2 pr-4 font-mono-num font-medium text-slate-800">
                        {st.column}
                      </td>
                      <td className="py-2 pr-4 text-right font-mono-num">{st.count}</td>
                      <td className="py-2 pr-4 text-right font-mono-num">{fmt(st.mean)}</td>
                      <td className="py-2 pr-4 text-right font-mono-num">{fmt(st.median)}</td>
                      <td className="py-2 pr-4 text-right font-mono-num">{fmt(st.std)}</td>
                      <td className="py-2 pr-4 text-right font-mono-num">{fmt(st.min)}</td>
                      <td className="py-2 text-right font-mono-num">{fmt(st.max)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Correlation Matrix */}
      {dqReport.corrCols.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">
            Observed Correlation Matrix (Pearson r)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 text-left font-medium">Variable</th>
                  {dqReport.corrCols.map((c) => (
                    <th key={c} className="px-2 py-2 text-right font-medium">
                      {c.replace('_Score', '').replace('_INR', '').replace('_Flag', '')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dqReport.corrCols.map((rowName, rIdx) => (
                  <tr key={rowName}>
                    <td className="py-1.5 pr-3 font-mono-num font-medium text-slate-800">
                      {rowName}
                    </td>
                    {dqReport.corrMatrix[rIdx].map((val, cIdx) => {
                      const bg =
                        val > 0.35
                          ? 'bg-emerald-50 text-emerald-900'
                          : val < -0.35
                          ? 'bg-red-50 text-red-900'
                          : 'text-slate-700';
                      return (
                        <td
                          key={cIdx}
                          className={`px-2 py-1.5 text-right font-mono-num ${bg}`}
                        >
                          {val.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Preview Table */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <FileSpreadsheet className="h-4 w-4 text-slate-500" />
            Verified Dataset Preview (First 25 Records)
          </h3>
          <span className="text-xs text-slate-500">
            Showing {Math.min(25, rawPreviewRecords.length)} of {rawPreviewRecords.length} valid rows
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-3 font-medium">Candidate ID</th>
                <th className="py-2 pr-3 font-medium">Specialization</th>
                <th className="py-2 pr-3 text-right font-medium">Apt</th>
                <th className="py-2 pr-3 text-right font-medium">Case</th>
                <th className="py-2 pr-3 text-right font-medium">Int</th>
                <th className="py-2 pr-3 text-right font-medium">Competing</th>
                <th className="py-2 pr-3 text-right font-medium">Touchpts</th>
                <th className="py-2 pr-3 text-right font-medium">Offered CTC</th>
                <th className="py-2 pr-3 text-right font-medium">Expected CTC</th>
                <th className="py-2 text-right font-medium">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rawPreviewRecords.slice(0, 25).map((r) => (
                <tr key={r.Candidate_ID} className="hover:bg-slate-50">
                  <td className="py-1.5 pr-3 font-mono-num font-medium text-slate-900">
                    {r.Candidate_ID}
                  </td>
                  <td className="py-1.5 pr-3 text-slate-700">{r.Specialization}</td>
                  <td className="py-1.5 pr-3 text-right font-mono-num">{r.Aptitude_Score}</td>
                  <td className="py-1.5 pr-3 text-right font-mono-num">{r.Case_Study_Score}</td>
                  <td className="py-1.5 pr-3 text-right font-mono-num">{r.Interview_Score}</td>
                  <td className="py-1.5 pr-3 text-right font-mono-num">
                    {r.Competing_Offers_Flag}
                  </td>
                  <td className="py-1.5 pr-3 text-right font-mono-num">
                    {r.Engagement_Touchpoints}
                  </td>
                  <td className="py-1.5 pr-3 text-right font-mono-num">
                    {formatINR(r.Offered_CTC_INR)}
                  </td>
                  <td className="py-1.5 pr-3 text-right font-mono-num">
                    {formatINR(r.Expected_CTC_INR)}
                  </td>
                  <td className="py-1.5 text-right font-mono-num">
                    {r.Joined_Flag === null ? 'Blank (Active)' : r.Joined_Flag}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
