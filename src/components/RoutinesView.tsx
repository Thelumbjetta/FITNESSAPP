import React, { useEffect, useState } from 'react';
import { Bell, Heart, Plus, RefreshCw, Trash2, Volume2 } from 'lucide-react';
import {
  ALARM_KIND_LABELS,
  ALLOWED_ALARM_KINDS,
  ALLOWED_DAY_KEYS,
  BUILT_IN_MOTIVATION,
  DAY_KEY_LABELS,
  formatTime12h,
  SCHEMA_LIMITS,
  type AffirmationEntry,
  type AlarmEntry,
  type AlarmInput,
  type AlarmKind,
  type DayKey,
} from '../types';
import { playAlarmChime, requestNotificationPermission } from '../utils/alarmSound';

interface RoutinesViewProps {
  alarms: AlarmEntry[];
  affirmations: AffirmationEntry[];
  loading: boolean;
  onCreateAlarm: (input: AlarmInput) => Promise<void>;
  onToggleAlarm: (alarm: AlarmEntry, enabled: boolean) => Promise<void>;
  onDeleteRequest: (type: 'alarm' | 'affirmation', id: string, label: string) => void;
  onCreateAffirmation: (text: string, author: string) => Promise<void>;
  onToggleFavorite: (id: string, favorite: boolean) => Promise<void>;
}

export const RoutinesView: React.FC<RoutinesViewProps> = ({
  alarms,
  affirmations,
  loading,
  onCreateAlarm,
  onToggleAlarm,
  onDeleteRequest,
  onCreateAffirmation,
  onToggleFavorite,
}) => {
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  // Alarm form
  const [label, setLabel] = useState('');
  const [time, setTime] = useState('07:30');
  const [kind, setKind] = useState<AlarmKind>('alarm');
  const [days, setDays] = useState<DayKey[]>(['mon', 'tue', 'wed', 'thu', 'fri']);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [savingAlarm, setSavingAlarm] = useState(false);
  const [alarmError, setAlarmError] = useState<string | null>(null);

  // Motivation state
  const [quoteIdx, setQuoteIdx] = useState(() => new Date().getDate() % BUILT_IN_MOTIVATION.length);
  const [newQuote, setNewQuote] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [savingQuote, setSavingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifPerm(Notification.permission);
    }
  }, []);

  const toggleDay = (day: DayKey) => {
    setDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const handleEnableNotifs = async () => {
    const result = await requestNotificationPermission();
    setNotifPerm(result);
  };

  const handleAddAlarm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      setAlarmError('Enter a short label for this alarm or reminder.');
      return;
    }
    setSavingAlarm(true);
    setAlarmError(null);
    try {
      await onCreateAlarm({
        label: label.trim(),
        time,
        kind,
        days,
        enabled: true,
        soundEnabled,
      });
      setLabel('');
    } catch (err) {
      setAlarmError(err instanceof Error ? err.message : 'Could not save alarm.');
    } finally {
      setSavingAlarm(false);
    }
  };

  const handleAddAffirmation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuote.trim()) {
      setQuoteError('Write a short motivational phrase first.');
      return;
    }
    setSavingQuote(true);
    setQuoteError(null);
    try {
      await onCreateAffirmation(newQuote.trim(), newAuthor.trim());
      setNewQuote('');
      setNewAuthor('');
    } catch (err) {
      setQuoteError(err instanceof Error ? err.message : 'Could not save note.');
    } finally {
      setSavingQuote(false);
    }
  };

  const allQuotes = [
    ...affirmations.map((a) => ({ id: a.id, text: a.text, author: a.author || 'Personal Note' })),
    ...BUILT_IN_MOTIVATION,
  ];
  const activeQuote = allQuotes[quoteIdx % allQuotes.length] ?? BUILT_IN_MOTIVATION[0];

  if (loading) {
    return <div className="h-64 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      {/* Daily Motivation spotlight */}
      <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-xs font-medium text-[#667085] dark:text-[#94A3B8]">
              Daily Motivation · {activeQuote.author}
            </div>
            <blockquote className="mt-2 font-display text-xl sm:text-2xl font-semibold text-[#111827] dark:text-[#F1F5F9] leading-snug">
              &ldquo;{activeQuote.text}&rdquo;
            </blockquote>
          </div>
          <button
            type="button"
            onClick={() => setQuoteIdx((prev) => (prev + 1) % allQuotes.length)}
            aria-label="Next motivational note"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center border border-[#D0D5DD] dark:border-[#30363D] text-[#475467] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-xl transition-colors cursor-pointer shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Alarms & Reminders */}
        <section className="xl:col-span-7 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
                Alarms &amp; Reminders
              </h2>
              <p className="text-xs text-[#667085] dark:text-[#94A3B8] mt-0.5">
                Fires while the app is open with optional chime and browser notifications.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={playAlarmChime}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-[#475467] dark:text-[#CBD5E1] border border-[#D0D5DD] dark:border-[#30363D] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Test Sound</span>
              </button>
              {notifPerm !== 'granted' && notifPerm !== 'unsupported' && (
                <button
                  type="button"
                  onClick={handleEnableNotifs}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Allow Alerts</span>
                </button>
              )}
            </div>
          </div>

          <form onSubmit={handleAddAlarm} className="space-y-4 pt-4 border-t border-[#EAECF0] dark:border-[#273142]">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label htmlFor="al-label" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Label
                </label>
                <input
                  id="al-label"
                  type="text"
                  maxLength={SCHEMA_LIMITS.alarmLabelMaxLength}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Morning stretch, Drink water..."
                  className="w-full px-3 py-2 min-h-[42px] text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="al-time" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Time
                </label>
                <input
                  id="al-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="al-kind" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Type
                </label>
                <select
                  id="al-kind"
                  value={kind}
                  onChange={(e) => setKind(e.target.value as AlarmKind)}
                  className="w-full px-3 py-2 min-h-[42px] text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                >
                  {ALLOWED_ALARM_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {ALARM_KIND_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap gap-1.5">
                {ALLOWED_DAY_KEYS.map((d) => {
                  const active = days.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleDay(d)}
                      aria-pressed={active}
                      className={`min-h-[36px] px-2.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-accent text-white border-accent'
                          : 'bg-white dark:bg-[#0D1117] text-[#475467] dark:text-[#94A3B8] border-[#D0D5DD] dark:border-[#30363D]'
                      }`}
                    >
                      {DAY_KEY_LABELS[d]}
                    </button>
                  );
                })}
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#344054] dark:text-[#CBD5E1] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(e) => setSoundEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#1E5245]"
                />
                <span>Play chime</span>
              </label>
            </div>

            {alarmError && <p className="text-sm text-[#B91C1C] dark:text-[#FCA5A5]">{alarmError}</p>}

            <button
              type="submit"
              disabled={savingAlarm}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-60 rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{savingAlarm ? 'Saving...' : 'Add Alarm or Reminder'}</span>
            </button>
          </form>

          <div className="pt-2 border-t border-[#EAECF0] dark:border-[#273142]">
            {alarms.length === 0 ? (
              <p className="text-sm text-[#667085] dark:text-[#94A3B8] py-4">
                No alarms or reminders scheduled yet.
              </p>
            ) : (
              <ul className="divide-y divide-[#EAECF0] dark:divide-[#273142]">
                {alarms.map((a) => (
                  <li key={a.id} className="py-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono tabular-nums text-xl font-medium text-[#111827] dark:text-[#F1F5F9]">
                          {formatTime12h(a.time)}
                        </span>
                        <span className="text-sm font-medium text-[#344054] dark:text-[#E2E8F0] truncate">
                          {a.label}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-[#667085] dark:text-[#94A3B8]">
                        {ALARM_KIND_LABELS[a.kind]} ·{' '}
                        {a.days.length === 0 || a.days.length === 7
                          ? 'Every day'
                          : a.days.map((d) => DAY_KEY_LABELS[d]).join(', ')}
                        {a.soundEnabled ? ' · Chime on' : ' · Silent'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={a.enabled}
                        aria-label={`Toggle ${a.label}`}
                        onClick={() => onToggleAlarm(a, !a.enabled)}
                        className={`relative w-12 h-7 rounded-full transition-colors cursor-pointer ${
                          a.enabled ? 'bg-accent' : 'bg-[#D0D5DD] dark:bg-[#334155]'
                        }`}
                      >
                        <span
                          className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white transition-transform ${
                            a.enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRequest('alarm', a.id, a.label)}
                        aria-label={`Delete ${a.label}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#667085] hover:text-[#B91C1C] hover:bg-[#FEF2F2] dark:hover:bg-[#3B1818] rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Custom Motivation / Affirmations */}
        <section className="xl:col-span-5 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Your Motivation List
            </h2>
            <p className="text-xs text-[#667085] dark:text-[#94A3B8] mt-0.5">
              Save personal reminders or affirmations to surface on your home screen.
            </p>
          </div>

          <form onSubmit={handleAddAffirmation} className="space-y-3">
            <textarea
              rows={2}
              maxLength={SCHEMA_LIMITS.affirmationTextMaxLength}
              value={newQuote}
              onChange={(e) => setNewQuote(e.target.value)}
              placeholder="Write something that keeps you going..."
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg resize-none"
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.affirmationAuthorMaxLength}
                value={newAuthor}
                onChange={(e) => setNewAuthor(e.target.value)}
                placeholder="Author or tag (optional)"
                className="flex-1 min-w-0 px-3 py-2 min-h-[42px] text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
              />
              <button
                type="submit"
                disabled={savingQuote}
                className="px-4 py-2 min-h-[42px] text-sm font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
              >
                {savingQuote ? 'Saving...' : 'Save'}
              </button>
            </div>
            {quoteError && <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">{quoteError}</p>}
          </form>

          <ul className="divide-y divide-[#EAECF0] dark:divide-[#273142] pt-2 border-t border-[#EAECF0] dark:border-[#273142]">
            {affirmations.length === 0 ? (
              <li className="py-4 text-sm text-[#667085] dark:text-[#94A3B8]">
                Built-in motivation notes are active. Add your own above anytime.
              </li>
            ) : (
              affirmations.map((item) => (
                <li key={item.id} className="py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-[#111827] dark:text-[#F1F5F9] leading-relaxed">
                      &ldquo;{item.text}&rdquo;
                    </p>
                    <p className="mt-1 text-xs text-[#667085] dark:text-[#94A3B8]">{item.author}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(item.id, !item.favorite)}
                      aria-label={item.favorite ? 'Unpin note' : 'Pin note'}
                      className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg cursor-pointer ${
                        item.favorite ? 'text-[#B91C1C]' : 'text-[#667085] hover:text-[#111827]'
                      }`}
                    >
                      <Heart className="w-4 h-4" fill={item.favorite ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRequest('affirmation', item.id, 'this motivational note')}
                      aria-label="Delete motivational note"
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#667085] hover:text-[#B91C1C] rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </div>
  );
};
