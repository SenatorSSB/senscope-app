import type { ErrorInfo, ReactNode } from "react";
import { Component } from "react";

type AppErrorBoundaryProps = {
  children: ReactNode;
  reload?: () => void;
  fallback?: ReactNode;
};

type AppErrorBoundaryState = {
  hasError: boolean;
};

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  override state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(_error: Error, _errorInfo: ErrorInfo): void {
    // The boundary intentionally keeps the recovery path local and does not
    // disclose or report render-failure details.
  }

  private reload = (): void => {
    (this.props.reload ?? (() => window.location.reload()))();
  };

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }
    if (this.props.fallback !== undefined) return this.props.fallback;

    return (
      <main className="app-error-boundary" role="alert" aria-labelledby="app-error-title">
        <div className="app-error-boundary__panel">
          <p className="eyebrow">Senscope</p>
          <h1 id="app-error-title">Senscope couldn't display this workspace</h1>
          <p>
            Reload the page to try again. This recovery screen does not modify
            profile or local-library data.
          </p>
          <button className="retry-button" type="button" onClick={this.reload}>
            Reload Senscope
          </button>
        </div>
      </main>
    );
  }
}
