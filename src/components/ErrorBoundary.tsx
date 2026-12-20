import React from 'react';
import { getFirebaseConsoleUrl } from '../firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaExceeded: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuotaExceeded: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'An unexpected error occurred.';
    let isQuotaExceeded = false;
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        message = parsed.error;
        if (parsed.error.toLowerCase().includes('quota exceeded')) {
          isQuotaExceeded = true;
        }
      }
    } catch {
      if (message.toLowerCase().includes('quota exceeded')) {
        isQuotaExceeded = true;
      }
    }
    return {
      hasError: true,
      message,
      isQuotaExceeded,
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Application ErrorBoundary caught:', error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      const consoleUrl = getFirebaseConsoleUrl();
      return (
        <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E4E7EC] rounded-xl p-8">
            <h1 className="font-display text-2xl font-semibold text-[#111827] mb-3">
              Something interrupted syncing
            </h1>
            <p className="text-sm text-[#475467] leading-relaxed mb-4">
              {this.state.isQuotaExceeded
                ? 'Daily free-tier Firestore usage quota has been reached. Quota resets daily at midnight Pacific time.'
                : this.state.message}
            </p>
            {this.state.isQuotaExceeded && consoleUrl && (
              <p className="text-sm text-[#475467] mb-6">
                You can review database usage or upgrade plans in the{' '}
                <a
                  href={consoleUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#1E5245] font-medium underline underline-offset-2"
                >
                  Firebase Console
                </a>
                .
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#1E5245] text-white rounded-lg hover:bg-[#164035] transition-colors"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
