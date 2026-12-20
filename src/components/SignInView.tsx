import React, { useState } from 'react';
import { ArrowRight, WifiOff } from 'lucide-react';

interface SignInViewProps {
  onSignIn: () => Promise<void>;
  onContinueOffline: () => void;
  cloudAvailable?: boolean;
  signingIn: boolean;
  error: string | null;
}

const HERO_IMAGE = '/src/assets/images/hero_wellness_morning_1797695657240.jpg';

export const SignInView: React.FC<SignInViewProps> = ({
  onSignIn,
  onContinueOffline,
  cloudAvailable = true,
  signingIn,
  error,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F7F9] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left editorial sign-in column */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between px-8 py-10 sm:px-14 lg:px-16 bg-white">
        <div>
          <span className="font-display text-lg font-semibold tracking-tight text-[#111827]">
            Stride &amp; Still
          </span>
        </div>

        <div className="my-12 lg:my-0 max-w-md">
          <h1
            className="font-display text-[#111827] font-semibold tracking-tight leading-[1.08] mb-5"
            style={{ fontSize: 'clamp(2.25rem, 4vw, 3.25rem)', textWrap: 'balance' }}
          >
            Track how you move and how you feel.
          </h1>
          <p className="text-[15px] leading-relaxed text-[#475467] mb-8">
            A quiet daily log that pairs workouts with mood, energy, stress, and sleep—running
            directly on your device with no API key or account required.
          </p>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <button
              type="button"
              onClick={onContinueOffline}
              disabled={signingIn}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] text-sm font-medium text-white bg-[#1E5245] hover:bg-[#164035] disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Use On-Device</span>
            </button>
            {cloudAvailable && (
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-5 py-3 min-h-[44px] text-sm font-medium text-[#344054] border border-[#D0D5DD] hover:bg-[#F3F4F6] disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{signingIn ? 'Signing in...' : 'Optional Cloud Sync'}</span>
                {!signingIn && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
              </button>
            )}
          </div>
          <p className="mt-3 text-xs text-[#667085]">
            Works offline on this device with zero API keys.
          </p>

          {error && (
            <p
              role="alert"
              className="mt-4 text-sm text-[#B91C1C] leading-snug"
            >
              {error}
            </p>
          )}

          <div className="mt-10 pt-8 border-t border-[#E4E7EC] grid grid-cols-3 gap-6">
            <div>
              <div className="font-display text-base font-semibold text-[#111827]">Workouts</div>
              <div className="mt-1 text-xs text-[#667085] leading-relaxed">
                Strength, cardio, mobility, and walks
              </div>
            </div>
            <div>
              <div className="font-display text-base font-semibold text-[#111827]">Check-ins</div>
              <div className="mt-1 text-xs text-[#667085] leading-relaxed">
                Mood, energy, stress, and sleep hours
              </div>
            </div>
            <div>
              <div className="font-display text-base font-semibold text-[#111827]">Trends</div>
              <div className="mt-1 text-xs text-[#667085] leading-relaxed">
                Private charts saved on your device
              </div>
            </div>
          </div>
        </div>

        <div className="text-xs text-[#667085]">
          Private personal log · Stored on your device
        </div>
      </div>

      {/* Right full-bleed photographic column */}
      <div className="lg:col-span-6 xl:col-span-7 relative min-h-[280px] lg:min-h-screen overflow-hidden bg-[#DCE2E5]">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE}
            alt="Minimalist sunlit fitness and mindfulness studio with rolled mat and kettlebell"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#CBD5D0] via-[#DCE2E5] to-[#E9EDF0] flex items-center justify-center p-10">
            <span className="font-display text-2xl font-medium text-[#1E5245]/70">
              Stride &amp; Still
            </span>
          </div>
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none"
        />
      </div>
    </div>
  );
};
