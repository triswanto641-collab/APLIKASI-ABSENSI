import React, { useState } from 'react';
import { LogIn } from 'lucide-react';
import { SCHOOL_LOGO_URL } from '../types';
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
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-8 sm:px-6">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-navy-900">
          <img
            src={SCHOOL_LOGO_URL}
            alt="Logo Resmi Sekolah"
            className="h-10 w-10 shrink-0 rounded-lg bg-white p-0.5 object-contain shadow-sm ring-1 ring-slate-200"
          />
          <span className="text-sm font-bold tracking-tight">SI-NYIUR (Sistem Informasi Nyiur Melambai)</span>
        </div>
        <div className="flex items-center gap-2">
          <LiveClock variant="header" />
          <OfflineIndicator />
        </div>
      </div>

      <main className="mx-auto my-8 grid w-full max-w-4xl grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Portal Login Card */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-7 lg:col-span-5">
          <div>
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
                <img
                  src={SCHOOL_LOGO_URL}
                  alt="Logo Resmi Sekolah"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-navy-700">
                  Portal Resmi Sekolah
                </p>
                <h1 className="mt-0.5 text-xl font-bold tracking-tight text-navy-900 [text-wrap:balance]">
                  Masuk ke Portal SI-NYIUR
                </h1>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              Semua guru, wali kelas, dan admin sekolah dapat masuk menggunakan akun Google atau akun{' '}
              <span className="font-mono font-medium text-slate-800">belajar.id</span> masing-masing untuk langsung mengakses dan mengisi data absensi yang sama secara otomatis.
            </p>

            {errorMessage && (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {errorMessage}
              </div>
            )}

            <button
              type="button"
              onClick={handleLogin}
              disabled={loading}
              className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              <span>{loading ? 'Menghubungkan ke Google...' : 'Masuk dengan Akun Google'}</span>
            </button>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
            <p>
              Seluruh data tersimpan di Cloud Firestore dan tetap dapat diakses secara offline setelah tersinkronisasi.
            </p>
          </div>
        </div>

        {/* Sambutan Pengembang Aplikasi di Tampilan Awal */}
        <div className="flex lg:col-span-7">
          <DeveloperBanner className="flex w-full items-center" />
        </div>
      </main>

      <footer className="mx-auto w-full max-w-4xl text-center text-xs text-slate-500">
        Pengembang: <span className="font-semibold text-slate-700">Triswanto, S.I.P.</span>
      </footer>
    </div>
  );
};
