import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F5] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl bg-[#141414] border border-[#262626] p-8 text-center space-y-5 shadow-2xl">
            <img
              src="/assets/emblema-circular.webp"
              alt="OVERLOCK"
              className="w-16 h-16 mx-auto object-contain select-none"
            />
            <div className="space-y-2">
              <h1 className="font-display font-extrabold text-lg uppercase tracking-tight text-[#F5F5F5]">
                Algo salió mal
              </h1>
              <p className="text-sm text-[#A1A1AA] leading-relaxed">
                Ocurrió un problema inesperado al cargar el catálogo.
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-full bg-accent-sand text-accent-ink font-display font-extrabold uppercase tracking-wider text-xs hover:opacity-95 active:scale-95 transition-transform duration-150"
            >
              Recargar tienda
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
