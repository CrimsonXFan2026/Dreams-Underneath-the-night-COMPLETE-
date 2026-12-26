import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected application error.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-dvh w-dvw flex-col items-center justify-center bg-[#060608] p-6 text-center text-stone-100">
          <h1 className="font-display text-3xl font-bold tracking-wider text-red-300 uppercase">
            Connection Interrupted
          </h1>
          <p className="mt-2 max-w-md text-xs text-stone-400">
            Something interrupted your session. Reload to return safely.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 min-h-[42px] cursor-pointer border border-amber-400 bg-amber-500/20 px-6 font-display text-sm font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-500/35"
          >
            Reload Game
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
