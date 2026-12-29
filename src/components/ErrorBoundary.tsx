// A page that fails to load (often an old tab after a new version went live) offers a reload
// instead of a blank screen.
import { Component, ReactNode } from 'react';

export default class ErrorBoundary extends Component<{ message: string; action: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="card m-4 space-y-3">
        <p>{this.props.message}</p>
        <button type="button" onClick={() => window.location.reload()} className="primary">
          {this.props.action}
        </button>
      </div>
    );
  }
}
