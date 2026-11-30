import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  override render() {
    if (this.state.hasError) {
      let readableMessage = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string };
        if (parsed.error) {
          readableMessage = parsed.operationType
            ? `Database ${parsed.operationType} error: ${parsed.error}`
            : parsed.error;
        }
      } catch {
        // Plain error text
      }

      return (
        <div className="min-h-screen bg-[#0D0D20] text-white flex items-center justify-center p-5">
          <div className="max-w-md w-full konva-panel rounded-2xl p-6 space-y-4 border border-rose-500/30">
            <div className="flex items-center gap-3 text-rose-300">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h1 className="font-display text-lg font-semibold text-white">
                Something went wrong
              </h1>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed break-words">{readableMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold text-white konva-primary-btn inline-flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload Application</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
