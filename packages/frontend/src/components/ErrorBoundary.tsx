import React, { Component, type ReactNode } from "react";
import { LanguageSelect, useTranslation } from "../i18n/locale";
import type { MessageKey } from "../i18n/messages";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
}

export function ErrorScreen({ title, description, onRetry }: {
  title: MessageKey;
  description: MessageKey;
  onRetry?: () => void;
}) {
  const { t } = useTranslation();

  return (
    <main className="game-width game-page">
      <section className="game-panel error-screen">
        <div className="error-screen-header">
          <span className="brand-seal" aria-hidden="true">漢</span>
          <LanguageSelect />
        </div>
        <h1>{t(title)}</h1>
        <p>{t(description)}</p>
        <div className="button-group">
          {onRetry && <button type="button" className="game-button game-button--primary" onClick={onRetry}>{t("retry")}</button>}
          <a href="/" className="game-button">{t("goHome")}</a>
        </div>
      </section>
    </main>
  );
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback) return this.props.fallback;
    return <ErrorScreen title="titleError" description="errorDescription" onRetry={this.handleRetry} />;
  }
}

export default ErrorBoundary;
