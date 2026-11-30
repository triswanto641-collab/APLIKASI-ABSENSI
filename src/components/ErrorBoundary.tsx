import React from 'react';
import { firebaseConfig } from '../firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'Terjadi kesalahan pada aplikasi.';
    let readable = raw;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.error === 'string') {
        readable = `${parsed.error} (${parsed.operationType || 'operasi'} pada ${parsed.path || 'database'})`;
      }
    } catch {
      // Keep plain error message
    }
    const isQuotaError = readable.includes('Quota exceeded');
    return {
      hasError: true,
      message: readable,
      isQuotaError,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, info);
  }

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const quotaUpgradeUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-navy-900">Terjadi Kendala Koneksi atau Izin Data</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{this.state.message}</p>
          {this.state.isQuotaError && (
            <p className="mt-3 text-xs text-amber-700">
              Kuota gratis harian Firestore tercapai dan akan direset besok. Anda juga dapat meninjau paket di{' '}
              <a
                href={quotaUpgradeUrl}
                target="_blank"
                rel="noreferrer"
                className="font-semibold underline"
              >
                Firebase Console
              </a>
              .
            </p>
          )}
          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-10 rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800"
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      </div>
    );
  }
}
