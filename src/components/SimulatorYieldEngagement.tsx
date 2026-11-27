import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Download } from 'lucide-react';
import {
  EngagementTrackingEntry,
  ModelComparisonBundle,
  RiskBandShort,
  ScoredCandidate,
} from '../types/hr';
import {
  downloadCsvFile,
  ENGAGEMENT_SCHEDULE_TEMPLATE,
  runMonteCarloYield,
} from '../utils/hrEngine';
import { GroupedBarChart, HistogramChart } from './Charts';
import { StatusText } from './StatusText';

// ---------------------------------------------------------------------------
// SECTION 5: WHAT-IF SCENARIO SIMULATOR
// ---------------------------------------------------------------------------
export function SimulatorSection({
  allCandidates,
  modelBundle,
}: {
  allCandidates: ScoredCandidate[];
  modelBundle: ModelComparisonBundle;
}) {
  const [targetHeadcount, setTargetHeadcount] = useState(45);
  const [nOffers, setNOffers] = useState(Math.min(60, allCandidates.length));
  const [engShift, setEngShift] = useState(1);
  const [competingRatePct, setCompetingRatePct] = useState(35);
  const [minProbPct, setMinProbPct] = useState(45);

  if (!modelBundle.sufficientData) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold text-slate-900">What-If Scenario Simulator</h1>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Scenario simulation requires a validated predictive model (≥25 historical labelled candidates).
        </div>
      </div>
    );
  }

  const runScenario = (
    offerCount: number,
    touchShift: number,
    compPct: number,
    minProb: number
  ) => {
    const pool = [...allCandidates]
      .sort((a, b) => b.Composite_Merit_Score - a.Composite_Merit_Score)
      .slice(0, offerCount)
      .filter((c) => c.Joining_Probability_Pct >= minProb);

    if (pool.length === 0) {
      return {
        offers: 0,
        expectedJoin: 0,
        joinPct: 0,
        shortfall: targetHeadcount,
        extraOffers: targetHeadcount,
      };
    }

    let expectedJoin = 0;
    pool.forEach((c, idx) => {
      const simComp = ((idx * 37 + 13) % 100) < compPct ? 1 : 0;
      const simEng = Math.max(0, Math.min(10, c.Engagement_Touchpoints + touchShift));
      expectedJoin += modelBundle.predictProbability({
        ...c,
        Competing_Offers_Flag: simComp,
        Engagement_Touchpoints: simEng,
      });
    });

    const joinPct = (expectedJoin / pool.length) * 100;
    const shortfall = Math.max(0, targetHeadcount - expectedJoin);
    const extraOffers =
      shortfall > 0 ? Math.ceil(shortfall / Math.max(joinPct / 100, 0.1)) : 0;

    return {
      offers: pool.length,
      expectedJoin: Number(expectedJoin.toFixed(1)),
      joinPct: Number(joinPct.toFixed(1)),
      shortfall: Number(shortfall.toFixed(1)),
      extraOffers,
    };
  };

  const obsCompPct =
    allCandidates.length > 0
      ? (allCandidates.filter((c) => c.Competing_Offers_Flag === 1).length /
          allCandidates.length) *
        100
      : 35;

  const scenarios = [
    {
      name: 'Scenario A: Current Strategy',
      ...runScenario(nOffers, 0, obsCompPct, minProbPct),
    },
    {
      name: 'Scenario B: Improved Engagement (+2)',
      ...runScenario(nOffers, 2, obsCompPct, minProbPct),
    },
    {
      name: 'Scenario C: High Competing Offers',
      ...runScenario(nOffers, 0, Math.min(90, obsCompPct + 25), minProbPct),
    },
    {
      name: 'Custom Interactive Scenario',
      ...runScenario(nOffers, engShift, competingRatePct, minProbPct),
    },
  ];

  const chartData = scenarios.map((s) => ({
    category: s.name.replace('Scenario ', ''),
    bars: [
      {
        label: 'Expected Joiners',
        value: s.expectedJoin,
        color: '#0F766E',
      },
      {
        label: 'Shortfall',
        value: s.shortfall,
        color: '#DC2626',
      },
    ],
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">What-If Scenario Simulator</h1>
        <p className="mt-1 text-sm text-slate-600">
          Explore how offer volume, pre-joining engagement intensity, and competing-offer pressure impact Day 1 headcount.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          <strong>Hypothetical Assumption Notice:</strong> Scenario projections reflect simulated policy adjustments and are strictly separated from observed historical hiring records.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-900">Simulation Parameters</h2>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-slate-700">Target Day 1 Employees</span>
              <span className="font-mono-num font-semibold">{targetHeadcount}</span>
            </div>
            <input
              type="number"
              min={5}
              max={500}
              value={targetHeadcount}
              onChange={(e) => setTargetHeadcount(Math.max(1, Number(e.target.value) || 1))}
              className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono-num text-xs"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-slate-700">Candidates Receiving Offers</span>
              <span className="font-mono-num font-semibold">{nOffers}</span>
            </div>
            <input
              type="range"
              min={5}
              max={Math.max(allCandidates.length, 20)}
              value={nOffers}
              onChange={(e) => setNOffers(Number(e.target.value))}
              className="w-full accent-teal-700"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-slate-700">Engagement Touchpoint Shift</span>
              <span className="font-mono-num font-semibold">
                {engShift >= 0 ? `+${engShift}` : engShift}
              </span>
            </div>
            <input
              type="range"
              min={-3}
              max={4}
              value={engShift}
              onChange={(e) => setEngShift(Number(e.target.value))}
              className="w-full accent-teal-700"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-slate-700">Assumed Competing Offer Rate</span>
              <span className="font-mono-num font-semibold">{competingRatePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={competingRatePct}
              onChange={(e) => setCompetingRatePct(Number(e.target.value))}
              className="w-full accent-teal-700"
            />
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-slate-700">Min Joining Probability Filter</span>
              <span className="font-mono-num font-semibold">{minProbPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={80}
              step={5}
              value={minProbPct}
              onChange={(e) => setMinProbPct(Number(e.target.value))}
              className="w-full accent-teal-700"
            />
          </div>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              Scenario Comparison Matrix
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Scenario</th>
                    <th className="py-2 pr-3 text-right font-medium">Offers</th>
                    <th className="py-2 pr-3 text-right font-medium">Exp. Joiners</th>
                    <th className="py-2 pr-3 text-right font-medium">Join %</th>
                    <th className="py-2 pr-3 text-right font-medium">Shortfall</th>
                    <th className="py-2 text-right font-medium">Extra Offers Req.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scenarios.map((s) => (
                    <tr key={s.name} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{s.name}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-num">{s.offers}</td>
                      <td className="py-2.5 pr-3 text-right font-mono-num font-bold text-teal-700">
                        {s.expectedJoin.toFixed(1)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono-num">
                        {s.joinPct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono-num text-red-700">
                        {s.shortfall.toFixed(1)}
                      </td>
                      <td className="py-2.5 text-right font-mono-num font-semibold">
                        +{s.extraOffers}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <GroupedBarChart
            title={`Expected Day 1 Joiners vs Target (${targetHeadcount} Employees)`}
            subtitle="Comparison of baseline, engagement-enhanced, high-competition, and custom scenarios"
            data={chartData}
            referenceLine={{ value: targetHeadcount, label: `Target: ${targetHeadcount}` }}
          />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SECTION 6: EXPECTED JOINING YIELD FORECAST
// ---------------------------------------------------------------------------
export function YieldForecastSection({
  filtered,
  allCandidates,
  modelBundle,
}: {
  filtered: ScoredCandidate[];
  allCandidates: ScoredCandidate[];
  modelBundle: ModelComparisonBundle;
}) {
  const [targetWorkforce, setTargetWorkforce] = useState(50);
  const [cohortScope, setCohortScope] = useState<'filtered' | 'current' | 'topMerit'>('filtered');

  if (!modelBundle.sufficientData) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold text-slate-900">Expected Joining Yield Forecast</h1>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Yield forecasting requires a validated predictive model.
        </div>
      </div>
    );
  }

  const cohort = useMemo(() => {
    if (cohortScope === 'current') {
      return allCandidates.filter((c) => c.Joined_Flag === null);
    }
    if (cohortScope === 'topMerit') {
      return allCandidates.filter((c) => c.Composite_Merit_Score >= 70);
    }
    return filtered;
  }, [cohortScope, allCandidates, filtered]);

  const nPlanned = cohort.length;
  const probs = cohort.map((c) => c.Joining_Probability);
  const expectedYield = probs.reduce((a, b) => a + b, 0);
  const expectedPct = nPlanned > 0 ? (expectedYield / nPlanned) * 100 : 0;
  const gap = expectedYield - targetWorkforce;
  const recommendedTotalOffers =
    nPlanned > 0 ? Math.ceil(targetWorkforce / Math.max(expectedPct / 100, 0.1)) : 0;
  const recommendedAdditional = Math.max(0, recommendedTotalOffers - nPlanned);

  const mc = useMemo(() => runMonteCarloYield(probs, 1000), [probs]);

  const handleDownloadForecast = () => {
    downloadCsvFile(
      'recruitment_forecast_report.csv',
      ['Metric', 'Value'],
      [
        ['Cohort_Scope', cohortScope],
        ['Target_Day1_Workforce', targetWorkforce],
        ['Planned_Offers', nPlanned],
        ['Expected_Joining_Count', expectedYield.toFixed(2)],
        ['Expected_Joining_Percentage', `${expectedPct.toFixed(2)}%`],
        ['Shortfall_Or_Surplus', gap.toFixed(2)],
        ['Recommended_Total_Offers', recommendedTotalOffers],
        ['Recommended_Additional_Offers', recommendedAdditional],
        ['Monte_Carlo_P10_Conservative', mc.p10],
        ['Monte_Carlo_P50_Median', mc.p50],
        ['Monte_Carlo_P90_Optimistic', mc.p90],
      ]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Expected Joining Yield Forecast & Offer Buffer Planner
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Expected Joining Yield = Sum of Individual Joining Probabilities. Includes Bernoulli simulation uncertainty bounds.
          </p>
        </div>
        <button
          onClick={handleDownloadForecast}
          className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          Download Forecast Report
        </button>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Target Day 1 Workforce Requirement
          </label>
          <input
            type="number"
            min={1}
            max={500}
            value={targetWorkforce}
            onChange={(e) => setTargetWorkforce(Math.max(1, Number(e.target.value) || 1))}
            className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 font-mono-num text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Planned Offer Cohort Scope
          </label>
          <select
            value={cohortScope}
            onChange={(e) => setCohortScope(e.target.value as 'filtered' | 'current' | 'topMerit')}
            className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="filtered">Active Filtered Candidates ({filtered.length})</option>
            <option value="current">Current Unlabelled Offers Only</option>
            <option value="topMerit">High-Merit Pool Only (Score ≥ 70)</option>
          </select>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Target Workforce</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-slate-900">
            {targetWorkforce}
          </div>
          <div className="mt-1 text-xs text-slate-500">Day 1 headcount objective</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Offers Planned</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-slate-900">
            {nPlanned}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Recommended total: {recommendedTotalOffers}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Expected Joining Count</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-teal-700">
            {expectedYield.toFixed(1)}{' '}
            <span className="text-sm font-normal text-slate-500">
              ({expectedPct.toFixed(1)}%)
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            P10–P90 range: {mc.p10}–{mc.p90} joiners
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">
            {gap < 0 ? 'Recruitment Shortfall' : 'Recruitment Surplus'}
          </div>
          <div
            className={`mt-1 font-mono-num text-2xl font-bold ${
              gap < 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {gap >= 0 ? `+${gap.toFixed(1)}` : gap.toFixed(1)}
          </div>
          <div className="mt-1 text-xs text-slate-600">
            {recommendedAdditional > 0
              ? `Recommended additional offers: +${recommendedAdditional}`
              : 'No buffer shortfall'}
          </div>
        </div>
      </div>

      {/* Governance Caution */}
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <strong>Budget & Policy Approval Requirement:</strong> Buffer offer recommendations (e.g., Target {targetWorkforce} at {expectedPct.toFixed(1)}% expected yield → ~{recommendedTotalOffers} total offers) are analytical projections. Additional offers must NOT be released without approved headcount budget, recruitment policy compliance, and HR leadership sign-off.
      </div>

      {mc.counts.length > 0 && (
        <HistogramChart
          title="Simulation-Based Day 1 Joining Uncertainty Range (1,000 Bernoulli Trials)"
          subtitle={`P10 Conservative: ${mc.p10} · Median (P50): ${mc.p50} · P90 Optimistic: ${mc.p90}`}
          series={[{ label: 'Simulated Trials', color: '#0F766E', values: mc.counts }]}
          minVal={Math.max(0, Math.min(...mc.counts) - 2)}
          maxVal={Math.max(...mc.counts, targetWorkforce) + 2}
          bins={16}
          referenceLine={{ value: targetWorkforce, label: `Target: ${targetWorkforce}` }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// SECTION 7: PRE-JOINING ENGAGEMENT PLANNER
// ---------------------------------------------------------------------------
export function EngagementPlannerSection({
  filtered,
  tracker,
  onSaveTracking,
}: {
  filtered: ScoredCandidate[];
  tracker: Record<string, EngagementTrackingEntry>;
  onSaveTracking: (cid: string, entry: EngagementTrackingEntry) => void;
}) {
  const [riskFilter, setRiskFilter] = useState<RiskBandShort[]>([
    'High Risk',
    'Moderate Risk',
    'Low Risk',
    'Unverified',
  ]);
  const [prioritizeHighMerit, setPrioritizeHighMerit] = useState(true);
  const [selectedCid, setSelectedCid] = useState(filtered[0]?.Candidate_ID ?? '');
  const [activity, setActivity] = useState(ENGAGEMENT_SCHEDULE_TEMPLATE[1].activity);
  const [status, setStatus] = useState<EngagementTrackingEntry['status']>('Scheduled');
  const [hrOwner, setHrOwner] = useState('Campus TA Lead');
  const [notes, setNotes] = useState('');
  const [savedBanner, setSavedBanner] = useState('');

  const toggleRisk = (r: RiskBandShort) => {
    setRiskFilter((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]
    );
  };

  const plannedList = useMemo(() => {
    const base = filtered.filter((c) => riskFilter.includes(c.Risk_Short));
    if (prioritizeHighMerit) {
      return [...base].sort((a, b) => {
        if (b.Composite_Merit_Score !== a.Composite_Merit_Score) {
          return b.Composite_Merit_Score - a.Composite_Merit_Score;
        }
        return a.Joining_Probability_Pct - b.Joining_Probability_Pct;
      });
    }
    return base;
  }, [filtered, riskFilter, prioritizeHighMerit]);

  const getIntervention = (c: ScoredCandidate) => {
    if (c.Risk_Short === 'High Risk') {
      return 'Immediate 1:1 HR Call + Hiring Manager Coffee Chat + CTC Clarification';
    }
    if (c.Risk_Short === 'Moderate Risk') {
      return 'Bi-weekly Buddy Check-in + Career Path Deck + Day 15 Townhall';
    }
    return 'Standard 30-Day Welcome Sequence + Documentation Checklist';
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCid) return;
    onSaveTracking(selectedCid, {
      assignedActivity: activity,
      status,
      hrOwner: hrOwner || 'Campus TA Lead',
      notes,
    });
    setSavedBanner(`Saved engagement update for ${selectedCid}.`);
    setTimeout(() => setSavedBanner(''), 3000);
  };

  const handleDownloadSchedule = () => {
    downloadCsvFile(
      'pre_joining_engagement_schedule.csv',
      [
        'Candidate_ID',
        'Specialization',
        'Composite_Merit_Score',
        'Joining_Probability_Pct',
        'Risk_Category',
        'Recommended_Intervention',
        'Assigned_Activity',
        'Status',
        'HR_Owner',
        'Notes',
      ],
      plannedList.map((c) => {
        const t = tracker[c.Candidate_ID];
        return [
          c.Candidate_ID,
          c.Specialization,
          c.Composite_Merit_Score,
          c.Joining_Probability_Pct,
          c.Risk_Short,
          getIntervention(c),
          t?.assignedActivity ?? 'Welcome Email & Digital Offer Pack',
          t?.status ?? 'Planned',
          t?.hrOwner ?? 'Campus TA Team',
          t?.notes ?? '',
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Pre-Joining Engagement Planner
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Automated 7-stage campus onboarding cadence with risk-prioritized interventions and live HR follow-up tracking.
          </p>
        </div>
        <button
          onClick={handleDownloadSchedule}
          className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          Download Engagement Schedule
        </button>
      </div>

      {/* Standard 7-Stage Template */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Standard Pre-Joining Engagement Cadence
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-4 font-medium">Timeline</th>
                <th className="py-2 pr-4 font-medium">HR Activity</th>
                <th className="py-2 font-medium">Objective</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ENGAGEMENT_SCHEDULE_TEMPLATE.map((item) => (
                <tr key={item.timeline}>
                  <td className="py-2 pr-4 font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                    {item.timeline}
                  </td>
                  <td className="py-2 pr-4 font-medium text-slate-800">{item.activity}</td>
                  <td className="py-2 text-slate-600">{item.objective}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Filters & Follow-up Form */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Assign & Track Follow-up
          </h3>

          <form onSubmit={handleSave} className="space-y-3 text-xs">
            <div>
              <label className="block font-medium text-slate-700">Candidate ID</label>
              <select
                value={selectedCid}
                onChange={(e) => setSelectedCid(e.target.value)}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono-num"
              >
                {plannedList.map((c) => (
                  <option key={c.Candidate_ID} value={c.Candidate_ID}>
                    {c.Candidate_ID} ({c.Risk_Short} · Merit {c.Composite_Merit_Score})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700">Engagement Activity</label>
              <select
                value={activity}
                onChange={(e) => setActivity(e.target.value)}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
              >
                {ENGAGEMENT_SCHEDULE_TEMPLATE.map((t) => (
                  <option key={t.activity} value={t.activity}>
                    {t.timeline}: {t.activity}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700">Tracking Status</label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as EngagementTrackingEntry['status'])
                }
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
              >
                <option value="Planned">Planned</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Completed">Completed</option>
                <option value="Escalated">Escalated</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700">HR Owner</label>
              <input
                type="text"
                value={hrOwner}
                onChange={(e) => setHrOwner(e.target.value)}
                className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700">Follow-up Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Confirmed joining date & relocation"
                className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-md bg-slate-900 py-2 font-semibold text-white hover:bg-slate-800"
            >
              Save Engagement Update
            </button>

            {savedBanner && (
              <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
                <Check className="h-3.5 w-3.5" /> {savedBanner}
              </div>
            )}
          </form>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600">Risk Filter:</span>
              {(['High Risk', 'Moderate Risk', 'Low Risk'] as RiskBandShort[]).map(
                (r) => (
                  <button
                    key={r}
                    onClick={() => toggleRisk(r)}
                    className={`rounded-md border px-2.5 py-1 font-medium transition-colors ${
                      riskFilter.includes(r)
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-600'
                    }`}
                  >
                    {r}
                  </button>
                )
              )}
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={prioritizeHighMerit}
                onChange={(e) => setPrioritizeHighMerit(e.target.checked)}
                className="accent-teal-700"
              />
              Prioritize High-Merit Talent
            </label>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Candidate</th>
                    <th className="px-3 py-2 text-right font-semibold">Merit</th>
                    <th className="px-3 py-2 text-right font-semibold">Join Prob</th>
                    <th className="px-3 py-2 font-semibold">Risk</th>
                    <th className="px-3 py-2 font-semibold">Recommended Intervention</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {plannedList.map((c) => {
                    const t = tracker[c.Candidate_ID];
                    return (
                      <tr
                        key={c.Candidate_ID}
                        onClick={() => setSelectedCid(c.Candidate_ID)}
                        className="cursor-pointer hover:bg-slate-50"
                      >
                        <td className="px-3 py-2 font-mono-num font-medium text-slate-900">
                          {c.Candidate_ID}
                          <div className="font-sans text-[11px] font-normal text-slate-500">
                            {c.Specialization}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-mono-num">
                          {c.Composite_Merit_Score.toFixed(1)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono-num font-semibold">
                          {c.Joining_Probability_Pct.toFixed(1)}%
                        </td>
                        <td className="px-3 py-2">
                          <StatusText status={c.Risk_Short} />
                        </td>
                        <td className="px-3 py-2 text-slate-700">
                          {getIntervention(c)}
                          {t?.assignedActivity && (
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              Assigned: {t.assignedActivity} ({t.hrOwner})
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <StatusText status={t?.status ?? 'Planned'} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
