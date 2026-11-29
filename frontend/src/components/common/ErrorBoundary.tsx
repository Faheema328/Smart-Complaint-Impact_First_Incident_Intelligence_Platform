import { Component, ErrorInfo, ReactNode } from 'react';
import { StateBanner } from './StateBanner';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught rendering error caught by ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '2.5rem 1rem', maxWidth: '800px', margin: '0 auto', width: '100%' }}>
          <StateBanner
            type="error"
            title="Unable to render workspace view"
            message={this.state.error?.message || 'An unexpected rendering issue occurred. Please click below to refresh.'}
          />
          <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
              className="btn btn-primary"
              style={{ padding: '0.625rem 1.25rem', fontWeight: 600, cursor: 'pointer' }}
            >
              Refresh Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
