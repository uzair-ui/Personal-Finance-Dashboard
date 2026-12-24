import { Component } from 'react';

export class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="crash" role="alert">
        <h1>This page stopped working</h1>
        <p>Your saved data has not been changed. Reload to continue.</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.assign('/')}>
          Reload the app
        </button>
      </main>
    );
  }
}
