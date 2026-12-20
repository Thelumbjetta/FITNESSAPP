import type { Timestamp } from 'firebase/firestore';

export type WorkoutCategory = 'strength' | 'cardio' | 'mobility' | 'sport' | 'walk';
export type WorkoutIntensity = 'light' | 'moderate' | 'vigorous';
export type TimeOfDay = 'morning' | 'afternoon' | 'evening';
export type PreferredUnit = 'km' | 'mi';
export type ThemeMode = 'light' | 'dark';
export type AccentTheme = 'pine' | 'slate' | 'teal' | 'stone' | 'plum';
export type FontStyle = 'outfit' | 'editorial' | 'manrope';
export type CornerStyle = 'rounded' | 'soft' | 'sharp';
export type OptionalModule = 'characters' | 'habits' | 'health' | 'travel' | 'routines' | 'watch' | 'studio';
export type LayoutDensity = 'comfortable' | 'compact';
export type DashboardWidget =
  | 'level'
  | 'habits'
  | 'goals'
  | 'motivation'
  | 'travel'
  | 'watch'
  | 'alarms'
  | 'today';

export type TravelMode = 'walk' | 'run' | 'cycle' | 'drive' | 'transit';
export type TravelSource = 'gps' | 'manual';

export type AlarmKind = 'alarm' | 'reminder' | 'hydration' | 'movement' | 'mindfulness';
export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type HabitCategory = 'fitness' | 'mind' | 'nutrition' | 'sleep' | 'hydration' | 'recovery';

export type MoodFactor =
  | 'sleep'
  | 'work'
  | 'exercise'
  | 'social'
  | 'outdoors'
  | 'nutrition'
  | 'recovery'
  | 'screen_time';

export type NavTab =
  | 'today'
  | 'characters'
  | 'habits'
  | 'workouts'
  | 'mood'
  | 'health'
  | 'travel'
  | 'routines'
  | 'watch'
  | 'studio'
  | 'insights';

export const SCHEMA_LIMITS = {
  idMaxLength: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  datePattern: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  timePattern: /^([01][0-9]|2[0-3]):[0-5][0-9]$/,
  displayNameMaxLength: 80,
  workoutTitleMaxLength: 80,
  workoutNotesMaxLength: 500,
  workoutDurationMin: 1,
  workoutDurationMax: 600,
  workoutDistanceMaxKm: 500,
  workoutCaloriesMax: 6000,
  moodNoteMaxLength: 1000,
  sleepHoursMax: 24,
  mindfulnessMaxMin: 300,
  maxFactors: 8,
  weeklyGoalMinLower: 30,
  weeklyGoalMinUpper: 1500,
  weeklySessionsMin: 1,
  weeklySessionsMax: 21,
  dailySleepGoalMin: 4,
  dailySleepGoalMax: 12,
  dailyStepGoalMin: 1000,
  dailyStepGoalMax: 50000,
  dailyTravelGoalMinKm: 0.5,
  dailyTravelGoalMaxKm: 200,
  heightCmMin: 100,
  heightCmMax: 250,
  travelNoteMaxLength: 300,
  travelDistanceMaxKm: 2000,
  travelDurationMaxMin: 1440,
  alarmLabelMaxLength: 60,
  affirmationTextMaxLength: 240,
  affirmationAuthorMaxLength: 60,
  watchDeviceNameMaxLength: 80,
  habitTitleMaxLength: 60,
  habitTargetLabelMaxLength: 32,
  habitCueMaxLength: 80,
  healthNoteMaxLength: 400,
  weightKgMin: 20,
  weightKgMax: 350,
  restingHrMin: 30,
  restingHrMax: 200,
  systolicMin: 60,
  systolicMax: 260,
  diastolicMin: 30,
  diastolicMax: 160,
  hydrationMaxL: 15,
  spo2Min: 70,
  spo2Max: 100,
  bodyTempMinC: 34,
  bodyTempMaxC: 42,
} as const;

export const ALLOWED_CATEGORIES: readonly WorkoutCategory[] = [
  'strength',
  'cardio',
  'mobility',
  'sport',
  'walk',
];
export const ALLOWED_INTENSITIES: readonly WorkoutIntensity[] = ['light', 'moderate', 'vigorous'];
export const ALLOWED_TIMES_OF_DAY: readonly TimeOfDay[] = ['morning', 'afternoon', 'evening'];
export const ALLOWED_MOOD_FACTORS: readonly MoodFactor[] = [
  'sleep',
  'work',
  'exercise',
  'social',
  'outdoors',
  'nutrition',
  'recovery',
  'screen_time',
];
export const ALLOWED_TRAVEL_MODES: readonly TravelMode[] = ['walk', 'run', 'cycle', 'drive', 'transit'];
export const ALLOWED_ALARM_KINDS: readonly AlarmKind[] = [
  'alarm',
  'reminder',
  'hydration',
  'movement',
  'mindfulness',
];
export const ALLOWED_HABIT_CATEGORIES: readonly HabitCategory[] = [
  'fitness',
  'mind',
  'nutrition',
  'sleep',
  'hydration',
  'recovery',
];
export const ALLOWED_DAY_KEYS: readonly DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const ALLOWED_ACCENT_THEMES: readonly AccentTheme[] = ['pine', 'slate', 'teal', 'stone', 'plum'];
export const ALLOWED_FONT_STYLES: readonly FontStyle[] = ['outfit', 'editorial', 'manrope'];
export const ALLOWED_CORNER_STYLES: readonly CornerStyle[] = ['rounded', 'soft', 'sharp'];
export const ALLOWED_OPTIONAL_MODULES: readonly OptionalModule[] = [
  'characters',
  'habits',
  'health',
  'travel',
  'routines',
  'watch',
  'studio',
];
export const DEFAULT_ENABLED_MODULES: OptionalModule[] = [
  'characters',
  'habits',
  'health',
  'travel',
  'routines',
  'watch',
  'studio',
];
export const ALLOWED_WIDGETS: readonly DashboardWidget[] = [
  'level',
  'habits',
  'goals',
  'motivation',
  'travel',
  'watch',
  'alarms',
  'today',
];

export const DEFAULT_VISIBLE_WIDGETS: DashboardWidget[] = [
  'level',
  'habits',
  'goals',
  'motivation',
  'travel',
  'watch',
  'alarms',
  'today',
];

export interface UserProfile {
  userId: string;
  displayName: string;
  weeklyWorkoutGoalMin: number;
  weeklySessionsGoal: number;
  dailySleepGoalHours: number;
  preferredUnit: PreferredUnit;
  dailyStepGoal?: number;
  dailyTravelGoalKm?: number;
  heightCm?: number;
  characterId?: 'kai' | 'mira' | 'devon' | 'rowan';
  personalityId?: 'encouraging' | 'direct' | 'calm' | 'playful' | 'analytical';
  themeMode?: ThemeMode;
  accentTheme?: AccentTheme;
  fontStyle?: FontStyle;
  cornerStyle?: CornerStyle;
  enabledModules?: OptionalModule[];
  density?: LayoutDensity;
  visibleWidgets?: DashboardWidget[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkoutEntry {
  id: string;
  userId: string;
  date: string;
  title: string;
  category: WorkoutCategory;
  durationMin: number;
  intensity: WorkoutIntensity;
  distanceKm?: number;
  caloriesEst?: number;
  feelingAfter: number;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkoutInput {
  date: string;
  title: string;
  category: WorkoutCategory;
  durationMin: number;
  intensity: WorkoutIntensity;
  distanceKm?: number;
  caloriesEst?: number;
  feelingAfter: number;
  notes: string;
}

export interface MoodEntry {
  id: string;
  userId: string;
  date: string;
  timeOfDay: TimeOfDay;
  moodScore: number;
  energyScore: number;
  stressScore: number;
  sleepHours: number;
  mindfulnessMin: number;
  factors: MoodFactor[];
  note: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MoodInput {
  date: string;
  timeOfDay: TimeOfDay;
  moodScore: number;
  energyScore: number;
  stressScore: number;
  sleepHours: number;
  mindfulnessMin: number;
  factors: MoodFactor[];
  note: string;
}

export interface TravelEntry {
  id: string;
  userId: string;
  date: string;
  mode: TravelMode;
  distanceKm: number;
  durationMin: number;
  avgSpeedKmh: number;
  stepsEst: number;
  source: TravelSource;
  note: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TravelInput {
  date: string;
  mode: TravelMode;
  distanceKm: number;
  durationMin: number;
  avgSpeedKmh: number;
  stepsEst: number;
  source: TravelSource;
  note: string;
}

export interface AlarmEntry {
  id: string;
  userId: string;
  label: string;
  time: string;
  kind: AlarmKind;
  days: DayKey[];
  enabled: boolean;
  soundEnabled: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AlarmInput {
  label: string;
  time: string;
  kind: AlarmKind;
  days: DayKey[];
  enabled: boolean;
  soundEnabled: boolean;
}

export interface AffirmationEntry {
  id: string;
  userId: string;
  text: string;
  author: string;
  favorite: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WatchReading {
  id: string;
  userId: string;
  date: string;
  deviceName: string;
  heartRateBpm?: number;
  steps?: number;
  activeCalories?: number;
  batteryPct?: number;
  source: 'bluetooth' | 'manual';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WatchReadingInput {
  date: string;
  deviceName: string;
  heartRateBpm?: number;
  steps?: number;
  activeCalories?: number;
  batteryPct?: number;
  source: 'bluetooth' | 'manual';
}

export interface HabitEntry {
  id: string;
  userId: string;
  title: string;
  category: HabitCategory;
  frequencyPerWeek: number;
  targetLabel: string;
  cue: string;
  archived: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface HabitInput {
  title: string;
  category: HabitCategory;
  frequencyPerWeek: number;
  targetLabel: string;
  cue: string;
  archived?: boolean;
}

export interface HabitLog {
  id: string;
  userId: string;
  habitId: string;
  date: string;
  completed: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface HealthLog {
  id: string;
  userId: string;
  date: string;
  weightKg?: number;
  restingHrBpm?: number;
  systolicBp?: number;
  diastolicBp?: number;
  hydrationLiters?: number;
  spo2Pct?: number;
  bodyTempC?: number;
  painLevel?: number;
  recoveryScore?: number;
  note: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface HealthLogInput {
  date: string;
  weightKg?: number;
  restingHrBpm?: number;
  systolicBp?: number;
  diastolicBp?: number;
  hydrationLiters?: number;
  spo2Pct?: number;
  bodyTempC?: number;
  painLevel?: number;
  recoveryScore?: number;
  note: string;
}

export const CATEGORY_LABELS: Record<WorkoutCategory, string> = {
  strength: 'Strength',
  cardio: 'Cardio',
  mobility: 'Mobility',
  sport: 'Sport',
  walk: 'Walk',
};

export const CATEGORY_COLORS: Record<WorkoutCategory, string> = {
  strength: '#1E5245',
  cardio: '#2F6F60',
  mobility: '#5B8077',
  sport: '#3B5B7E',
  walk: '#7A93AC',
};

export const HABIT_CATEGORY_LABELS: Record<HabitCategory, string> = {
  fitness: 'Movement',
  mind: 'Mindfulness',
  nutrition: 'Nutrition',
  sleep: 'Sleep',
  hydration: 'Hydration',
  recovery: 'Recovery',
};

export const INTENSITY_LABELS: Record<WorkoutIntensity, string> = {
  light: 'Light',
  moderate: 'Moderate',
  vigorous: 'Vigorous',
};

export const TIME_OF_DAY_LABELS: Record<TimeOfDay, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
};

export const MOOD_FACTOR_LABELS: Record<MoodFactor, string> = {
  sleep: 'Sleep',
  work: 'Work',
  exercise: 'Exercise',
  social: 'Social',
  outdoors: 'Outdoors',
  nutrition: 'Nutrition',
  recovery: 'Recovery',
  screen_time: 'Screen Time',
};

export const TRAVEL_MODE_LABELS: Record<TravelMode, string> = {
  walk: 'Walk',
  run: 'Run',
  cycle: 'Cycle',
  drive: 'Drive',
  transit: 'Transit',
};

export const ALARM_KIND_LABELS: Record<AlarmKind, string> = {
  alarm: 'Alarm',
  reminder: 'Reminder',
  hydration: 'Hydration',
  movement: 'Movement',
  mindfulness: 'Calm Break',
};

export const DAY_KEY_LABELS: Record<DayKey, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
};

export const ACCENT_THEME_META: Record<AccentTheme, { label: string; swatch: string }> = {
  pine: { label: 'Forest Pine', swatch: '#1E5245' },
  slate: { label: 'Ocean Slate', swatch: '#2C4C6B' },
  teal: { label: 'Deep Teal', swatch: '#0F5F63' },
  stone: { label: 'Warm Stone', swatch: '#44403C' },
  plum: { label: 'Plum Ink', swatch: '#5E3857' },
};

export const FONT_STYLE_META: Record<FontStyle, { label: string; sample: string }> = {
  outfit: { label: 'Outfit', sample: 'Clean & modern' },
  editorial: { label: 'Editorial', sample: 'Warm serif' },
  manrope: { label: 'Manrope', sample: 'Crisp geometric' },
};

export const CORNER_STYLE_META: Record<CornerStyle, { label: string }> = {
  rounded: { label: 'Rounded' },
  soft: { label: 'Soft' },
  sharp: { label: 'Sharp' },
};

export const MODULE_LABELS: Record<OptionalModule, { label: string; description: string }> = {
  characters: { label: 'Companions', description: 'Characters & personalities' },
  habits: { label: 'Healthy Habits', description: 'Checklists & heatmaps' },
  health: { label: 'Health Vitals', description: 'BP, RHR, weight & recovery' },
  travel: { label: 'Travel Distance', description: 'GPS & manual trip logs' },
  routines: { label: 'Alarms & Quotes', description: 'Reminders & motivation' },
  watch: { label: 'Smartwatch', description: 'Bluetooth & manual sync' },
  studio: { label: 'Sound & Focus', description: 'Music, breathing & timers' },
};

export const WIDGET_LABELS: Record<DashboardWidget, string> = {
  level: 'Level & XP Progress',
  habits: 'Daily Habits Checklist',
  goals: 'Weekly Goals',
  motivation: 'Daily Motivation',
  travel: 'Travel Distance',
  watch: 'Smartwatch Summary',
  alarms: 'Next Alarm & Reminders',
  today: 'Today Movement & Mood',
};

export const MOOD_LABELS: Record<number, string> = {
  1: 'Low',
  2: 'Heavy',
  3: 'Steady',
  4: 'Good',
  5: 'Great',
};
export const ENERGY_LABELS: Record<number, string> = {
  1: 'Drained',
  2: 'Low',
  3: 'Balanced',
  4: 'Alert',
  5: 'Energized',
};
export const STRESS_LABELS: Record<number, string> = {
  1: 'Calm',
  2: 'Mild',
  3: 'Moderate',
  4: 'Tense',
  5: 'High',
};
export const FEELING_AFTER_LABELS: Record<number, string> = {
  1: 'Worn out',
  2: 'Tired',
  3: 'Okay',
  4: 'Refreshed',
  5: 'Energized',
};
export const RECOVERY_LABELS: Record<number, string> = {
  1: 'Very Fatigued',
  2: 'Fatigued',
  3: 'Moderate',
  4: 'Recovered',
  5: 'Peak Ready',
};
export const PAIN_LABELS: Record<number, string> = {
  1: 'None',
  2: 'Mild',
  3: 'Moderate',
  4: 'Noticeable',
  5: 'High',
};

export const HABIT_STARTER_TEMPLATES: Array<{
  title: string;
  category: HabitCategory;
  frequencyPerWeek: number;
  targetLabel: string;
  cue: string;
}> = [
  {
    title: 'Drink water on waking',
    category: 'hydration',
    frequencyPerWeek: 7,
    targetLabel: '500 ml',
    cue: 'Right after getting out of bed',
  },
  {
    title: 'Brisk daylight walk',
    category: 'fitness',
    frequencyPerWeek: 5,
    targetLabel: '20 min',
    cue: 'After lunch break',
  },
  {
    title: 'Mobility & stretching',
    category: 'recovery',
    frequencyPerWeek: 5,
    targetLabel: '10 min',
    cue: 'After shutting down work',
  },
  {
    title: 'Slow breathing reset',
    category: 'mind',
    frequencyPerWeek: 7,
    targetLabel: '5 min',
    cue: 'Before afternoon coffee',
  },
  {
    title: 'Screens off before bed',
    category: 'sleep',
    frequencyPerWeek: 6,
    targetLabel: '30 min',
    cue: 'When evening alarm rings',
  },
  {
    title: 'Protein-rich breakfast',
    category: 'nutrition',
    frequencyPerWeek: 6,
    targetLabel: '25 g+',
    cue: 'First meal of the day',
  },
];

export const BUILT_IN_MOTIVATION: Array<{ id: string; text: string; author: string }> = [
  { id: 'q1', text: 'Consistency builds what intensity can only glimpse.', author: 'Daily Reminder' },
  { id: 'q2', text: 'A calm mind recovers faster and notices what matters.', author: 'Daily Reminder' },
  { id: 'q3', text: 'Ten honest minutes of movement beat zero perfect plans.', author: 'Daily Reminder' },
  { id: 'q4', text: 'Rest is part of training, not the absence of it.', author: 'Daily Reminder' },
  { id: 'q5', text: 'Notice how you feel after moving, not just before you start.', author: 'Daily Reminder' },
  { id: 'q6', text: 'Slow steady steps carried far always add up.', author: 'Daily Reminder' },
  { id: 'q7', text: 'Protect your sleep like you protect your schedule.', author: 'Daily Reminder' },
  { id: 'q8', text: 'Strong bodies grow from repeated quiet decisions.', author: 'Daily Reminder' },
];

export function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function getOffsetDateIso(daysAgo: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getCurrentDayKey(): DayKey {
  const map: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return map[new Date().getDay()];
}

export function formatShortDate(iso: string): string {
  if (!SCHEMA_LIMITS.datePattern.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatWeekdayShort(iso: string): string {
  if (!SCHEMA_LIMITS.datePattern.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short' });
}

export function formatFullDate(iso: string): string {
  if (!SCHEMA_LIMITS.datePattern.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatTime12h(hhmm: string): string {
  if (!SCHEMA_LIMITS.timePattern.test(hhmm)) return hhmm;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${period}`;
}

export function formatDistance(distanceKm: number, unit: PreferredUnit): string {
  if (unit === 'mi') return `${(distanceKm * 0.621371).toFixed(2)} mi`;
  return `${distanceKm.toFixed(2)} km`;
}

export function formatSpeed(speedKmh: number, unit: PreferredUnit): string {
  if (unit === 'mi') return `${(speedKmh * 0.621371).toFixed(1)} mph`;
  return `${speedKmh.toFixed(1)} km/h`;
}

export function estimateStepsFromDistance(distanceKm: number, mode: TravelMode): number {
  if (mode === 'walk') return Math.round(distanceKm * 1312);
  if (mode === 'run') return Math.round(distanceKm * 1050);
  return 0;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getDefaultTimeOfDay(): TimeOfDay {
  const hour = new Date().getHours();
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

export function computeStreakDays(
  workouts: WorkoutEntry[],
  moods: MoodEntry[],
  habitLogs: HabitLog[] = []
): number {
  const activeDates = new Set<string>();
  workouts.forEach((w) => activeDates.add(w.date));
  moods.forEach((m) => activeDates.add(m.date));
  habitLogs.forEach((h) => {
    if (h.completed) activeDates.add(h.date);
  });
  if (activeDates.size === 0) return 0;

  let streak = 0;
  let offset = activeDates.has(getTodayIso()) ? 0 : activeDates.has(getOffsetDateIso(1)) ? 1 : -1;
  if (offset < 0) return 0;

  while (activeDates.has(getOffsetDateIso(offset))) {
    streak += 1;
    offset += 1;
  }
  return streak;
}

export function computeHabitStreak(habitId: string, habitLogs: HabitLog[]): number {
  const dates = new Set(
    habitLogs.filter((l) => l.habitId === habitId && l.completed).map((l) => l.date)
  );
  if (dates.size === 0) return 0;
  let streak = 0;
  let offset = dates.has(getTodayIso()) ? 0 : dates.has(getOffsetDateIso(1)) ? 1 : -1;
  if (offset < 0) return 0;
  while (dates.has(getOffsetDateIso(offset))) {
    streak += 1;
    offset += 1;
  }
  return streak;
}

export function classifyBloodPressure(systolic?: number, diastolic?: number): {
  label: string;
  tone: string;
} {
  if (systolic === undefined || diastolic === undefined) {
    return { label: 'Not recorded', tone: 'text-[#667085] dark:text-[#94A3B8]' };
  }
  if (systolic < 120 && diastolic < 80) {
    return { label: 'Normal', tone: 'text-[#166534] dark:text-[#86EFAC]' };
  }
  if (systolic >= 120 && systolic <= 129 && diastolic < 80) {
    return { label: 'Elevated', tone: 'text-[#B45309] dark:text-[#FCD34D]' };
  }
  if (systolic >= 140 || diastolic >= 90) {
    return { label: 'High (Stage 2)', tone: 'text-[#B91C1C] dark:text-[#FCA5A5]' };
  }
  return { label: 'High (Stage 1)', tone: 'text-[#B45309] dark:text-[#FCD34D]' };
}

export function classifyRestingHr(bpm?: number): { label: string; tone: string } {
  if (bpm === undefined) return { label: 'Not recorded', tone: 'text-[#667085] dark:text-[#94A3B8]' };
  if (bpm < 60) return { label: 'Low / Athletic', tone: 'text-[#166534] dark:text-[#86EFAC]' };
  if (bpm <= 80) return { label: 'Normal', tone: 'text-[#166534] dark:text-[#86EFAC]' };
  if (bpm <= 95) return { label: 'Slightly Elevated', tone: 'text-[#B45309] dark:text-[#FCD34D]' };
  return { label: 'Elevated', tone: 'text-[#B91C1C] dark:text-[#FCA5A5]' };
}

export function classifyBmi(weightKg?: number, heightCm?: number): {
  bmi: number | null;
  label: string;
  tone: string;
} {
  if (!weightKg || !heightCm || heightCm < 100) {
    return { bmi: null, label: 'Add height in Customize', tone: 'text-[#667085] dark:text-[#94A3B8]' };
  }
  const heightM = heightCm / 100;
  const bmi = Math.round((weightKg / (heightM * heightM)) * 10) / 10;
  if (bmi < 18.5) return { bmi, label: 'Underweight', tone: 'text-[#3B5B7E] dark:text-[#93C5FD]' };
  if (bmi < 25) return { bmi, label: 'Healthy range', tone: 'text-[#166534] dark:text-[#86EFAC]' };
  if (bmi < 30) return { bmi, label: 'Overweight', tone: 'text-[#B45309] dark:text-[#FCD34D]' };
  return { bmi, label: 'Obese range', tone: 'text-[#B91C1C] dark:text-[#FCA5A5]' };
}

export function getMoodToneClasses(score: number): string {
  if (score >= 4) return 'text-[#166534] dark:text-[#86EFAC]';
  if (score >= 3) return 'text-[#3B5B7E] dark:text-[#93C5FD]';
  if (score >= 2) return 'text-[#B45309] dark:text-[#FCD34D]';
  return 'text-[#B91C1C] dark:text-[#FCA5A5]';
}

export function getStressToneClasses(score: number): string {
  if (score <= 2) return 'text-[#166534] dark:text-[#86EFAC]';
  if (score === 3) return 'text-[#3B5B7E] dark:text-[#93C5FD]';
  if (score === 4) return 'text-[#B45309] dark:text-[#FCD34D]';
  return 'text-[#B91C1C] dark:text-[#FCA5A5]';
}

export function getStartOfWeekIso(): string {
  const now = new Date();
  now.setHours(12, 0, 0, 0);
  const day = now.getDay();
  const diff = day === 0 ? 6 : day - 1;
  now.setDate(now.getDate() - diff);
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function downloadCsvFile(filename: string, rows: string[][]): void {
  const escapeCell = (value: string) => {
    const str = value.replace(/"/g, '""');
    return /[",\n\r]/.test(str) ? `"${str}"` : str;
  };
  const csv = rows.map((row) => row.map(escapeCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
