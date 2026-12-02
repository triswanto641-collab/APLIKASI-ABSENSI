import React, { useState } from 'react';
import { LogIn, ShieldCheck } from 'lucide-react';
import { APP_LOGO_URL, APP_VERSION } from '../types';
import { DeveloperBanner } from './DeveloperBanner';
import { LiveClock } from './LiveClock';
import { OfflineIndicator } from './OfflineIndicator';

interface LoginScreenProps {
  onGoogleLogin: () => Promise<void>;
  errorMessage?: string | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onGoogleLogin, errorMessage }) => {
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await onGoogleLogin();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-gradient-to-b from-slate-50 via-white to-slate-100 px-4 py-6 sm:px-6">
      {/* Top Header */}
      <header className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-navy-900">
          <img
            src={APP_LOGO_URL}
            alt="Logo Aplikasi SI-NYIUR"
            className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-0.5 shadow-xs"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-bold tracking-tight text-navy-900 sm:text-base">
                SI-NYIUR
              </span>
              <span className="shrink-0 rounded-md border border-navy-200 bg-navy-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-navy-800">
                {APP_VERSION}
              </span>
            </div>
            <p className="truncate text-xs text-slate-500">
              Sistem Informasi Nyiur Melambai
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <LiveClock variant="header" />
          <OfflineIndicator />
        </div>
      </header>

      {/* Main Portal Content */}
      <main className="mx-auto my-6 w-full max-w-2xl space-y-4">
        {/* Portal Login Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col items-center text-center sm:flex-row sm:items-start sm:text-left sm:gap-5">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
              <img
                src={APP_LOGO_URL}
                alt="Logo Aplikasi SI-NYIUR"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="mt-4 min-w-0 flex-1 sm:mt-0">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
                  Portal Resmi Aplikasi Sekolah
                </p>
                <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-400">
                  · {APP_VERSION}
                </span>
              </div>
              <h1 className="mt-1 text-xl font-bold tracking-tight text-navy-900 sm:text-2xl [text-wrap:balance]">
                Masuk ke Aplikasi SI-NYIUR
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Kepala Sekolah, Guru, dan admin sekolah dapat masuk menggunakan akun Google atau
                akun <span className="font-mono font-medium text-slate-800">belajar.id</span>{' '}
                masing-masing untuk langsung mengakses Aplikasi SI-NYIUR secara otomatis.
              </p>
            </div>
          </div>

          {errorMessage && (
            <div className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {errorMessage}
            </div>
          )}

          <div className="mt-6">
            <button
              type="button"
              onClick={handleLogin}
              disabled={loading}
              className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-navy-900 px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              <span>{loading ? 'Menghubungkan ke Google...' : 'Masuk dengan Akun Google / belajar.id'}</span>
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Seluruh data tersimpan aman di Cloud Firestore &amp; mendukung akses offline.
            </span>
            <span className="font-mono font-semibold tabular-nums text-slate-600">
              Versi {APP_VERSION}
            </span>
          </div>
        </div>

        {/* Compact Sambutan Pengembang Aplikasi */}
        <DeveloperBanner compact />
      </main>

      {/* Footer */}
      <footer className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-xs text-slate-500">
        <span>
          Aplikasi SI-NYIUR <span className="font-mono font-medium text-slate-700">{APP_VERSION}</span>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Pengembang: <span className="font-semibold text-slate-700">Triswanto, S.I.P.</span>
        </span>
      </footer>
    </div>
  );
};
