import React, { useState } from 'react';
import { Award, Check, Lock } from 'lucide-react';
import {
  CHARACTER_STAGES,
  COMPANION_CHARACTERS,
  COMPANION_PERSONALITIES,
  getCharacterById,
  getCharacterStage,
  getCompanionMessage,
  getPersonalityById,
  type CharacterId,
  type PersonalityId,
} from '../utils/characters';
import type { LevelSummary } from '../utils/leveling';
import {
  getTodayIso,
  type HabitEntry,
  type HabitLog,
  type MoodEntry,
  type UserProfile,
  type WorkoutEntry,
} from '../types';

interface CharactersViewProps {
  profile: UserProfile;
  workouts: WorkoutEntry[];
  moods: MoodEntry[];
  habits: HabitEntry[];
  habitLogs: HabitLog[];
  levelSummary: LevelSummary;
  onSelectCharacter: (characterId: CharacterId) => Promise<void>;
  onSelectPersonality: (personalityId: PersonalityId) => Promise<void>;
}

const CharacterPortrait: React.FC<{
  src: string;
  alt: string;
  className?: string;
}> = ({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`bg-[#EAECF0] dark:bg-[#273142] flex items-center justify-center text-[#667085] dark:text-[#94A3B8] ${className}`}
      >
        <Award className="w-8 h-8" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover object-top bg-[#F4F6F5] ${className}`}
    />
  );
};

export const CharactersView: React.FC<CharactersViewProps> = ({
  profile,
  workouts,
  moods,
  habits,
  habitLogs,
  levelSummary,
  onSelectCharacter,
  onSelectPersonality,
}) => {
  const [savingId, setSavingId] = useState<CharacterId | null>(null);
  const [savingPersonalityId, setSavingPersonalityId] = useState<PersonalityId | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeCharacter = getCharacterById(profile.characterId);
  const activePersonality = getPersonalityById(profile.personalityId, activeCharacter);
  const stage = getCharacterStage(levelSummary.level);
  const todayIso = getTodayIso();
  const todayWorkouts = workouts.filter((w) => w.date === todayIso).length;
  const latestMoodScore = moods[0]?.moodScore ?? null;
  const activeHabits = habits.filter((h) => !h.archived);
  const habitsDoneToday = activeHabits.filter((h) =>
    habitLogs.some((l) => l.habitId === h.id && l.date === todayIso && l.completed)
  ).length;

  const message = getCompanionMessage(activeCharacter, {
    todayWorkouts,
    latestMoodScore,
    streakDays: levelSummary.streakDays,
    personalityId: activePersonality.id,
    habitsDoneToday,
    totalHabits: activeHabits.length,
  });

  const handleChooseCharacter = async (id: CharacterId) => {
    if (id === activeCharacter.id) return;
    setSavingId(id);
    setError(null);
    try {
      await onSelectCharacter(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update your companion.');
    } finally {
      setSavingId(null);
    }
  };

  const handleChoosePersonality = async (id: PersonalityId) => {
    if (id === activePersonality.id) return;
    setSavingPersonalityId(id);
    setError(null);
    try {
      await onSelectPersonality(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update personality.');
    } finally {
      setSavingPersonalityId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Active Companion Spotlight */}
      <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] items-stretch">
          <div className="aspect-square md:aspect-auto w-full bg-[#F4F6F5] dark:bg-[#1C2330]">
            <CharacterPortrait
              src={activeCharacter.imageUrl}
              alt={`${activeCharacter.name}, ${activeCharacter.role}`}
              className="w-full h-full"
            />
          </div>
          <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="text-xs font-medium text-[#667085] dark:text-[#94A3B8]">
                {activeCharacter.role} · {activePersonality.name} personality · {activeCharacter.focusPillar}
              </div>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#111827] dark:text-[#F1F5F9]">
                {activeCharacter.name}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#344054] dark:text-[#CBD5E1] leading-relaxed max-w-xl">
                &ldquo;{message}&rdquo;
              </p>
              <p className="mt-2 text-xs text-[#667085] dark:text-[#94A3B8]">
                {activePersonality.traits}
              </p>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-[#EAECF0] dark:border-[#273142]">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-[#111827] dark:text-[#F1F5F9] tabular-nums">
                  Level {levelSummary.level} · {stage.title}
                </span>
                <span className="text-xs font-mono tabular-nums text-[#667085] dark:text-[#94A3B8]">
                  {levelSummary.xpInLevel} / {levelSummary.xpForNextLevel} XP to Level {levelSummary.level + 1}
                </span>
              </div>
              <div className="h-2 w-full bg-[#EAECF0] dark:bg-[#273142] rounded-full overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full transition-transform duration-300"
                  style={{ width: `${levelSummary.progressPct}%` }}
                />
              </div>
              <div className="text-xs text-[#667085] dark:text-[#94A3B8] tabular-nums">
                {levelSummary.streakDays}-day streak · {levelSummary.totalXp.toLocaleString()} total XP
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <p className="text-sm text-[#B91C1C] dark:text-[#FCA5A5]">{error}</p>
      )}

      {/* Personality / Coaching Voice Selector */}
      <section className="space-y-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Companion Personality
          </h3>
          <p className="text-xs text-[#667085] dark:text-[#94A3B8] mt-0.5">
            Choose how {activeCharacter.name} speaks to you on rest days, streaks, and low-energy check-ins.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-stretch">
          {COMPANION_PERSONALITIES.map((p) => {
            const isSelected = p.id === activePersonality.id;
            const isSaving = savingPersonalityId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={isSaving}
                aria-pressed={isSelected}
                onClick={() => handleChoosePersonality(p.id)}
                className={`text-left p-4 rounded-2xl border transition-colors flex flex-col justify-between gap-3 cursor-pointer ${
                  isSelected
                    ? 'border-accent bg-accent-soft'
                    : 'bg-white dark:bg-[#161B22] border-[#E4E7EC] dark:border-[#30363D] hover:border-[#CBD5E1] dark:hover:border-[#475569]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                      {p.name}
                    </span>
                    {isSelected && <Check className="w-4 h-4 text-accent shrink-0" />}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#667085] dark:text-[#94A3B8]">
                    {p.tagline}
                  </div>
                  <p className="mt-2 text-xs text-[#344054] dark:text-[#CBD5E1] leading-relaxed">
                    {p.description}
                  </p>
                </div>
                <div className="pt-2 border-t border-[#EAECF0] dark:border-[#273142] text-[11px] italic text-[#475467] dark:text-[#94A3B8] leading-snug">
                  &ldquo;{p.messages.rest}&rdquo;
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Companion Selection Grid */}
      <section className="space-y-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Choose Your Companion
          </h3>
          <p className="text-xs text-[#667085] dark:text-[#94A3B8] mt-0.5">
            Switch anytime without losing XP, level progress, or streaks.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          {COMPANION_CHARACTERS.map((char) => {
            const isActive = char.id === activeCharacter.id;
            const isSaving = savingId === char.id;
            return (
              <div
                key={char.id}
                className={`bg-white dark:bg-[#161B22] rounded-2xl border overflow-hidden flex flex-col transition-colors ${
                  isActive
                    ? 'border-accent'
                    : 'border-[#E4E7EC] dark:border-[#30363D] hover:border-[#CBD5E1] dark:hover:border-[#475569]'
                }`}
              >
                <div className="aspect-square w-full bg-[#F4F6F5] dark:bg-[#1C2330]">
                  <CharacterPortrait
                    src={char.imageUrl}
                    alt={`${char.name}, ${char.role}`}
                    className="w-full h-full"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#667085] dark:text-[#94A3B8]">
                      {char.role} · {char.focusPillar}
                    </div>
                    <h4 className="mt-0.5 font-display text-lg font-semibold text-[#111827] dark:text-[#F1F5F9]">
                      {char.name}
                    </h4>
                    <p className="mt-1.5 text-xs text-[#475467] dark:text-[#CBD5E1] leading-relaxed">
                      {char.bio}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isActive || isSaving}
                    onClick={() => handleChooseCharacter(char.id)}
                    className={`w-full min-h-[42px] px-4 py-2 text-xs font-medium rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-default ${
                      isActive
                        ? 'bg-accent-soft text-accent'
                        : 'bg-accent hover:bg-accent-hover text-white disabled:opacity-60'
                    }`}
                  >
                    {isActive ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Active</span>
                      </>
                    ) : isSaving ? (
                      <span>Saving...</span>
                    ) : (
                      <span>Select {char.name}</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Evolution Stages Roadmap */}
      <section className="bg-white dark:bg-[#161B22] border border-[#E4E7EC] dark:border-[#30363D] rounded-2xl p-5 sm:p-6">
        <h3 className="font-display text-base font-semibold text-[#111827] dark:text-[#F1F5F9] mb-4">
          Evolution Stages
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {CHARACTER_STAGES.map((st) => {
            const unlocked = levelSummary.level >= st.minLevel;
            return (
              <div
                key={st.minLevel}
                className={`p-3.5 rounded-xl border ${
                  unlocked
                    ? 'border-accent bg-accent-soft'
                    : 'border-[#E4E7EC] dark:border-[#30363D] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#667085] dark:text-[#94A3B8]">
                  <span>Level {st.minLevel}+</span>
                  {unlocked ? (
                    <Check className="w-3.5 h-3.5 text-accent" />
                  ) : (
                    <Lock className="w-3.5 h-3.5" />
                  )}
                </div>
                <div className="mt-1 text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  {st.title}
                </div>
                <p className="mt-1 text-xs text-[#475467] dark:text-[#CBD5E1] leading-relaxed">
                  {st.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
