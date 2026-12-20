/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlarmClock,
  BarChart3,
  CheckSquare,
  Cloud,
  Compass,
  Download,
  Headphones,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Pause,
  Play,
  Plus,
  Stethoscope,
  Users,
  Watch,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  getAuthInstance,
  googleProvider,
  hasFirebaseConfigAvailable,
  initFirebase,
  testConnection,
} from './firebase';
import {
  createAffirmation,
  createAlarm,
  createHabit,
  createHealthLog,
  createMood,
  createTravel,
  createWatchReading,
  createWorkout,
  deleteAffirmation,
  deleteAlarm,
  deleteHabit,
  deleteHealthLog,
  deleteMood,
  deleteTravel,
  deleteWatchReading,
  deleteWorkout,
  ensureUserProfile,
  loadSampleWeek,
  setHabitLogCompleted,
  subscribeAffirmations,
  subscribeAlarms,
  subscribeHabitLogs,
  subscribeHabits,
  subscribeHealthLogs,
  subscribeMoods,
  subscribeTravels,
  subscribeWatchReadings,
  subscribeWorkouts,
  toggleAffirmationFavorite,
  toggleAlarm,
  updateHabit,
  updateHealthLog,
  updateMood,
  updateUserCharacter,
  updateUserGoals,
  updateUserPersonality,
  updateWorkout,
} from './services/fitnessService';
import {
  ALARM_KIND_LABELS,
  CATEGORY_LABELS,
  DEFAULT_ENABLED_MODULES,
  DEFAULT_VISIBLE_WIDGETS,
  downloadCsvFile,
  formatFullDate,
  getCurrentDayKey,
  getTodayIso,
  INTENSITY_LABELS,
  MOOD_FACTOR_LABELS,
  TIME_OF_DAY_LABELS,
  TRAVEL_MODE_LABELS,
  type AccentTheme,
  type AffirmationEntry,
  type AlarmEntry,
  type AlarmInput,
  type CornerStyle,
  type DashboardWidget,
  type FontStyle,
  type HabitEntry,
  type HabitInput,
  type HabitLog,
  type HealthLog,
  type HealthLogInput,
  type LayoutDensity,
  type MoodEntry,
  type MoodInput,
  type NavTab,
  type OptionalModule,
  type PreferredUnit,
  type ThemeMode,
  type TravelEntry,
  type TravelInput,
  type UserProfile,
  type WatchReading,
  type WatchReadingInput,
  type WorkoutEntry,
  type WorkoutInput,
} from './types';
import { playAlarmChime, showBrowserNotification } from './utils/alarmSound';
import { computeLevelSummary } from './utils/leveling';
import { getCharacterById, getPersonalityById, type CharacterId, type PersonalityId } from './utils/characters';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import { TodayView } from './components/TodayView';
import { CharactersView } from './components/CharactersView';
import { HabitsView } from './components/HabitsView';
import { WorkoutsView } from './components/WorkoutsView';
import { MoodView } from './components/MoodView';
import { HealthView } from './components/HealthView';
import { TravelView } from './components/TravelView';
import { RoutinesView } from './components/RoutinesView';
import { WatchView } from './components/WatchView';
import { InsightsView } from './components/InsightsView';
import { StudioView, type StudioAudioState } from './components/StudioView';
import { WorkoutModal } from './components/WorkoutModal';
import { MoodModal } from './components/MoodModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  DEFAULT_SOUND_VOLUMES,
  SOUND_PRESETS,
  soundEngine,
  type SoundChannelId,
  type SoundPresetId,
} from './utils/soundEngine';
import {
  addLocalAffirmation,
  addLocalAlarm,
  addLocalTravel,
  addLocalWatchReading,
  buildLocalSampleData,
  createDefaultLocalProfile,
  LOCAL_USER_ID,
  loadLocalWorkspace,
  readCloudSyncFlag,
  saveLocalWorkspace,
  setCloudSyncFlag,
  setLocalHabitCompleted,
  setOfflineModeFlag,
  updateLocal,
  upsertLocalHabit,
  upsertLocalHealthLog,
  upsertLocalMood,
  upsertLocalWorkout,
  type LocalWorkspaceData,
} from './utils/localStore';

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  optionalModule?: OptionalModule;
}> = [
  { id: 'today', label: 'Today', icon: LayoutDashboard },
  { id: 'characters', label: 'Characters', icon: Users, optionalModule: 'characters' },
  { id: 'habits', label: 'Habits', icon: CheckSquare, optionalModule: 'habits' },
  { id: 'workouts', label: 'Workouts', icon: Activity },
  { id: 'mood', label: 'Mood', icon: HeartPulse },
  { id: 'health', label: 'Health', icon: Stethoscope, optionalModule: 'health' },
  { id: 'travel', label: 'Travel', icon: Compass, optionalModule: 'travel' },
  { id: 'routines', label: 'Routines', icon: AlarmClock, optionalModule: 'routines' },
  { id: 'watch', label: 'Watch', icon: Watch, optionalModule: 'watch' },
  { id: 'studio', label: 'Studio', icon: Headphones, optionalModule: 'studio' },
  { id: 'insights', label: 'Progress', icon: BarChart3 },
];

const VIEW_TITLES: Record<NavTab, string> = {
  today: 'Today',
  characters: 'Companions',
  habits: 'Healthy Habits',
  workouts: 'Workouts',
  mood: 'Mood & Mind',
  health: 'Health Conditions',
  travel: 'Travel Distance',
  routines: 'Alarms & Motivation',
  watch: 'Smartwatch',
  studio: 'Sound & Focus Studio',
  insights: 'Progress & Customize',
};

type DeleteKind = 'workout' | 'mood' | 'travel' | 'alarm' | 'affirmation' | 'watch' | 'habit' | 'health';

function applyAppearance(
  themeMode: ThemeMode,
  accentTheme: AccentTheme,
  fontStyle: FontStyle = 'outfit',
  cornerStyle: CornerStyle = 'rounded'
) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (themeMode === 'dark') root.classList.add('dark');
  else root.classList.remove('dark');
  root.setAttribute('data-accent', accentTheme);
  root.setAttribute('data-font', fontStyle);
  root.setAttribute('data-radius', cornerStyle);
}

function FitnessTrackerApp() {
  const cloudAvailable = useMemo(() => hasFirebaseConfigAvailable(), []);
  const initialLocal = useMemo(() => loadLocalWorkspace(), []);
  const [cloudRequested, setCloudRequested] = useState<boolean>(
    () => readCloudSyncFlag() && hasFirebaseConfigAvailable()
  );
  const [authReady, setAuthReady] = useState<boolean>(
    () => !(readCloudSyncFlag() && hasFirebaseConfigAvailable())
  );
  const [user, setUser] = useState<User | null>(null);
  const [isLocalMode, setIsLocalMode] = useState<boolean>(
    () => !(readCloudSyncFlag() && hasFirebaseConfigAvailable())
  );
  const localDataRef = useRef<LocalWorkspaceData>(initialLocal);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(
    () => (readCloudSyncFlag() && hasFirebaseConfigAvailable() ? null : initialLocal.profile)
  );
  const [workouts, setWorkouts] = useState<WorkoutEntry[]>(
    () => (readCloudSyncFlag() && hasFirebaseConfigAvailable() ? [] : initialLocal.workouts)
  );
  const [moods, setMoods] = useState<MoodEntry[]>(
    () => (readCloudSyncFlag() && hasFirebaseConfigAvailable() ? [] : initialLocal.moods)
  );
  const [travels, setTravels] = useState<TravelEntry[]>(
    () => (readCloudSyncFlag() && hasFirebaseConfigAvailable() ? [] : initialLocal.travels)
  );
  const [alarms, setAlarms] = useState<AlarmEntry[]>(
    () => (readCloudSyncFlag() && hasFirebaseConfigAvailable() ? [] : initialLocal.alarms)
  );
  const [affirmations, setAffirmations] = useState<AffirmationEntry[]>(
    () => (readCloudSyncFlag() && hasFirebaseConfigAvailable() ? [] : initialLocal.affirmations)
  );
  const [watchReadings, setWatchReadings] = useState<WatchReading[]>(
    () => (readCloudSyncFlag() && hasFirebaseConfigAvailable() ? [] : initialLocal.watchReadings)
  );
  const [habits, setHabits] = useState<HabitEntry[]>(
    () => (readCloudSyncFlag() && hasFirebaseConfigAvailable() ? [] : initialLocal.habits)
  );
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>(
    () => (readCloudSyncFlag() && hasFirebaseConfigAvailable() ? [] : initialLocal.habitLogs)
  );
  const [healthLogs, setHealthLogs] = useState<HealthLog[]>(
    () => (readCloudSyncFlag() && hasFirebaseConfigAvailable() ? [] : initialLocal.healthLogs)
  );
  const [dataLoading, setDataLoading] = useState<boolean>(
    () => readCloudSyncFlag() && hasFirebaseConfigAvailable()
  );
  const [fatalDataError, setFatalDataError] = useState<Error | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    if (typeof window === 'undefined') return 'today';
    const param = new URLSearchParams(window.location.search).get('tab');
    const valid = NAV_ITEMS.some((item) => item.id === param);
    return valid ? (param as NavTab) : 'today';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [workoutModalOpen, setWorkoutModalOpen] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState<WorkoutEntry | null>(null);
  const [moodModalOpen, setMoodModalOpen] = useState(false);
  const [editingMood, setEditingMood] = useState<MoodEntry | null>(null);

  const [ringingAlarm, setRingingAlarm] = useState<AlarmEntry | null>(null);
  const firedMinuteKeysRef = useRef<Set<string>>(new Set());
  const prevLevelRef = useRef<number | null>(null);
  const sleepTimerRef = useRef<number | null>(null);

  const [audioState, setAudioState] = useState<StudioAudioState>({
    isPlaying: false,
    masterVolume: 0.7,
    volumes: { ...DEFAULT_SOUND_VOLUMES },
    activePreset: 'rainy_calm',
    sleepMinutesLeft: null,
  });

  const [deleteTarget, setDeleteTarget] = useState<{
    type: DeleteKind;
    id: string;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (fatalDataError) throw fatalDataError;

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((prev) => (prev === message ? null : prev));
    }, 3500);
  }, []);

  const clearSleepTimer = useCallback(() => {
    if (sleepTimerRef.current !== null) {
      window.clearInterval(sleepTimerRef.current);
      sleepTimerRef.current = null;
    }
  }, []);

  const handleToggleAudioPlay = useCallback(() => {
    setAudioState((prev) => {
      if (prev.isPlaying) {
        soundEngine.stop(0.45);
        clearSleepTimer();
        return { ...prev, isPlaying: false, sleepMinutesLeft: null };
      }
      soundEngine.start(prev.volumes, prev.masterVolume);
      return { ...prev, isPlaying: true };
    });
  }, [clearSleepTimer]);

  const handleSetMasterVolume = useCallback((val: number) => {
    soundEngine.setMasterVolume(val);
    setAudioState((prev) => ({ ...prev, masterVolume: val }));
  }, []);

  const handleSetChannelVolume = useCallback((id: SoundChannelId, val: number) => {
    soundEngine.setChannelVolume(id, val);
    setAudioState((prev) => ({
      ...prev,
      activePreset: 'custom',
      volumes: { ...prev.volumes, [id]: val },
    }));
  }, []);

  const handleApplyPreset = useCallback((presetId: SoundPresetId) => {
    const preset = SOUND_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setAudioState((prev) => {
      const nextVolumes = { ...preset.volumes };
      if (prev.isPlaying) soundEngine.setVolumes(nextVolumes);
      else soundEngine.start(nextVolumes, prev.masterVolume);
      return {
        ...prev,
        isPlaying: true,
        activePreset: presetId,
        volumes: nextVolumes,
      };
    });
  }, []);

  const handleSetSleepTimer = useCallback((minutes: number | null) => {
    clearSleepTimer();
    if (minutes === null) {
      setAudioState((prev) => ({ ...prev, sleepMinutesLeft: null }));
      return;
    }
    setAudioState((prev) => ({ ...prev, sleepMinutesLeft: minutes }));
    sleepTimerRef.current = window.setInterval(() => {
      setAudioState((prev) => {
        if (prev.sleepMinutesLeft === null || prev.sleepMinutesLeft <= 1) {
          soundEngine.stop(2.5);
          clearSleepTimer();
          return { ...prev, isPlaying: false, sleepMinutesLeft: null };
        }
        return { ...prev, sleepMinutesLeft: prev.sleepMinutesLeft - 1 };
      });
    }, 60000);
  }, [clearSleepTimer]);

  useEffect(() => {
    return () => {
      clearSleepTimer();
      soundEngine.stop(0);
    };
  }, [clearSleepTimer]);

  const levelSummary = useMemo(
    () =>
      computeLevelSummary({
        workouts,
        moods,
        habitLogs,
        travels,
        healthLogs,
        watchReadings,
      }),
    [workouts, moods, habitLogs, travels, healthLogs, watchReadings]
  );

  // Subtle level-up notification only after initial data finishes loading
  useEffect(() => {
    if (dataLoading) return;
    if (prevLevelRef.current !== null && levelSummary.level > prevLevelRef.current) {
      showNotice(`Reached Level ${levelSummary.level} (${levelSummary.title})`);
    }
    prevLevelRef.current = levelSummary.level;
  }, [dataLoading, levelSummary.level, levelSummary.title, showNotice]);

  useEffect(() => {
    if (profile) {
      applyAppearance(
        profile.themeMode ?? 'light',
        profile.accentTheme ?? 'pine',
        profile.fontStyle ?? 'outfit',
        profile.cornerStyle ?? 'rounded'
      );
    }
  }, [profile]);

  const hydrateLocalState = useCallback((ws: LocalWorkspaceData) => {
    localDataRef.current = ws;
    setProfile(ws.profile);
    setWorkouts(ws.workouts);
    setMoods(ws.moods);
    setTravels(ws.travels);
    setAlarms(ws.alarms);
    setAffirmations(ws.affirmations);
    setWatchReadings(ws.watchReadings);
    setHabits(ws.habits);
    setHabitLogs(ws.habitLogs);
    setHealthLogs(ws.healthLogs);
    setDataLoading(false);
  }, []);

  const commitLocal = useCallback(
    <K extends keyof LocalWorkspaceData>(key: K, value: LocalWorkspaceData[K]) => {
      const next = updateLocal(localDataRef.current, key, value);
      hydrateLocalState(next);
    },
    [hydrateLocalState]
  );

  useEffect(() => {
    if (!cloudRequested || !cloudAvailable) {
      setAuthReady(true);
      return;
    }
    let active = true;
    let unsub: (() => void) | undefined;

    initFirebase().then((fb) => {
      if (!active) return;
      if (!fb) {
        setCloudSyncFlag(false);
        setCloudRequested(false);
        setIsLocalMode(true);
        setOfflineModeFlag(true);
        hydrateLocalState(loadLocalWorkspace());
        setAuthReady(true);
        return;
      }
      testConnection();
      unsub = onAuthStateChanged(fb.auth, (firebaseUser) => {
        if (!active) return;
        setUser(firebaseUser);
        setAuthReady(true);
        if (firebaseUser) {
          setIsLocalMode(false);
          setOfflineModeFlag(false);
        } else {
          setProfile(null);
          setWorkouts([]);
          setMoods([]);
          setTravels([]);
          setAlarms([]);
          setAffirmations([]);
          setWatchReadings([]);
          setHabits([]);
          setHabitLogs([]);
          setHealthLogs([]);
          prevLevelRef.current = null;
          setDataLoading(false);
          clearSleepTimer();
          soundEngine.stop(0);
          setAudioState((prev) => ({ ...prev, isPlaying: false, sleepMinutesLeft: null }));
          applyAppearance('light', 'pine', 'outfit', 'rounded');
        }
      });
    });

    return () => {
      active = false;
      unsub?.();
    };
  }, [clearSleepTimer, cloudAvailable, cloudRequested, hydrateLocalState]);

  const uid = user?.uid;
  const activeLocal = !uid && isLocalMode;
  const userDisplayName = user?.displayName || (activeLocal ? localDataRef.current.profile.displayName : 'Member');

  useEffect(() => {
    if (!authReady || !uid) return;
    let active = true;
    setDataLoading(true);
    let loadedW = false;
    let loadedM = false;
    const done = () => {
      if (active && loadedW && loadedM) setDataLoading(false);
    };

    ensureUserProfile(uid, userDisplayName)
      .then((p) => {
        if (active) setProfile(p);
      })
      .catch((err) => {
        if (active) setFatalDataError(err instanceof Error ? err : new Error(String(err)));
      });

    const onErr = (err: Error) => {
      const msg = err.message.toLowerCase();
      if (
        (typeof navigator !== 'undefined' && !navigator.onLine) ||
        msg.includes('offline') ||
        msg.includes('unavailable')
      ) {
        if (active) setDataLoading(false);
        return;
      }
      if (active) setFatalDataError(err);
    };

    const u1 = subscribeWorkouts(uid, (items) => { if (active) { setWorkouts(items); loadedW = true; done(); } }, onErr);
    const u2 = subscribeMoods(uid, (items) => { if (active) { setMoods(items); loadedM = true; done(); } }, onErr);
    const u3 = subscribeTravels(uid, (items) => { if (active) setTravels(items); }, onErr);
    const u4 = subscribeAlarms(uid, (items) => { if (active) setAlarms(items); }, onErr);
    const u5 = subscribeAffirmations(uid, (items) => { if (active) setAffirmations(items); }, onErr);
    const u6 = subscribeWatchReadings(uid, (items) => { if (active) setWatchReadings(items); }, onErr);
    const u7 = subscribeHabits(uid, (items) => { if (active) setHabits(items); }, onErr);
    const u8 = subscribeHabitLogs(uid, (items) => { if (active) setHabitLogs(items); }, onErr);
    const u9 = subscribeHealthLogs(uid, (items) => { if (active) setHealthLogs(items); }, onErr);

    return () => {
      active = false;
      u1(); u2(); u3(); u4(); u5(); u6(); u7(); u8(); u9();
    };
  }, [authReady, uid, userDisplayName]);

  // Foreground alarm & reminder scheduler (checks every 15s)
  useEffect(() => {
    if (alarms.length === 0) return;
    const check = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const dayKey = getCurrentDayKey();
      const dateStr = getTodayIso();

      alarms.forEach((alarm) => {
        if (!alarm.enabled || alarm.time !== hhmm) return;
        const runsToday = alarm.days.length === 0 || alarm.days.includes(dayKey);
        if (!runsToday) return;
        const key = `${alarm.id}_${dateStr}_${hhmm}`;
        if (firedMinuteKeysRef.current.has(key)) return;
        firedMinuteKeysRef.current.add(key);

        setRingingAlarm(alarm);
        if (alarm.soundEnabled) playAlarmChime();
        showBrowserNotification(`Stride & Still · ${ALARM_KIND_LABELS[alarm.kind]}`, alarm.label);
      });
    };
    check();
    const id = window.setInterval(check, 15000);
    return () => window.clearInterval(id);
  }, [alarms]);

  const handleContinueOffline = () => {
    setCloudSyncFlag(false);
    setCloudRequested(false);
    setOfflineModeFlag(true);
    setIsLocalMode(true);
    setAuthError(null);
    hydrateLocalState(loadLocalWorkspace());
    showNotice('On-device mode active — no API key needed');
  };

  const handleOpenCloudSync = () => {
    if (!cloudAvailable) return;
    setCloudSyncFlag(true);
    setOfflineModeFlag(false);
    setIsLocalMode(false);
    setAuthReady(false);
    setCloudRequested(true);
    setProfile(null);
    setWorkouts([]);
    setMoods([]);
    setTravels([]);
    setAlarms([]);
    setAffirmations([]);
    setWatchReadings([]);
    setHabits([]);
    setHabitLogs([]);
    setHealthLogs([]);
    applyAppearance('light', 'pine', 'outfit', 'rounded');
  };

  const handleCloudSignOut = async () => {
    const authInst = getAuthInstance();
    if (authInst) {
      await signOut(authInst);
    }
    handleContinueOffline();
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const fb = await initFirebase();
      if (!fb) {
        setAuthError('Cloud sync is not configured. Continue on-device with no API key.');
        return;
      }
      await signInWithPopup(fb.auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error && err.message.includes('popup-closed')
          ? 'Sign-in window was closed before completing.'
          : 'Could not sign in with Google. You can continue on-device anytime.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSaveWorkout = async (input: WorkoutInput, existingId?: string) => {
    if (activeLocal) {
      commitLocal('workouts', upsertLocalWorkout(localDataRef.current.workouts, input, existingId));
      showNotice(existingId ? 'Workout updated locally' : 'Workout saved locally');
      return;
    }
    if (!uid) return;
    if (existingId) {
      await updateWorkout(uid, existingId, input);
      showNotice('Workout updated');
    } else {
      await createWorkout(uid, input);
      showNotice('Workout logged');
    }
  };

  const handleSaveMood = async (input: MoodInput, existingId?: string) => {
    if (activeLocal) {
      commitLocal('moods', upsertLocalMood(localDataRef.current.moods, input, existingId));
      showNotice(existingId ? 'Check-in updated locally' : 'Mood saved locally');
      return;
    }
    if (!uid) return;
    if (existingId) {
      await updateMood(uid, existingId, input);
      showNotice('Check-in updated');
    } else {
      await createMood(uid, input);
      showNotice('Mood check-in saved');
    }
  };

  const handleSaveTravel = async (input: TravelInput) => {
    if (activeLocal) {
      commitLocal('travels', addLocalTravel(localDataRef.current.travels, input));
      showNotice('Travel saved locally');
      return;
    }
    if (!uid) return;
    await createTravel(uid, input);
    showNotice('Travel session saved');
  };

  const handleCreateAlarm = async (input: AlarmInput) => {
    if (activeLocal) {
      commitLocal('alarms', addLocalAlarm(localDataRef.current.alarms, input));
      showNotice('Alarm saved locally');
      return;
    }
    if (!uid) return;
    await createAlarm(uid, input);
    showNotice('Alarm saved');
  };

  const handleToggleAlarm = async (alarm: AlarmEntry, enabled: boolean) => {
    if (activeLocal) {
      commitLocal(
        'alarms',
        localDataRef.current.alarms.map((a) => (a.id === alarm.id ? { ...a, enabled } : a))
      );
      return;
    }
    if (!uid) return;
    await toggleAlarm(uid, alarm, enabled);
  };

  const handleCreateAffirmation = async (text: string, author: string) => {
    if (activeLocal) {
      commitLocal('affirmations', addLocalAffirmation(localDataRef.current.affirmations, text, author));
      showNotice('Motivation saved locally');
      return;
    }
    if (!uid) return;
    await createAffirmation(uid, text, author);
    showNotice('Motivation saved');
  };

  const handleToggleFavorite = async (id: string, favorite: boolean) => {
    if (activeLocal) {
      commitLocal(
        'affirmations',
        localDataRef.current.affirmations.map((a) => (a.id === id ? { ...a, favorite } : a))
      );
      return;
    }
    if (!uid) return;
    await toggleAffirmationFavorite(uid, id, favorite);
  };

  const handleSaveWatch = async (input: WatchReadingInput) => {
    if (activeLocal) {
      commitLocal('watchReadings', addLocalWatchReading(localDataRef.current.watchReadings, input));
      showNotice('Watch reading saved locally');
      return;
    }
    if (!uid) return;
    await createWatchReading(uid, input);
    showNotice('Watch reading saved');
  };

  const handleCreateHabit = async (input: HabitInput) => {
    if (activeLocal) {
      commitLocal('habits', upsertLocalHabit(localDataRef.current.habits, input));
      showNotice('Habit added locally');
      return;
    }
    if (!uid) return;
    await createHabit(uid, input);
    showNotice('Habit added');
  };

  const handleUpdateHabit = async (habitId: string, input: HabitInput) => {
    if (activeLocal) {
      commitLocal('habits', upsertLocalHabit(localDataRef.current.habits, input, habitId));
      showNotice('Habit updated locally');
      return;
    }
    if (!uid) return;
    await updateHabit(uid, habitId, input);
    showNotice('Habit updated');
  };

  const handleToggleHabitDate = async (habitId: string, date: string, completed: boolean) => {
    if (activeLocal) {
      commitLocal('habitLogs', setLocalHabitCompleted(localDataRef.current.habitLogs, habitId, date, completed));
      return;
    }
    if (!uid) return;
    await setHabitLogCompleted(uid, habitId, date, completed);
  };

  const handleCreateHealthLog = async (input: HealthLogInput) => {
    if (activeLocal) {
      commitLocal('healthLogs', upsertLocalHealthLog(localDataRef.current.healthLogs, input));
      showNotice('Health measurement saved locally');
      return;
    }
    if (!uid) return;
    await createHealthLog(uid, input);
    showNotice('Health measurement saved');
  };

  const handleUpdateHealthLog = async (logId: string, input: HealthLogInput) => {
    if (activeLocal) {
      commitLocal('healthLogs', upsertLocalHealthLog(localDataRef.current.healthLogs, input, logId));
      showNotice('Health measurement updated locally');
      return;
    }
    if (!uid) return;
    await updateHealthLog(uid, logId, input);
    showNotice('Health measurement updated');
  };

  const handleSelectCharacter = async (characterId: CharacterId) => {
    const chosen = getCharacterById(characterId);
    if (activeLocal) {
      commitLocal('profile', { ...localDataRef.current.profile, characterId });
      showNotice(`${chosen.name} is now your companion`);
      return;
    }
    if (!uid) return;
    await updateUserCharacter(uid, characterId);
    setProfile((prev) => (prev ? { ...prev, characterId } : prev));
    showNotice(`${chosen.name} is now your companion`);
  };

  const handleSelectPersonality = async (personalityId: PersonalityId) => {
    const chosen = getPersonalityById(personalityId);
    if (activeLocal) {
      commitLocal('profile', { ...localDataRef.current.profile, personalityId });
      showNotice(`Switched to ${chosen.name} personality`);
      return;
    }
    if (!uid) return;
    await updateUserPersonality(uid, personalityId);
    setProfile((prev) => (prev ? { ...prev, personalityId } : prev));
    showNotice(`Switched to ${chosen.name} personality`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (activeLocal) {
      const { type, id } = deleteTarget;
      if (type === 'workout') commitLocal('workouts', localDataRef.current.workouts.filter((x) => x.id !== id));
      else if (type === 'mood') commitLocal('moods', localDataRef.current.moods.filter((x) => x.id !== id));
      else if (type === 'travel') commitLocal('travels', localDataRef.current.travels.filter((x) => x.id !== id));
      else if (type === 'alarm') commitLocal('alarms', localDataRef.current.alarms.filter((x) => x.id !== id));
      else if (type === 'affirmation') commitLocal('affirmations', localDataRef.current.affirmations.filter((x) => x.id !== id));
      else if (type === 'watch') commitLocal('watchReadings', localDataRef.current.watchReadings.filter((x) => x.id !== id));
      else if (type === 'habit') commitLocal('habits', localDataRef.current.habits.filter((x) => x.id !== id));
      else if (type === 'health') commitLocal('healthLogs', localDataRef.current.healthLogs.filter((x) => x.id !== id));
      setDeleteTarget(null);
      showNotice('Entry deleted');
      return;
    }
    if (!uid) return;
    setDeleting(true);
    try {
      const { type, id } = deleteTarget;
      if (type === 'workout') await deleteWorkout(uid, id);
      else if (type === 'mood') await deleteMood(uid, id);
      else if (type === 'travel') await deleteTravel(uid, id);
      else if (type === 'alarm') await deleteAlarm(uid, id);
      else if (type === 'affirmation') await deleteAffirmation(uid, id);
      else if (type === 'watch') await deleteWatchReading(uid, id);
      else if (type === 'habit') await deleteHabit(uid, id);
      else if (type === 'health') await deleteHealthLog(uid, id);
      setDeleteTarget(null);
      showNotice('Entry deleted');
    } catch (err) {
      setFatalDataError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveGoals = async (updates: {
    displayName: string;
    weeklyWorkoutGoalMin: number;
    weeklySessionsGoal: number;
    dailySleepGoalHours: number;
    preferredUnit: PreferredUnit;
    dailyStepGoal: number;
    dailyTravelGoalKm: number;
    heightCm?: number;
    themeMode: ThemeMode;
    accentTheme: AccentTheme;
    fontStyle: FontStyle;
    cornerStyle: CornerStyle;
    enabledModules: OptionalModule[];
    density: LayoutDensity;
    visibleWidgets: DashboardWidget[];
  }) => {
    if (activeLocal) {
      const nextProfile: UserProfile = {
        ...localDataRef.current.profile,
        ...updates,
        userId: LOCAL_USER_ID,
      };
      const nextWs = { ...localDataRef.current, profile: nextProfile };
      saveLocalWorkspace(nextWs);
      hydrateLocalState(nextWs);
      applyAppearance(
        nextProfile.themeMode ?? 'light',
        nextProfile.accentTheme ?? 'pine',
        nextProfile.fontStyle ?? 'outfit',
        nextProfile.cornerStyle ?? 'rounded'
      );
      showNotice('Customization saved locally');
      return;
    }
    if (!uid) return;
    const saved = await updateUserGoals(uid, updates);
    setProfile(saved);
    applyAppearance(
      saved.themeMode ?? 'light',
      saved.accentTheme ?? 'pine',
      saved.fontStyle ?? 'outfit',
      saved.cornerStyle ?? 'rounded'
    );
    showNotice('Customization saved');
  };

  const handleExportCsv = () => {
    const rows: string[][] = [
      ['Type', 'Date', 'Title / Mode', 'Details', 'Duration / Calm Min', 'Distance km', 'Mood / Vitals', 'Notes'],
    ];
    workouts.forEach((w) => {
      rows.push([
        'Workout',
        w.date,
        w.title,
        `${CATEGORY_LABELS[w.category]} / ${INTENSITY_LABELS[w.intensity]}`,
        String(w.durationMin),
        w.distanceKm !== undefined ? String(w.distanceKm) : '',
        `Felt ${w.feelingAfter}/5`,
        w.notes,
      ]);
    });
    moods.forEach((m) => {
      rows.push([
        'Mood',
        m.date,
        TIME_OF_DAY_LABELS[m.timeOfDay],
        m.factors.map((f) => MOOD_FACTOR_LABELS[f]).join('; '),
        String(m.mindfulnessMin),
        '',
        `Mood ${m.moodScore}/5, Energy ${m.energyScore}/5, Stress ${m.stressScore}/5`,
        m.note,
      ]);
    });
    travels.forEach((t) => {
      rows.push([
        'Travel',
        t.date,
        TRAVEL_MODE_LABELS[t.mode],
        t.source,
        String(t.durationMin),
        String(t.distanceKm),
        `~${t.stepsEst} steps`,
        t.note,
      ]);
    });
    healthLogs.forEach((h) => {
      const vitals = [
        h.weightKg !== undefined ? `${h.weightKg}kg` : '',
        h.restingHrBpm !== undefined ? `HR ${h.restingHrBpm}` : '',
        h.systolicBp !== undefined && h.diastolicBp !== undefined ? `BP ${h.systolicBp}/${h.diastolicBp}` : '',
        h.hydrationLiters !== undefined ? `${h.hydrationLiters}L` : '',
        h.spo2Pct !== undefined ? `SpO2 ${h.spo2Pct}%` : '',
      ].filter(Boolean).join(', ');
      rows.push(['Health', h.date, 'Vitals', vitals, '', '', h.recoveryScore !== undefined ? `Recovery ${h.recoveryScore}/5` : '', h.note]);
    });
    downloadCsvFile(`stride-and-still-${getTodayIso()}.csv`, rows);
    showNotice('Exported CSV');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0D1117] flex items-center justify-center">
        <div className="text-sm text-[#667085] dark:text-[#94A3B8]">Loading workspace...</div>
      </div>
    );
  }

  if (!user && !isLocalMode) {
    return (
      <SignInView
        onSignIn={handleSignIn}
        onContinueOffline={handleContinueOffline}
        cloudAvailable={cloudAvailable}
        signingIn={signingIn}
        error={authError}
      />
    );
  }

  const effectiveProfile: UserProfile = profile ?? {
    ...createDefaultLocalProfile(),
    userId: user?.uid ?? LOCAL_USER_ID,
    displayName: userDisplayName,
  };

  const enabledModuleSet = new Set<OptionalModule>(
    effectiveProfile.enabledModules ?? DEFAULT_ENABLED_MODULES
  );
  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.optionalModule || enabledModuleSet.has(item.optionalModule)
  );
  const primaryMobileTabs = [
    { id: 'today' as NavTab, label: 'Today', icon: LayoutDashboard },
    enabledModuleSet.has('habits')
      ? { id: 'habits' as NavTab, label: 'Habits', icon: CheckSquare }
      : { id: 'mood' as NavTab, label: 'Mood', icon: HeartPulse },
    { id: 'workouts' as NavTab, label: 'Workouts', icon: Activity },
    enabledModuleSet.has('health')
      ? { id: 'health' as NavTab, label: 'Health', icon: Stethoscope }
      : { id: 'insights' as NavTab, label: 'Progress', icon: BarChart3 },
  ];
  const primaryMobileTabIds = new Set(primaryMobileTabs.map((t) => t.id));
  const moreSheetItems = visibleNavItems.filter((item) => !primaryMobileTabIds.has(item.id));
  const activePresetLabel =
    audioState.activePreset === 'custom'
      ? 'Custom Mix'
      : SOUND_PRESETS.find((p) => p.id === audioState.activePreset)?.label ?? 'Soundscape';

  const initials = effectiveProfile.displayName
    .split(/\s+/)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 2);

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0D1117] text-[#111827] dark:text-[#F1F5F9] flex">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-60 md:shrink-0 bg-white dark:bg-[#161B22] border-r border-[#E4E7EC] dark:border-[#30363D] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-[#E4E7EC] dark:border-[#30363D]">
          <span className="font-display text-lg font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9] whitespace-nowrap">
            Stride &amp; Still
          </span>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {visibleNavItems.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2 min-h-[40px] text-sm font-medium rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-accent-soft text-accent-soft'
                    : 'text-[#475467] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] hover:text-[#111827] dark:hover:text-[#F1F5F9]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E4E7EC] dark:border-[#30363D] space-y-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('characters')}
            className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] transition-colors cursor-pointer text-left"
          >
            <img
              src={getCharacterById(effectiveProfile.characterId).imageUrl}
              alt={getCharacterById(effectiveProfile.characterId).name}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover object-top bg-[#F4F6F5] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#111827] dark:text-[#F1F5F9] truncate">
                {getCharacterById(effectiveProfile.characterId).name}
              </div>
              <div className="text-[11px] text-[#667085] dark:text-[#94A3B8] tabular-nums">
                Lv {levelSummary.level} · {levelSummary.totalXp.toLocaleString()} XP
              </div>
            </div>
          </button>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={workouts.length === 0 && moods.length === 0 && travels.length === 0 && healthLogs.length === 0}
            className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[38px] text-xs font-medium text-[#475467] dark:text-[#94A3B8] hover:text-[#111827] dark:hover:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] disabled:opacity-45 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Export CSV</span>
          </button>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EAECF0] dark:border-[#273142]">
            <div className="flex items-center gap-2.5 min-w-0">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={effectiveProfile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover shrink-0 bg-[#EAECF0]"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-accent text-white text-xs font-medium flex items-center justify-center shrink-0">
                  {initials || 'U'}
                </div>
              )}
              <div className="min-w-0">
                <span className="block text-xs font-medium text-[#111827] dark:text-[#F1F5F9] truncate">
                  {effectiveProfile.displayName}
                </span>
                {activeLocal && (
                  <span className="block text-[10px] text-[#667085] dark:text-[#94A3B8]">
                    On-device
                  </span>
                )}
              </div>
            </div>
            {(!activeLocal || cloudAvailable) && (
              <button
                type="button"
                onClick={() => (activeLocal ? handleOpenCloudSync() : void handleCloudSignOut())}
                aria-label={activeLocal ? 'Optional cloud sync' : 'Sign out'}
                title={activeLocal ? 'Optional cloud sync' : 'Sign out'}
                className="p-2 text-[#667085] hover:text-[#111827] dark:hover:text-white rounded-lg cursor-pointer shrink-0"
              >
                {activeLocal ? <Cloud className="w-3.5 h-3.5" /> : <LogOut className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main workspace column */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 md:pb-0">
        {/* Compact sticky top header */}
        <header className="h-14 sm:h-16 bg-white/95 dark:bg-[#161B22]/95 backdrop-blur-md border-b border-[#E4E7EC] dark:border-[#30363D] px-4 sm:px-8 flex items-center justify-between gap-3 sticky top-0 z-20">
          <div className="min-w-0 flex items-baseline gap-3">
            <h1 className="font-display text-base sm:text-lg font-semibold text-[#111827] dark:text-[#F1F5F9] whitespace-nowrap truncate">
              {VIEW_TITLES[activeTab]}
            </h1>
            <span className="hidden lg:inline text-xs text-[#667085] dark:text-[#94A3B8] whitespace-nowrap">
              {formatFullDate(getTodayIso())}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingMood(null);
                setMoodModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-[#3B5B7E] dark:text-[#93C5FD] border border-[#CBD5E1] dark:border-[#334155] hover:bg-[#EFF4F8] dark:hover:bg-[#1E293B] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Check In</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingWorkout(null);
                setWorkoutModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-white bg-accent hover:bg-accent-hover rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Log Workout</span>
              <span className="sm:hidden">Workout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-5 sm:py-7">
          {ringingAlarm && (
            <div
              role="alert"
              className="mb-5 p-4 bg-accent text-white rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="text-xs opacity-85">{ALARM_KIND_LABELS[ringingAlarm.kind]}</div>
                <div className="font-display text-lg font-semibold">{ringingAlarm.label}</div>
              </div>
              <button
                type="button"
                onClick={() => setRingingAlarm(null)}
                className="px-4 py-2 min-h-[40px] text-xs font-medium bg-white text-[#111827] rounded-lg cursor-pointer whitespace-nowrap self-start sm:self-auto"
              >
                Dismiss
              </button>
            </div>
          )}

          {audioState.isPlaying && activeTab !== 'studio' && (
            <div className="mb-4 px-4 py-2.5 bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-xl flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => enabledModuleSet.has('studio') && setActiveTab('studio')}
                className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
              >
                <Headphones className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                <span className="text-xs font-medium text-[#111827] dark:text-[#F1F5F9] truncate">
                  Playing: {activePresetLabel}
                  {audioState.sleepMinutesLeft !== null ? ` · ${audioState.sleepMinutesLeft}m left` : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={handleToggleAudioPlay}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium text-accent-soft bg-accent-soft rounded-lg cursor-pointer shrink-0"
              >
                {audioState.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>Pause</span>
              </button>
            </div>
          )}

          {notice && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 px-4 py-2 text-xs font-medium text-[#166534] dark:text-[#86EFAC] bg-[#ECFDF3] dark:bg-[#0F2A1A] border border-[#BBF7D0] dark:border-[#1E5245] rounded-lg inline-block"
            >
              {notice}
            </div>
          )}

          {activeTab === 'today' && (
            <TodayView
              profile={effectiveProfile}
              workouts={workouts}
              moods={moods}
              travels={travels}
              alarms={alarms}
              affirmations={affirmations}
              watchReadings={watchReadings}
              habits={habits}
              habitLogs={habitLogs}
              levelSummary={levelSummary}
              loading={dataLoading}
              onNavigate={setActiveTab}
              onOpenNewWorkout={() => { setEditingWorkout(null); setWorkoutModalOpen(true); }}
              onOpenNewMood={() => { setEditingMood(null); setMoodModalOpen(true); }}
              onEditWorkout={(entry) => { setEditingWorkout(entry); setWorkoutModalOpen(true); }}
              onEditMood={(entry) => { setEditingMood(entry); setMoodModalOpen(true); }}
              onToggleHabitToday={(habitId, completed) => handleToggleHabitDate(habitId, getTodayIso(), completed)}
              onDeleteRequest={(type, id, label) => setDeleteTarget({ type, id, label })}
              onLoadSample={async () => {
                if (activeLocal) {
                  hydrateLocalState(buildLocalSampleData(localDataRef.current));
                  showNotice('Loaded sample week locally');
                  return;
                }
                if (!uid) return;
                setLoadingSample(true);
                try { await loadSampleWeek(uid); showNotice('Loaded sample week'); }
                catch (err) { setFatalDataError(err instanceof Error ? err : new Error(String(err))); }
                finally { setLoadingSample(false); }
              }}
              loadingSample={loadingSample}
            />
          )}

          {activeTab === 'characters' && (
            <CharactersView
              profile={effectiveProfile}
              workouts={workouts}
              moods={moods}
              habits={habits}
              habitLogs={habitLogs}
              levelSummary={levelSummary}
              onSelectCharacter={handleSelectCharacter}
              onSelectPersonality={handleSelectPersonality}
            />
          )}

          {activeTab === 'habits' && (
            <HabitsView
              habits={habits}
              habitLogs={habitLogs}
              levelSummary={levelSummary}
              loading={dataLoading}
              onCreateHabit={handleCreateHabit}
              onUpdateHabit={handleUpdateHabit}
              onToggleHabitDate={handleToggleHabitDate}
              onDeleteRequest={(type, id, label) => setDeleteTarget({ type, id, label })}
            />
          )}

          {activeTab === 'workouts' && (
            <WorkoutsView
              profile={effectiveProfile}
              workouts={workouts}
              loading={dataLoading}
              onOpenNewWorkout={() => { setEditingWorkout(null); setWorkoutModalOpen(true); }}
              onEditWorkout={(entry) => { setEditingWorkout(entry); setWorkoutModalOpen(true); }}
              onDeleteRequest={(type, id, label) => setDeleteTarget({ type, id, label })}
              onQuickLogWorkout={(input) => handleSaveWorkout(input)}
            />
          )}

          {activeTab === 'mood' && (
            <MoodView
              moods={moods}
              loading={dataLoading}
              onOpenNewMood={() => { setEditingMood(null); setMoodModalOpen(true); }}
              onEditMood={(entry) => { setEditingMood(entry); setMoodModalOpen(true); }}
              onDeleteRequest={(type, id, label) => setDeleteTarget({ type, id, label })}
            />
          )}

          {activeTab === 'health' && (
            <HealthView
              profile={effectiveProfile}
              healthLogs={healthLogs}
              loading={dataLoading}
              onCreateHealthLog={handleCreateHealthLog}
              onUpdateHealthLog={handleUpdateHealthLog}
              onDeleteRequest={(type, id, label) => setDeleteTarget({ type, id, label })}
            />
          )}

          {activeTab === 'travel' && (
            <TravelView
              profile={effectiveProfile}
              travels={travels}
              loading={dataLoading}
              onSaveTravel={handleSaveTravel}
              onDeleteRequest={(type, id, label) => setDeleteTarget({ type, id, label })}
            />
          )}

          {activeTab === 'routines' && (
            <RoutinesView
              alarms={alarms}
              affirmations={affirmations}
              loading={dataLoading}
              onCreateAlarm={handleCreateAlarm}
              onToggleAlarm={handleToggleAlarm}
              onDeleteRequest={(type, id, label) => setDeleteTarget({ type, id, label })}
              onCreateAffirmation={handleCreateAffirmation}
              onToggleFavorite={handleToggleFavorite}
            />
          )}

          {activeTab === 'watch' && (
            <WatchView
              readings={watchReadings}
              loading={dataLoading}
              onSaveReading={handleSaveWatch}
              onDeleteRequest={(type, id, label) => setDeleteTarget({ type, id, label })}
            />
          )}

          {activeTab === 'studio' && (
            <StudioView
              audio={audioState}
              onTogglePlay={handleToggleAudioPlay}
              onSetMasterVolume={handleSetMasterVolume}
              onSetChannelVolume={handleSetChannelVolume}
              onApplyPreset={handleApplyPreset}
              onSetSleepTimer={handleSetSleepTimer}
            />
          )}

          {activeTab === 'insights' && (
            <InsightsView
              profile={effectiveProfile}
              workouts={workouts}
              moods={moods}
              travels={travels}
              habitLogs={habitLogs}
              levelSummary={levelSummary}
              loading={dataLoading}
              onPreviewAppearance={applyAppearance}
              onSaveGoals={handleSaveGoals}
            />
          )}
        </main>
      </div>

      {/* Mobile bottom tab bar (compact, <=15% aggregate sticky height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 pb-safe bg-white/95 dark:bg-[#161B22]/95 backdrop-blur-md border-t border-[#E4E7EC] dark:border-[#30363D] grid grid-cols-5"
      >
        {primaryMobileTabs.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => { setActiveTab(id); setMobileMenuOpen(false); }}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active ? 'text-accent' : 'text-[#667085] dark:text-[#94A3B8]'
              }`}
            >
              <Icon className="w-[19px] h-[19px]" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            !primaryMobileTabIds.has(activeTab)
              ? 'text-accent'
              : 'text-[#667085] dark:text-[#94A3B8]'
          }`}
        >
          <Menu className="w-[19px] h-[19px]" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile bottom sheet menu */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/45 flex items-end"
          role="dialog"
          aria-modal="true"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full bg-white dark:bg-[#161B22] rounded-t-3xl p-5 pb-safe space-y-4 border-t border-[#E4E7EC] dark:border-[#30363D]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-[#D0D5DD] dark:bg-[#475569] rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={getCharacterById(effectiveProfile.characterId).imageUrl}
                  alt={getCharacterById(effectiveProfile.characterId).name}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-xl object-cover object-top bg-[#F4F6F5] shrink-0"
                />
                <div>
                  <div className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    {getCharacterById(effectiveProfile.characterId).name}
                  </div>
                  <div className="text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
                    Level {levelSummary.level} · {levelSummary.totalXp.toLocaleString()} XP
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#667085] rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1 max-h-[45vh] overflow-y-auto">
              {moreSheetItems.map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => { setActiveTab(id); setMobileMenuOpen(false); }}
                  className="w-full min-h-[46px] px-4 flex items-center gap-3 text-sm font-medium text-[#111827] dark:text-[#F1F5F9] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-xl"
                >
                  <Icon className="w-4 h-4 text-[#667085]" />
                  <span>{VIEW_TITLES[id]}</span>
                </button>
              ))}
            </div>
            <div className="pt-2 border-t border-[#EAECF0] dark:border-[#273142] space-y-2.5">
              <PWAInstallButton />
              <div className={(!activeLocal || cloudAvailable) ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-1 gap-2'}>
                <button
                  type="button"
                  onClick={() => { handleExportCsv(); setMobileMenuOpen(false); }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 text-xs font-medium text-[#344054] dark:text-[#E2E8F0] border border-[#D0D5DD] dark:border-[#30363D] rounded-xl"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
                {(!activeLocal || cloudAvailable) && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      if (activeLocal) handleOpenCloudSync();
                      else void handleCloudSignOut();
                    }}
                    className={`min-h-[44px] inline-flex items-center justify-center gap-2 text-xs font-medium rounded-xl border ${
                      activeLocal
                        ? 'text-[#344054] dark:text-[#E2E8F0] border-[#D0D5DD] dark:border-[#30363D]'
                        : 'text-[#B91C1C] border-[#FECACA] dark:border-[#7F1D1D]'
                    }`}
                  >
                    {activeLocal ? <Cloud className="w-3.5 h-3.5" /> : <LogOut className="w-3.5 h-3.5" />}
                    <span>{activeLocal ? 'Cloud sync' : 'Sign out'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <OfflineIndicator isLocalMode={activeLocal} />

      <WorkoutModal
        isOpen={workoutModalOpen}
        onClose={() => { setWorkoutModalOpen(false); setEditingWorkout(null); }}
        onSave={handleSaveWorkout}
        editingEntry={editingWorkout}
        preferredUnit={effectiveProfile.preferredUnit}
      />

      <MoodModal
        isOpen={moodModalOpen}
        onClose={() => { setMoodModalOpen(false); setEditingMood(null); }}
        onSave={handleSaveMood}
        editingEntry={editingMood}
      />

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/45 p-4"
          role="alertdialog"
          aria-modal="true"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Delete entry?
            </h2>
            <p className="mt-2 text-sm text-[#475467] dark:text-[#CBD5E1] leading-relaxed">
              This will permanently remove <span className="font-medium">{deleteTarget.label}</span>.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 min-h-[40px] text-sm font-medium text-[#475467] dark:text-[#CBD5E1] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="px-4 py-2 min-h-[40px] text-sm font-medium text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FitnessTrackerApp />
    </ErrorBoundary>
  );
}
