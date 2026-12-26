import { Component } from 'react';
import type { ReactNode } from 'react';
import { LoadErrorScreen } from './LoadStatus';

/**
 * Catches pages that fail to load, for example when the connection drops or
 * a new version was deployed while this tab was open. Reloading fixes both.
 */
export default class PageErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Page failed to load:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <LoadErrorScreen
          message="Something went wrong while opening this page. Check your internet connection, then try again."
          onRetry={() => window.location.reload()}
        />
      );
    }
    return this.props.children;
  }
}
