import React, { useMemo, useState } from 'react';
import { Award, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  ALLOWED_HABIT_CATEGORIES,
  computeHabitStreak,
  formatShortDate,
  formatWeekdayShort,
  getOffsetDateIso,
  getStartOfWeekIso,
  getTodayIso,
  HABIT_CATEGORY_LABELS,
  HABIT_STARTER_TEMPLATES,
  SCHEMA_LIMITS,
  type HabitCategory,
  type HabitEntry,
  type HabitInput,
  type HabitLog,
} from '../types';
import { HABIT_CHECKIN_XP, type LevelSummary } from '../utils/leveling';

interface HabitsViewProps {
  habits: HabitEntry[];
  habitLogs: HabitLog[];
  levelSummary: LevelSummary;
  loading: boolean;
  onCreateHabit: (input: HabitInput) => Promise<void>;
  onUpdateHabit: (habitId: string, input: HabitInput) => Promise<void>;
  onToggleHabitDate: (habitId: string, date: string, completed: boolean) => Promise<void>;
  onDeleteRequest: (type: 'habit', id: string, label: string) => void;
}

export const HabitsView: React.FC<HabitsViewProps> = ({
  habits,
  habitLogs,
  levelSummary,
  loading,
  onCreateHabit,
  onUpdateHabit,
  onToggleHabitDate,
  onDeleteRequest,
}) => {
  const todayIso = getTodayIso();
  const weekStartIso = getStartOfWeekIso();
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [formOpen, setFormOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitEntry | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<HabitCategory>('fitness');
  const [frequencyPerWeek, setFrequencyPerWeek] = useState('5');
  const [targetLabel, setTargetLabel] = useState('');
  const [cue, setCue] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [addingTemplate, setAddingTemplate] = useState<string | null>(null);

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);

  const dateScroller = useMemo(() => {
    const days: string[] = [];
    for (let i = 6; i >= 0; i -= 1) days.push(getOffsetDateIso(i));
    return days;
  }, []);

  const heatmapDays = useMemo(() => {
    const days: string[] = [];
    for (let i = 13; i >= 0; i -= 1) days.push(getOffsetDateIso(i));
    return days;
  }, []);

  const completedMap = useMemo(() => {
    const set = new Set<string>();
    habitLogs.forEach((l) => {
      if (l.completed) set.add(`${l.habitId}_${l.date}`);
    });
    return set;
  }, [habitLogs]);

  const stats = useMemo(() => {
    const doneSelected = activeHabits.filter((h) => completedMap.has(`${h.id}_${selectedDate}`)).length;
    const weeklyTargetTotal = activeHabits.reduce((s, h) => s + h.frequencyPerWeek, 0);
    const weeklyDoneTotal = habitLogs.filter(
      (l) => l.completed && l.date >= weekStartIso && activeHabits.some((h) => h.id === l.habitId)
    ).length;
    const weeklyRate = weeklyTargetTotal > 0 ? Math.min(100, Math.round((weeklyDoneTotal / weeklyTargetTotal) * 100)) : 0;
    return { doneSelected, weeklyDoneTotal, weeklyTargetTotal, weeklyRate };
  }, [activeHabits, completedMap, habitLogs, selectedDate, weekStartIso]);

  const openNewForm = () => {
    setEditingHabit(null);
    setTitle('');
    setCategory('fitness');
    setFrequencyPerWeek('5');
    setTargetLabel('');
    setCue('');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (habit: HabitEntry) => {
    setEditingHabit(habit);
    setTitle(habit.title);
    setCategory(habit.category);
    setFrequencyPerWeek(String(habit.frequencyPerWeek));
    setTargetLabel(habit.targetLabel);
    setCue(habit.cue);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Enter a name for this habit.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload: HabitInput = {
        title: title.trim(),
        category,
        frequencyPerWeek: Number(frequencyPerWeek) || 5,
        targetLabel: targetLabel.trim(),
        cue: cue.trim(),
        archived: false,
      };
      if (editingHabit) {
        await onUpdateHabit(editingHabit.id, payload);
      } else {
        await onCreateHabit(payload);
      }
      setFormOpen(false);
      setEditingHabit(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save habit.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (habitId: string, date: string) => {
    const key = `${habitId}_${date}`;
    const isDone = completedMap.has(key);
    setBusyKey(key);
    try {
      await onToggleHabitDate(habitId, date, !isDone);
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddTemplate = async (template: (typeof HABIT_STARTER_TEMPLATES)[number]) => {
    setAddingTemplate(template.title);
    try {
      await onCreateHabit({
        title: template.title,
        category: template.category,
        frequencyPerWeek: template.frequencyPerWeek,
        targetLabel: template.targetLabel,
        cue: template.cue,
        archived: false,
      });
    } finally {
      setAddingTemplate(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-28 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl" />
        <div className="h-64 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Level & weekly habit rhythm strip */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[#667085] dark:text-[#94A3B8]">
                Level Progression · {levelSummary.title} Tier
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-2xl sm:text-3xl font-semibold text-[#111827] dark:text-[#F1F5F9] tabular-nums">
                  Level {levelSummary.level}
                </span>
                <span className="text-xs font-mono tabular-nums text-[#667085] dark:text-[#94A3B8]">
                  {levelSummary.totalXp.toLocaleString()} XP total
                </span>
              </div>
            </div>
            <Award className="w-6 h-6 text-accent shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-4 h-2 w-full bg-[#EAECF0] dark:bg-[#273142] rounded-full overflow-hidden">
            <div
              className="h-full bg-accent rounded-full transition-transform duration-300 origin-left"
              style={{ width: `${levelSummary.progressPct}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
            <span>
              {levelSummary.xpInLevel} / {levelSummary.xpForNextLevel} XP to Level {levelSummary.level + 1}
            </span>
            <span>+{HABIT_CHECKIN_XP} XP per habit</span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="text-xs font-medium text-[#667085] dark:text-[#94A3B8]">
            Weekly Habit Completion
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-3xl font-medium text-accent">
              {stats.weeklyRate}%
            </span>
            <span className="text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
              {stats.weeklyDoneTotal} / {stats.weeklyTargetTotal} checks
            </span>
          </div>
          <div className="mt-2 text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
            {stats.doneSelected} of {activeHabits.length} done on{' '}
            {selectedDate === todayIso ? 'today' : formatShortDate(selectedDate)}
          </div>
        </div>
      </section>

      {/* Date scroller + Add Habit button */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
          role="tablist"
          aria-label="Choose day"
        >
          {dateScroller.map((iso) => {
            const active = selectedDate === iso;
            const dayNum = Number(iso.slice(8, 10));
            return (
              <button
                key={iso}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedDate(iso)}
                className={`min-w-[54px] min-h-[54px] px-2.5 py-2 flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'bg-accent text-white'
                    : 'bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] text-[#475467] dark:text-[#CBD5E1] hover:border-[#CBD5E1]'
                }`}
              >
                <span className="text-[11px] opacity-80">{formatWeekdayShort(iso)}</span>
                <span className="font-mono tabular-nums text-sm font-medium">{dayNum}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-xl cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Habit</span>
        </button>
      </section>

      {/* Add / Edit Habit panel */}
      {formOpen && (
        <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
              {editingHabit ? 'Edit Habit' : 'Build a New Habit'}
            </h2>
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="habit-title" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Habit name
                </label>
                <input
                  id="habit-title"
                  type="text"
                  maxLength={SCHEMA_LIMITS.habitTitleMaxLength}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Evening stretch"
                  className="w-full px-3 py-2 min-h-[42px] text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="habit-category" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Focus area
                </label>
                <select
                  id="habit-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as HabitCategory)}
                  className="w-full px-3 py-2 min-h-[42px] text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                >
                  {ALLOWED_HABIT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {HABIT_CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="habit-freq" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Target days per week (1–7)
                </label>
                <input
                  id="habit-freq"
                  type="number"
                  min={1}
                  max={7}
                  value={frequencyPerWeek}
                  onChange={(e) => setFrequencyPerWeek(e.target.value)}
                  className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="habit-target" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Small target (optional)
                </label>
                <input
                  id="habit-target"
                  type="text"
                  maxLength={SCHEMA_LIMITS.habitTargetLabelMaxLength}
                  value={targetLabel}
                  onChange={(e) => setTargetLabel(e.target.value)}
                  placeholder="e.g. 15 min, 2 liters"
                  className="w-full px-3 py-2 min-h-[42px] text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </div>
            </div>
            <div>
              <label htmlFor="habit-cue" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Habit trigger / cue (optional)
              </label>
              <input
                id="habit-cue"
                type="text"
                maxLength={SCHEMA_LIMITS.habitCueMaxLength}
                value={cue}
                onChange={(e) => setCue(e.target.value)}
                placeholder="e.g. Right after morning coffee"
                className="w-full px-3 py-2 min-h-[42px] text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
              />
            </div>
            {formError && <p className="text-sm text-[#B91C1C] dark:text-[#FCA5A5]">{formError}</p>}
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
                {saving ? 'Saving...' : editingHabit ? 'Update Habit' : 'Save Habit'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Daily Checklist */}
      {activeHabits.length === 0 ? (
        <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-6 sm:p-8">
          <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Start a healthy habit system
          </h2>
          <p className="mt-1.5 text-sm text-[#475467] dark:text-[#CBD5E1] max-w-xl leading-relaxed">
            Small daily actions paired with a clear trigger stick best. Pick a starter habit below
            or create your own to begin earning streaks and XP.
          </p>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {HABIT_STARTER_TEMPLATES.map((tpl) => (
              <div
                key={tpl.title}
                className="p-4 border border-[#E4E7EC] dark:border-[#30363D] rounded-xl flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-medium text-[#111827] dark:text-[#F1F5F9]">{tpl.title}</div>
                  <div className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8]">
                    {HABIT_CATEGORY_LABELS[tpl.category]} · {tpl.targetLabel} · {tpl.frequencyPerWeek}d/wk
                  </div>
                  <div className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8]">
                    Cue: {tpl.cue}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={addingTemplate === tpl.title}
                  onClick={() => handleAddTemplate(tpl)}
                  className="w-full min-h-[40px] px-3 py-1.5 text-xs font-medium text-accent bg-accent-soft hover:opacity-90 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {addingTemplate === tpl.title ? 'Adding...' : 'Add Starter Habit'}
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <>
          <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E7EC] dark:border-[#273142] flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
                Checklist · {selectedDate === todayIso ? 'Today' : formatShortDate(selectedDate)}
              </h2>
              <span className="text-xs font-mono tabular-nums text-[#667085] dark:text-[#94A3B8]">
                {stats.doneSelected}/{activeHabits.length} done
              </span>
            </div>
            <ul className="divide-y divide-[#EAECF0] dark:divide-[#273142]">
              {activeHabits.map((habit) => {
                const key = `${habit.id}_${selectedDate}`;
                const done = completedMap.has(key);
                const busy = busyKey === key;
                const streak = computeHabitStreak(habit.id, habitLogs);
                const weekCount = habitLogs.filter(
                  (l) => l.habitId === habit.id && l.completed && l.date >= weekStartIso
                ).length;
                const pct = Math.min(100, Math.round((weekCount / habit.frequencyPerWeek) * 100));

                return (
                  <li key={habit.id} className="p-4 sm:px-5 flex items-center gap-3.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggle(habit.id, selectedDate)}
                      aria-label={done ? `Uncheck ${habit.title}` : `Complete ${habit.title}`}
                      aria-pressed={done}
                      className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                        done
                          ? 'bg-accent text-white'
                          : 'border border-[#CBD5E1] dark:border-[#475569] text-transparent hover:border-[#667085]'
                      }`}
                    >
                      <Check className="w-5 h-5" />
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span
                          className={`text-sm font-medium ${
                            done
                              ? 'line-through text-[#667085] dark:text-[#94A3B8]'
                              : 'text-[#111827] dark:text-[#F1F5F9]'
                          }`}
                        >
                          {habit.title}
                        </span>
                        {habit.targetLabel && (
                          <span className="text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
                            {habit.targetLabel}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
                        {HABIT_CATEGORY_LABELS[habit.category]} · {weekCount}/{habit.frequencyPerWeek} this week
                        {streak > 0 ? ` · ${streak}d streak` : ''}
                        {habit.cue ? ` · Cue: ${habit.cue}` : ''}
                      </div>
                      <div className="mt-2 h-1 w-full max-w-xs bg-[#EAECF0] dark:bg-[#273142] rounded-full overflow-hidden">
                        <div className="h-full bg-accent rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditForm(habit)}
                        aria-label={`Edit ${habit.title}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#667085] hover:text-[#111827] dark:hover:text-[#F1F5F9] rounded-lg cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRequest('habit', habit.id, habit.title)}
                        aria-label={`Delete ${habit.title}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#667085] hover:text-[#B91C1C] rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* 14-day Consistency Matrix */}
          <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6 overflow-x-auto">
            <div className="mb-4">
              <h2 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
                14-Day Consistency Grid
              </h2>
              <p className="text-xs text-[#667085] dark:text-[#94A3B8] mt-0.5">
                Tap any square to toggle completion for that day.
              </p>
            </div>
            <div className="min-w-[460px] space-y-2.5">
              <div className="grid grid-cols-[160px_repeat(14,minmax(0,1fr))] gap-1.5 items-center text-[10px] text-[#667085] dark:text-[#94A3B8] font-mono tabular-nums">
                <span />
                {heatmapDays.map((iso) => (
                  <span key={iso} className="text-center">
                    {Number(iso.slice(8, 10))}
                  </span>
                ))}
              </div>
              {activeHabits.map((habit) => (
                <div
                  key={habit.id}
                  className="grid grid-cols-[160px_repeat(14,minmax(0,1fr))] gap-1.5 items-center"
                >
                  <span className="text-xs font-medium text-[#111827] dark:text-[#F1F5F9] truncate pr-2">
                    {habit.title}
                  </span>
                  {heatmapDays.map((iso) => {
                    const done = completedMap.has(`${habit.id}_${iso}`);
                    return (
                      <button
                        key={iso}
                        type="button"
                        title={`${habit.title} — ${formatShortDate(iso)}`}
                        aria-label={`${habit.title} on ${formatShortDate(iso)} ${done ? 'completed' : 'not completed'}`}
                        onClick={() => handleToggle(habit.id, iso)}
                        className={`aspect-square rounded-md transition-colors cursor-pointer ${
                          done
                            ? 'bg-accent'
                            : 'bg-[#EAECF0] dark:bg-[#273142] hover:bg-[#CBD5E1] dark:hover:bg-[#334155]'
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </section>

          {/* Compact quick-add templates */}
          {activeHabits.length < 10 && (
            <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5">
              <h3 className="text-sm font-medium text-[#111827] dark:text-[#F1F5F9] mb-3">
                Quick-add habit ideas
              </h3>
              <div className="flex flex-wrap gap-2">
                {HABIT_STARTER_TEMPLATES.filter(
                  (t) => !activeHabits.some((h) => h.title.toLowerCase() === t.title.toLowerCase())
                ).map((tpl) => (
                  <button
                    key={tpl.title}
                    type="button"
                    disabled={addingTemplate === tpl.title}
                    onClick={() => handleAddTemplate(tpl)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-[#344054] dark:text-[#CBD5E1] border border-[#D0D5DD] dark:border-[#30363D] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{tpl.title}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
