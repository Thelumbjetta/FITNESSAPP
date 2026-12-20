import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  ALLOWED_CATEGORIES,
  CATEGORY_LABELS,
  FEELING_AFTER_LABELS,
  formatDistance,
  formatShortDate,
  INTENSITY_LABELS,
  type UserProfile,
  type WorkoutCategory,
  type WorkoutEntry,
  type WorkoutInput,
} from '../types';
import { PowerProgramPanel } from './PowerProgramPanel';

interface WorkoutsViewProps {
  profile: UserProfile;
  workouts: WorkoutEntry[];
  loading: boolean;
  onOpenNewWorkout: () => void;
  onEditWorkout: (entry: WorkoutEntry) => void;
  onDeleteRequest: (type: 'workout', id: string, label: string) => void;
  onQuickLogWorkout: (input: WorkoutInput) => Promise<void>;
}

const STRENGTH_IMAGE = '/src/assets/images/workout_strength_card_1797695657148.jpg';

export const WorkoutsView: React.FC<WorkoutsViewProps> = ({
  profile,
  workouts,
  loading,
  onOpenNewWorkout,
  onEditWorkout,
  onDeleteRequest,
  onQuickLogWorkout,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | WorkoutCategory>('all');
  const [imgFailed, setImgFailed] = useState(false);

  const filteredWorkouts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return workouts.filter((w) => {
      if (categoryFilter !== 'all' && w.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        w.title.toLowerCase().includes(q) ||
        w.notes.toLowerCase().includes(q) ||
        CATEGORY_LABELS[w.category].toLowerCase().includes(q) ||
        w.date.includes(q)
      );
    });
  }, [workouts, searchTerm, categoryFilter]);

  const stats = useMemo(() => {
    const totalMin = filteredWorkouts.reduce((sum, w) => sum + w.durationMin, 0);
    const totalDistKm = filteredWorkouts.reduce((sum, w) => sum + (w.distanceKm ?? 0), 0);
    const avgFeeling =
      filteredWorkouts.length > 0
        ? filteredWorkouts.reduce((sum, w) => sum + w.feelingAfter, 0) / filteredWorkouts.length
        : null;
    return {
      count: filteredWorkouts.length,
      totalMin,
      totalDistKm,
      avgFeeling,
    };
  }, [filteredWorkouts]);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-12 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-xl" />
        <div className="h-64 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-xl" />
      </div>
    );
  }

  if (workouts.length === 0) {
    return (
      <div className="space-y-6">
        <PowerProgramPanel workouts={workouts} onQuickLogWorkout={onQuickLogWorkout} />

        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-5 relative min-h-[220px] bg-[#E5E7EB] dark:bg-[#1E293B]">
            {!imgFailed ? (
              <img
                src={STRENGTH_IMAGE}
                alt="Matte black kettlebell and folded grey cotton towel on concrete bench"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#D1D5DB] to-[#E5E7EB] dark:from-[#1E293B] dark:to-[#0F172A]" />
            )}
          </div>
          <div className="md:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
            <h2 className="font-display text-2xl font-semibold text-[#111827] dark:text-[#F1F5F9] mb-3">
              No workouts logged yet
            </h2>
            <p className="text-sm text-[#475467] dark:text-[#CBD5E1] leading-relaxed mb-6 max-w-md">
              Log any session from the plan above in one tap, or add a custom workout with duration,
              effort level, optional distance, and how you felt afterward.
            </p>
            <div>
              <button
                type="button"
                onClick={onOpenNewWorkout}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Log Custom Workout</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PowerProgramPanel workouts={workouts} onQuickLogWorkout={onQuickLogWorkout} />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-[#EAECF0] dark:bg-[#161B22] rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              categoryFilter === 'all'
                ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-[#F1F5F9] shadow-xs'
                : 'text-[#475467] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-[#F1F5F9]'
            }`}
          >
            All
          </button>
          {ALLOWED_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                categoryFilter === cat
                  ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-[#F1F5F9] shadow-xs'
                  : 'text-[#475467] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#667085] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search sessions or notes..."
            className="w-full pl-9 pr-3.5 py-2 min-h-[42px] text-sm text-[#111827] dark:text-[#F1F5F9] bg-white dark:bg-[#0D1117] border border-[#D0D5DD] dark:border-[#30363D] rounded-xl focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl px-5 py-4">
          <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Sessions shown</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
            {stats.count}
          </div>
        </div>
        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl px-5 py-4">
          <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Total duration</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
            {stats.totalMin} <span className="text-sm font-sans text-[#667085] dark:text-[#94A3B8]">min</span>
          </div>
        </div>
        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl px-5 py-4">
          <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Total distance</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
            {stats.totalDistKm > 0 ? formatDistance(stats.totalDistKm, profile.preferredUnit) : '—'}
          </div>
        </div>
        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl px-5 py-4">
          <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Avg feeling after</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
            {stats.avgFeeling !== null ? `${stats.avgFeeling.toFixed(1)}/5` : '—'}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl overflow-hidden">
        {filteredWorkouts.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-[#475467] dark:text-[#CBD5E1] mb-3">
              No workouts match your current filter or search.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setSearchTerm('');
              }}
              className="text-sm font-medium text-accent hover:underline cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4E7EC] dark:border-[#273142] bg-[#F9FAFB] dark:bg-[#1C2330] text-xs font-medium text-[#667085] dark:text-[#94A3B8]">
                  <th className="py-3 px-5 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4">Session</th>
                  <th className="py-3 px-4 whitespace-nowrap">Category</th>
                  <th className="py-3 px-4 whitespace-nowrap">Effort</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Duration</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Distance</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">After</th>
                  <th className="py-3 px-5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECF0] dark:divide-[#273142] text-sm">
                {filteredWorkouts.map((w) => (
                  <tr key={w.id} className="hover:bg-[#F9FAFB] dark:hover:bg-[#1C2330] transition-colors align-top">
                    <td className="py-3.5 px-5 font-mono tabular-nums text-xs text-[#475467] dark:text-[#94A3B8] whitespace-nowrap">
                      {formatShortDate(w.date)}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-medium text-[#111827] dark:text-[#F1F5F9]">{w.title}</div>
                      {w.notes && (
                        <div className="mt-0.5 text-xs text-[#667085] dark:text-[#94A3B8] line-clamp-2 leading-relaxed">
                          {w.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#475467] dark:text-[#CBD5E1] whitespace-nowrap">
                      {CATEGORY_LABELS[w.category]}
                    </td>
                    <td className="py-3.5 px-4 text-[#475467] dark:text-[#CBD5E1] whitespace-nowrap">
                      {INTENSITY_LABELS[w.intensity]}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9] whitespace-nowrap">
                      {w.durationMin} min
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#475467] dark:text-[#94A3B8] whitespace-nowrap">
                      {w.distanceKm !== undefined ? formatDistance(w.distanceKm, profile.preferredUnit) : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs whitespace-nowrap">
                      <span className="font-mono tabular-nums text-accent font-medium">
                        {w.feelingAfter}/5
                      </span>
                      <span className="hidden xl:inline text-[#667085] dark:text-[#94A3B8] ml-1.5">
                        {FEELING_AFTER_LABELS[w.feelingAfter]}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditWorkout(w)}
                          aria-label={`Edit ${w.title}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#667085] hover:text-[#111827] dark:hover:text-white hover:bg-[#EAECF0] dark:hover:bg-[#334155] rounded-md transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRequest('workout', w.id, w.title)}
                          aria-label={`Delete ${w.title}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#667085] hover:text-[#B91C1C] hover:bg-[#FEF2F2] dark:hover:bg-[#3B1818] rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
