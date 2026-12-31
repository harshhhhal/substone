import { Component, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null };
  static getDerivedStateFromError(e: Error) { return { message: e.message }; }
  render() {
    if (this.state.message === null) return this.props.children;
    return (
      <div role="alert" className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
        <h1 className="text-base font-semibold">Something went wrong on this screen</h1>
        <p className="max-w-md text-mute">Saved projects are still in this browser. Reload to continue.</p>
        <p className="max-w-md text-mute">{this.state.message}</p>
        <button type="button" className="rounded-lg bg-cue px-4 py-2 font-semibold text-ground" onClick={() => location.reload()}>Reload</button>
      </div>
    );
  }
}
