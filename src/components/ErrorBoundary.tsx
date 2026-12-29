import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('HostHub ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen flex items-center justify-center p-6 bg-[#f8fafc] dark:bg-[#090f0d] text-slate-900 dark:text-slate-100">
          <div className="max-w-md w-full rounded-3xl bg-white dark:bg-[#131d19] border border-slate-200 dark:border-white/10 shadow-xl p-7 text-center space-y-4">
            <h1 className="font-display text-xl font-extrabold">Something went wrong</h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 break-words">
              {this.state.message}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  if (typeof window.__HOSTHUB_CLEAR_AND_RELOAD__ === 'function') {
                    window.__HOSTHUB_CLEAR_AND_RELOAD__();
                    return;
                  }
                  window.location.reload();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#048A4B] hover:bg-[#036E3C] text-white text-sm font-semibold cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Clear Cache &amp; Reload</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/20 text-slate-700 dark:text-slate-200 text-sm font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5"
              >
                <span>Reload</span>
              </button>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
