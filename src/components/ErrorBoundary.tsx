import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(readable);
      if (parsed?.error) {
        readable = `${parsed.operationType ? `[${parsed.operationType}] ` : ''}${parsed.error}`;
      }
    } catch {
      // plain error string
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FDF8F9] dark:bg-[#191418] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-3xl overflow-hidden shadow-xl border border-[#EDD8DF] dark:border-[#3A2D35] bg-white dark:bg-[#231C21] text-[#2E1F27] dark:text-[#F5ECEF]">
            <div className="px-5 py-4 border-b border-[#EDD8DF] dark:border-[#3A2D35] bg-[#FAEDF1] dark:bg-[#2A2027] flex items-center gap-2.5 text-[#B65373] dark:text-[#F0A8BF] text-sm font-semibold">
              <AlertTriangle className="w-4 h-4" />
              <span>Files Saver</span>
            </div>
            <div className="p-6 space-y-4">
              <h1 className="font-display text-xl font-semibold">Something went wrong</h1>
              <p className="text-sm text-[#725864] dark:text-[#B9A3AE] break-words">
                {this.state.message}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#B65373] hover:bg-[#9D4260] text-white text-sm font-medium transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Reload Files Saver
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
