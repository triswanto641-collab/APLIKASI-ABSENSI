import React, { useState } from 'react';
import { LogIn, ShieldCheck } from 'lucide-react';
import {
  APP_LOGO_URL,
  APP_VERSION,
  LOGIN_SCHOOL_LOGO_URL,
  PEMDA_SAMBAS_LOGO_URL,
  TUT_WURI_LOGO_URL,
} from '../types';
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
      <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-end gap-2">
        <LiveClock variant="header" />
        <OfflineIndicator />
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
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
                Portal Resmi Aplikasi Sekolah
              </p>
              <h1 className="mt-1 text-xl font-bold tracking-tight text-navy-900 sm:text-2xl [text-wrap:balance]">
                Masuk ke Aplikasi SI-NYIUR
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Kepala Sekolah, Guru, dan Admin Sekolah dapat masuk menggunakan akun Google atau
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
              Data tersimpan aman di cloud &amp; tetap dapat diakses saat offline.
            </span>
            <span className="font-mono font-semibold tabular-nums text-slate-600">
              Versi {APP_VERSION}
            </span>
          </div>
        </div>

        {/* Logo Tut Wuri Handayani, Pemda Sambas, dan Sekolah */}
        <section
          aria-label="Logo Tut Wuri Handayani, Pemerintah Kabupaten Sambas, dan SD Negeri 06 Nyiur Melambai"
          className="mx-auto flex w-fit items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 shadow-xs sm:gap-3"
        >
          <img
            src={TUT_WURI_LOGO_URL}
            alt="Logo Tut Wuri Handayani"
            width={44}
            height={44}
            loading="lazy"
            decoding="async"
            className="h-10 w-10 object-contain sm:h-11 sm:w-11"
          />
          <img
            src={PEMDA_SAMBAS_LOGO_URL}
            alt="Logo Pemerintah Kabupaten Sambas"
            width={44}
            height={44}
            loading="lazy"
            decoding="async"
            className="h-10 w-10 object-contain sm:h-11 sm:w-11"
          />
          <img
            src={LOGIN_SCHOOL_LOGO_URL}
            alt="Logo SD Negeri 06 Nyiur Melambai"
            width={44}
            height={44}
            loading="lazy"
            decoding="async"
            className="h-10 w-10 object-contain sm:h-11 sm:w-11"
          />
        </section>
      </main>

      {/* Footer */}
      <footer className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-center gap-1.5 text-center text-xs text-slate-500">
        <span>
          Pengembang: <span className="font-semibold text-slate-700">Triswanto, S.I.P.</span>
        </span>
        <span className="inline-flex items-center gap-1" aria-label="Didukung oleh Google dan Gemini">
          <svg
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5 shrink-0"
            role="img"
            aria-label="Logo Google"
          >
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.29v3.1A12 12 0 0 0 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.62H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.99-3.1z"
            />
            <path
              fill="#EA4335"
              d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.1C6.23 6.87 8.88 4.76 12 4.76z"
            />
          </svg>
          <svg
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5 shrink-0"
            role="img"
            aria-label="Logo Gemini"
          >
            <defs>
              <linearGradient id="login-gemini-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1A73E8" />
                <stop offset="50%" stopColor="#8AB4F8" />
                <stop offset="100%" stopColor="#D96570" />
              </linearGradient>
            </defs>
            <path
              fill="url(#login-gemini-grad)"
              d="M12 1.5c.46 4.74 5.76 10.04 10.5 10.5-4.74.46-10.04 5.76-10.5 10.5-.46-4.74-5.76-10.04-10.5-10.5C6.24 11.54 11.54 6.24 12 1.5z"
            />
          </svg>
        </span>
      </footer>
    </div>
  );
};
