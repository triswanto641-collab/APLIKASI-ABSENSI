import React, { useState } from 'react';
import {
  AlertTriangle,
  Megaphone,
  Pencil,
  Pin,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  createAnnouncementInFirestore,
  deleteAnnouncementInFirestore,
  updateAnnouncementInFirestore,
} from '../services/firestoreService';
import type { AnnouncementItem } from '../types';
import { useToast } from './Toast';

interface AnnouncementsViewProps {
  announcements: AnnouncementItem[];
  isAdmin: boolean;
  authorName: string;
  schoolName: string;
  uid: string;
}

function formatDateTimeID(ms: number): string {
  if (!ms) return 'Baru saja';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    }).format(new Date(ms));
  } catch {
    return '-';
  }
}

export const AnnouncementsView: React.FC<AnnouncementsViewProps> = ({
  announcements,
  isAdmin,
  authorName,
  schoolName,
  uid,
}) => {
  const { showToast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<'normal' | 'penting'>('normal');
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setPriority('normal');
    setIsPinned(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!title.trim() || !content.trim()) {
      showToast('Judul dan isi pengumuman wajib diisi.', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateAnnouncementInFirestore({
          announcementId: editingId,
          title: title.trim(),
          content: content.trim(),
          priority,
          isPinned,
          authorName,
          uid,
        });
        showToast('Pengumuman berhasil diperbarui dan disinkronkan ke semua perangkat.', 'success');
      } else {
        await createAnnouncementInFirestore({
          title: title.trim(),
          content: content.trim(),
          priority,
          isPinned,
          authorName,
          uid,
        });
        showToast('Pengumuman baru berhasil diterbitkan ke seluruh akun sekolah.', 'success');
      }
      resetForm();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan pengumuman.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (item: AnnouncementItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setContent(item.content);
    setPriority(item.priority);
    setIsPinned(item.isPinned);
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    setDeletingId(id);
    try {
      await deleteAnnouncementInFirestore(id);
      if (editingId === id) resetForm();
      showToast('Pengumuman berhasil dihapus.', 'info');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menghapus pengumuman.',
        'error'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="space-y-6">
      {/* Header Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white">
              <Megaphone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy-900 sm:text-lg">
                Papan Pengumuman Resmi Sekolah
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {schoolName} · Informasi resmi dari Admin sekolah untuk seluruh guru dan wali kelas.
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right">
            <p className="font-mono text-lg font-bold tabular-nums text-navy-900">
              {announcements.length}
            </p>
            <p className="text-xs text-slate-500">Total Pengumuman</p>
          </div>
        </div>
      </div>

      {/* Admin-Only Composer or Non-Admin Notice */}
      {isAdmin ? (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-navy-800" />
              <h3 className="text-sm font-bold text-navy-900">
                {editingId ? 'Edit Pengumuman Sekolah' : 'Buat Pengumuman Baru (Khusus Admin)'}
              </h3>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <X className="h-3.5 w-3.5" />
                <span>Batal Edit</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-6">
              <label htmlFor="ann-title" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Judul Pengumuman
              </label>
              <input
                id="ann-title"
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Jadwal Rapat Dewan Guru / Libur Sekolah"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="ann-priority" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Tingkat Prioritas
              </label>
              <select
                id="ann-priority"
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value === 'penting' ? 'penting' : 'normal')
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-navy-700 focus:outline-none"
              >
                <option value="normal">Informasi Umum</option>
                <option value="penting">Penting / Segera</option>
              </select>
            </div>

            <div className="flex items-end sm:col-span-3">
              <label className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-navy-900"
                />
                <span>Sematkan di Atas</span>
              </label>
            </div>

            <div className="sm:col-span-12">
              <label htmlFor="ann-content" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Isi Pengumuman
              </label>
              <textarea
                id="ann-content"
                rows={4}
                required
                maxLength={2000}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Tuliskan isi pengumuman secara lengkap untuk seluruh guru dan wali kelas..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-navy-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>
                {saving
                  ? 'Menyimpan...'
                  : editingId
                  ? 'Simpan Perubahan Pengumuman'
                  : 'Terbitkan Pengumuman'}
              </span>
            </button>
          </div>
        </form>
      ) : (
        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/90 p-4 text-xs text-slate-700">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
          <p>
            Menu Pengumuman hanya dapat diisi, diubah, atau dihapus oleh akun <strong>Admin Sekolah</strong>. Anda dapat membaca seluruh pengumuman resmi sekolah di bawah ini secara real-time.
          </p>
        </div>
      )}

      {/* Announcements List */}
      {announcements.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <Megaphone className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            Belum ada pengumuman resmi
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            {isAdmin
              ? 'Gunakan formulir di atas untuk menerbitkan pengumuman pertama bagi seluruh guru dan wali kelas.'
              : 'Saat ini belum ada pengumuman yang diterbitkan oleh Admin Sekolah.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((item) => {
            const isImportant = item.priority === 'penting';
            return (
              <article
                key={item.id}
                className={`rounded-xl border bg-white p-5 sm:p-6 ${
                  isImportant ? 'border-amber-300 bg-amber-50/25' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-col gap-3 border-b border-slate-100 pb-3.5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                      {item.isPinned && (
                        <span className="inline-flex items-center gap-1 text-navy-800">
                          <Pin className="h-3.5 w-3.5" />
                          <span>Disematkan</span>
                        </span>
                      )}
                      {item.isPinned && (
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                      )}
                      {isImportant ? (
                        <span className="inline-flex items-center gap-1 text-amber-800">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>Penting</span>
                        </span>
                      ) : (
                        <span className="text-slate-500">Informasi Umum</span>
                      )}
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-normal text-slate-500">
                        {formatDateTimeID(item.updatedAtMs || item.createdAtMs)}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-navy-900 sm:text-lg">
                      {item.title}
                    </h3>
                  </div>

                  {isAdmin && (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(item)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-navy-800 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => handleDelete(item.id)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {item.content}
                </div>

                <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  Diterbitkan oleh: <span className="font-semibold text-slate-700">{item.authorName}</span>
                </p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
