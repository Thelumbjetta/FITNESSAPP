export type CharacterId = 'kai' | 'mira' | 'devon' | 'rowan';
export type PersonalityId = 'encouraging' | 'direct' | 'calm' | 'playful' | 'analytical';

export interface CharacterStage {
  minLevel: number;
  title: string;
  description: string;
}

export interface CompanionPersonality {
  id: PersonalityId;
  name: string;
  tagline: string;
  traits: string;
  description: string;
  messages: {
    active: string;
    rest: string;
    lowMood: string;
    highStreak: string;
    habitsComplete: string;
  };
}

export interface CompanionCharacter {
  id: CharacterId;
  name: string;
  role: string;
  focusPillar: string;
  defaultPersonality: PersonalityId;
  accentColor: string;
  imageUrl: string;
  bio: string;
  greetingActive: string;
  greetingRest: string;
  greetingLowMood: string;
  greetingHighStreak: string;
}

export const CHARACTER_STAGES: readonly CharacterStage[] = [
  { minLevel: 1, title: 'First Steps', description: 'Building the habit of showing up and logging honestly.' },
  { minLevel: 3, title: 'Focused', description: 'Turning daily check-ins and movement into a weekly rhythm.' },
  { minLevel: 5, title: 'Steady', description: 'Consistent habits keep momentum alive even on busy days.' },
  { minLevel: 8, title: 'Balanced', description: 'Physical training, recovery, and calm headspace move together.' },
  { minLevel: 12, title: 'Mastery', description: 'A grounded long-term system built on quiet daily discipline.' },
];

export const COMPANION_PERSONALITIES: readonly CompanionPersonality[] = [
  {
    id: 'encouraging',
    name: 'Supportive',
    tagline: 'Warm, uplifting, patient',
    traits: 'Encouraging · Gentle · Celebrates small wins',
    description: 'Focuses on progress over perfection and helps you bounce back warmly on tough days.',
    messages: {
      active: 'You showed up and put the work in today. Be proud of keeping that promise to yourself.',
      rest: 'Rest days belong in every strong routine. Whenever you are ready, one small step counts.',
      lowMood: 'Today feels heavy, and that is okay. Be kind to yourself—just checking in is already a win.',
      highStreak: 'Look at the streak you have built. Your steady effort is quietly paying off.',
      habitsComplete: 'Every single habit checked off today. You gave yourself a really solid day.',
    },
  },
  {
    id: 'direct',
    name: 'Direct',
    tagline: 'Clear, grounded, focused',
    traits: 'Concise · Accountable · Action-first',
    description: 'Skips the fluff and gives straight cues to help you follow through on what you set out to do.',
    messages: {
      active: 'Session logged. Now drink water, protect your sleep tonight, and knock out your habits.',
      rest: 'No workout on the board yet. Ten minutes of movement beats zero. Keep the line moving.',
      lowMood: 'Low energy happens. Drop the intensity, do one non-negotiable habit, and move on.',
      highStreak: 'Streak intact. Discipline stays easy when you keep decisions simple. Stay on it.',
      habitsComplete: 'All daily habits done. That is standard execution—repeat it tomorrow.',
    },
  },
  {
    id: 'calm',
    name: 'Calm',
    tagline: 'Unrushed, mindful, balanced',
    traits: 'Reflective · Steady · Recovery-minded',
    description: 'Reminds you to breathe, notice how your body feels, and build habits without burning out.',
    messages: {
      active: 'Notice how your shoulders and mind feel now that you moved. Let the body settle.',
      rest: 'Stillness restores capacity. A slow walk or five quiet breaths is plenty for today.',
      lowMood: 'No need to fix everything tonight. Write one honest note and give yourself space to rest.',
      highStreak: 'A calm rhythm lasts longer than intensity. Notice how effortless consistency starts to feel.',
      habitsComplete: 'Your daily anchors are complete. Let the rest of the evening be light and quiet.',
    },
  },
  {
    id: 'playful',
    name: 'Playful',
    tagline: 'Upbeat, light, energizing',
    traits: 'Cheerful · Witty · XP-minded',
    description: 'Keeps tracking light-hearted so daily habits and check-ins feel like momentum, not chores.',
    messages: {
      active: 'Nice work—another workout banked and XP on the scoreboard. Future you sends a high five.',
      rest: 'Zero pressure, but even a sneaky coffee walk counts toward your daily XP meter.',
      lowMood: 'Mood meter dipped today—totally allowed. Grab a snack, stretch like a cat, and reset.',
      highStreak: 'Streak engine humming! You are officially making consistency look easy.',
      habitsComplete: 'Clean sweep on today’s habits! That is a full gold-star kind of day.',
    },
  },
  {
    id: 'analytical',
    name: 'Analytical',
    tagline: 'Data-led, objective, clear',
    traits: 'Measured · Pattern-focused · Precise',
    description: 'Highlights trends, streaks, and correlations so you can adjust training and recovery with evidence.',
    messages: {
      active: 'Workout logged for today. Check how your mood and resting energy respond over the next 24 hours.',
      rest: 'No session recorded yet today. Even 20 minutes of light movement lifts weekly volume trends.',
      lowMood: 'Low mood logged. Review recent sleep hours and stress levels to spot what shifted.',
      highStreak: 'High-consistency window active. Multi-day streaks are the strongest predictor of long-term gains.',
      habitsComplete: '100% daily habit completion achieved. This lifts your weekly consistency baseline.',
    },
  },
];

export const COMPANION_CHARACTERS: readonly CompanionCharacter[] = [
  {
    id: 'kai',
    name: 'Kai',
    role: 'Trail Runner',
    focusPillar: 'Cardio & Travel',
    defaultPersonality: 'encouraging',
    accentColor: '#1E5245',
    imageUrl: '/src/assets/images/char_runner_kai_1797698680919.jpg',
    bio: 'Steady miles, crisp mornings, and trusting the long game over rushed sprints.',
    greetingActive: 'Strong session logged today. Keep your recovery and hydration close.',
    greetingRest: 'A short brisk walk keeps the legs loose and clears the mind.',
    greetingLowMood: 'Go gently today—fresh air and ten easy minutes beat pushing hard.',
    greetingHighStreak: 'Your consistency is showing. Protect this rhythm one day at a time.',
  },
  {
    id: 'mira',
    name: 'Mira',
    role: 'Calm Guide',
    focusPillar: 'Mood & Mindfulness',
    defaultPersonality: 'calm',
    accentColor: '#3B5B7E',
    imageUrl: '/src/assets/images/char_yogi_mira_1797698681154.jpg',
    bio: 'Grounded breathwork, honest check-ins, and protecting energy before chasing volume.',
    greetingActive: 'Notice how calm and clear you feel after moving your body today.',
    greetingRest: 'Unrushed pauses are productive. Five slow breaths reset the nervous system.',
    greetingLowMood: 'Heavy days happen. Write one honest sentence and let the rest be light.',
    greetingHighStreak: 'Showing up calmly day after day is the quietest kind of strength.',
  },
  {
    id: 'devon',
    name: 'Devon',
    role: 'Strength Coach',
    focusPillar: 'Strength & Habits',
    defaultPersonality: 'direct',
    accentColor: '#0F5F63',
    imageUrl: '/src/assets/images/char_lifter_devon_1797698680509.jpg',
    bio: 'Simple compound habits, repeatable reps, and measuring real progress over weeks.',
    greetingActive: 'Work is on the board. Log your habits and sleep well to lock in the gains.',
    greetingRest: 'Recovery builds strength. Hit your small daily habits and keep the chain intact.',
    greetingLowMood: 'Lower the bar, never skip the anchor. Even one habit check keeps momentum.',
    greetingHighStreak: 'Solid streak. This is how baseline strength and discipline compound.',
  },
  {
    id: 'rowan',
    name: 'Rowan',
    role: 'Summit Walker',
    focusPillar: 'Outdoors & Recovery',
    defaultPersonality: 'playful',
    accentColor: '#44403C',
    imageUrl: '/src/assets/images/char_hiker_rowan_1797698682705.jpg',
    bio: 'Patient distance, daylight breaks, and enjoying every step toward the next milestone.',
    greetingActive: 'Great effort out there today. Enjoy the view from this milestone.',
    greetingRest: 'Step outside for ten minutes of daylight when you get a free break.',
    greetingLowMood: 'No rush up the ridge. Take one steady step and rest when you need to.',
    greetingHighStreak: 'Look how far that daily trail has carried you already.',
  },
];

export function getCharacterById(id?: string): CompanionCharacter {
  return COMPANION_CHARACTERS.find((c) => c.id === id) ?? COMPANION_CHARACTERS[0];
}

export function getPersonalityById(id?: string, fallbackCharacter?: CompanionCharacter): CompanionPersonality {
  if (id) {
    const found = COMPANION_PERSONALITIES.find((p) => p.id === id);
    if (found) return found;
  }
  const fallbackId = fallbackCharacter?.defaultPersonality ?? 'encouraging';
  return COMPANION_PERSONALITIES.find((p) => p.id === fallbackId) ?? COMPANION_PERSONALITIES[0];
}

export function getCharacterStage(level: number): CharacterStage {
  let current = CHARACTER_STAGES[0];
  for (const stage of CHARACTER_STAGES) {
    if (level >= stage.minLevel) current = stage;
  }
  return current;
}

export function getCompanionMessage(
  character: CompanionCharacter,
  ctx: {
    todayWorkouts: number;
    latestMoodScore: number | null;
    streakDays: number;
    personalityId?: PersonalityId;
    habitsDoneToday?: number;
    totalHabits?: number;
  }
): string {
  const personality = getPersonalityById(ctx.personalityId, character);
  if (ctx.latestMoodScore !== null && ctx.latestMoodScore <= 2) return personality.messages.lowMood;
  if (ctx.totalHabits && ctx.totalHabits > 0 && (ctx.habitsDoneToday ?? 0) >= ctx.totalHabits) {
    return personality.messages.habitsComplete;
  }
  if (ctx.streakDays >= 5) return personality.messages.highStreak;
  if (ctx.todayWorkouts > 0) return personality.messages.active;
  return personality.messages.rest;
}
