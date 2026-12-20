import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  ALLOWED_MOOD_FACTORS,
  ALLOWED_TIMES_OF_DAY,
  ENERGY_LABELS,
  getDefaultTimeOfDay,
  getTodayIso,
  MOOD_FACTOR_LABELS,
  MOOD_LABELS,
  SCHEMA_LIMITS,
  STRESS_LABELS,
  TIME_OF_DAY_LABELS,
  type MoodEntry,
  type MoodFactor,
  type MoodInput,
  type TimeOfDay,
} from '../types';

interface MoodModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (input: MoodInput, existingId?: string) => Promise<void>;
  editingEntry: MoodEntry | null;
}

export const MoodModal: React.FC<MoodModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingEntry,
}) => {
  const [date, setDate] = useState(getTodayIso());
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(getDefaultTimeOfDay());
  const [moodScore, setMoodScore] = useState(4);
  const [energyScore, setEnergyScore] = useState(3);
  const [stressScore, setStressScore] = useState(2);
  const [sleepHours, setSleepHours] = useState('7.5');
  const [mindfulnessMin, setMindfulnessMin] = useState('0');
  const [factors, setFactors] = useState<MoodFactor[]>([]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingEntry) {
      setDate(editingEntry.date);
      setTimeOfDay(editingEntry.timeOfDay);
      setMoodScore(editingEntry.moodScore);
      setEnergyScore(editingEntry.energyScore);
      setStressScore(editingEntry.stressScore);
      setSleepHours(String(editingEntry.sleepHours));
      setMindfulnessMin(String(editingEntry.mindfulnessMin));
      setFactors(editingEntry.factors);
      setNote(editingEntry.note);
    } else {
      setDate(getTodayIso());
      setTimeOfDay(getDefaultTimeOfDay());
      setMoodScore(4);
      setEnergyScore(3);
      setStressScore(2);
      setSleepHours('7.5');
      setMindfulnessMin('0');
      setFactors([]);
      setNote('');
    }
    setError(null);
  }, [isOpen, editingEntry]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleFactor = (factor: MoodFactor) => {
    setFactors((prev) =>
      prev.includes(factor) ? prev.filter((f) => f !== factor) : [...prev, factor].slice(0, SCHEMA_LIMITS.maxFactors)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedSleep = Number(sleepHours);
    if (!Number.isFinite(parsedSleep) || parsedSleep < 0 || parsedSleep > SCHEMA_LIMITS.sleepHoursMax) {
      setError(`Sleep hours must be between 0 and ${SCHEMA_LIMITS.sleepHoursMax}.`);
      return;
    }
    const parsedMind = Number(mindfulnessMin);
    if (!Number.isFinite(parsedMind) || parsedMind < 0 || parsedMind > SCHEMA_LIMITS.mindfulnessMaxMin) {
      setError(`Mindfulness minutes must be between 0 and ${SCHEMA_LIMITS.mindfulnessMaxMin}.`);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          date,
          timeOfDay,
          moodScore,
          energyScore,
          stressScore,
          sleepHours: Math.round(parsedSleep * 10) / 10,
          mindfulnessMin: Math.round(parsedMind),
          factors,
          note,
        },
        editingEntry?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save check-in.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mood-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E7EC] dark:border-[#273142]">
          <h2 id="mood-modal-title" className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
            {editingEntry ? 'Edit Check-In' : 'Daily Mood Check-In'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#667085] hover:text-[#111827] dark:hover:text-white hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="mood-date" className="block text-sm font-medium text-[#344054] dark:text-[#CBD5E1] mb-1.5">
                Date
              </label>
              <input
                id="mood-date"
                type="date"
                value={date}
                max={getTodayIso()}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9] bg-white dark:bg-[#0D1117] border border-[#D0D5DD] dark:border-[#30363D] rounded-xl focus:outline-none"
              />
            </div>
            <div>
              <span className="block text-sm font-medium text-[#344054] dark:text-[#CBD5E1] mb-1.5">Time of day</span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F4F7] dark:bg-[#0D1117] rounded-xl">
                {ALLOWED_TIMES_OF_DAY.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTimeOfDay(t)}
                    className={`min-h-[38px] px-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      timeOfDay === t
                        ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-[#F1F5F9] shadow-xs'
                        : 'text-[#475467] dark:text-[#94A3B8]'
                    }`}
                  >
                    {TIME_OF_DAY_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <RatingSelector
            label="Mood"
            value={moodScore}
            onChange={setMoodScore}
            valueLabel={MOOD_LABELS[moodScore]}
            activeColor="bg-[#3B5B7E] border-[#3B5B7E]"
          />

          <RatingSelector
            label="Energy"
            value={energyScore}
            onChange={setEnergyScore}
            valueLabel={ENERGY_LABELS[energyScore]}
            activeColor="bg-accent border-accent"
          />

          <RatingSelector
            label="Stress"
            value={stressScore}
            onChange={setStressScore}
            valueLabel={STRESS_LABELS[stressScore]}
            activeColor="bg-[#9A3412] border-[#9A3412]"
          />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="mood-sleep" className="block text-sm font-medium text-[#344054] dark:text-[#CBD5E1] mb-1.5">
                Sleep (hours)
              </label>
              <input
                id="mood-sleep"
                type="number"
                step="0.5"
                min={0}
                max={24}
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9] bg-white dark:bg-[#0D1117] border border-[#D0D5DD] dark:border-[#30363D] rounded-xl focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="mood-mindfulness" className="block text-sm font-medium text-[#344054] dark:text-[#CBD5E1] mb-1.5">
                Calm practice (min)
              </label>
              <input
                id="mood-mindfulness"
                type="number"
                min={0}
                max={300}
                value={mindfulnessMin}
                onChange={(e) => setMindfulnessMin(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9] bg-white dark:bg-[#0D1117] border border-[#D0D5DD] dark:border-[#30363D] rounded-xl focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-[#344054] dark:text-[#CBD5E1] mb-2">
              What influenced today?
            </span>
            <div className="flex flex-wrap gap-2">
              {ALLOWED_MOOD_FACTORS.map((factor) => {
                const active = factors.includes(factor);
                return (
                  <button
                    key={factor}
                    type="button"
                    onClick={() => toggleFactor(factor)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 min-h-[38px] text-xs font-medium border rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#3B5B7E] text-white border-[#3B5B7E]'
                        : 'bg-white dark:bg-[#0D1117] text-[#475467] dark:text-[#94A3B8] border-[#D0D5DD] dark:border-[#30363D]'
                    }`}
                  >
                    {MOOD_FACTOR_LABELS[factor]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="mood-note" className="text-sm font-medium text-[#344054] dark:text-[#CBD5E1]">
                Reflection (optional)
              </label>
              <span className="text-xs text-[#667085] dark:text-[#94A3B8] font-mono tabular-nums">
                {note.length}/{SCHEMA_LIMITS.moodNoteMaxLength}
              </span>
            </div>
            <textarea
              id="mood-note"
              rows={3}
              maxLength={SCHEMA_LIMITS.moodNoteMaxLength}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Notice anything shifting your mood, focus, or tension today..."
              className="w-full px-3.5 py-2.5 text-sm text-[#111827] dark:text-[#F1F5F9] bg-white dark:bg-[#0D1117] border border-[#D0D5DD] dark:border-[#30363D] rounded-xl focus:outline-none resize-none"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-[#B91C1C] dark:text-[#FCA5A5]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E4E7EC] dark:border-[#273142]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 min-h-[44px] text-sm font-medium text-[#475467] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 min-h-[44px] text-sm font-medium text-white bg-[#3B5B7E] hover:bg-[#2E4865] disabled:opacity-60 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              {saving ? 'Saving...' : editingEntry ? 'Save Changes' : 'Save Check-In'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface RatingSelectorProps {
  label: string;
  value: number;
  onChange: (val: number) => void;
  valueLabel: string;
  activeColor: string;
}

const RatingSelector: React.FC<RatingSelectorProps> = ({
  label,
  value,
  onChange,
  valueLabel,
  activeColor,
}) => (
  <div>
    <div className="flex items-center justify-between mb-1.5">
      <span className="text-sm font-medium text-[#344054] dark:text-[#CBD5E1]">{label}</span>
      <span className="text-xs font-medium text-[#475467] dark:text-[#94A3B8] tabular-nums">
        {value}/5 · {valueLabel}
      </span>
    </div>
    <div className="grid grid-cols-5 gap-2">
      {[1, 2, 3, 4, 5].map((num) => (
        <button
          key={num}
          type="button"
          onClick={() => onChange(num)}
          className={`min-h-[44px] text-sm font-mono tabular-nums font-medium border rounded-xl transition-colors cursor-pointer ${
            value === num
              ? `${activeColor} text-white`
              : 'bg-white dark:bg-[#0D1117] text-[#475467] dark:text-[#94A3B8] border-[#D0D5DD] dark:border-[#30363D]'
          }`}
        >
          {num}
        </button>
      ))}
    </div>
  </div>
);
