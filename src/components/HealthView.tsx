import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  classifyBloodPressure,
  classifyBmi,
  classifyRestingHr,
  formatShortDate,
  getOffsetDateIso,
  getTodayIso,
  PAIN_LABELS,
  RECOVERY_LABELS,
  SCHEMA_LIMITS,
  type HealthLog,
  type HealthLogInput,
  type UserProfile,
} from '../types';

interface HealthViewProps {
  profile: UserProfile;
  healthLogs: HealthLog[];
  loading: boolean;
  onCreateHealthLog: (input: HealthLogInput) => Promise<void>;
  onUpdateHealthLog: (logId: string, input: HealthLogInput) => Promise<void>;
  onDeleteRequest: (type: 'health', id: string, label: string) => void;
}

type ChartRange = 14 | 30 | 90;

export const HealthView: React.FC<HealthViewProps> = ({
  profile,
  healthLogs,
  loading,
  onCreateHealthLog,
  onUpdateHealthLog,
  onDeleteRequest,
}) => {
  const isDark = profile.themeMode === 'dark';
  const [rangeDays, setRangeDays] = useState<ChartRange>(30);
  const [formOpen, setFormOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<HealthLog | null>(null);

  const [date, setDate] = useState(getTodayIso());
  const [weightKg, setWeightKg] = useState('');
  const [restingHrBpm, setRestingHrBpm] = useState('');
  const [systolicBp, setSystolicBp] = useState('');
  const [diastolicBp, setDiastolicBp] = useState('');
  const [hydrationLiters, setHydrationLiters] = useState('');
  const [spo2Pct, setSpo2Pct] = useState('');
  const [bodyTempC, setBodyTempC] = useState('');
  const [painLevel, setPainLevel] = useState('');
  const [recoveryScore, setRecoveryScore] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const latest = useMemo(() => {
    const findLatest = <K extends keyof HealthLog>(key: K) =>
      healthLogs.find((l) => l[key] !== undefined);
    return {
      weight: findLatest('weightKg'),
      rhr: findLatest('restingHrBpm'),
      bp: healthLogs.find((l) => l.systolicBp !== undefined && l.diastolicBp !== undefined),
      hydration: findLatest('hydrationLiters'),
      spo2: findLatest('spo2Pct'),
      recovery: findLatest('recoveryScore'),
    };
  }, [healthLogs]);

  const bpStatus = classifyBloodPressure(latest.bp?.systolicBp, latest.bp?.diastolicBp);
  const rhrStatus = classifyRestingHr(latest.rhr?.restingHrBpm);
  const bmiStatus = classifyBmi(latest.weight?.weightKg, profile.heightCm);

  const chartData = useMemo(() => {
    const startIso = getOffsetDateIso(rangeDays - 1);
    return healthLogs
      .filter((l) => l.date >= startIso)
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((l) => ({
        date: l.date,
        label: formatShortDate(l.date),
        weightKg: l.weightKg ?? null,
        restingHrBpm: l.restingHrBpm ?? null,
        systolicBp: l.systolicBp ?? null,
        diastolicBp: l.diastolicBp ?? null,
        recoveryScore: l.recoveryScore ?? null,
      }));
  }, [healthLogs, rangeDays]);

  const hasWeightOrHr = chartData.some((d) => d.weightKg !== null || d.restingHrBpm !== null);
  const hasBp = chartData.some((d) => d.systolicBp !== null || d.diastolicBp !== null);

  const openNew = () => {
    setEditingLog(null);
    setDate(getTodayIso());
    setWeightKg('');
    setRestingHrBpm('');
    setSystolicBp('');
    setDiastolicBp('');
    setHydrationLiters('');
    setSpo2Pct('');
    setBodyTempC('');
    setPainLevel('');
    setRecoveryScore('');
    setNote('');
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (entry: HealthLog) => {
    setEditingLog(entry);
    setDate(entry.date);
    setWeightKg(entry.weightKg !== undefined ? String(entry.weightKg) : '');
    setRestingHrBpm(entry.restingHrBpm !== undefined ? String(entry.restingHrBpm) : '');
    setSystolicBp(entry.systolicBp !== undefined ? String(entry.systolicBp) : '');
    setDiastolicBp(entry.diastolicBp !== undefined ? String(entry.diastolicBp) : '');
    setHydrationLiters(entry.hydrationLiters !== undefined ? String(entry.hydrationLiters) : '');
    setSpo2Pct(entry.spo2Pct !== undefined ? String(entry.spo2Pct) : '');
    setBodyTempC(entry.bodyTempC !== undefined ? String(entry.bodyTempC) : '');
    setPainLevel(entry.painLevel !== undefined ? String(entry.painLevel) : '');
    setRecoveryScore(entry.recoveryScore !== undefined ? String(entry.recoveryScore) : '');
    setNote(entry.note);
    setError(null);
    setFormOpen(true);
  };

  const parseOpt = (val: string): number | undefined => {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : undefined;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: HealthLogInput = {
      date,
      weightKg: parseOpt(weightKg),
      restingHrBpm: parseOpt(restingHrBpm),
      systolicBp: parseOpt(systolicBp),
      diastolicBp: parseOpt(diastolicBp),
      hydrationLiters: parseOpt(hydrationLiters),
      spo2Pct: parseOpt(spo2Pct),
      bodyTempC: parseOpt(bodyTempC),
      painLevel: parseOpt(painLevel),
      recoveryScore: parseOpt(recoveryScore),
      note: note.trim(),
    };
    const hasAnyMetric =
      payload.weightKg !== undefined ||
      payload.restingHrBpm !== undefined ||
      payload.systolicBp !== undefined ||
      payload.diastolicBp !== undefined ||
      payload.hydrationLiters !== undefined ||
      payload.spo2Pct !== undefined ||
      payload.bodyTempC !== undefined ||
      payload.painLevel !== undefined ||
      payload.recoveryScore !== undefined ||
      payload.note.length > 0;

    if (!hasAnyMetric) {
      setError('Enter at least one measurement or note before saving.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (editingLog) await onUpdateHealthLog(editingLog.id, payload);
      else await onCreateHealthLog(payload);
      setFormOpen(false);
      setEditingLog(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save measurement.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-64 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Health Conditions &amp; Measurements
          </h2>
          <p className="text-xs text-[#667085] dark:text-[#94A3B8] mt-0.5">
            Track vitals, body weight, hydration, soreness, and recovery over time. Informational tracking only, not medical advice.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-xl cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Log Measurement</span>
        </button>
      </div>

      {/* Snapshot cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Blood pressure</div>
          <div className="mt-2 font-mono tabular-nums text-xl sm:text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
            {latest.bp ? `${latest.bp.systolicBp}/${latest.bp.diastolicBp}` : '—'}
          </div>
          <div className={`mt-1 text-xs font-medium ${bpStatus.tone}`}>
            {bpStatus.label}
            {latest.bp ? ` · ${formatShortDate(latest.bp.date)}` : ''}
          </div>
        </div>

        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Resting heart rate</div>
          <div className="mt-2 font-mono tabular-nums text-xl sm:text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
            {latest.rhr?.restingHrBpm !== undefined ? `${latest.rhr.restingHrBpm} bpm` : '—'}
          </div>
          <div className={`mt-1 text-xs font-medium ${rhrStatus.tone}`}>
            {rhrStatus.label}
          </div>
        </div>

        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Weight &amp; BMI</div>
          <div className="mt-2 font-mono tabular-nums text-xl sm:text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
            {latest.weight?.weightKg !== undefined ? `${latest.weight.weightKg} kg` : '—'}
          </div>
          <div className={`mt-1 text-xs font-medium ${bmiStatus.tone}`}>
            {bmiStatus.bmi !== null ? `BMI ${bmiStatus.bmi} · ${bmiStatus.label}` : bmiStatus.label}
          </div>
        </div>

        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Recovery &amp; hydration</div>
          <div className="mt-2 font-mono tabular-nums text-xl sm:text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
            {latest.recovery?.recoveryScore !== undefined ? `${latest.recovery.recoveryScore}/5` : '—'}
          </div>
          <div className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
            {latest.hydration?.hydrationLiters !== undefined
              ? `Water ${latest.hydration.hydrationLiters} L`
              : latest.spo2?.spo2Pct !== undefined
                ? `SpO2 ${latest.spo2.spo2Pct}%`
                : 'Log water or SpO2'}
          </div>
        </div>
      </section>

      {/* Form */}
      {formOpen && (
        <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
              {editingLog ? 'Edit Health Measurement' : 'Record Health Condition'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close form"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#667085] rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="hl-date" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Date
                </label>
                <input
                  id="hl-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 min-h-[42px] text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="hl-weight" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Weight (kg)
                </label>
                <input
                  id="hl-weight"
                  type="number"
                  step="0.1"
                  min={SCHEMA_LIMITS.weightKgMin}
                  max={SCHEMA_LIMITS.weightKgMax}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="72.4"
                  className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="hl-rhr" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Resting heart rate (bpm)
                </label>
                <input
                  id="hl-rhr"
                  type="number"
                  min={SCHEMA_LIMITS.restingHrMin}
                  max={SCHEMA_LIMITS.restingHrMax}
                  value={restingHrBpm}
                  onChange={(e) => setRestingHrBpm(e.target.value)}
                  placeholder="62"
                  className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="hl-sys" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Systolic / Diastolic BP (mmHg)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    id="hl-sys"
                    type="number"
                    min={SCHEMA_LIMITS.systolicMin}
                    max={SCHEMA_LIMITS.systolicMax}
                    value={systolicBp}
                    onChange={(e) => setSystolicBp(e.target.value)}
                    placeholder="118"
                    className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                  />
                  <input
                    aria-label="Diastolic blood pressure"
                    type="number"
                    min={SCHEMA_LIMITS.diastolicMin}
                    max={SCHEMA_LIMITS.diastolicMax}
                    value={diastolicBp}
                    onChange={(e) => setDiastolicBp(e.target.value)}
                    placeholder="76"
                    className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="hl-hydro" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Hydration (liters)
                </label>
                <input
                  id="hl-hydro"
                  type="number"
                  step="0.1"
                  min={0}
                  max={SCHEMA_LIMITS.hydrationMaxL}
                  value={hydrationLiters}
                  onChange={(e) => setHydrationLiters(e.target.value)}
                  placeholder="2.2"
                  className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="hl-spo2" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Oxygen SpO2 (%) / Temp (°C)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    id="hl-spo2"
                    type="number"
                    min={SCHEMA_LIMITS.spo2Min}
                    max={SCHEMA_LIMITS.spo2Max}
                    value={spo2Pct}
                    onChange={(e) => setSpo2Pct(e.target.value)}
                    placeholder="98"
                    className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                  />
                  <input
                    aria-label="Body temperature in Celsius"
                    type="number"
                    step="0.1"
                    min={SCHEMA_LIMITS.bodyTempMinC}
                    max={SCHEMA_LIMITS.bodyTempMaxC}
                    value={bodyTempC}
                    onChange={(e) => setBodyTempC(e.target.value)}
                    placeholder="36.6"
                    className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="hl-recovery" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Recovery feel (1–5)
                </label>
                <select
                  id="hl-recovery"
                  value={recoveryScore}
                  onChange={(e) => setRecoveryScore(e.target.value)}
                  className="w-full px-3 py-2 min-h-[42px] text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                >
                  <option value="">Not set</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} — {RECOVERY_LABELS[n]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="hl-pain" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Soreness / pain (1–5)
                </label>
                <select
                  id="hl-pain"
                  value={painLevel}
                  onChange={(e) => setPainLevel(e.target.value)}
                  className="w-full px-3 py-2 min-h-[42px] text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                >
                  <option value="">Not set</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} — {PAIN_LABELS[n]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="hl-note" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Notes or symptoms (optional)
              </label>
              <textarea
                id="hl-note"
                rows={2}
                maxLength={SCHEMA_LIMITS.healthNoteMaxLength}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Legs slightly tight after yesterday's run, drank extra water."
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
              />
            </div>
            {error && <p className="text-sm text-[#B91C1C] dark:text-[#FCA5A5]">{error}</p>}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 min-h-[42px] text-sm font-medium text-[#475467] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 min-h-[42px] text-sm font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {saving ? 'Saving...' : editingLog ? 'Update Measurement' : 'Save Measurement'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Charts */}
      <div className="flex items-center justify-between">
        <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
          Vitals Over Time
        </h3>
        <div className="inline-flex items-center gap-1 p-1 bg-[#EAECF0] dark:bg-[#161B22] rounded-xl">
          {([14, 30, 90] as ChartRange[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setRangeDays(d)}
              className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg cursor-pointer tabular-nums ${
                rangeDays === d
                  ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-[#F1F5F9] shadow-xs'
                  : 'text-[#475467] dark:text-[#94A3B8]'
              }`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6">
          <h4 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9] mb-4">
            Weight &amp; Resting Heart Rate
          </h4>
          {!hasWeightOrHr ? (
            <div className="h-56 flex items-center justify-center text-sm text-[#667085] dark:text-[#94A3B8]">
              Log weight or resting heart rate to view trends.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#273142' : '#EAECF0'} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#667085' }} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#667085' }} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#667085' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: isDark ? '#161B22' : '#FFFFFF', borderColor: isDark ? '#30363D' : '#E4E7EC', borderRadius: '8px', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line yAxisId="left" type="monotone" dataKey="weightKg" name="Weight (kg)" stroke="#1E5245" strokeWidth={2} connectNulls />
                  <Line yAxisId="right" type="monotone" dataKey="restingHrBpm" name="Resting HR (bpm)" stroke="#3B5B7E" strokeWidth={2} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6">
          <h4 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9] mb-4">
            Blood Pressure (mmHg)
          </h4>
          {!hasBp ? (
            <div className="h-56 flex items-center justify-center text-sm text-[#667085] dark:text-[#94A3B8]">
              Log blood pressure readings to view trends.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#273142' : '#EAECF0'} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#667085' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: isDark ? '#94A3B8' : '#667085' }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: isDark ? '#161B22' : '#FFFFFF', borderColor: isDark ? '#30363D' : '#E4E7EC', borderRadius: '8px', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="systolicBp" name="Systolic" stroke="#B45309" strokeWidth={2} connectNulls />
                  <Line type="monotone" dataKey="diastolicBp" name="Diastolic" stroke="#3B5B7E" strokeWidth={2} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* History */}
      <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4E7EC] dark:border-[#273142] flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Measurement History
          </h3>
          <span className="text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
            {healthLogs.length} entries
          </span>
        </div>
        {healthLogs.length === 0 ? (
          <div className="p-6 text-sm text-[#667085] dark:text-[#94A3B8]">
            No health measurements logged yet. Record your first check-in above to track your baseline.
          </div>
        ) : (
          <ul className="divide-y divide-[#EAECF0] dark:divide-[#273142]">
            {healthLogs.map((l) => {
              const parts: string[] = [];
              if (l.weightKg !== undefined) parts.push(`${l.weightKg} kg`);
              if (l.restingHrBpm !== undefined) parts.push(`HR ${l.restingHrBpm} bpm`);
              if (l.systolicBp !== undefined && l.diastolicBp !== undefined) parts.push(`BP ${l.systolicBp}/${l.diastolicBp}`);
              if (l.hydrationLiters !== undefined) parts.push(`${l.hydrationLiters} L water`);
              if (l.spo2Pct !== undefined) parts.push(`SpO2 ${l.spo2Pct}%`);
              if (l.bodyTempC !== undefined) parts.push(`${l.bodyTempC}°C`);
              if (l.recoveryScore !== undefined) parts.push(`Recovery ${l.recoveryScore}/5`);
              if (l.painLevel !== undefined) parts.push(`Soreness ${l.painLevel}/5`);
              return (
                <li key={l.id} className="px-5 py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-mono tabular-nums text-[#667085] dark:text-[#94A3B8]">
                      {formatShortDate(l.date)}
                    </div>
                    <div className="mt-0.5 text-sm font-medium text-[#111827] dark:text-[#F1F5F9] tabular-nums">
                      {parts.length > 0 ? parts.join(' · ') : 'Health note'}
                    </div>
                    {l.note && (
                      <p className="mt-0.5 text-xs text-[#475467] dark:text-[#CBD5E1]">{l.note}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(l)}
                      aria-label="Edit measurement"
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#667085] hover:text-[#111827] dark:hover:text-[#F1F5F9] rounded-lg cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRequest('health', l.id, `Health log on ${formatShortDate(l.date)}`)}
                      aria-label="Delete measurement"
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#667085] hover:text-[#B91C1C] rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
