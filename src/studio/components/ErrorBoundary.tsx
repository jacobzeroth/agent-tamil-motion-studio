import React from "react";

interface Props {
  children: React.ReactNode;
  label?: string;
}

interface State {
  error: Error | null;
  componentStack: string;
}

/**
 * Keeps a crashing subtree (most often the Remotion Player) from unmounting
 * the whole studio. Shows the error inline with a reload action instead of
 * a blank page.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null, componentStack: "" };

  static getDerivedStateFromError(error: Error): State {
    return { error, componentStack: "" };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[ErrorBoundary] ${this.props.label ?? "UI"} crashed:`, error, info.componentStack);
    this.setState({ componentStack: info.componentStack ?? "" });
  }

  render(): React.ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-danger/40 bg-danger/5 px-6 py-10 text-center">
        <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-danger">
          {this.props.label ?? "Something went wrong"}
        </div>
        <p className="mt-3 max-w-md text-[12px] leading-relaxed text-muted">
          This part of the studio failed to start. Your project data is safe on disk — reloading
          usually fixes transient preview/GPU issues.
        </p>
        <pre className="mt-3 max-h-40 max-w-full overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-[#111614] px-3 py-2 text-left font-mono text-[10px] leading-relaxed text-danger">
          {this.state.error.message}
          {this.state.error.stack ? `\n\n${this.state.error.stack}` : ""}
          {this.state.componentStack ? `\n\nComponent stack:${this.state.componentStack}` : ""}
        </pre>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 inline-flex h-8 items-center rounded-lg border border-accent/50 bg-accent px-3 text-[11px] font-medium text-[#052e23] transition hover:bg-accent-2"
        >
          Reload studio
        </button>
      </div>
    );
  }
}
