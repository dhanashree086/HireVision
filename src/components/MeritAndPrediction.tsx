import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, HelpCircle, Search } from 'lucide-react';
import { ModelComparisonBundle, ScoredCandidate } from '../types/hr';
import {
  buildCandidateExplanation,
  downloadCsvFile,
  formatINR,
} from '../utils/hrEngine';
import { HorizontalBarChart } from './Charts';
import { StatusText } from './StatusText';

// ---------------------------------------------------------------------------
// SECTION 3: COMPOSITE MERIT RANKING ENGINE
// ---------------------------------------------------------------------------
export function MeritRankingSection({
  filtered,
  weights,
}: {
  filtered: ScoredCandidate[];
  weights: { apt: number; cs: number; intv: number };
}) {
  const [minScore, setMinScore] = useState(0);
  const [maxScore, setMaxScore] = useState(100);
  const [searchId, setSearchId] = useState('');

  const meritFiltered = useMemo(() => {
    return filtered.filter(
      (c) =>
        c.Composite_Merit_Score >= minScore &&
        c.Composite_Merit_Score <= maxScore &&
        c.Candidate_ID.toLowerCase().includes(searchId.trim().toLowerCase())
    );
  }, [filtered, minScore, maxScore, searchId]);

  const counts = useMemo(
    () => ({
      top: meritFiltered.filter((c) => c.Merit_Category === 'Top Talent').length,
      strong: meritFiltered.filter((c) => c.Merit_Category === 'Strong Candidate').length,
      potential: meritFiltered.filter((c) => c.Merit_Category === 'Potential Candidate')
        .length,
      needsImp: meritFiltered.filter((c) => c.Merit_Category === 'Needs Improvement')
        .length,
    }),
    [meritFiltered]
  );

  const handleDownloadMerit = () => {
    downloadCsvFile(
      'candidate_merit_ranking.csv',
      [
        'Merit_Rank',
        'Candidate_ID',
        'Specialization',
        'Aptitude_Score',
        'Case_Study_Score',
        'Interview_Score',
        'Composite_Merit_Score',
        'Merit_Category',
        'Selection_Recommendation',
      ],
      meritFiltered.map((c) => [
        c.Merit_Rank,
        c.Candidate_ID,
        c.Specialization,
        c.Aptitude_Score,
        c.Case_Study_Score,
        c.Interview_Score,
        c.Composite_Merit_Score,
        c.Merit_Category,
        c.Selection_Recommendation,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Composite Merit Ranking Engine
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Formula: (Aptitude × {weights.apt}%) + (Case Study × {weights.cs}%) + (Interview × {weights.intv}%).
            Competing offers and engagement touchpoints are strictly excluded from merit ranking.
          </p>
        </div>
        <button
          onClick={handleDownloadMerit}
          className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          Download Merit Ranking CSV
        </button>
      </div>

      {/* Tier Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Top Talent (≥82)</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-teal-700">
            {counts.top}
          </div>
          <div className="mt-1 text-xs text-slate-500">Fast-Track Offer Recommended</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Strong Candidate (70–81.9)</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-slate-900">
            {counts.strong}
          </div>
          <div className="mt-1 text-xs text-slate-500">Recommended for Offer</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Potential (58–69.9)</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-amber-700">
            {counts.potential}
          </div>
          <div className="mt-1 text-xs text-slate-500">Waitlist / Secondary Pool</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Needs Improvement (&lt;58)</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-slate-500">
            {counts.needsImp}
          </div>
          <div className="mt-1 text-xs text-slate-500">Do Not Shortlist</div>
        </div>
      </div>

      {/* Interactive Score Range & Search Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            Min Score:
            <input
              type="number"
              min={0}
              max={maxScore}
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value) || 0)}
              className="w-16 rounded border border-slate-300 px-2 py-1 font-mono-num text-xs"
            />
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            Max Score:
            <input
              type="number"
              min={minScore}
              max={100}
              value={maxScore}
              onChange={(e) => setMaxScore(Number(e.target.value) || 100)}
              className="w-16 rounded border border-slate-300 px-2 py-1 font-mono-num text-xs"
            />
          </label>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search Candidate ID..."
            value={searchId}
            onChange={(e) => setSearchId(e.target.value)}
            className="rounded-md border border-slate-300 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Ranking Table */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Rank</th>
                <th className="px-3 py-2.5 font-semibold">Candidate ID</th>
                <th className="px-3 py-2.5 font-semibold">Specialization</th>
                <th className="px-3 py-2.5 text-right font-semibold">Aptitude</th>
                <th className="px-3 py-2.5 text-right font-semibold">Case Study</th>
                <th className="px-3 py-2.5 text-right font-semibold">Interview</th>
                <th className="px-3 py-2.5 text-right font-semibold">Composite Merit</th>
                <th className="px-3 py-2.5 font-semibold">Merit Category</th>
                <th className="px-3 py-2.5 font-semibold">Selection Recommendation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {meritFiltered.map((c) => (
                <tr key={c.Candidate_ID} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono-num font-semibold text-slate-900">
                    #{c.Merit_Rank}
                  </td>
                  <td className="px-3 py-2 font-mono-num font-medium text-slate-900">
                    {c.Candidate_ID}
                  </td>
                  <td className="px-3 py-2 text-slate-700">{c.Specialization}</td>
                  <td className="px-3 py-2 text-right font-mono-num text-slate-700">
                    {c.Aptitude_Score.toFixed(1)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono-num text-slate-700">
                    {c.Case_Study_Score.toFixed(1)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono-num text-slate-700">
                    {c.Interview_Score.toFixed(1)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono-num font-bold text-slate-900">
                    {c.Composite_Merit_Score.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 font-medium text-slate-800">{c.Merit_Category}</td>
                  <td className="px-3 py-2 text-slate-600">{c.Selection_Recommendation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SECTION 4: JOINING PROBABILITY PREDICTION & EXPLAINABILITY ENGINE
// ---------------------------------------------------------------------------
export function PredictionSection({
  filtered,
  allCandidates,
  modelBundle,
}: {
  filtered: ScoredCandidate[];
  allCandidates: ScoredCandidate[];
  modelBundle: ModelComparisonBundle;
}) {
  const [selectedCid, setSelectedCid] = useState<string>(
    filtered[0]?.Candidate_ID ?? allCandidates[0]?.Candidate_ID ?? ''
  );

  const activeCandidate =
    filtered.find((c) => c.Candidate_ID === selectedCid) ?? filtered[0] ?? null;

  const histOnly = useMemo(
    () => allCandidates.filter((c) => c.Joined_Flag !== null),
    [allCandidates]
  );

  if (!modelBundle.sufficientData) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold text-slate-900">
          Joining Probability Prediction & AI Explainability
        </h1>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <div className="font-semibold">Model Validation Guard Triggered</div>
          <p className="mt-1">{modelBundle.warningMessage}</p>
        </div>
      </div>
    );
  }

  const explanation = activeCandidate
    ? buildCandidateExplanation(activeCandidate, modelBundle, histOnly)
    : null;

  const handleDownloadProbabilities = () => {
    downloadCsvFile(
      'individual_joining_probabilities.csv',
      [
        'Candidate_ID',
        'Specialization',
        'Cohort_Split',
        'Composite_Merit_Score',
        'Competing_Offers_Flag',
        'Engagement_Touchpoints',
        'Offered_CTC_INR',
        'Expected_CTC_INR',
        'Joining_Probability_Pct',
        'Risk_Band',
      ],
      filtered.map((c) => [
        c.Candidate_ID,
        c.Specialization,
        c.Cohort_Split,
        c.Composite_Merit_Score,
        c.Competing_Offers_Flag,
        c.Engagement_Touchpoints,
        c.Offered_CTC_INR,
        c.Expected_CTC_INR,
        c.Joining_Probability_Pct,
        c.Risk_Band,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Joining Probability Prediction & AI Explainability Engine
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Evaluates Logistic Regression (interpretable baseline) vs Random Forest Classifier strictly on historical labelled records ({modelBundle.trainCount} train / {modelBundle.testCount} unseen holdout).
          </p>
        </div>
        <button
          onClick={handleDownloadProbabilities}
          className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          Download Probabilities CSV
        </button>
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-100/70 p-3.5 text-xs text-slate-700">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
        <span>
          <strong>Methodological Disclosure:</strong> Displayed percentages are estimated probabilities derived from historical recruitment patterns — not guarantees of individual joining behavior.
        </span>
      </div>

      {modelBundle.warningMessage && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          {modelBundle.warningMessage}
        </div>
      )}

      {/* Step 4 Model Evaluation Comparison */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Step 4: Validation Metrics Comparison (Holdout Test Set n={modelBundle.testCount})
          </h2>
          <span className="text-xs text-slate-500">
            Class Balance: {modelBundle.classBalance.joined} Joined · {modelBundle.classBalance.declined} Declined
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-4 font-medium">Model</th>
                <th className="py-2 pr-4 text-right font-medium">Accuracy</th>
                <th className="py-2 pr-4 text-right font-medium">Precision</th>
                <th className="py-2 pr-4 text-right font-medium">Recall</th>
                <th className="py-2 pr-4 text-right font-medium">F1 Score</th>
                <th className="py-2 pr-4 text-right font-medium">ROC-AUC</th>
                <th className="py-2 font-medium">Selection Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {modelBundle.metricsComparison.map((m) => {
                const isSelected = m.modelName === modelBundle.selectedModelName;
                return (
                  <tr key={m.modelName} className={isSelected ? 'bg-teal-50/40' : ''}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">
                      {m.modelName}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-num">
                      {(m.accuracy * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-num">
                      {(m.precision * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-num">
                      {(m.recall * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-num">
                      {(m.f1Score * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono-num font-semibold">
                      {m.rocAuc !== null ? m.rocAuc.toFixed(3) : 'N/A'}
                    </td>
                    <td className="py-2.5">
                      {isSelected ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-teal-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Selected
                        </span>
                      ) : (
                        <span className="text-slate-500">Benchmark</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-700">
          <strong>Selection Rationale:</strong> {modelBundle.selectionReason}
        </div>
      </div>

      {/* Confusion Matrices + Permutation Feature Importance */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {modelBundle.metricsComparison.map((m) => {
          const [[tn, fp], [fn, tp]] = m.confusionMatrix;
          return (
            <div key={m.modelName} className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Confusion Matrix
              </h3>
              <p className="mb-3 text-xs text-slate-500">{m.modelName}</p>
              <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
                <div />
                <div className="py-1 font-medium text-slate-500">Pred 0 (Decline)</div>
                <div className="py-1 font-medium text-slate-500">Pred 1 (Join)</div>

                <div className="flex items-center justify-end pr-2 font-medium text-slate-500">
                  Actual 0
                </div>
                <div className="rounded border border-slate-200 bg-slate-50 py-3 font-mono-num text-sm font-bold text-slate-900">
                  {tn} <div className="text-[10px] font-normal text-slate-500">TN</div>
                </div>
                <div className="rounded border border-red-100 bg-red-50/70 py-3 font-mono-num text-sm font-bold text-red-800">
                  {fp} <div className="text-[10px] font-normal text-red-600">FP</div>
                </div>

                <div className="flex items-center justify-end pr-2 font-medium text-slate-500">
                  Actual 1
                </div>
                <div className="rounded border border-amber-100 bg-amber-50/70 py-3 font-mono-num text-sm font-bold text-amber-800">
                  {fn} <div className="text-[10px] font-normal text-amber-600">FN</div>
                </div>
                <div className="rounded border border-emerald-100 bg-emerald-50/70 py-3 font-mono-num text-sm font-bold text-emerald-800">
                  {tp} <div className="text-[10px] font-normal text-emerald-600">TP</div>
                </div>
              </div>
            </div>
          );
        })}

        <HorizontalBarChart
          title="Permutation Feature Importance"
          subtitle="Validation accuracy drop when feature is permuted"
          items={modelBundle.featureImportance.map((f) => ({
            label: f.feature,
            value: f.importance,
          }))}
        />
      </div>

      {/* Why Did AI Make This Prediction? (Explainability Engine) */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-teal-700" />
            <h2 className="text-base font-bold text-slate-900">
              Why Did AI Make This Prediction? (Explainability & Evidence Engine)
            </h2>
          </div>

          <select
            value={activeCandidate?.Candidate_ID ?? ''}
            onChange={(e) => setSelectedCid(e.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-mono-num text-xs font-medium text-slate-900"
          >
            {filtered.map((c) => (
              <option key={c.Candidate_ID} value={c.Candidate_ID}>
                {c.Candidate_ID} · {c.Specialization} ({c.Joining_Probability_Pct.toFixed(1)}%)
              </option>
            ))}
          </select>
        </div>

        {activeCandidate && explanation ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="space-y-3 border-b border-slate-100 pb-4 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-5">
              <div className="text-xs font-semibold text-slate-500">
                1. AI Prediction Output
              </div>
              <div className="font-mono-num text-3xl font-bold text-slate-900">
                {activeCandidate.Joining_Probability_Pct.toFixed(1)}%
              </div>
              <div>
                <StatusText status={activeCandidate.Risk_Short} />
              </div>
              <div className="space-y-1 pt-2 text-xs text-slate-600">
                <div>
                  Composite Merit:{' '}
                  <span className="font-mono-num font-semibold text-slate-900">
                    {activeCandidate.Composite_Merit_Score.toFixed(1)} / 100
                  </span>
                </div>
                <div>
                  Competing Offers:{' '}
                  <span className="font-semibold text-slate-900">
                    {activeCandidate.Competing_Offers_Flag === 1 ? 'Yes (1)' : 'No (0)'}
                  </span>
                </div>
                <div>
                  Engagement Touchpoints:{' '}
                  <span className="font-mono-num font-semibold text-slate-900">
                    {activeCandidate.Engagement_Touchpoints}
                  </span>
                </div>
                <div>
                  Offered vs Expected CTC:{' '}
                  <span className="font-mono-num font-semibold text-slate-900">
                    {formatINR(activeCandidate.Offered_CTC_INR)} vs{' '}
                    {formatINR(activeCandidate.Expected_CTC_INR)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 lg:col-span-2">
              <div className="text-xs font-semibold text-slate-500">
                2. Supporting Data & Statistical Associations (Not Causal Claims)
              </div>
              <ul className="list-disc space-y-1 pl-4 text-xs text-slate-700">
                {explanation.evidence.map((ev) => (
                  <li key={ev}>{ev}</li>
                ))}
                <li>
                  Top model-associated predictors globally:{' '}
                  <span className="font-mono-num font-medium text-slate-900">
                    {explanation.topModelAssociations.join(', ')}
                  </span>
                </li>
              </ul>

              <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] font-semibold text-slate-500">
                    3. Interpretation & Confidence
                  </div>
                  <p className="mt-1 text-xs text-slate-800">{explanation.interpretation}</p>
                  <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                    Confidence: {explanation.confidence}
                  </p>
                </div>

                <div className="rounded-md border border-teal-200 bg-teal-50/60 p-3">
                  <div className="text-[11px] font-semibold text-teal-800">
                    4. Recommended HR Action
                  </div>
                  <p className="mt-1 text-xs text-teal-950">{explanation.hrAction}</p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">Select a candidate to view prediction evidence.</p>
        )}
      </div>

      {/* Individual Candidate Table */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3 text-sm font-semibold text-slate-900">
          Individual Candidate Joining Probabilities ({filtered.length} candidates)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-semibold">Candidate ID</th>
                <th className="px-3 py-2 font-semibold">Specialization</th>
                <th className="px-3 py-2 font-semibold">Cohort</th>
                <th className="px-3 py-2 text-right font-semibold">Merit</th>
                <th className="px-3 py-2 text-right font-semibold">Competing</th>
                <th className="px-3 py-2 text-right font-semibold">Touchpts</th>
                <th className="px-3 py-2 text-right font-semibold">Offered CTC</th>
                <th className="px-3 py-2 text-right font-semibold">Join Prob</th>
                <th className="px-3 py-2 font-semibold">Risk Category</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => (
                <tr
                  key={c.Candidate_ID}
                  onClick={() => setSelectedCid(c.Candidate_ID)}
                  className={`cursor-pointer hover:bg-slate-50 ${
                    c.Candidate_ID === activeCandidate?.Candidate_ID ? 'bg-teal-50/40' : ''
                  }`}
                >
                  <td className="px-3 py-2 font-mono-num font-medium text-slate-900">
                    {c.Candidate_ID}
                  </td>
                  <td className="px-3 py-2 text-slate-700">{c.Specialization}</td>
                  <td className="px-3 py-2 text-slate-600">{c.Cohort_Split}</td>
                  <td className="px-3 py-2 text-right font-mono-num">
                    {c.Composite_Merit_Score.toFixed(1)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono-num">
                    {c.Competing_Offers_Flag}
                  </td>
                  <td className="px-3 py-2 text-right font-mono-num">
                    {c.Engagement_Touchpoints}
                  </td>
                  <td className="px-3 py-2 text-right font-mono-num">
                    {formatINR(c.Offered_CTC_INR)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono-num font-bold text-slate-900">
                    {c.Joining_Probability_Pct.toFixed(1)}%
                  </td>
                  <td className="px-3 py-2">
                    <StatusText status={c.Risk_Short} />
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
