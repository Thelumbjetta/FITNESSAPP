import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Navigation, Pause, Play, Plus, Square, Trash2 } from 'lucide-react';
import {
  ALLOWED_TRAVEL_MODES,
  estimateStepsFromDistance,
  formatDistance,
  formatShortDate,
  formatSpeed,
  getTodayIso,
  haversineKm,
  SCHEMA_LIMITS,
  TRAVEL_MODE_LABELS,
  type TravelEntry,
  type TravelInput,
  type TravelMode,
  type UserProfile,
} from '../types';

interface TravelViewProps {
  profile: UserProfile;
  travels: TravelEntry[];
  loading: boolean;
  onSaveTravel: (input: TravelInput) => Promise<void>;
  onDeleteRequest: (type: 'travel', id: string, label: string) => void;
}

export const TravelView: React.FC<TravelViewProps> = ({
  profile,
  travels,
  loading,
  onSaveTravel,
  onDeleteRequest,
}) => {
  const [tracking, setTracking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [gpsMode, setGpsMode] = useState<TravelMode>('walk');
  const [distanceKm, setDistanceKm] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [accuracyM, setAccuracyM] = useState<number | null>(null);
  const [savingGps, setSavingGps] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const lastCoordRef = useRef<{ lat: number; lon: number } | null>(null);
  const timerRef = useRef<number | null>(null);

  // Manual entry form
  const [showManual, setShowManual] = useState(false);
  const [mDate, setMDate] = useState(getTodayIso());
  const [mMode, setMMode] = useState<TravelMode>('walk');
  const [mDist, setMDist] = useState('');
  const [mDuration, setMDuration] = useState('30');
  const [mNote, setMNote] = useState('');
  const [manualError, setManualError] = useState<string | null>(null);
  const [savingManual, setSavingManual] = useState(false);

  const stopGpsHardware = () => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopGpsHardware();
  }, []);

  const startWatch = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsError('Location tracking is not available in this browser. You can log travel manually below.');
      return;
    }
    setGpsError(null);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setAccuracyM(Math.round(pos.coords.accuracy));
        const curr = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        if (lastCoordRef.current && pos.coords.accuracy <= 100) {
          const delta = haversineKm(
            lastCoordRef.current.lat,
            lastCoordRef.current.lon,
            curr.lat,
            curr.lon
          );
          // Filter GPS jitter below 4 meters and impossible jumps > 2 km per tick
          if (delta >= 0.004 && delta < 2) {
            setDistanceKm((prev) => prev + delta);
          }
        }
        lastCoordRef.current = curr;
      },
      (err) => {
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission was denied. Enable location access in your browser settings or log travel manually.'
            : 'Unable to acquire GPS signal right now. Try moving outdoors or log travel manually.'
        );
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    );
  };

  const handleStartTracking = () => {
    setDistanceKm(0);
    setElapsedSec(0);
    lastCoordRef.current = null;
    setAccuracyM(null);
    setTracking(true);
    setPaused(false);
    startWatch();
    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
  };

  const handleTogglePause = () => {
    if (!tracking) return;
    if (!paused) {
      stopGpsHardware();
      lastCoordRef.current = null;
      setPaused(true);
    } else {
      setPaused(false);
      startWatch();
      timerRef.current = window.setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    }
  };

  const handleStopAndSave = async () => {
    stopGpsHardware();
    const durationMin = Math.max(0.5, elapsedSec / 60);
    const avgSpeedKmh = durationMin > 0 ? distanceKm / (durationMin / 60) : 0;
    const stepsEst = estimateStepsFromDistance(distanceKm, gpsMode);

    if (distanceKm < 0.01 && elapsedSec < 10) {
      setTracking(false);
      setPaused(false);
      setGpsError('Session was too short to save. Walk further or use manual entry.');
      return;
    }

    setSavingGps(true);
    try {
      await onSaveTravel({
        date: getTodayIso(),
        mode: gpsMode,
        distanceKm,
        durationMin,
        avgSpeedKmh,
        stepsEst,
        source: 'gps',
        note: `Live GPS ${TRAVEL_MODE_LABELS[gpsMode].toLowerCase()} session`,
      });
      setTracking(false);
      setPaused(false);
      setDistanceKm(0);
      setElapsedSec(0);
      lastCoordRef.current = null;
      setAccuracyM(null);
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'Could not save travel session.');
    } finally {
      setSavingGps(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDist = Number(mDist);
    if (!Number.isFinite(parsedDist) || parsedDist <= 0) {
      setManualError('Enter a distance greater than zero.');
      return;
    }
    const distanceInKm = profile.preferredUnit === 'mi' ? parsedDist / 0.621371 : parsedDist;
    const durationVal = Number(mDuration);
    if (!Number.isFinite(durationVal) || durationVal < 0 || durationVal > SCHEMA_LIMITS.travelDurationMaxMin) {
      setManualError('Enter a valid duration in minutes.');
      return;
    }
    const avgSpeed = durationVal > 0 ? distanceInKm / (durationVal / 60) : 0;

    setSavingManual(true);
    setManualError(null);
    try {
      await onSaveTravel({
        date: mDate,
        mode: mMode,
        distanceKm: distanceInKm,
        durationMin: durationVal,
        avgSpeedKmh: avgSpeed,
        stepsEst: estimateStepsFromDistance(distanceInKm, mMode),
        source: 'manual',
        note: mNote,
      });
      setMDist('');
      setMNote('');
      setShowManual(false);
    } catch (err) {
      setManualError(err instanceof Error ? err.message : 'Could not save travel entry.');
    } finally {
      setSavingManual(false);
    }
  };

  const summary = useMemo(() => {
    const today = getTodayIso();
    const todayKm = travels.filter((t) => t.date === today).reduce((s, t) => s + t.distanceKm, 0);
    const totalKm = travels.reduce((s, t) => s + t.distanceKm, 0);
    const todaySteps = travels.filter((t) => t.date === today).reduce((s, t) => s + t.stepsEst, 0);
    return { todayKm, totalKm, todaySteps };
  }, [travels]);

  const goalKm = profile.dailyTravelGoalKm ?? 5;
  const goalPct = Math.min(100, Math.round((summary.todayKm / goalKm) * 100));

  const formatTimer = (sec: number) => {
    const hrs = Math.floor(sec / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const rem = sec % 60;
    return hrs > 0
      ? `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
      : `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const liveSpeedKmh = elapsedSec > 0 ? distanceKm / (elapsedSec / 3600) : 0;

  if (loading) {
    return <div className="h-64 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      {/* Summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5">
          <div className="text-xs font-medium text-[#667085] dark:text-[#94A3B8]">Today&apos;s travel distance</div>
          <div className="mt-2 font-mono tabular-nums text-3xl font-medium text-[#111827] dark:text-[#F1F5F9]">
            {formatDistance(summary.todayKm, profile.preferredUnit)}
          </div>
          <div className="mt-3 h-1.5 w-full bg-[#EAECF0] dark:bg-[#273142] rounded-full overflow-hidden">
            <div className="h-full bg-accent rounded-full" style={{ width: `${goalPct}%` }} />
          </div>
          <div className="mt-1.5 text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
            Goal: {formatDistance(goalKm, profile.preferredUnit)} · {goalPct}%
          </div>
        </div>

        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5">
          <div className="text-xs font-medium text-[#667085] dark:text-[#94A3B8]">Estimated steps today</div>
          <div className="mt-2 font-mono tabular-nums text-3xl font-medium text-[#111827] dark:text-[#F1F5F9]">
            {summary.todaySteps.toLocaleString()}
          </div>
          <div className="mt-2 text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
            Target: {(profile.dailyStepGoal ?? 8000).toLocaleString()} steps
          </div>
        </div>

        <div className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5">
          <div className="text-xs font-medium text-[#667085] dark:text-[#94A3B8]">All-time logged travel</div>
          <div className="mt-2 font-mono tabular-nums text-3xl font-medium text-[#111827] dark:text-[#F1F5F9]">
            {formatDistance(summary.totalKm, profile.preferredUnit)}
          </div>
          <div className="mt-2 text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
            Across {travels.length} {travels.length === 1 ? 'trip' : 'trips'}
          </div>
        </div>
      </div>

      {/* Live GPS Distance Tracker */}
      <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Live Distance Tracker
            </h2>
            <p className="text-xs text-[#667085] dark:text-[#94A3B8] mt-0.5">
              Uses your phone or browser GPS to measure travel distance in real time.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowManual((v) => !v)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-medium text-[#344054] dark:text-[#E2E8F0] border border-[#D0D5DD] dark:border-[#30363D] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-lg transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showManual ? 'Hide Manual Entry' : 'Add Manual Trip'}</span>
          </button>
        </div>

        {/* Mode selector */}
        <div className="grid grid-cols-5 gap-1 p-1 bg-[#F2F4F7] dark:bg-[#0D1117] rounded-xl mb-6">
          {ALLOWED_TRAVEL_MODES.map((m) => (
            <button
              key={m}
              type="button"
              disabled={tracking}
              onClick={() => setGpsMode(m)}
              className={`min-h-[40px] text-xs font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-60 ${
                gpsMode === m
                  ? 'bg-white dark:bg-[#1E293B] text-[#111827] dark:text-[#F1F5F9] shadow-xs'
                  : 'text-[#475467] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {TRAVEL_MODE_LABELS[m]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-y border-[#EAECF0] dark:border-[#273142]">
          <div>
            <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Distance</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
              {formatDistance(distanceKm, profile.preferredUnit)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Elapsed time</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
              {formatTimer(elapsedSec)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#667085] dark:text-[#94A3B8]">Avg speed</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
              {formatSpeed(liveSpeedKmh, profile.preferredUnit)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#667085] dark:text-[#94A3B8]">GPS accuracy</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-medium text-[#111827] dark:text-[#F1F5F9]">
              {accuracyM !== null ? `±${accuracyM}m` : '—'}
            </div>
          </div>
        </div>

        {gpsError && (
          <p role="alert" className="mt-4 text-sm text-[#B91C1C] dark:text-[#FCA5A5]">
            {gpsError}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {!tracking ? (
            <button
              type="button"
              onClick={handleStartTracking}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <Navigation className="w-4 h-4" />
              <span>Start GPS Tracking</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleTogglePause}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-medium text-[#111827] dark:text-[#F1F5F9] bg-[#F2F4F7] dark:bg-[#1E293B] hover:bg-[#E4E7EC] dark:hover:bg-[#334155] rounded-xl transition-colors cursor-pointer"
              >
                {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                <span>{paused ? 'Resume' : 'Pause'}</span>
              </button>
              <button
                type="button"
                onClick={handleStopAndSave}
                disabled={savingGps}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                <Square className="w-4 h-4" />
                <span>{savingGps ? 'Saving...' : 'Stop & Save Trip'}</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Manual travel entry form */}
      {showManual && (
        <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-6">
          <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9] mb-4">
            Log Manual Travel
          </h3>
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label htmlFor="tr-date" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Date
                </label>
                <input
                  id="tr-date"
                  type="date"
                  max={getTodayIso()}
                  value={mDate}
                  onChange={(e) => setMDate(e.target.value)}
                  className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="tr-mode" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Mode
                </label>
                <select
                  id="tr-mode"
                  value={mMode}
                  onChange={(e) => setMMode(e.target.value as TravelMode)}
                  className="w-full px-3 py-2 min-h-[42px] text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                >
                  {ALLOWED_TRAVEL_MODES.map((m) => (
                    <option key={m} value={m}>
                      {TRAVEL_MODE_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tr-dist" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Distance ({profile.preferredUnit})
                </label>
                <input
                  id="tr-dist"
                  type="number"
                  step="0.01"
                  min={0.01}
                  value={mDist}
                  onChange={(e) => setMDist(e.target.value)}
                  placeholder="3.5"
                  className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="tr-dur" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                  Duration (min)
                </label>
                <input
                  id="tr-dur"
                  type="number"
                  min={0}
                  max={1440}
                  value={mDuration}
                  onChange={(e) => setMDuration(e.target.value)}
                  className="w-full px-3 py-2 min-h-[42px] text-sm font-mono tabular-nums bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
                />
              </div>
            </div>
            <div>
              <label htmlFor="tr-note" className="block text-xs font-medium text-[#344054] dark:text-[#CBD5E1] mb-1">
                Note (optional)
              </label>
              <input
                id="tr-note"
                type="text"
                maxLength={SCHEMA_LIMITS.travelNoteMaxLength}
                value={mNote}
                onChange={(e) => setMNote(e.target.value)}
                placeholder="Morning commute, trail walk, errands..."
                className="w-full px-3 py-2 min-h-[42px] text-sm bg-white dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] border border-[#D0D5DD] dark:border-[#30363D] rounded-lg"
              />
            </div>
            {manualError && <p className="text-sm text-[#B91C1C] dark:text-[#FCA5A5]">{manualError}</p>}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingManual}
                className="px-5 py-2.5 min-h-[44px] text-sm font-medium text-white bg-accent hover:bg-accent-hover disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {savingManual ? 'Saving...' : 'Save Trip'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Travel history */}
      <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC] dark:border-[#273142]">
          <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Travel History
          </h3>
        </div>
        {travels.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#667085] dark:text-[#94A3B8]">
            No trips logged yet. Start GPS tracking or add a manual trip above.
          </div>
        ) : (
          <ul className="divide-y divide-[#EAECF0] dark:divide-[#273142]">
            {travels.map((t) => (
              <li key={t.id} className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#111827] dark:text-[#F1F5F9]">
                    {TRAVEL_MODE_LABELS[t.mode]} ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatDistance(t.distanceKm, profile.preferredUnit)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
                    {formatShortDate(t.date)} · {Math.round(t.durationMin)} min ·{' '}
                    {formatSpeed(t.avgSpeedKmh, profile.preferredUnit)}
                    {t.stepsEst > 0 ? ` · ~${t.stepsEst.toLocaleString()} steps` : ''} ·{' '}
                    {t.source === 'gps' ? 'GPS' : 'Manual'}
                  </div>
                  {t.note && (
                    <div className="mt-1 text-xs text-[#475467] dark:text-[#CBD5E1] truncate">
                      {t.note}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onDeleteRequest('travel', t.id, `${TRAVEL_MODE_LABELS[t.mode]} trip on ${t.date}`)
                  }
                  aria-label={`Delete ${t.mode} trip`}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#667085] hover:text-[#B91C1C] hover:bg-[#FEF2F2] dark:hover:bg-[#3B1818] rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
