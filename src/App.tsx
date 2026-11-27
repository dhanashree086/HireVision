/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  CalendarCheck,
  ClipboardCheck,
  Database,
  Download,
  FileCode2,
  FileText,
  Menu,
  Scale,
  Sliders,
  TrendingUp,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  EngagementTrackingEntry,
  HumanAuditSignoff,
  MeritCategory,
  NavSectionId,
} from './types/hr';
import {
  computeMeritScores,
  downloadCsvFile,
  generateSyntheticDataset,
  MANDATORY_COLUMNS,
  parseCsvToRawRows,
  recordsToRawRows,
  SPECIALIZATIONS,
  trainAndEvaluateModels,
  validateAndVerifyData,
} from './utils/hrEngine';
import { DataQualitySection, OverviewSection } from './components/OverviewAndData';
import { MeritRankingSection, PredictionSection } from './components/MeritAndPrediction';
import {
  EngagementPlannerSection,
  SimulatorSection,
  YieldForecastSection,
} from './components/SimulatorYieldEngagement';
import {
  FairnessSection,
  FinalSummarySection,
  VerificationAuditSection,
} from './components/GovernanceAndSummary';
import { StreamlitExportModal } from './components/StreamlitExportModal';

const NAV_ITEMS: Array<{
  id: NavSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: '1. Project Overview', icon: BarChart3 },
  { id: 'data-quality', label: '2. Data Upload & Quality', icon: Database },
  { id: 'merit-ranking', label: '3. Merit Ranking', icon: Award },
  { id: 'prediction', label: '4. Joining Prediction', icon: TrendingUp },
  { id: 'simulator', label: '5. What-If Simulator', icon: Sliders },
  { id: 'yield-forecast', label: '6. Joining Yield Forecast', icon: Users },
  { id: 'engagement', label: '7. Engagement Planner', icon: CalendarCheck },
  { id: 'fairness', label: '8. Fairness & Responsible AI', icon: Scale },
  { id: 'audit-trail', label: '9. Verification & Audit', icon: ClipboardCheck },
  { id: 'summary', label: '10. Final HR Summary', icon: FileText },
];

const ALL_MERIT_CATS: MeritCategory[] = [
  'Top Talent',
  'Strong Candidate',
  'Potential Candidate',
  'Needs Improvement',
];

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSectionId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Data Input State
  const [dataMode, setDataMode] = useState<'synthetic' | 'custom'>('synthetic');
  const [seed, setSeed] = useState(42);
  const [customCsv, setCustomCsv] = useState<{
    fileName: string;
    headers: string[];
    rows: Record<string, string>[];
  } | null>(null);

  // Merit Weights (strictly summing to 100%)
  const [wApt, setWApt] = useState(30);
  const [wCase, setWCase] = useState(30);
  const wInt = 100 - wApt - wCase;

  // Global Candidate Filters
  const [selectedSpecs, setSelectedSpecs] = useState<string[]>([...SPECIALIZATIONS]);
  const [selectedMeritCats, setSelectedMeritCats] = useState<MeritCategory[]>([
    ...ALL_MERIT_CATS,
  ]);
  const [cohortFilter, setCohortFilter] = useState<'all' | 'current' | 'historical'>('all');

  // Engagement & Governance Persistence
  const [engagementTracker, setEngagementTracker] = useState<
    Record<string, EngagementTrackingEntry>
  >({});
  const [auditSignoff, setAuditSignoff] = useState<HumanAuditSignoff>({
    status: 'Pending Human Approval',
    decisionLabel: 'Pending',
    reviewer: '',
    justification: '',
    timestamp: '',
  });

  // Synthetic dataset baseline
  const syntheticRecords = useMemo(
    () => generateSyntheticDataset(150, seed),
    [seed]
  );

  // Step 1-3 Data Quality & Verification
  const dqReport = useMemo(() => {
    if (dataMode === 'custom' && customCsv) {
      return validateAndVerifyData(customCsv.headers, customCsv.rows);
    }
    const raw = recordsToRawRows(syntheticRecords);
    return validateAndVerifyData(raw.headers, raw.rows);
  }, [dataMode, customCsv, syntheticRecords]);

  // Step 4 Merit Ranking & ML Predictions
  const rankedRecords = useMemo(
    () => computeMeritScores(dqReport.cleanRecords, wApt, wCase, wInt),
    [dqReport.cleanRecords, wApt, wCase, wInt]
  );

  const modelBundle = useMemo(
    () => trainAndEvaluateModels(rankedRecords),
    [rankedRecords]
  );

  const availableSpecs = useMemo(() => {
    const set = new Set<string>(modelBundle.predictions.map((c) => c.Specialization));
    return Array.from(set).sort();
  }, [modelBundle.predictions]);

  const filteredCandidates = useMemo(() => {
    return modelBundle.predictions.filter((c) => {
      if (availableSpecs.length > 0 && !selectedSpecs.includes(c.Specialization)) {
        return false;
      }
      if (!selectedMeritCats.includes(c.Merit_Category)) {
        return false;
      }
      if (cohortFilter === 'current' && c.Joined_Flag !== null) return false;
      if (cohortFilter === 'historical' && c.Joined_Flag === null) return false;
      return true;
    });
  }, [modelBundle.predictions, availableSpecs, selectedSpecs, selectedMeritCats, cohortFilter]);

  const handleUploadCsv = (csvText: string, fileName: string) => {
    const parsed = parseCsvToRawRows(csvText);
    setCustomCsv({ fileName, headers: parsed.headers, rows: parsed.rows });
    setDataMode('custom');
    const specsInFile = Array.from(
      new Set(parsed.rows.map((r) => (r['Specialization'] || '').trim()).filter(Boolean))
    );
    if (specsInFile.length > 0) setSelectedSpecs(specsInFile);
  };

  const handleDownloadSampleCsv = () => {
    downloadCsvFile(
      'campus_recruitment_sample_150.csv',
      [...MANDATORY_COLUMNS],
      syntheticRecords.map((r) => [
        r.Candidate_ID,
        r.Specialization,
        r.Aptitude_Score,
        r.Case_Study_Score,
        r.Interview_Score,
        r.Competing_Offers_Flag,
        r.Engagement_Touchpoints,
        r.Offered_CTC_INR,
        r.Expected_CTC_INR,
        r.Joined_Flag === null ? '' : r.Joined_Flag,
      ])
    );
  };

  const handleAptChange = (val: number) => {
    const clampedApt = Math.max(10, Math.min(70, val));
    const maxCase = Math.max(10, 100 - clampedApt - 10);
    setWApt(clampedApt);
    if (wCase > maxCase) setWCase(maxCase);
  };

  const handleCaseChange = (val: number) => {
    const maxCase = Math.max(10, 100 - wApt - 10);
    setWCase(Math.max(10, Math.min(maxCase, val)));
  };

  const toggleSpecFilter = (spec: string) => {
    setSelectedSpecs((prev) =>
      prev.includes(spec) ? prev.filter((s) => s !== spec) : [...prev, spec]
    );
  };

  const toggleMeritFilter = (cat: MeritCategory) => {
    setSelectedMeritCats((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const activeNavLabel =
    NAV_ITEMS.find((n) => n.id === activeSection)?.label ?? 'Project Overview';

  const sidebarContent = (
    <div className="flex h-full flex-col overflow-y-auto px-3.5 py-4">
      <div className="mb-3 px-2 text-[11px] font-semibold text-slate-500">
        Decision Modules
      </div>
      <nav className="space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveSection(item.id);
                setMobileNavOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="my-4 border-t border-slate-200" />

      {/* Data Source Controls */}
      <div className="space-y-2.5 px-1">
        <div className="text-[11px] font-semibold text-slate-500">
          Data Input Mode
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-1">
          <button
            onClick={() => {
              setDataMode('synthetic');
              setSelectedSpecs([...SPECIALIZATIONS]);
            }}
            className={`rounded py-1.5 text-[11px] font-semibold transition-colors ${
              dataMode === 'synthetic'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            Synthetic
          </button>
          <button
            onClick={() => setDataMode('custom')}
            className={`rounded py-1.5 text-[11px] font-semibold transition-colors ${
              dataMode === 'custom'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            Custom CSV
          </button>
        </div>

        {dataMode === 'synthetic' ? (
          <div className="space-y-2">
            <label className="flex items-center justify-between text-xs text-slate-700">
              <span>Cohort Seed</span>
              <input
                type="number"
                min={1}
                max={9999}
                value={seed}
                onChange={(e) => setSeed(Math.max(1, Number(e.target.value) || 42))}
                className="w-16 rounded border border-slate-300 bg-white px-2 py-0.5 font-mono-num text-xs"
              />
            </label>
            <button
              onClick={handleDownloadSampleCsv}
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Sample CSV (150 rows)
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <label className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-slate-300 bg-slate-50 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5" />
              <span>{customCsv ? customCsv.fileName : 'Upload Candidate CSV'}</span>
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      handleUploadCsv(reader.result, file.name);
                    }
                  };
                  reader.readAsText(file);
                }}
              />
            </label>
            {!customCsv && (
              <p className="text-[11px] text-slate-500">
                Upload a CSV with mandatory HR-16 columns or switch back to Synthetic.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="my-4 border-t border-slate-200" />

      {/* Merit Weights */}
      <div className="space-y-2.5 px-1">
        <div className="text-[11px] font-semibold text-slate-500">
          Merit Weight Configuration (100%)
        </div>

        <div>
          <div className="flex justify-between text-xs text-slate-700">
            <span>Aptitude</span>
            <span className="font-mono-num font-semibold">{wApt}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={70}
            step={5}
            value={wApt}
            onChange={(e) => handleAptChange(Number(e.target.value))}
            className="w-full accent-teal-700"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs text-slate-700">
            <span>Case Study</span>
            <span className="font-mono-num font-semibold">{wCase}%</span>
          </div>
          <input
            type="range"
            min={10}
            max={Math.max(10, 100 - wApt - 10)}
            step={5}
            value={wCase}
            onChange={(e) => handleCaseChange(Number(e.target.value))}
            className="w-full accent-teal-700"
          />
        </div>

        <div className="flex items-center justify-between rounded bg-slate-100 px-2.5 py-1.5 text-xs">
          <span className="text-slate-700">Interview (Auto)</span>
          <span className="font-mono-num font-bold text-slate-900">{wInt}%</span>
        </div>
      </div>

      <div className="my-4 border-t border-slate-200" />

      {/* Global Filters */}
      <div className="space-y-3 px-1">
        <div className="text-[11px] font-semibold text-slate-500">
          Global Cohort Filters
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600">
            Cohort Scope
          </label>
          <select
            value={cohortFilter}
            onChange={(e) =>
              setCohortFilter(e.target.value as 'all' | 'current' | 'historical')
            }
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
          >
            <option value="all">All Valid Candidates</option>
            <option value="current">Current Offers (Blank Joined)</option>
            <option value="historical">Historical Labelled Only</option>
          </select>
        </div>

        <div>
          <div className="mb-1 text-[11px] font-medium text-slate-600">
            Specializations
          </div>
          <div className="space-y-1">
            {availableSpecs.map((spec) => (
              <label
                key={spec}
                className="flex cursor-pointer items-center gap-2 text-xs text-slate-700"
              >
                <input
                  type="checkbox"
                  checked={selectedSpecs.includes(spec)}
                  onChange={() => toggleSpecFilter(spec)}
                  className="accent-teal-700"
                />
                <span>{spec}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1 text-[11px] font-medium text-slate-600">
            Merit Categories
          </div>
          <div className="space-y-1">
            {ALL_MERIT_CATS.map((cat) => (
              <label
                key={cat}
                className="flex cursor-pointer items-center gap-2 text-xs text-slate-700"
              >
                <input
                  type="checkbox"
                  checked={selectedMeritCats.includes(cat)}
                  onChange={() => toggleMeritFilter(cat)}
                  className="accent-teal-700"
                />
                <span>{cat}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: Single-row header with publisher attribution */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-6 border-b border-slate-200 bg-white px-4 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            aria-label="Toggle workspace navigation"
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden shrink-0"
          >
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <div className="flex min-w-0 items-baseline gap-2.5">
            <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              HIREVISION
            </span>
            <span className="hidden sm:inline truncate text-xs font-medium text-slate-600">
              <span aria-hidden="true" className="mr-2 text-slate-300">·</span>
              Published by Dhanashree Prajapati &amp; Srishti Maurya
            </span>
          </div>
        </div>

        <nav className="hidden xl:flex items-center gap-5 text-xs font-medium text-slate-600 shrink-0">
          <button
            onClick={() => setActiveSection('overview')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Dashboard
          </button>
          <button
            onClick={() => setActiveSection('merit-ranking')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Merit Ranking
          </button>
          <button
            onClick={() => setActiveSection('prediction')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Yield Predictor
          </button>
          <button
            onClick={() => setActiveSection('audit-trail')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Evidence Audit
          </button>
          <button
            onClick={() => setActiveSection('summary')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            HR Summary
          </button>
        </nav>

        <div className="shrink-0">
          <button
            onClick={() => setExportModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Streamlit app.py
          </button>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px]">
        {/* Desktop Sidebar */}
        <aside className="hidden w-[272px] shrink-0 border-r border-slate-200 bg-white lg:block">
          <div className="sticky top-14 h-[calc(100vh-3.5rem)]">{sidebarContent}</div>
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="w-[272px] border-r border-slate-200 bg-white shadow-xl">
              {sidebarContent}
            </div>
            <div
              className="flex-1 bg-slate-900/40"
              onClick={() => setMobileNavOpen(false)}
            />
          </div>
        )}

        {/* Main Viewport */}
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 text-xs text-slate-500">
            <div>
              Campus Recruitment Analytics ·{' '}
              <span className="font-semibold text-slate-800">{activeNavLabel}</span>
              <span className="sm:hidden block mt-0.5 text-slate-600">
                Published by Dhanashree Prajapati &amp; Srishti Maurya
              </span>
            </div>
            <div className="font-mono-num">
              {filteredCandidates.length} / {dqReport.validRows} verified candidates shown
            </div>
          </div>

          {activeSection === 'overview' && (
            <OverviewSection
              filtered={filteredCandidates}
              dqReport={dqReport}
              modelBundle={modelBundle}
              weights={{ apt: wApt, cs: wCase, intv: wInt }}
            />
          )}

          {activeSection === 'data-quality' && (
            <DataQualitySection
              dqReport={dqReport}
              dataMode={dataMode}
              onSwitchMode={(m) => setDataMode(m)}
              onUploadCsv={handleUploadCsv}
              onDownloadSample={handleDownloadSampleCsv}
              rawPreviewRecords={dqReport.cleanRecords}
            />
          )}

          {activeSection === 'merit-ranking' && (
            <MeritRankingSection
              filtered={filteredCandidates}
              weights={{ apt: wApt, cs: wCase, intv: wInt }}
            />
          )}

          {activeSection === 'prediction' && (
            <PredictionSection
              filtered={filteredCandidates}
              allCandidates={modelBundle.predictions}
              modelBundle={modelBundle}
            />
          )}

          {activeSection === 'simulator' && (
            <SimulatorSection
              allCandidates={modelBundle.predictions}
              modelBundle={modelBundle}
            />
          )}

          {activeSection === 'yield-forecast' && (
            <YieldForecastSection
              filtered={filteredCandidates}
              allCandidates={modelBundle.predictions}
              modelBundle={modelBundle}
            />
          )}

          {activeSection === 'engagement' && (
            <EngagementPlannerSection
              filtered={filteredCandidates}
              tracker={engagementTracker}
              onSaveTracking={(cid, entry) =>
                setEngagementTracker((prev) => ({ ...prev, [cid]: entry }))
              }
            />
          )}

          {activeSection === 'fairness' && (
            <FairnessSection allCandidates={modelBundle.predictions} />
          )}

          {activeSection === 'audit-trail' && (
            <VerificationAuditSection
              allCandidates={modelBundle.predictions}
              dqReport={dqReport}
              modelBundle={modelBundle}
              weights={{ apt: wApt, cs: wCase, intv: wInt }}
              signoff={auditSignoff}
              onSaveSignoff={(next) => setAuditSignoff(next)}
            />
          )}

          {activeSection === 'summary' && (
            <FinalSummarySection
              allCandidates={modelBundle.predictions}
              dqReport={dqReport}
              modelBundle={modelBundle}
              weights={{ apt: wApt, cs: wCase, intv: wInt }}
              signoff={auditSignoff}
            />
          )}
        </main>
      </div>

      <StreamlitExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
      />
    </div>
  );
}
