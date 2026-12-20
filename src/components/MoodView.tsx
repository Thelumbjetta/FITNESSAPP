import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  ALLOWED_MOOD_FACTORS,
  ENERGY_LABELS,
  formatFullDate,
  getMoodToneClasses,
  getOffsetDateIso,
  getStressToneClasses,
  MOOD_FACTOR_LABELS,
  MOOD_LABELS,
  STRESS_LABELS,
  TIME_OF_DAY_LABELS,
  type MoodEntry,
  type MoodFactor,
} from '../types';
import { BreathingWidget } from './BreathingWidget';

interface MoodViewProps {
  moods: MoodEntry[];
  loading: boolean;
  onOpenNewMood: () => void;
  onEditMood: (entry: MoodEntry) => void;
  onDeleteRequest: (type: 'mood', id: string, label: string) => void;
}

const CALM_BANNER = '/src/assets/images/mind_calm_banner_1797695657197.jpg';

export const MoodView: React.FC<MoodViewProps> = ({
  moods,
  loading,
  onOpenNewMood,
  onEditMood,
  onDeleteRequest,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [factorFilter, setFactorFilter] = useState<'all' | MoodFactor>('all');
  const [imgFailed, setImgFailed] = useState(false);

  const sevenDaysAgo = getOffsetDateIso(6);

  const summary = useMemo(() => {
    const recent = moods.filter((m) => m.date >= sevenDaysAgo);
    if (recent.length === 0) return null;
    const avgMood = recent.reduce((s, m) => s + m.moodScore, 0) / recent.length;
    const avgEnergy = recent.reduce((s, m) => s + m.energyScore, 0) / recent.length;
    const avgStress = recent.reduce((s, m) => s + m.stressScore, 0) / recent.length;
    const avgSleep = recent.reduce((s, m) => s + m.sleepHours, 0) / recent.length;
    const totalMindfulness = recent.reduce((s, m) => s + m.mindfulnessMin, 0);
    return {
      count: recent.length,
      avgMood,
      avgEnergy,
      avgStress,
      avgSleep,
      totalMindfulness,
    };
  }, [moods, sevenDaysAgo]);

  const filteredMoods = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return moods.filter((m) => {
      if (factorFilter !== 'all' && !m.factors.includes(factorFilter)) return false;
      if (!q) return true;
      return (
        m.note.toLowerCase().includes(q) ||
        m.date.includes(q) ||
        TIME_OF_DAY_LABELS[m.timeOfDay].toLowerCase().includes(q) ||
        m.factors.some((f) => MOOD_FACTOR_LABELS[f].toLowerCase().includes(q))
      );
    });
  }, [moods, searchTerm, factorFilter]);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-44 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl" />
        <div className="h-64 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="relative h-44 sm:h-48 rounded-2xl overflow-hidden border border-[#E4E7EC] dark:border-[#30363D] bg-[#C5D1D9]">
        {!imgFailed ? (
          <img
            src={CALM_BANNER}
            alt="Calm lake water reflecting soft morning mist"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-r from-[#5D7689] via-[#7E96A5] to-[#A6BAC4]" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/35 to-transparent"
        />
        <div className="absolute inset-x-0 bottom-0 p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              Mental Fitness &amp; Mood Journal
            </h2>
            <p className="mt-1 text-sm text-white/85 tabular-nums">
              {summary
                ? `Past 7 days: Mood ${summary.avgMood.toFixed(1)} · Energy ${summary.avgEnergy.toFixed(1)} · Stress ${summary.avgStress.toFixed(1)} · ${summary.totalMindfulness} min calm`
                : 'Capture how you feel across morning, afternoon, and evening check-ins.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNewMood}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] text-sm font-medium bg-white text-[#111827] hover:bg-[#F3F4F6] rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>New Check-In</span>
          </button>
        </div>
      </section>

      <BreathingWidget variant="full" onLogCheckIn={onOpenNewMood} />

      {moods.length === 0 ? (
        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-10 text-center">
          <h3 className="font-display text-xl font-semibold text-[#111827] dark:text-[#F1F5F9] mb-2">
            No mood check-ins recorded yet
          </h3>
          <p className="text-sm text-[#475467] dark:text-[#CBD5E1] max-w-md mx-auto leading-relaxed mb-6">
            Tracking mood alongside sleep hours, stress, and life factors reveals quiet patterns
            behind your best training days.
          </p>
          <button
            type="button"
            onClick={onOpenNewMood}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-[#3B5B7E] hover:bg-[#2E4865] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Log First Check-In</span>
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-1 p-1 bg-[#EAECF0] dark:bg-[#161B22] rounded-xl overflow-x-auto">
              <button
                type="button"
                onClick={() => setFactorFilter('all')}
                className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  factorFilter === 'all'
                    ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-[#F1F5F9] shadow-xs'
                    : 'text-[#475467] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-[#F1F5F9]'
                }`}
              >
                All Factors
              </button>
              {ALLOWED_MOOD_FACTORS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFactorFilter(f)}
                  className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    factorFilter === f
                      ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-[#F1F5F9] shadow-xs'
                      : 'text-[#475467] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  {MOOD_FACTOR_LABELS[f]}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-[#667085] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search reflections..."
                className="w-full pl-9 pr-3.5 py-2 min-h-[42px] text-sm text-[#111827] dark:text-[#F1F5F9] bg-white dark:bg-[#0D1117] border border-[#D0D5DD] dark:border-[#30363D] rounded-xl focus:outline-none"
              />
            </div>
          </div>

          <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl overflow-hidden">
            {filteredMoods.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm text-[#475467] dark:text-[#CBD5E1] mb-3">
                  No check-ins match your current filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFactorFilter('all');
                    setSearchTerm('');
                  }}
                  className="text-sm font-medium text-[#3B5B7E] dark:text-[#93C5FD] hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-[#EAECF0] dark:divide-[#273142]">
                {filteredMoods.map((m) => (
                  <li key={m.id} className="p-6 hover:bg-[#F9FAFB] dark:hover:bg-[#1C2330] transition-colors">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#667085] dark:text-[#94A3B8]">
                          <span className="font-medium text-[#111827] dark:text-[#F1F5F9]">
                            {formatFullDate(m.date)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{TIME_OF_DAY_LABELS[m.timeOfDay]}</span>
                          {m.factors.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {m.factors.map((f) => MOOD_FACTOR_LABELS[f]).join(', ')}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-4 text-sm tabular-nums">
                          <div>
                            <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Mood</div>
                            <div className={`font-medium ${getMoodToneClasses(m.moodScore)}`}>
                              {m.moodScore}/5 · {MOOD_LABELS[m.moodScore]}
                            </div>
                          </div>
                          <div>
                            <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Energy</div>
                            <div className="font-medium text-[#111827] dark:text-[#F1F5F9]">
                              {m.energyScore}/5 · {ENERGY_LABELS[m.energyScore]}
                            </div>
                          </div>
                          <div>
                            <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Stress</div>
                            <div className={`font-medium ${getStressToneClasses(m.stressScore)}`}>
                              {m.stressScore}/5 · {STRESS_LABELS[m.stressScore]}
                            </div>
                          </div>
                          <div>
                            <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Sleep</div>
                            <div className="font-mono font-medium text-[#111827] dark:text-[#F1F5F9]">
                              {m.sleepHours.toFixed(1)} hrs
                            </div>
                          </div>
                          <div>
                            <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Calm</div>
                            <div className="font-mono font-medium text-[#111827] dark:text-[#F1F5F9]">
                              {m.mindfulnessMin} min
                            </div>
                          </div>
                        </div>

                        {m.note && (
                          <p className="mt-4 text-sm text-[#344054] dark:text-[#CBD5E1] leading-relaxed max-w-3xl">
                            {m.note}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                        <button
                          type="button"
                          onClick={() => onEditMood(m)}
                          aria-label={`Edit ${m.date} check-in`}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#667085] hover:text-[#111827] dark:hover:text-white hover:bg-[#EAECF0] dark:hover:bg-[#334155] rounded-lg transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onDeleteRequest(
                              'mood',
                              m.id,
                              `${TIME_OF_DAY_LABELS[m.timeOfDay]} check-in on ${m.date}`
                            )
                          }
                          aria-label={`Delete ${m.date} check-in`}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#667085] hover:text-[#B91C1C] hover:bg-[#FEF2F2] dark:hover:bg-[#3B1818] rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
};
