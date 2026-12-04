import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Megaphone,
  Paperclip,
  Pencil,
  Pin,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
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

const MAX_ATTACHMENT_DATA_URL_LENGTH = 590000;
const MAX_RAW_DOCUMENT_BYTES = 430000;
const MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024;

interface DraftAttachment {
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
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

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isImageAttachment(mimeType?: string, dataUrl?: string): boolean {
  const mime = (mimeType || '').toLowerCase();
  const url = (dataUrl || '').toLowerCase();
  return mime.startsWith('image/') || url.startsWith('data:image/');
}

function isPreviewableDocument(mimeType?: string, dataUrl?: string, fileName?: string): boolean {
  const mime = (mimeType || '').toLowerCase();
  const url = (dataUrl || '').toLowerCase();
  const name = (fileName || '').toLowerCase();
  return (
    mime === 'application/pdf' ||
    url.startsWith('data:application/pdf') ||
    name.endsWith('.pdf') ||
    mime.startsWith('text/') ||
    url.startsWith('data:text/')
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Gagal membaca berkas lampiran.'));
    reader.readAsDataURL(file);
  });
}

async function compressAnnouncementImage(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  const rawUrl = await readFileAsDataUrl(file);
  if (rawUrl && rawUrl.length <= MAX_ATTACHMENT_DATA_URL_LENGTH) {
    return { dataUrl: rawUrl, mimeType: file.type || 'image/jpeg' };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDimensions = [1280, 960];
      for (const maxDim of maxDimensions) {
        let width = img.naturalWidth || 1000;
        let height = img.naturalHeight || 1000;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        for (const quality of [0.82, 0.68, 0.52, 0.38]) {
          const compressed = canvas.toDataURL('image/jpeg', quality);
          if (compressed.length <= MAX_ATTACHMENT_DATA_URL_LENGTH) {
            resolve({ dataUrl: compressed, mimeType: 'image/jpeg' });
            return;
          }
        }
      }
      resolve({ dataUrl: '', mimeType: file.type || 'image/jpeg' });
    };
    img.onerror = () => resolve({ dataUrl: '', mimeType: file.type || 'image/jpeg' });
    img.src = rawUrl;
  });
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const base64 = dataUrl.slice(commaIdx + 1);
    const mimeMatch = /^data:([^;]+);base64$/i.exec(header);
    const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

function triggerDownloadFromDataUrl(dataUrl: string, fileName: string) {
  const blob = dataUrlToBlob(dataUrl);
  const url = blob ? URL.createObjectURL(blob) : dataUrl;
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'lampiran-pengumuman';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (blob) {
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<'normal' | 'penting'>('normal');
  const [isPinned, setIsPinned] = useState(false);
  const [attachment, setAttachment] = useState<DraftAttachment | null>(null);
  const [processingFile, setProcessingFile] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [previewItem, setPreviewItem] = useState<AnnouncementItem | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!previewItem?.attachmentDataUrl) {
      setPreviewBlobUrl(null);
      return;
    }
    if (isImageAttachment(previewItem.attachmentMimeType, previewItem.attachmentDataUrl)) {
      setPreviewBlobUrl(null);
      return;
    }
    const blob = dataUrlToBlob(previewItem.attachmentDataUrl);
    if (!blob) {
      setPreviewBlobUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(blob);
    setPreviewBlobUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [previewItem]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setPriority('normal');
    setIsPinned(false);
    setAttachment(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSelectedFile = async (file: File | undefined | null) => {
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    const mime = (file.type || '').toLowerCase();
    const isImage =
      mime.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif|bmp)$/i.test(lowerName);
    const isDoc =
      mime === 'application/pdf' ||
      mime.includes('word') ||
      mime.includes('excel') ||
      mime.includes('spreadsheet') ||
      mime.includes('powerpoint') ||
      mime.includes('presentation') ||
      mime.startsWith('text/') ||
      /\.(pdf|docx?|xlsx?|pptx?|txt|csv)$/i.test(lowerName);

    if (!isImage && !isDoc) {
      showToast(
        'Format berkas tidak didukung. Gunakan foto (JPG/PNG/WebP) atau dokumen (PDF, Word, Excel, PowerPoint, TXT, CSV).',
        'error'
      );
      return;
    }

    setProcessingFile(true);
    try {
      if (isImage) {
        if (file.size > MAX_RAW_IMAGE_BYTES) {
          showToast('Ukuran foto terlalu besar (maksimal 15 MB).', 'error');
          return;
        }
        const compressed = await compressAnnouncementImage(file);
        if (!compressed.dataUrl) {
          showToast(
            'Foto terlalu besar untuk disimpan di pengumuman. Pilih foto dengan resolusi lebih kecil.',
            'error'
          );
          return;
        }
        setAttachment({
          name: file.name.slice(0, 200),
          mimeType: compressed.mimeType || file.type || 'image/jpeg',
          sizeBytes: file.size || 0,
          dataUrl: compressed.dataUrl,
        });
        showToast('Foto lampiran siap disertakan pada pengumuman.', 'success');
        return;
      }

      if (file.size > MAX_RAW_DOCUMENT_BYTES) {
        showToast(
          `Ukuran dokumen ${formatFileSize(file.size)} melebihi batas 420 KB agar dapat disimpan langsung ke cloud. Silakan kompres dokumen terlebih dahulu.`,
          'error'
        );
        return;
      }

      const dataUrl = await readFileAsDataUrl(file);
      if (!dataUrl || dataUrl.length > MAX_ATTACHMENT_DATA_URL_LENGTH) {
        showToast(
          'Ukuran dokumen setelah dikodekan terlalu besar (maksimal 420 KB). Silakan perkecil ukuran file.',
          'error'
        );
        return;
      }

      const resolvedMime =
        file.type ||
        (lowerName.endsWith('.pdf')
          ? 'application/pdf'
          : lowerName.endsWith('.csv')
          ? 'text/csv'
          : lowerName.endsWith('.txt')
          ? 'text/plain'
          : 'application/octet-stream');

      setAttachment({
        name: file.name.slice(0, 200),
        mimeType: resolvedMime.slice(0, 120),
        sizeBytes: file.size || 0,
        dataUrl,
      });
      showToast('Dokumen lampiran siap disertakan pada pengumuman.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal memproses file lampiran.',
        'error'
      );
    } finally {
      setProcessingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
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
      const attachmentPayload = attachment
        ? {
            attachmentName: attachment.name,
            attachmentMimeType: attachment.mimeType,
            attachmentSizeBytes: attachment.sizeBytes,
            attachmentDataUrl: attachment.dataUrl,
          }
        : {
            attachmentName: '',
            attachmentMimeType: '',
            attachmentSizeBytes: 0,
            attachmentDataUrl: '',
          };

      if (editingId) {
        await updateAnnouncementInFirestore({
          announcementId: editingId,
          title: title.trim(),
          content: content.trim(),
          priority,
          isPinned,
          authorName,
          ...attachmentPayload,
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
          ...attachmentPayload,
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
    if (item.attachmentDataUrl) {
      setAttachment({
        name: item.attachmentName || 'Lampiran',
        mimeType: item.attachmentMimeType || 'application/octet-stream',
        sizeBytes: item.attachmentSizeBytes || 0,
        dataUrl: item.attachmentDataUrl,
      });
    } else {
      setAttachment(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    setDeletingId(id);
    try {
      await deleteAnnouncementInFirestore(id);
      if (editingId === id) resetForm();
      if (previewItem?.id === id) setPreviewItem(null);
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
                {schoolName} · Informasi resmi dan lampiran dokumen dari Admin Sekolah untuk seluruh guru dan wali kelas.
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

            {/* Lampiran Foto atau Dokumen */}
            <div className="sm:col-span-12">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  Lampiran Foto atau Dokumen (Opsional)
                </span>
                <span className="text-[11px] text-slate-500">
                  Foto otomatis dikompresi · Dokumen (PDF, Word, Excel, PPT, TXT/CSV) maks. 420 KB
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv"
                onChange={(e) => handleSelectedFile(e.target.files?.[0])}
                className="hidden"
                aria-label="Unggah foto atau dokumen pengumuman"
              />

              {!attachment ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragOver(false);
                    handleSelectedFile(e.dataTransfer.files?.[0]);
                  }}
                  onClick={() => !processingFile && fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !processingFile) {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors ${
                    isDragOver
                      ? 'border-navy-700 bg-navy-50/70'
                      : 'border-slate-300 bg-slate-50/60 hover:border-navy-600 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-navy-800 shadow-xs border border-slate-200">
                    <Upload className="h-5 w-5" />
                  </div>
                  <p className="mt-2.5 text-xs font-semibold text-slate-800">
                    {processingFile
                      ? 'Sedang memproses lampiran...'
                      : 'Klik atau seret Foto / Dokumen ke sini untuk melampirkan'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Mendukung JPG, PNG, WebP, PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, TXT, dan CSV
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      {isImageAttachment(attachment.mimeType, attachment.dataUrl) ? (
                        <img
                          src={attachment.dataUrl}
                          alt={attachment.name}
                          className="h-16 w-20 shrink-0 rounded-lg border border-slate-200 bg-white object-cover"
                        />
                      ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-navy-800">
                          {attachment.name.toLowerCase().endsWith('.xls') ||
                          attachment.name.toLowerCase().endsWith('.xlsx') ||
                          attachment.name.toLowerCase().endsWith('.csv') ? (
                            <FileSpreadsheet className="h-5 w-5 text-emerald-700" />
                          ) : (
                            <FileText className="h-5 w-5 text-navy-800" />
                          )}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">
                          {attachment.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {isImageAttachment(attachment.mimeType, attachment.dataUrl)
                            ? 'Lampiran Foto'
                            : 'Lampiran Dokumen'}{' '}
                          · {formatFileSize(attachment.sizeBytes)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={processingFile}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Paperclip className="h-3.5 w-3.5" />
                        <span>Ganti File</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAttachment(null)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus Lampiran</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={saving || processingFile}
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
            Menu Pengumuman hanya dapat diisi, diubah, atau dihapus oleh akun <strong>Admin Sekolah</strong>. Anda dapat membaca dan mengunduh lampiran pengumuman resmi sekolah di bawah ini secara real-time.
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
            const hasAttachment = Boolean(item.attachmentDataUrl);
            const isImg = hasAttachment && isImageAttachment(item.attachmentMimeType, item.attachmentDataUrl);
            const canPreviewDoc =
              hasAttachment &&
              !isImg &&
              isPreviewableDocument(
                item.attachmentMimeType,
                item.attachmentDataUrl,
                item.attachmentName
              );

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

                {hasAttachment && item.attachmentDataUrl && (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                    {isImg ? (
                      <div className="space-y-2.5">
                        <button
                          type="button"
                          onClick={() => setPreviewItem(item)}
                          className="group block overflow-hidden rounded-lg border border-slate-200 bg-white text-left focus:outline-none"
                          title="Klik untuk memperbesar foto"
                        >
                          <img
                            src={item.attachmentDataUrl}
                            alt={item.attachmentName || item.title}
                            className="max-h-72 w-auto rounded-lg object-contain"
                          />
                        </button>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                            <ImageIcon className="h-3.5 w-3.5 text-navy-700" />
                            <span className="truncate font-medium">
                              {item.attachmentName || 'Foto Lampiran'}
                            </span>
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewItem(item)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Lihat Penuh</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                triggerDownloadFromDataUrl(
                                  item.attachmentDataUrl!,
                                  item.attachmentName || 'foto-pengumuman.jpg'
                                )
                              }
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-navy-900 px-2.5 text-xs font-semibold text-white hover:bg-navy-800"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Unduh Foto</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-navy-800">
                            <FileText className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900">
                              {item.attachmentName || 'Dokumen Lampiran'}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Lampiran Dokumen · {formatFileSize(item.attachmentSizeBytes)}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          {canPreviewDoc && (
                            <button
                              type="button"
                              onClick={() => setPreviewItem(item)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Pratinjau</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              triggerDownloadFromDataUrl(
                                item.attachmentDataUrl!,
                                item.attachmentName || 'dokumen-pengumuman'
                              )
                            }
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-navy-900 px-3 text-xs font-semibold text-white hover:bg-navy-800"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Unduh Dokumen</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  Diterbitkan oleh:{' '}
                  <span className="font-semibold text-slate-700">{item.authorName}</span>
                </p>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Pratinjau Foto / Dokumen Lampiran */}
      {previewItem && previewItem.attachmentDataUrl && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-navy-900">
                  {previewItem.attachmentName || previewItem.title}
                </p>
                <p className="truncate text-[11px] text-slate-500">{previewItem.title}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerDownloadFromDataUrl(
                      previewItem.attachmentDataUrl!,
                      previewItem.attachmentName || 'lampiran-pengumuman'
                    )
                  }
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-navy-900 px-3 text-xs font-semibold text-white hover:bg-navy-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Unduh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  aria-label="Tutup pratinjau"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-100 p-4 text-center">
              {isImageAttachment(
                previewItem.attachmentMimeType,
                previewItem.attachmentDataUrl
              ) ? (
                <img
                  src={previewItem.attachmentDataUrl}
                  alt={previewItem.attachmentName || previewItem.title}
                  className="mx-auto max-h-[76vh] w-auto rounded-lg object-contain shadow-sm"
                />
              ) : previewBlobUrl ? (
                <iframe
                  title={previewItem.attachmentName || 'Pratinjau Dokumen'}
                  src={previewBlobUrl}
                  className="h-[74vh] w-full rounded-lg border border-slate-200 bg-white"
                />
              ) : (
                <div className="py-12 text-xs text-slate-600">
                  Pratinjau langsung tidak tersedia untuk format ini. Klik tombol Unduh di atas untuk membuka file.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
