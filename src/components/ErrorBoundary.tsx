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

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message = error instanceof Error ? error.message : String(error || 'Erreur inconnue');
    return { hasError: true, message };
  }

  componentDidCatch(error: unknown): void {
    console.error('LunaMD runtime error:', error);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleResetLocal = (): void => {
    try {
      localStorage.removeItem('lunamd_v1_data');
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: '#0B0F17',
            color: '#F1F5F9',
            fontFamily: 'system-ui, -apple-system, sans-serif',
          }}
        >
          <div
            style={{
              maxWidth: '420px',
              width: '100%',
              background: 'rgba(30, 41, 59, 0.85)',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '16px',
              padding: '20px',
            }}
          >
            <h1 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 8px' }}>
              LunaMD n’a pas pu s’afficher
            </h1>
            <p style={{ fontSize: '13px', color: '#94A3B8', margin: '0 0 12px', lineHeight: 1.5 }}>
              Une erreur est survenue au démarrage de l’application.
            </p>
            {this.state.message && (
              <pre
                style={{
                  fontSize: '11px',
                  background: 'rgba(0,0,0,0.35)',
                  padding: '10px',
                  borderRadius: '8px',
                  overflowX: 'auto',
                  color: '#FCA5A5',
                  margin: '0 0 16px',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {this.state.message}
              </pre>
            )}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={this.handleReload}
                style={{
                  padding: '8px 14px',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#22C55E',
                  color: '#0B0F17',
                  fontWeight: 700,
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                Recharger
              </button>
              <button
                type="button"
                onClick={this.handleResetLocal}
                style={{
                  padding: '8px 14px',
                  borderRadius: '10px',
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: 'transparent',
                  color: '#F1F5F9',
                  fontWeight: 600,
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                Réinitialiser le cache local
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
