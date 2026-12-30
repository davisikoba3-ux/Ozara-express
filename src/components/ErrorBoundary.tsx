import React from 'react';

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
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F6F8] dark:bg-gray-950 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6 max-w-md w-full text-center shadow-md">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Something went wrong</h2>
            <p className="text-xs text-gray-600 dark:text-gray-400 mb-4 break-words">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="bg-[#00B53F] hover:bg-[#009b35] text-white px-5 py-2.5 rounded-xl font-bold text-xs transition"
            >
              Reload Ozara Express
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
