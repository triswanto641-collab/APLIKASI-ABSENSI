import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpenCheck,
  Eye,
  FileDown,
  FileSpreadsheet,
  Pencil,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  createStudentInFirestore,
  deleteStudentAndAttendance,
  importModel8355Batch,
  updateStudentInFirestore,
  upsertModel8355EntryInFirestore,
} from '../services/firestoreService';
import {
  calculateAgeDetail,
  CLASS_LIST,
  formatIndonesianDate,
  getLocalDateISO,
  SCHOOL_LOGO_URL,
  type ClassName,
  type HomeroomTeacher,
  type Model8355Entry,
  type SchoolSettings,
  type Student,
} from '../types';
import { parseStudentExcelBuffer } from '../utils/excelStudentParser';
import { ConfirmModal, type ConfirmModalButton } from './ConfirmModal';
import { usePrint } from './PrintProvider';
import { SignatureBlock } from './SignatureBlock';
import { useToast } from './Toast';

interface MasterStudentsViewProps {
  allStudents: Student[];
  model8355ByStudent: Record<string, Model8355Entry>;
  settings: SchoolSettings;
  teachersByClass: Partial<Record<ClassName, HomeroomTeacher>>;
  uid: string;
}

const RELIGION_OPTIONS = [
  'Islam',
  'Kristen',
  'Katolik',
  'Hindu',
  'Buddha',
  'Konghucu',
] as const;

const STATUS_OPTIONS = ['Aktif', 'Mutasi Keluar', 'Lulus', 'Keluar'] as const;

export const MasterStudentsView: React.FC<MasterStudentsViewProps> = ({
  allStudents,
  model8355ByStudent,
  settings,
  teachersByClass,
  uid,
}) => {
  const { showToast } = useToast();
  const { printDocument } = usePrint();
  const excelInputRef = useRef<HTMLInputElement | null>(null);

  const [classFilter, setClassFilter] = useState<'ALL' | ClassName>('ALL');
  const [genderFilter, setGenderFilter] = useState<'ALL' | 'L' | 'P'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'OTHER'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [importing, setImporting] = useState(false);

  // Import target class modal state when classFilter === 'ALL'
  const [importTargetClass, setImportTargetClass] = useState<ClassName>(CLASS_LIST[0]);

  // View Lembar Buku Induk Modal
  const [detailStudent, setDetailStudent] = useState<Student | null>(null);

  // Add / Edit Buku Induk Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [formClassName, setFormClassName] = useState<ClassName>(CLASS_LIST[0]);
  const [formNis, setFormNis] = useState('');
  const [formNisn, setFormNisn] = useState('');
  const [formName, setFormName] = useState('');
  const [formGender, setFormGender] = useState<'' | 'L' | 'P'>('');
  const [formBirthPlace, setFormBirthPlace] = useState('');
  const [formBirthDate, setFormBirthDate] = useState('');
  const [formNik, setFormNik] = useState('');
  const [formReligion, setFormReligion] = useState('Islam');
  const [formFatherName, setFormFatherName] = useState('');
  const [formMotherName, setFormMotherName] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formStatusNote, setFormStatusNote] = useState('Aktif');
  const [saving, setSaving] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: React.ReactNode;
    buttons: ConfirmModalButton[];
  }>({ open: false, title: '', message: null, buttons: [] });

  const todayIso = useMemo(() => getLocalDateISO(), []);

  const stats = useMemo(() => {
    let maleCount = 0;
    let femaleCount = 0;
    let completeCount = 0;
    allStudents.forEach((stu) => {
      const ext = model8355ByStudent[stu.id];
      if (ext?.gender === 'L') maleCount++;
      if (ext?.gender === 'P') femaleCount++;
      if (
        ext &&
        ext.gender &&
        ext.birthPlace.trim() &&
        ext.birthDate &&
        (ext.fatherName.trim() || ext.motherName.trim())
      ) {
        completeCount++;
      }
    });
    return {
      total: allStudents.length,
      maleCount,
      femaleCount,
      completeCount,
    };
  }, [allStudents, model8355ByStudent]);

  const classOrderMap = useMemo(() => {
    const map = new Map<ClassName, number>();
    CLASS_LIST.forEach((c, idx) => map.set(c, idx));
    return map;
  }, []);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...allStudents]
      .filter((stu) => {
        const ext = model8355ByStudent[stu.id];
        if (classFilter !== 'ALL' && stu.className !== classFilter) return false;
        if (genderFilter !== 'ALL' && (ext?.gender || '') !== genderFilter) return false;
        const statusVal = (ext?.statusNote || 'Aktif').trim().toLowerCase();
        if (statusFilter === 'ACTIVE' && statusVal !== 'aktif') return false;
        if (statusFilter === 'OTHER' && statusVal === 'aktif') return false;
        if (!q) return true;
        return (
          stu.name.toLowerCase().includes(q) ||
          stu.nis.toLowerCase().includes(q) ||
          stu.nisn.toLowerCase().includes(q) ||
          stu.className.toLowerCase().includes(q) ||
          (ext?.nik || '').toLowerCase().includes(q) ||
          (ext?.fatherName || '').toLowerCase().includes(q) ||
          (ext?.motherName || '').toLowerCase().includes(q) ||
          (ext?.address || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ca = classOrderMap.get(a.className) ?? 99;
        const cb = classOrderMap.get(b.className) ?? 99;
        if (ca !== cb) return ca - cb;
        if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex;
        return a.name.localeCompare(b.name, 'id');
      });
  }, [allStudents, model8355ByStudent, classFilter, genderFilter, statusFilter, searchQuery, classOrderMap]);

  const openAddModal = () => {
    setEditingStudent(null);
    setFormClassName(classFilter !== 'ALL' ? classFilter : CLASS_LIST[0]);
    setFormNis('');
    setFormNisn('');
    setFormName('');
    setFormGender('');
    setFormBirthPlace('');
    setFormBirthDate('');
    setFormNik('');
    setFormReligion('Islam');
    setFormFatherName('');
    setFormMotherName('');
    setFormAddress('');
    setFormStatusNote('Aktif');
    setFormOpen(true);
  };

  const openEditModal = (stu: Student) => {
    const ext = model8355ByStudent[stu.id];
    setEditingStudent(stu);
    setFormClassName(stu.className);
    setFormNis(stu.nis === '-' ? '' : stu.nis);
    setFormNisn(stu.nisn === '-' ? '' : stu.nisn);
    setFormName(stu.name);
    setFormGender(ext?.gender || '');
    setFormBirthPlace(ext?.birthPlace || '');
    setFormBirthDate(ext?.birthDate || '');
    setFormNik(ext?.nik || '');
    setFormReligion(ext?.religion || 'Islam');
    setFormFatherName(ext?.fatherName || '');
    setFormMotherName(ext?.motherName || '');
    setFormAddress(ext?.address || '');
    setFormStatusNote(ext?.statusNote || 'Aktif');
    setFormOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formName.trim();
    if (!cleanName) {
      showToast('Nama lengkap siswa wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      let targetStudentId = editingStudent?.id || '';
      if (editingStudent) {
        await updateStudentInFirestore({
          studentId: editingStudent.id,
          className: formClassName,
          nis: formNis.trim() || '-',
          nisn: formNisn.trim() || '-',
          name: cleanName,
          orderIndex: editingStudent.orderIndex,
          uid,
        });
      } else {
        const classStudents = allStudents.filter((s) => s.className === formClassName);
        const nextOrderIndex = classStudents.reduce(
          (max, s) => Math.max(max, s.orderIndex + 1),
          0
        );
        targetStudentId = await createStudentInFirestore({
          className: formClassName,
          nis: formNis.trim() || '-',
          nisn: formNisn.trim() || '-',
          name: cleanName,
          orderIndex: nextOrderIndex,
          uid,
        });
      }

      await upsertModel8355EntryInFirestore({
        studentId: targetStudentId,
        gender: formGender,
        birthPlace: formBirthPlace.trim(),
        birthDate: formBirthDate,
        nik: formNik.trim(),
        religion: formReligion.trim(),
        fatherName: formFatherName.trim(),
        motherName: formMotherName.trim(),
        address: formAddress.trim(),
        statusNote: formStatusNote.trim() || 'Aktif',
        uid,
        hasExisting: Boolean(editingStudent && model8355ByStudent[editingStudent.id]),
      });

      showToast(
        editingStudent
          ? `Data Buku Induk "${cleanName}" berhasil diperbarui.`
          : `Siswa "${cleanName}" berhasil ditambahkan ke Buku Induk.`,
        'success'
      );
      setFormOpen(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan data Buku Induk siswa.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStudent = (stu: Student) => {
    setConfirmState({
      open: true,
      title: 'Hapus Siswa dari Buku Induk',
      message: (
        <>
          Hapus siswa <strong>{stu.name}</strong> ({stu.className}) beserta seluruh catatan
          biodata dan absensinya? Tindakan ini tidak dapat dibatalkan.
        </>
      ),
      buttons: [
        { label: 'Batal', variant: 'secondary' },
        {
          label: 'Ya, Hapus Permanen',
          variant: 'danger',
          onClick: async () => {
            try {
              await deleteStudentAndAttendance(stu.id);
              if (detailStudent?.id === stu.id) {
                setDetailStudent(null);
              }
              showToast(`Data siswa "${stu.name}" berhasil dihapus.`, 'success');
            } catch (err) {
              showToast(
                err instanceof Error ? err.message : 'Gagal menghapus data siswa.',
                'error'
              );
            }
          },
        },
      ],
    });
  };

  const handleDownloadTemplate = () => {
    const aoa = [
      ['TEMPLATE IMPOR BUKU INDUK SISWA'],
      [`${settings.schoolName} — Tahun Pelajaran ${settings.academicYear}`],
      [],
      [
        'No',
        'NIS',
        'NISN',
        'Nama Lengkap Siswa',
        'L/P',
        'Tempat Lahir',
        'Tanggal Lahir',
        'NIK',
        'Agama',
        'Nama Ayah',
        'Nama Ibu',
        'Alamat Lengkap',
      ],
      [
        1,
        '24001',
        '0171234567',
        'Contoh: Andi Pratama',
        'L',
        'Manado',
        '2017-05-14',
        '7171011405170001',
        'Islam',
        'Hendra Pratama',
        'Siti Rahma',
        'Jl. Merdeka No. 10',
      ],
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 5 },
      { wch: 12 },
      { wch: 16 },
      { wch: 28 },
      { wch: 6 },
      { wch: 16 },
      { wch: 14 },
      { wch: 20 },
      { wch: 12 },
      { wch: 22 },
      { wch: 22 },
      { wch: 32 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template Buku Induk');
    XLSX.writeFile(wb, 'Template_Buku_Induk_Siswa.xlsx');
    showToast('Template Excel Buku Induk Siswa berhasil diunduh.', 'success');
  };

  const handleExportExcel = () => {
    if (filteredStudents.length === 0) {
      showToast('Tidak ada data siswa untuk diekspor.', 'error');
      return;
    }
    const aoa: (string | number)[][] = [
      ['BUKU INDUK SISWA'],
      [`${settings.schoolName} — TA ${settings.academicYear} (Semester ${settings.semester})`],
      [classFilter === 'ALL' ? 'Cakupan: Semua Kelas' : `Kelas: ${classFilter}`],
      [],
      [
        'No',
        'Kelas',
        'NIS',
        'NISN',
        'Nama Lengkap Siswa',
        'L/P',
        'Tempat Lahir',
        'Tanggal Lahir',
        'Umur',
        'NIK',
        'Agama',
        'Nama Ayah',
        'Nama Ibu',
        'Alamat Lengkap',
        'Status',
      ],
      ...filteredStudents.map((stu, idx) => {
        const ext = model8355ByStudent[stu.id];
        const age = ext?.birthDate ? calculateAgeDetail(ext.birthDate, todayIso) : null;
        return [
          idx + 1,
          stu.className,
          stu.nis || '-',
          stu.nisn || '-',
          stu.name,
          ext?.gender || '-',
          ext?.birthPlace || '-',
          ext?.birthDate ? formatIndonesianDate(ext.birthDate) : '-',
          age ? age.shortLabel : '-',
          ext?.nik || '-',
          ext?.religion || '-',
          ext?.fatherName || '-',
          ext?.motherName || '-',
          ext?.address || '-',
          ext?.statusNote || 'Aktif',
        ];
      }),
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 5 },
      { wch: 12 },
      { wch: 12 },
      { wch: 15 },
      { wch: 28 },
      { wch: 6 },
      { wch: 16 },
      { wch: 18 },
      { wch: 14 },
      { wch: 20 },
      { wch: 12 },
      { wch: 22 },
      { wch: 22 },
      { wch: 32 },
      { wch: 14 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Buku Induk Siswa');
    const suffix = classFilter === 'ALL' ? 'Semua_Kelas' : classFilter.replace(/\s+/g, '_');
    XLSX.writeFile(wb, `Buku_Induk_Siswa_${suffix}.xlsx`);
    showToast(`Berhasil mengekspor ${filteredStudents.length} data Buku Induk Siswa.`, 'success');
  };

  const handleImportExcelFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const targetClass: ClassName = classFilter !== 'ALL' ? classFilter : importTargetClass;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const buffer = ev.target?.result;
        if (!(buffer instanceof ArrayBuffer)) {
          throw new Error('File Excel gagal dibaca.');
        }
        const parsed = parseStudentExcelBuffer(buffer, file.name);
        const existingClassStudents = allStudents.filter((s) => s.className === targetClass);
        const existingModel8355Ids = new Set(Object.keys(model8355ByStudent));

        const runImport = async (mode: 'append' | 'replace') => {
          setImporting(true);
          try {
            const res = await importModel8355Batch({
              className: targetClass,
              rows: parsed.rows,
              mode,
              existingClassStudents,
              existingModel8355Ids,
              uid,
            });
            showToast(
              `Impor ke ${targetClass} selesai: ${res.createdCount} ditambah, ${res.updatedCount} diperbarui.`,
              'success'
            );
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Gagal mengimpor data siswa.', 'error');
          } finally {
            setImporting(false);
          }
        };

        setConfirmState({
          open: true,
          title: `Impor Buku Induk ke ${targetClass}`,
          message: (
            <>
              Ditemukan <strong>{parsed.rows.length} data siswa</strong> dari file{' '}
              <strong>{file.name}</strong> untuk dimasukkan ke rombel{' '}
              <strong>{targetClass}</strong>. Saat ini {targetClass} memiliki{' '}
              <strong>{existingClassStudents.length} siswa</strong>. Pilih metode impor:
            </>
          ),
          buttons: [
            { label: 'Batal', variant: 'secondary' },
            {
              label: 'Tambahkan / Perbarui',
              variant: 'primary',
              onClick: () => runImport('append'),
            },
            ...(existingClassStudents.length > 0
              ? [
                  {
                    label: `Ganti Semua Siswa ${targetClass}`,
                    variant: 'danger' as const,
                    onClick: () => runImport('replace'),
                  },
                ]
              : []),
          ],
        });
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Gagal membaca file Excel siswa.',
          'error'
        );
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const detailExt = detailStudent ? model8355ByStudent[detailStudent.id] : undefined;
  const detailAge =
    detailExt?.birthDate ? calculateAgeDetail(detailExt.birthDate, todayIso) : null;
  const detailTeacher = detailStudent ? teachersByClass[detailStudent.className] : undefined;

  return (
    <div className="space-y-5">
      {/* Header & Toolbar */}
      <div className="no-print rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white">
              <BookOpenCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight text-navy-900">
                Data Master Siswa — Buku Induk Siswa
              </h2>
              <p className="text-xs text-slate-500">
                Pengelolaan biodata induk siswa lintas rombel {settings.schoolName} yang tersinkronisasi dengan Absensi &amp; Model 8355.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-navy-900 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-navy-800"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Siswa</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <FileDown className="h-4 w-4" />
              <span>Template Excel</span>
            </button>
            <div className="inline-flex items-center gap-1.5">
              {classFilter === 'ALL' && (
                <select
                  value={importTargetClass}
                  onChange={(e) => setImportTargetClass(e.target.value as ClassName)}
                  title="Pilih kelas tujuan untuk impor Excel"
                  className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 outline-none focus:border-navy-900"
                >
                  {CLASS_LIST.map((cls) => (
                    <option key={cls} value={cls}>
                      Tujuan: {cls}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                disabled={importing}
                onClick={() => excelInputRef.current?.click()}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                <span>{importing ? 'Mengimpor...' : 'Impor Excel'}</span>
              </button>
              <input
                ref={excelInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleImportExcelFile}
                className="hidden"
              />
            </div>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Ekspor Excel</span>
            </button>
            <button
              type="button"
              onClick={() =>
                printDocument({
                  title: `Buku Induk Siswa - ${settings.schoolName}`,
                  orientation: 'landscape',
                })
              }
              className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak Daftar</span>
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <p className="text-xs text-slate-500">Total Siswa Terdaftar</p>
            <p className="mt-0.5 text-xl font-bold tabular-nums text-navy-900">{stats.total}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <p className="text-xs text-slate-500">Laki-laki (L)</p>
            <p className="mt-0.5 text-xl font-bold tabular-nums text-slate-900">{stats.maleCount}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <p className="text-xs text-slate-500">Perempuan (P)</p>
            <p className="mt-0.5 text-xl font-bold tabular-nums text-slate-900">{stats.femaleCount}</p>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5">
            <p className="text-xs text-emerald-700">Biodata Induk Lengkap</p>
            <p className="mt-0.5 text-xl font-bold tabular-nums text-emerald-800">{stats.completeCount}</p>
          </div>
        </div>

        {/* Filter Row */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama siswa, NIS, NISN, NIK, orang tua, atau alamat..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-800 outline-none focus:border-navy-900"
            />
          </div>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value as 'ALL' | ClassName)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-navy-900"
          >
            <option value="ALL">Semua Kelas ({allStudents.length})</option>
            {CLASS_LIST.map((cls) => (
              <option key={cls} value={cls}>
                {cls} ({allStudents.filter((s) => s.className === cls).length})
              </option>
            ))}
          </select>
          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value as 'ALL' | 'L' | 'P')}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-navy-900"
          >
            <option value="ALL">Semua Jenis Kelamin</option>
            <option value="L">Laki-laki (L)</option>
            <option value="P">Perempuan (P)</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'OTHER')}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-navy-900"
          >
            <option value="ALL">Semua Status</option>
            <option value="ACTIVE">Aktif</option>
            <option value="OTHER">Mutasi / Lulus / Keluar</option>
          </select>
        </div>
      </div>

      {/* Table Section */}
      <div
        id="induk-siswa-print-area"
        className={`rounded-xl border border-slate-200 bg-white p-5 ${
          detailStudent ? 'no-print' : ''
        }`}
      >
        {/* Print Header */}
        <div className="hidden print:mb-4 print:flex print:items-center print:gap-4 print:border-b-2 print:border-slate-800 print:pb-3">
          <img src={SCHOOL_LOGO_URL} alt="Logo Sekolah" className="h-14 w-14 object-contain" />
          <div>
            <h2 className="text-base font-bold uppercase text-slate-900">
              BUKU INDUK PESERTA DIDIK
            </h2>
            <p className="text-xs font-semibold text-slate-700">
              {settings.schoolName} — {settings.schoolAddress}
            </p>
            <p className="text-xs text-slate-600">
              {classFilter === 'ALL' ? 'Semua Rombel' : classFilter} · Tahun Pelajaran {settings.academicYear} ({settings.semester})
            </p>
          </div>
        </div>

        <div className="no-print mb-3 flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-500">
            Menampilkan <span className="font-semibold tabular-nums text-slate-800">{filteredStudents.length}</span> dari{' '}
            <span className="font-semibold tabular-nums text-slate-800">{allStudents.length}</span> siswa
          </p>
          <span className="text-xs text-slate-500">
            Klik ikon mata untuk melihat &amp; mencetak Lembar Buku Induk per siswa
          </span>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 py-12 text-center">
            <Users className="mx-auto h-9 w-9 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              {allStudents.length === 0
                ? 'Belum ada data siswa di Buku Induk'
                : 'Tidak ada siswa yang sesuai pencarian/filter'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {allStudents.length === 0
                ? 'Klik "Tambah Siswa" atau "Impor Excel" untuk mengisi Buku Induk Siswa.'
                : 'Coba ubah kata kunci pencarian atau pilih filter kelas lainnya.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1480px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="w-10 px-2.5 py-2.5 text-center">No</th>
                  <th className="whitespace-nowrap px-2.5 py-2.5">Kelas</th>
                  <th className="min-w-[170px] px-2.5 py-2.5">Nama</th>
                  <th className="whitespace-nowrap px-2.5 py-2.5">NIS</th>
                  <th className="whitespace-nowrap px-2.5 py-2.5">Jenis Kelamin</th>
                  <th className="whitespace-nowrap px-2.5 py-2.5">NISN</th>
                  <th className="min-w-[115px] px-2.5 py-2.5">Tempat Lahir</th>
                  <th className="whitespace-nowrap px-2.5 py-2.5">Tanggal Lahir</th>
                  <th className="whitespace-nowrap px-2.5 py-2.5">NIK</th>
                  <th className="whitespace-nowrap px-2.5 py-2.5">Agama</th>
                  <th className="min-w-[180px] px-2.5 py-2.5">Alamat</th>
                  <th className="min-w-[130px] px-2.5 py-2.5">Nama Ayah</th>
                  <th className="min-w-[130px] px-2.5 py-2.5">Nama Ibu</th>
                  <th className="whitespace-nowrap px-2.5 py-2.5">Umur</th>
                  <th className="px-2.5 py-2.5 text-center">Status</th>
                  <th className="no-print w-28 px-2.5 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((stu, idx) => {
                  const ext = model8355ByStudent[stu.id];
                  const age = ext?.birthDate
                    ? calculateAgeDetail(ext.birthDate, todayIso)
                    : null;
                  const genderLabel =
                    ext?.gender === 'L'
                      ? 'Laki-laki'
                      : ext?.gender === 'P'
                      ? 'Perempuan'
                      : '-';
                  const statusText = ext?.statusNote || 'Aktif';
                  const isActiveStatus = statusText.trim().toLowerCase() === 'aktif';

                  return (
                    <tr key={stu.id} className="align-top hover:bg-slate-50/70">
                      <td className="px-2.5 py-2.5 text-center font-mono tabular-nums text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 font-medium text-slate-700">
                        {stu.className}
                      </td>
                      <td className="px-2.5 py-2.5 font-semibold text-slate-900">
                        {stu.name}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 font-mono tabular-nums text-slate-700">
                        {stu.nis || '-'}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-slate-700">
                        {genderLabel}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 font-mono tabular-nums text-slate-700">
                        {stu.nisn || '-'}
                      </td>
                      <td className="px-2.5 py-2.5 text-slate-700">
                        {ext?.birthPlace || '-'}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 font-mono tabular-nums text-slate-700">
                        {ext?.birthDate ? formatIndonesianDate(ext.birthDate) : '-'}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 font-mono tabular-nums text-slate-600">
                        {ext?.nik || '-'}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-slate-700">
                        {ext?.religion || '-'}
                      </td>
                      <td className="px-2.5 py-2.5 text-slate-700">
                        {ext?.address || '-'}
                      </td>
                      <td className="px-2.5 py-2.5 text-slate-700">
                        {ext?.fatherName || '-'}
                      </td>
                      <td className="px-2.5 py-2.5 text-slate-700">
                        {ext?.motherName || '-'}
                      </td>
                      <td
                        className="whitespace-nowrap px-2.5 py-2.5 font-mono font-medium tabular-nums text-navy-900"
                        title={age ? `${age.label} (per ${todayIso})` : undefined}
                      >
                        {age ? age.shortLabel : '-'}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-center">
                        <span
                          className={`text-xs font-semibold ${
                            isActiveStatus ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {statusText}
                        </span>
                      </td>
                      <td className="no-print px-2.5 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailStudent(stu)}
                            title="Lihat Lembar Buku Induk"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-navy-900"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(stu)}
                            title="Edit Buku Induk Siswa"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-navy-900"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(stu)}
                            title="Hapus Siswa"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-rose-600 transition-colors hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="print-only mt-8 hidden print:block">
          {classFilter !== 'ALL' ? (
            <SignatureBlock
              settings={settings}
              activeClass={classFilter}
              teacher={teachersByClass[classFilter]}
              dateDisplayText={formatIndonesianDate(todayIso)}
              compactBorder
            />
          ) : (
            <div className="flex justify-end">
              <div className="min-w-[240px] text-sm text-slate-800">
                <p>
                  {settings.city || 'Tempat'}, {formatIndonesianDate(todayIso)}
                </p>
                <p className="font-medium">Kepala Sekolah</p>
                <div className="h-16" />
                <p className="font-bold underline decoration-slate-400 underline-offset-4">
                  {settings.principalName || '........................................'}
                </p>
                <p className="mt-0.5 font-mono text-xs text-slate-600">
                  {settings.principalNip ? `NIP. ${settings.principalNip}` : 'NIP. -'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Buku Induk Modal */}
      {formOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
          <div className="my-8 w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-bold text-navy-900">
                {editingStudent ? 'Edit Buku Induk Siswa' : 'Tambah Siswa ke Buku Induk'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama Lengkap Siswa <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Sesuai Akta Lahir / Ijazah"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-navy-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Rombel / Kelas <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={formClassName}
                    onChange={(e) => setFormClassName(e.target.value as ClassName)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-navy-900"
                  >
                    {CLASS_LIST.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">NIS</label>
                  <input
                    type="text"
                    maxLength={30}
                    value={formNis}
                    onChange={(e) => setFormNis(e.target.value)}
                    placeholder="Nomor Induk"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-navy-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">NISN</label>
                  <input
                    type="text"
                    maxLength={30}
                    value={formNisn}
                    onChange={(e) => setFormNisn(e.target.value)}
                    placeholder="10 digit NISN"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-navy-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Jenis Kelamin
                  </label>
                  <select
                    value={formGender}
                    onChange={(e) => setFormGender(e.target.value as '' | 'L' | 'P')}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-navy-900"
                  >
                    <option value="">Pilih</option>
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Agama</label>
                  <select
                    value={formReligion}
                    onChange={(e) => setFormReligion(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-navy-900"
                  >
                    <option value="">Pilih</option>
                    {formReligion.trim() &&
                      !(RELIGION_OPTIONS as readonly string[]).includes(formReligion.trim()) && (
                        <option value={formReligion.trim()}>{formReligion.trim()}</option>
                      )}
                    {RELIGION_OPTIONS.map((rel) => (
                      <option key={rel} value={rel}>
                        {rel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tempat Lahir
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={formBirthPlace}
                    onChange={(e) => setFormBirthPlace(e.target.value)}
                    placeholder="Kota / Kabupaten"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-navy-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tanggal Lahir
                  </label>
                  <input
                    type="date"
                    value={formBirthDate}
                    onChange={(e) => setFormBirthDate(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-navy-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">NIK</label>
                  <input
                    type="text"
                    maxLength={25}
                    value={formNik}
                    onChange={(e) => setFormNik(e.target.value)}
                    placeholder="16 digit NIK"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-sm tabular-nums text-slate-900 outline-none focus:border-navy-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama Ayah Kandung
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={formFatherName}
                    onChange={(e) => setFormFatherName(e.target.value)}
                    placeholder="Nama Ayah"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-navy-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama Ibu Kandung
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={formMotherName}
                    onChange={(e) => setFormMotherName(e.target.value)}
                    placeholder="Nama Ibu"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-navy-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Status Siswa
                  </label>
                  <select
                    value={formStatusNote.trim() || 'Aktif'}
                    onChange={(e) => setFormStatusNote(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-navy-900"
                  >
                    {formStatusNote.trim() &&
                      !(STATUS_OPTIONS as readonly string[]).includes(formStatusNote.trim()) && (
                        <option value={formStatusNote.trim()}>{formStatusNote.trim()}</option>
                      )}
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Alamat Lengkap Tempat Tinggal
                </label>
                <textarea
                  rows={2}
                  maxLength={250}
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  placeholder="Jalan, RT/RW, Desa/Kelurahan, Kecamatan"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-navy-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="inline-flex h-10 items-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  <span>
                    {saving ? 'Menyimpan...' : editingStudent ? 'Simpan Perubahan' : 'Simpan Siswa'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Individual Lembar Buku Induk Siswa Modal */}
      {detailStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 print:static print:bg-white print:p-0">
          <div className="my-8 w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl print:my-0 print:max-w-none print:border-0 print:shadow-none">
            <div className="no-print flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <h3 className="text-base font-bold text-navy-900">Lembar Buku Induk Siswa</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    printDocument({
                      title: `Buku Induk - ${detailStudent.name}`,
                      orientation: 'portrait',
                    })
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy-900 px-3 text-xs font-semibold text-white hover:bg-navy-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Cetak Lembar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailStudent(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div id="student-induk-sheet-print" className="p-6">
              <div className="mb-5 flex items-center gap-4 border-b-2 border-slate-800 pb-3">
                <img src={SCHOOL_LOGO_URL} alt="Logo Sekolah" className="h-14 w-14 object-contain" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    LEMBAR BUKU INDUK PESERTA DIDIK
                  </p>
                  <h4 className="text-base font-bold text-slate-900">{settings.schoolName}</h4>
                  <p className="text-xs text-slate-600">{settings.schoolAddress}</p>
                </div>
              </div>

              <table className="w-full border-collapse text-sm">
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="w-44 py-2 font-medium text-slate-600">Nama Lengkap</td>
                    <td className="py-2 font-bold text-slate-900">: {detailStudent.name}</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-medium text-slate-600">NIS / NISN</td>
                    <td className="py-2 font-mono tabular-nums text-slate-800">
                      : {detailStudent.nis || '-'} / {detailStudent.nisn || '-'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 font-medium text-slate-600">Kelas / Rombel</td>
                    <td className="py-2 text-slate-800">
                      : {detailStudent.className}
                      {detailTeacher?.name ? ` (Wali Kelas: ${detailTeacher.name})` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 font-medium text-slate-600">Jenis Kelamin</td>
                    <td className="py-2 text-slate-800">
                      :{' '}
                      {detailExt?.gender === 'L'
                        ? 'Laki-laki'
                        : detailExt?.gender === 'P'
                        ? 'Perempuan'
                        : '-'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 font-medium text-slate-600">Tempat, Tanggal Lahir</td>
                    <td className="py-2 text-slate-800">
                      :{' '}
                      {[
                        detailExt?.birthPlace,
                        detailExt?.birthDate ? formatIndonesianDate(detailExt.birthDate) : '',
                      ]
                        .filter(Boolean)
                        .join(', ') || '-'}
                      {detailAge ? ` (Usia: ${detailAge.label})` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 font-medium text-slate-600">NIK</td>
                    <td className="py-2 font-mono tabular-nums text-slate-800">
                      : {detailExt?.nik || '-'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 font-medium text-slate-600">Agama</td>
                    <td className="py-2 text-slate-800">: {detailExt?.religion || '-'}</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-medium text-slate-600">Nama Ayah Kandung</td>
                    <td className="py-2 text-slate-800">: {detailExt?.fatherName || '-'}</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-medium text-slate-600">Nama Ibu Kandung</td>
                    <td className="py-2 text-slate-800">: {detailExt?.motherName || '-'}</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-medium text-slate-600">Alamat Lengkap</td>
                    <td className="py-2 text-slate-800">: {detailExt?.address || '-'}</td>
                  </tr>
                  <tr>
                    <td className="py-2 font-medium text-slate-600">Status Peserta Didik</td>
                    <td className="py-2 font-semibold text-slate-900">
                      : {detailExt?.statusNote || 'Aktif'}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="mt-8">
                <SignatureBlock
                  settings={settings}
                  activeClass={detailStudent.className}
                  teacher={detailTeacher}
                  dateDisplayText={formatIndonesianDate(todayIso)}
                  compactBorder
                />
              </div>
            </div>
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
    </div>
  );
};
