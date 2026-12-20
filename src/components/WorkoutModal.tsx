import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  ALLOWED_CATEGORIES,
  ALLOWED_INTENSITIES,
  CATEGORY_LABELS,
  FEELING_AFTER_LABELS,
  getTodayIso,
  INTENSITY_LABELS,
  SCHEMA_LIMITS,
  type PreferredUnit,
  type WorkoutCategory,
  type WorkoutEntry,
  type WorkoutInput,
  type WorkoutIntensity,
} from '../types';

interface WorkoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (input: WorkoutInput, existingId?: string) => Promise<void>;
  editingEntry: WorkoutEntry | null;
  preferredUnit: PreferredUnit;
}

export const WorkoutModal: React.FC<WorkoutModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingEntry,
  preferredUnit,
}) => {
  const [date, setDate] = useState(getTodayIso());
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<WorkoutCategory>('strength');
  const [durationMin, setDurationMin] = useState('40');
  const [intensity, setIntensity] = useState<WorkoutIntensity>('moderate');
  const [distanceInput, setDistanceInput] = useState('');
  const [caloriesInput, setCaloriesInput] = useState('');
  const [feelingAfter, setFeelingAfter] = useState(4);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingEntry) {
      setDate(editingEntry.date);
      setTitle(editingEntry.title);
      setCategory(editingEntry.category);
      setDurationMin(String(editingEntry.durationMin));
      setIntensity(editingEntry.intensity);
      if (editingEntry.distanceKm !== undefined) {
        const displayDist =
          preferredUnit === 'mi'
            ? (editingEntry.distanceKm * 0.621371).toFixed(1)
            : editingEntry.distanceKm.toFixed(1);
        setDistanceInput(displayDist);
      } else {
        setDistanceInput('');
      }
      setCaloriesInput(
        editingEntry.caloriesEst !== undefined ? String(editingEntry.caloriesEst) : ''
      );
      setFeelingAfter(editingEntry.feelingAfter);
      setNotes(editingEntry.notes);
    } else {
      setDate(getTodayIso());
      setTitle('');
      setCategory('strength');
      setDurationMin('40');
      setIntensity('moderate');
      setDistanceInput('');
      setCaloriesInput('');
      setFeelingAfter(4);
      setNotes('');
    }
    setError(null);
  }, [isOpen, editingEntry, preferredUnit]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Enter a short title for this workout.');
      return;
    }
    const parsedDuration = Number(durationMin);
    if (!Number.isFinite(parsedDuration) || parsedDuration < 1 || parsedDuration > 600) {
      setError('Duration must be between 1 and 600 minutes.');
      return;
    }

    let distanceKm: number | undefined;
    if (distanceInput.trim() !== '') {
      const parsedDist = Number(distanceInput);
      if (!Number.isFinite(parsedDist) || parsedDist < 0) {
        setError('Distance must be a positive number.');
        return;
      }
      distanceKm = preferredUnit === 'mi' ? parsedDist / 0.621371 : parsedDist;
      if (distanceKm > SCHEMA_LIMITS.workoutDistanceMaxKm) {
        setError(`Distance must be at most ${SCHEMA_LIMITS.workoutDistanceMaxKm} km.`);
        return;
      }
    }

    let caloriesEst: number | undefined;
    if (caloriesInput.trim() !== '') {
      const parsedCal = Number(caloriesInput);
      if (!Number.isFinite(parsedCal) || parsedCal < 0 || parsedCal > SCHEMA_LIMITS.workoutCaloriesMax) {
        setError(`Calories must be between 0 and ${SCHEMA_LIMITS.workoutCaloriesMax}.`);
        return;
      }
      caloriesEst = parsedCal;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          date,
          title: cleanTitle,
          category,
          durationMin: Math.round(parsedDuration),
          intensity,
          distanceKm,
          caloriesEst,
          feelingAfter,
          notes,
        },
        editingEntry?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save workout.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workout-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E7EC] dark:border-[#273142]">
          <h2 id="workout-modal-title" className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
            {editingEntry ? 'Edit Workout' : 'Log Workout'}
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
          <div>
            <label htmlFor="workout-title" className="block text-sm font-medium text-[#344054] dark:text-[#CBD5E1] mb-1.5">
              Session title
            </label>
            <input
              id="workout-title"
              type="text"
              maxLength={SCHEMA_LIMITS.workoutTitleMaxLength}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Morning Kettlebell Circuit or 5K Park Run"
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm text-[#111827] dark:text-[#F1F5F9] bg-white dark:bg-[#0D1117] border border-[#D0D5DD] dark:border-[#30363D] rounded-xl focus:outline-none"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="workout-date" className="block text-sm font-medium text-[#344054] dark:text-[#CBD5E1] mb-1.5">
                Date
              </label>
              <input
                id="workout-date"
                type="date"
                value={date}
                max={getTodayIso()}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9] bg-white dark:bg-[#0D1117] border border-[#D0D5DD] dark:border-[#30363D] rounded-xl focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="workout-duration" className="block text-sm font-medium text-[#344054] dark:text-[#CBD5E1] mb-1.5">
                Duration (min)
              </label>
              <input
                id="workout-duration"
                type="number"
                min={1}
                max={600}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9] bg-white dark:bg-[#0D1117] border border-[#D0D5DD] dark:border-[#30363D] rounded-xl focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-[#344054] dark:text-[#CBD5E1] mb-1.5">Category</span>
            <div className="grid grid-cols-5 gap-1 p-1 bg-[#F2F4F7] dark:bg-[#0D1117] rounded-xl">
              {ALLOWED_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`py-2 min-h-[40px] px-1 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap truncate ${
                    category === cat
                      ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-[#F1F5F9] shadow-xs'
                      : 'text-[#475467] dark:text-[#94A3B8]'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-[#344054] dark:text-[#CBD5E1] mb-1.5">Effort level</span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F4F7] dark:bg-[#0D1117] rounded-xl">
              {ALLOWED_INTENSITIES.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setIntensity(lvl)}
                  className={`py-2 min-h-[40px] px-3 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    intensity === lvl
                      ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-[#F1F5F9] shadow-xs'
                      : 'text-[#475467] dark:text-[#94A3B8]'
                  }`}
                >
                  {INTENSITY_LABELS[lvl]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="workout-distance" className="block text-sm font-medium text-[#344054] dark:text-[#CBD5E1] mb-1.5">
                Distance ({preferredUnit}, opt.)
              </label>
              <input
                id="workout-distance"
                type="number"
                step="0.1"
                min={0}
                max={preferredUnit === 'mi' ? 310 : 500}
                value={distanceInput}
                onChange={(e) => setDistanceInput(e.target.value)}
                placeholder="0.0"
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9] bg-white dark:bg-[#0D1117] border border-[#D0D5DD] dark:border-[#30363D] rounded-xl focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="workout-calories" className="block text-sm font-medium text-[#344054] dark:text-[#CBD5E1] mb-1.5">
                Calories est. (opt.)
              </label>
              <input
                id="workout-calories"
                type="number"
                min={0}
                max={6000}
                value={caloriesInput}
                onChange={(e) => setCaloriesInput(e.target.value)}
                placeholder="e.g., 320"
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9] bg-white dark:bg-[#0D1117] border border-[#D0D5DD] dark:border-[#30363D] rounded-xl focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-sm font-medium text-[#344054] dark:text-[#CBD5E1]">How did you feel afterward?</span>
              <span className="text-xs font-medium text-accent tabular-nums">
                {feelingAfter}/5 · {FEELING_AFTER_LABELS[feelingAfter]}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setFeelingAfter(val)}
                  className={`min-h-[44px] text-sm font-mono tabular-nums font-medium border rounded-xl transition-colors cursor-pointer ${
                    feelingAfter === val
                      ? 'bg-accent text-white border-accent'
                      : 'bg-white dark:bg-[#0D1117] text-[#475467] dark:text-[#94A3B8] border-[#D0D5DD] dark:border-[#30363D]'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="workout-notes" className="text-sm font-medium text-[#344054] dark:text-[#CBD5E1]">
                Notes (optional)
              </label>
              <span className="text-xs text-[#667085] dark:text-[#94A3B8] font-mono tabular-nums">
                {notes.length}/{SCHEMA_LIMITS.workoutNotesMaxLength}
              </span>
            </div>
            <textarea
              id="workout-notes"
              rows={3}
              maxLength={SCHEMA_LIMITS.workoutNotesMaxLength}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Exercises, weights, pace, or anything worth remembering..."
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
              className="px-5 py-2 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-60 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              {saving ? 'Saving...' : editingEntry ? 'Save Changes' : 'Save Workout'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
