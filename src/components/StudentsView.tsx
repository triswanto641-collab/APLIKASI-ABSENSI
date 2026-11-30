import React, { useMemo, useRef, useState } from 'react';
import {
  FileDown,
  FolderOpen,
  Info,
  Pencil,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  clearClassStudentsAndAttendance,
  createStudentInFirestore,
  deleteStudentAndAttendance,
  importStudentsBatch,
  updateStudentInFirestore,
} from '../services/firestoreService';
import type { ClassName, Student } from '../types';
import { ConfirmModal, type ConfirmModalButton } from './ConfirmModal';
import { useToast } from './Toast';

interface StudentsViewProps {
  activeClass: ClassName;
  students: Student[];
  uid: string;
}

export const StudentsView: React.FC<StudentsViewProps> = ({ activeClass, students, uid }) => {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [busy, setBusy] = useState(false);

  // Add / Edit Student Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [nis, setNis] = useState('');
  const [nisn, setNisn] = useState('');
  const [name, setName] = useState('');

  // Confirm Modal
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: React.ReactNode;
    buttons: ConfirmModalButton[];
  }>({ open: false, title: '', message: null, buttons: [] });

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q)
    );
  }, [students, searchQuery]);

  const openAddModal = () => {
    setEditingStudent(null);
    setNis('');
    setNisn('');
    setName('');
    setModalOpen(true);
  };

  const openEditModal = (stu: Student) => {
    setEditingStudent(stu);
    setNis(stu.nis);
    setNisn(stu.nisn);
    setName(stu.name);
    setModalOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNis = nis.trim();
    const cleanNisn = nisn.trim();
    const cleanName = name.trim();
    if (!cleanNis || !cleanNisn || !cleanName) {
      showToast('NIS, NISN, dan Nama Siswa wajib diisi.', 'error');
      return;
    }

    setBusy(true);
    try {
      if (editingStudent) {
        await updateStudentInFirestore({
          studentId: editingStudent.id,
          className: activeClass,
          nis: cleanNis,
          nisn: cleanNisn,
          name: cleanName,
          orderIndex: editingStudent.orderIndex,
          uid,
        });
        showToast(`Data siswa "${cleanName}" berhasil diperbarui di Cloud.`, 'success');
      } else {
        const nextOrder = students.reduce((max, s) => Math.max(max, s.orderIndex + 1), 0);
        await createStudentInFirestore({
          className: activeClass,
          nis: cleanNis,
          nisn: cleanNisn,
          name: cleanName,
          orderIndex: nextOrder,
          uid,
        });
        showToast(`Siswa "${cleanName}" ditambahkan ke ${activeClass}.`, 'success');
      }
      setModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteStudent = (stu: Student) => {
    setConfirmState({
      open: true,
      title: 'Hapus Data Siswa',
      message: (
        <>
          Anda yakin ingin menghapus <strong>{stu.name}</strong> (NIS: {stu.nis}) dari{' '}
          <strong>{activeClass}</strong>? Riwayat absensi siswa ini juga akan dihapus.
        </>
      ),
      buttons: [
        { label: 'Batal', variant: 'secondary' },
        {
          label: 'Ya, Hapus',
          variant: 'danger',
          onClick: async () => {
            setBusy(true);
            try {
              await deleteStudentAndAttendance(stu.id);
              showToast(`Siswa "${stu.name}" berhasil dihapus.`, 'success');
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    });
  };

  const handleClearClass = () => {
    if (students.length === 0) {
      showToast(`Daftar siswa di ${activeClass} sudah kosong.`, 'info');
      return;
    }

    setConfirmState({
      open: true,
      title: `Hapus Semua Siswa di ${activeClass}`,
      message: (
        <>
          Tindakan ini akan menghapus <strong>{students.length} siswa</strong> beserta catatan absensi harian pada{' '}
          <strong>{activeClass}</strong> di Cloud Firestore.
        </>
      ),
      buttons: [
        { label: 'Batal', variant: 'secondary' },
        {
          label: 'Hapus Semua',
          variant: 'danger',
          onClick: async () => {
            setBusy(true);
            try {
              await clearClassStudentsAndAttendance(activeClass, students);
              showToast(`Seluruh data siswa di ${activeClass} berhasil dikosongkan.`, 'success');
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    });
  };

  const handleSeedSamples = async () => {
    setBusy(true);
    try {
      const sample = [
        { nis: '2026001', nisn: '0154829101', name: 'Aisyah Putri Rahmawati' },
        { nis: '2026002', nisn: '0154829102', name: 'Bagas Pratama Putra' },
        { nis: '2026003', nisn: '0154829103', name: 'Citra Dewi Lestari' },
        { nis: '2026004', nisn: '0154829104', name: 'Dimas Aditya Saputra' },
        { nis: '2026005', nisn: '0154829105', name: 'Eka Nurul Hidayah' },
      ];
      await importStudentsBatch({
        className: activeClass,
        rows: sample,
        mode: 'append',
        existingClassStudents: students,
        uid,
      });
      showToast(`5 siswa contoh berhasil ditambahkan ke ${activeClass}.`, 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadTemplate = () => {
    const aoa = [
      ['No', 'NIS', 'NISN', 'Nama'],
      [1, '2026001', '0154829101', 'Aisyah Putri Rahmawati'],
      [2, '2026002', '0154829102', 'Bagas Pratama Putra'],
      [3, '2026003', '0154829103', 'Citra Dewi Lestari'],
    ];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 6 }, { wch: 14 }, { wch: 16 }, { wch: 32 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Template Siswa');
    XLSX.writeFile(wb, 'Template_Import_Siswa_SD.xlsx');
    showToast('Template Excel berhasil diunduh.', 'success');
  };

  const handleExcelFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const data = new Uint8Array(ev.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.SheetNames[0];
        if (!firstSheet) {
          showToast('File Excel tidak memiliki lembar kerja (sheet).', 'error');
          return;
        }
        const sheet = workbook.Sheets[firstSheet];
        const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

        const headerIdx = rows.findIndex((row) =>
          row.some((cell) => String(cell ?? '').trim() !== '')
        );
        if (headerIdx === -1) {
          showToast('File Excel kosong.', 'error');
          return;
        }

        const headers = rows[headerIdx].map((h) => String(h ?? '').trim().toLowerCase());
        const validHeader =
          headers[0] === 'no' &&
          headers[1] === 'nis' &&
          headers[2] === 'nisn' &&
          headers[3] === 'nama';

        if (!validHeader) {
          showToast(
            'Header Excel tidak sesuai! Urutan kolom wajib persis: No, NIS, NISN, Nama.',
            'error'
          );
          return;
        }

        const parsedRows: Array<{ nis: string; nisn: string; name: string }> = [];
        for (let r = headerIdx + 1; r < rows.length; r++) {
          const row = rows[r];
          const rowNis = String(row[1] ?? '').trim();
          const rowNisn = String(row[2] ?? '').trim();
          const rowName = String(row[3] ?? '').trim();
          if (!rowName) continue;
          parsedRows.push({
            nis: rowNis || '-',
            nisn: rowNisn || '-',
            name: rowName,
          });
        }

        if (parsedRows.length === 0) {
          showToast('Tidak ada baris data siswa yang valid di dalam file Excel.', 'error');
          return;
        }

        if (students.length === 0) {
          setBusy(true);
          try {
            await importStudentsBatch({
              className: activeClass,
              rows: parsedRows,
              mode: 'append',
              existingClassStudents: students,
              uid,
            });
            showToast(`${parsedRows.length} siswa berhasil diimpor ke ${activeClass}.`, 'success');
          } finally {
            setBusy(false);
          }
        } else {
          setConfirmState({
            open: true,
            title: `Impor ${parsedRows.length} Siswa ke ${activeClass}`,
            message: (
              <>
                Ditemukan <strong>{parsedRows.length} siswa</strong> pada file <em>{file.name}</em>. Kelas{' '}
                <strong>{activeClass}</strong> saat ini memiliki <strong>{students.length} siswa</strong>. Pilih
                metode impor:
              </>
            ),
            buttons: [
              { label: 'Batal', variant: 'secondary' },
              {
                label: 'Tambahkan ke Daftar',
                variant: 'soft',
                onClick: async () => {
                  setBusy(true);
                  try {
                    await importStudentsBatch({
                      className: activeClass,
                      rows: parsedRows,
                      mode: 'append',
                      existingClassStudents: students,
                      uid,
                    });
                    showToast(`${parsedRows.length} siswa ditambahkan ke ${activeClass}.`, 'success');
                  } finally {
                    setBusy(false);
                  }
                },
              },
              {
                label: 'Ganti Daftar Lama',
                variant: 'primary',
                onClick: async () => {
                  setBusy(true);
                  try {
                    await importStudentsBatch({
                      className: activeClass,
                      rows: parsedRows,
                      mode: 'replace',
                      existingClassStudents: students,
                      uid,
                    });
                    showToast(
                      `Daftar siswa ${activeClass} diperbarui (${parsedRows.length} siswa).`,
                      'success'
                    );
                  } finally {
                    setBusy(false);
                  }
                },
              },
            ],
          });
        }
      } catch (err) {
        console.error(err);
        showToast('Gagal membaca file Excel. Pastikan format file valid (.xlsx, .xls, .csv).', 'error');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <section className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari NIS, NISN, atau nama siswa..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15 sm:w-72"
            />
          </div>
          <span className="text-xs font-medium tabular-nums text-slate-500">
            {students.length} siswa terdaftar di {activeClass}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={openAddModal}
            className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            <span>Tambah Siswa</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
          >
            <Upload className="h-4 w-4" />
            <span>Import Siswa dari Excel</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <FileDown className="h-4 w-4" />
            <span>Download Template Excel</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleClearClass}
            className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3.5 text-sm font-medium text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" />
            <span>Hapus Semua Siswa di Kelas Ini</span>
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={handleExcelFile}
      />

      {/* Excel Format Notice */}
      <div className="rounded-xl border border-slate-200 bg-navy-50/60 px-5 py-3.5 text-xs text-slate-700">
        <div className="flex flex-wrap items-center gap-2">
          <Info className="h-4 w-4 shrink-0 text-navy-700" />
          <span>
            Format header file Excel (<code className="font-mono font-semibold text-navy-900">.xlsx</code>,{' '}
            <code className="font-mono font-semibold text-navy-900">.xls</code>,{' '}
            <code className="font-mono font-semibold text-navy-900">.csv</code>) wajib berurutan persis:{' '}
            <strong className="font-mono text-navy-900">No</strong>,{' '}
            <strong className="font-mono text-navy-900">NIS</strong>,{' '}
            <strong className="font-mono text-navy-900">NISN</strong>,{' '}
            <strong className="font-mono text-navy-900">Nama</strong>.
          </span>
        </div>
      </div>

      {/* Students Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {students.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="w-14 px-4 py-3 text-center">No</th>
                  <th className="w-32 px-4 py-3">NIS</th>
                  <th className="w-36 px-4 py-3">NISN</th>
                  <th className="px-4 py-3">Nama Lengkap Siswa</th>
                  <th className="w-40 px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">
                      Tidak ditemukan siswa dengan kata kunci &ldquo;<strong>{searchQuery}</strong>&rdquo;.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((stu, idx) => (
                    <tr key={stu.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-center font-mono text-xs tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700">{stu.nis}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700">{stu.nisn}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{stu.name}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(stu)}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(stu)}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-navy-50 text-navy-900">
              <FolderOpen className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900">Daftar siswa masih kosong</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              Impor daftar siswa dari file Excel sesuai template resmi atau tambahkan siswa satu per satu.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Upload className="h-4 w-4" />
                <span>Import dari Excel</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={openAddModal}
                className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                <span>Tambah Manual</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSeedSamples}
                className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                <span>Isi 5 Contoh Siswa</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Student Modal */}
      {modalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-navy-900">
                {editingStudent ? `Edit Data Siswa — ${activeClass}` : `Tambah Siswa — ${activeClass}`}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Tutup modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="mt-4 space-y-4">
              <div>
                <label htmlFor="stu-nis" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  NIS
                </label>
                <input
                  id="stu-nis"
                  type="text"
                  required
                  maxLength={30}
                  value={nis}
                  onChange={(e) => setNis(e.target.value)}
                  placeholder="Contoh: 2026001"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
                />
              </div>
              <div>
                <label htmlFor="stu-nisn" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  NISN
                </label>
                <input
                  id="stu-nisn"
                  type="text"
                  required
                  maxLength={30}
                  value={nisn}
                  onChange={(e) => setNisn(e.target.value)}
                  placeholder="Contoh: 0154829101"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
                />
              </div>
              <div>
                <label htmlFor="stu-name" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Nama Lengkap Siswa
                </label>
                <input
                  id="stu-name"
                  type="text"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Aisyah Putri Rahmawati"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
                />
              </div>
              <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-10 rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
                >
                  {busy ? 'Menyimpan...' : 'Simpan Siswa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        buttons={confirmState.buttons}
        onClose={() => setConfirmState((prev) => ({ ...prev, open: false }))}
      />
    </section>
  );
};
