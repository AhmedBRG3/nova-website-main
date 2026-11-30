// ─────────────────────────────────────────
//  ErrorBoundary
//  Wraps the routed page content (App.jsx). If anything inside a page
//  throws while rendering, visitors get a short message with a way home
//  — and the navbar/footer keep working — instead of a blank site.
//  Resets when the URL changes, so the next page renders normally.
// ─────────────────────────────────────────
import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error('Page failed to render:', error, info?.componentStack);
  }

  componentDidUpdate(prev) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="case-study-notfound" role="alert">
        <h1 className="case-study-title">Something went wrong on this page.</h1>
        <p className="case-study-summary">Please reload, or go back to the home page.</p>
        <a href="/" className="btn-p">Go to the home page</a>
      </section>
    );
  }
}
