import React from 'react';
import { ArrowLeft, ExternalLink, FileText, Globe } from 'lucide-react';
import type { CustomMenuItem } from '../types';

interface CustomMenuViewProps {
  menu: CustomMenuItem;
  schoolName: string;
  onBackHome: () => void;
}

export const CustomMenuView: React.FC<CustomMenuViewProps> = ({
  menu,
  schoolName,
  onBackHome,
}) => {
  return (
    <section className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white">
              {menu.menuType === 'link' ? (
                <Globe className="h-5 w-5" />
              ) : (
                <FileText className="h-5 w-5" />
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">{schoolName}</p>
              <h2 className="text-lg font-bold text-navy-900">{menu.title}</h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Beranda</span>
          </button>
        </div>

        {menu.menuType === 'link' && menu.url ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <p className="text-sm text-slate-700">
              Menu ini tertaut ke halaman eksternal sekolah:
            </p>
            <p className="mt-1 break-all font-mono text-xs text-slate-500">{menu.url}</p>
            <a
              href={menu.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-navy-800"
            >
              <span>Buka Tautan</span>
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        ) : (
          <div className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
            {menu.content.trim() ? (
              menu.content
            ) : (
              <span className="text-slate-400">Belum ada isi informasi untuk menu ini.</span>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
