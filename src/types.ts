export const CLASS_LIST = [
  'Kelas 1 A',
  'Kelas 1 B',
  'Kelas 2 A',
  'Kelas 2 B',
  'Kelas 3 A',
  'Kelas 3 B',
  'Kelas 4 A',
  'Kelas 4 B',
  'Kelas 5',
  'Kelas 6 A',
  'Kelas 6 B',
] as const;

export type ClassName = string;

export const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export type AttendanceStatus = 'H' | 'S' | 'I' | 'A';

export const STATUS_META: Record<
  AttendanceStatus,
  { label: string; short: AttendanceStatus; activeClass: string }
> = {
  H: { label: 'Hadir', short: 'H', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
  S: { label: 'Sakit', short: 'S', activeClass: 'bg-amber-500 text-white border-amber-500' },
  I: { label: 'Izin', short: 'I', activeClass: 'bg-sky-600 text-white border-sky-600' },
  A: { label: 'Alpa', short: 'A', activeClass: 'bg-rose-600 text-white border-rose-600' },
};

export const SCHOOL_ID = 'sd_utama';
export const ADMIN_EMAIL = 'triswanto641@admin.sd.belajar.id';
export const SCHOOL_LOGO_URL = '/assets/aistudio/logo_baru_sd_2_e4a73bd9.png';
export const LOGIN_SCHOOL_LOGO_URL = '/assets/aistudio/LOGO_SEKOLAH_VERSI_3_730b6b19.png';
export const TUT_WURI_LOGO_URL = '/assets/aistudio/Logo-Tut-Wuri-Handayani-PNG-Warna_89d0e38f.png';
export const PEMDA_SAMBAS_LOGO_URL = '/assets/aistudio/LOGO-KABUPATEN-SAMBAS_c319ab6e.png';
export const APP_LOGO_URL = '/logo-sinyiur.png';
export const APP_VERSION = '2.1.0';
export const DEVELOPER_PHOTO_URL = '/assets/aistudio/11111111111111_2b5757cb.png';
export const SCHOOL_VISION_IMAGE_URL = '/assets/aistudio/WhatsApp_Image_2026-11-06_at_10.44.17_e048538d.jpeg';
export const CLOUDFLARE_DASHBOARD_URL = 'https://dash.cloudflare.com/';
export const SI_NYIUR_WEB_URL = 'https://si-nyiur.triswanto641.workers.dev/';
export const NETLIFY_PROJECT_URL = CLOUDFLARE_DASHBOARD_URL;

export type AppTab = 'home' | 'announcements' | 'ptk' | 'master-students' | 'daily' | 'recap' | 'students' | 'settings' | 'homeroom' | 'cases' | 'model8355' | 'schedules' | 'sarpras' | 'letters' | 'documentation' | 'library-circulation' | 'library-books' | 'library-assets' | 'modulku' | 'custom';

export const DOCUMENTATION_CATEGORIES = ['Akademik', 'Kesiswaan', 'Humas', 'Rapat', 'Lainnya'] as const;
export type DocumentationCategory = (typeof DOCUMENTATION_CATEGORIES)[number];
export type DocumentationFileKind = 'image' | 'pdf';

export interface SchoolDocumentation {
  id: string;
  schoolId: string;
  title: string;
  activityDate: string;
  category: DocumentationCategory;
  description: string;
  coverThumbnailDataUrl: string;
  fileCount: number;
  photoCount: number;
  pdfCount: number;
  totalOriginalBytes: number;
  totalCompressedBytes: number;
  archivedByName: string;
  createdBy?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface DocumentationFileItem {
  id: string;
  schoolId: string;
  documentationId: string;
  fileKind: DocumentationFileKind;
  fileName: string;
  fileMimeType: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  fileDataUrl: string;
  storageUrl: string;
  orderIndex: number;
  createdBy?: string;
  createdAtMs?: number;
}

export interface DocumentationDraftFile {
  localId: string;
  fileKind: DocumentationFileKind;
  fileName: string;
  fileMimeType: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  fileDataUrl: string;
  thumbnailDataUrl: string;
  storageUrl: string;
  wasCompressed: boolean;
}

export interface DocumentationFormState {
  title: string;
  activityDate: string;
  category: DocumentationCategory;
  description: string;
  files: DocumentationDraftFile[];
}

export const LETTER_TYPES = ['Surat Masuk', 'Surat Keluar', 'Surat Lainnya'] as const;
export type LetterType = (typeof LETTER_TYPES)[number];

export interface SchoolLetter {
  id: string;
  schoolId: string;
  letterType: LetterType;
  agendaNumber: string;
  letterNumber: string;
  letterDate: string;
  archiveDate: string;
  senderOrRecipient: string;
  subject: string;
  description: string;
  fileName: string;
  fileMimeType: string;
  fileSizeBytes: number;
  fileDataUrl: string;
  archivedByName: string;
  createdBy?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export const SARPRAS_SPECIAL_ROOMS = ['Ruang Guru', 'Ruang Kepala Sekolah'] as const;
export const SARPRAS_ROOMS = [...CLASS_LIST, ...SARPRAS_SPECIAL_ROOMS] as const;

export type SarprasRoom = string;
export type SarprasCondition = 'Baik' | 'Rusak';

export interface SarprasAssetItem {
  id: string;
  schoolId: string;
  room: SarprasRoom;
  assetName: string;
  quantity: number;
  condition: SarprasCondition;
  notes: string;
  createdBy?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export const SCHEDULE_DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'] as const;

export type ScheduleDay = (typeof SCHEDULE_DAYS)[number];

export interface LessonScheduleItem {
  id: string;
  schoolId: string;
  className: ClassName;
  day: ScheduleDay;
  semester?: 'Ganjil' | 'Genap';
  periodNumber: number;
  startTime: string;
  endTime: string;
  subject: string;
  teacherName: string;
  notes: string;
  createdBy?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface AppConfig {
  schoolId: string;
  appName: string;
  homeLabel: string;
  settingsLabel: string;
  rombelLabel: string;
  dailyLabel: string;
  recapLabel: string;
  studentsLabel: string;
  showVisiMisi: boolean;
  showDeveloperBanner: boolean;
  showLiveClock: boolean;
  announcementText: string;
  configVersion: number;
  forceReloadToken: number;
  netlifyProjectUrl: string;
  siNyiurWebUrl: string;
  netlifyBuildHookUrl: string;
  autoSyncNetlify: boolean;
  lastNetlifySyncAt: string;
  lastNetlifySyncEvent: string;
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  schoolId: SCHOOL_ID,
  appName: 'SI-NYIUR (Sistem Informasi Nyiur Melambai)',
  homeLabel: 'Beranda Awal',
  settingsLabel: 'Pengaturan Sekolah',
  rombelLabel: 'Pilih Kelas',
  dailyLabel: 'Absensi Harian',
  recapLabel: 'Rekap Kehadiran',
  studentsLabel: 'Data Siswa',
  showVisiMisi: true,
  showDeveloperBanner: true,
  showLiveClock: true,
  announcementText: '',
  configVersion: 1,
  forceReloadToken: 0,
  netlifyProjectUrl: CLOUDFLARE_DASHBOARD_URL,
  siNyiurWebUrl: SI_NYIUR_WEB_URL,
  netlifyBuildHookUrl: '',
  autoSyncNetlify: true,
  lastNetlifySyncAt: '',
  lastNetlifySyncEvent: '',
};

export interface CustomMenuItem {
  id: string;
  schoolId: string;
  title: string;
  menuType: 'page' | 'link';
  content: string;
  url: string;
  orderIndex: number;
  isVisible: boolean;
  createdBy?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface AnnouncementItem {
  id: string;
  schoolId: string;
  title: string;
  content: string;
  priority: 'normal' | 'penting';
  isPinned: boolean;
  authorName: string;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentSizeBytes?: number;
  attachmentDataUrl?: string;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StudentCase {
  id: string;
  schoolId: string;
  caseNumber: string;
  studentName: string;
  className: ClassName | '';
  caseNote: string;
  caseDate: string;
  dutyTeacher: string;
  reporterName: string;
  createdBy?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Model8355Entry {
  studentId: string;
  schoolId: string;
  gender: '' | 'L' | 'P';
  birthPlace: string;
  birthDate: string;
  nik: string;
  religion: string;
  fatherName: string;
  motherName: string;
  parentName: string;
  address: string;
  statusNote: string;
}

export type PromotionOutcome = 'naik' | 'lulus' | 'tidak_naik';

export interface PromotionRecord {
  id: string;
  schoolId: string;
  academicYear: string;
  studentId: string;
  studentName: string;
  nis: string;
  nisn: string;
  sourceClass: ClassName;
  targetClass: ClassName | '';
  outcome: PromotionOutcome;
  notes: string;
  recordedByName: string;
  createdBy?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export const LIBRARY_CONDITION_OPTIONS = ['Baik', 'Rusak Ringan', 'Rusak Berat'] as const;
export type LibraryCondition = (typeof LIBRARY_CONDITION_OPTIONS)[number];

export const LIBRARY_BOOK_CATEGORIES = [
  'Buku Pelajaran / Teks',
  'Fiksi / Cerita Anak',
  'Nonfiksi / Pengetahuan',
  'Referensi / Kamus',
  'Majalah / Bacaan',
  'Lainnya',
] as const;
export type LibraryBookCategory = (typeof LIBRARY_BOOK_CATEGORIES)[number];

export interface LibraryBookItem {
  id: string;
  schoolId: string;
  bookCode: string;
  title: string;
  category: string;
  author: string;
  totalCopies: number;
  availableStock: number;
  condition: LibraryCondition;
  createdBy?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export type LibraryBorrowerType = 'siswa' | 'guru';
export type LibraryLoanStatus = 'Dipinjam' | 'Dikembalikan';

export interface LibraryLoanItem {
  id: string;
  schoolId: string;
  borrowerType: LibraryBorrowerType;
  borrowerId: string;
  borrowerName: string;
  borrowerInfo: string;
  bookId: string;
  bookCode: string;
  bookTitle: string;
  borrowDate: string;
  dueDate: string;
  returnDate: string;
  status: LibraryLoanStatus;
  notes: string;
  createdBy?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface LibraryAssetItem {
  id: string;
  schoolId: string;
  assetCode: string;
  assetName: string;
  quantity: number;
  condition: LibraryCondition;
  notes: string;
  createdBy?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface ModulArchiveItem {
  id: string;
  schoolId: string;
  title: string;
  mataPelajaran: string;
  faseKelas: string;
  semester: 'Ganjil' | 'Genap';
  academicYear: string;
  bab: string;
  topikMateri: string;
  authorName: string;
  formDataJson: string;
  markdown: string;
  createdBy?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'user';
}

export interface SchoolSettings {
  schoolId: string;
  schoolName: string;
  schoolAddress: string;
  city: string;
  academicYear: string;
  semester: 'Ganjil' | 'Genap';
  principalName: string;
  principalNip: string;
  classList?: ClassName[];
}

export interface HomeroomTeacher {
  schoolId: string;
  className: ClassName;
  name: string;
  nip: string;
}

export interface TeacherItem {
  id: string;
  schoolId: string;
  name: string;
  nip: string;
  position: string;
  subject: string;
  assignedClass: ClassName | '';
  isActive: boolean;
  createdBy?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface TeacherAccountItem {
  id: string;
  schoolId: string;
  teacherName: string;
  email: string;
  role: 'admin' | 'user';
  isActive: boolean;
  assignedClass?: ClassName | '';
  notes: string;
  createdBy?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface Student {
  id: string;
  schoolId: string;
  className: ClassName;
  nis: string;
  nisn: string;
  name: string;
  orderIndex: number;
  createdBy?: string;
}

export interface AttendanceRecord {
  id: string;
  schoolId: string;
  className: ClassName;
  date: string;
  monthKey: string;
  studentId: string;
  status: AttendanceStatus;
  note: string;
}

export interface HolidayItem {
  id: string;
  schoolId: string;
  date: string;
  name: string;
  isBuiltIn?: boolean;
  createdBy?: string;
}

export function classToSlug(className: ClassName): string {
  const safe = className
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return safe || 'kelas';
}

export function normalizeClassLabel(raw: string | undefined | null): string {
  return String(raw ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 40);
}

export function getShortClassLabel(className: string): string {
  const clean = normalizeClassLabel(className);
  if (!clean) return '-';
  const stripped = clean.replace(/^kelas\s+/i, '').trim();
  return (stripped || clean).slice(0, 26);
}

export function buildAvailableClassList(params: {
  persistedClassList?: string[];
  extraClasses?: Array<string | undefined | null>;
}): ClassName[] {
  const seen = new Set<string>();
  const result: ClassName[] = [];

  const pushUnique = (raw: string | undefined | null) => {
    const clean = normalizeClassLabel(raw);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };

  if (params.persistedClassList && params.persistedClassList.length > 0) {
    params.persistedClassList.forEach(pushUnique);
  }
  if (result.length === 0) {
    CLASS_LIST.forEach(pushUnique);
  }
  if (params.extraClasses) {
    params.extraClasses.forEach(pushUnique);
  }

  return result;
}

export function getNextClassDefault(
  sourceClass: string,
  availableClasses: ClassName[]
): ClassName | '' {
  const clean = normalizeClassLabel(sourceClass);
  const gradeMatch = /(\d+)/.exec(clean);
  if (gradeMatch) {
    const grade = Number(gradeMatch[1]);
    if (grade >= 6) return '';
    const nextGrade = grade + 1;
    const afterNum = clean.slice(gradeMatch.index + gradeMatch[0].length).trim().toLowerCase();
    const candidates = availableClasses.filter((cls) => {
      const m = /(\d+)/.exec(cls);
      return m ? Number(m[1]) === nextGrade : false;
    });
    if (candidates.length > 0) {
      if (afterNum) {
        const suffixMatch = candidates.find((cls) => {
          const m = /(\d+)/.exec(cls);
          const sfx = m ? cls.slice(m.index + m[0].length).trim().toLowerCase() : '';
          return sfx === afterNum;
        });
        if (suffixMatch) return suffixMatch;
      }
      return candidates[0];
    }
  }
  const idx = availableClasses.indexOf(clean);
  if (idx >= 0 && idx < availableClasses.length - 1) {
    return availableClasses[idx + 1];
  }
  return '';
}

export function parseAssignedClassFromNotes(
  notes: string,
  availableClasses: ClassName[]
): ClassName | '' {
  const raw = String(notes ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!raw) return '';
  const sorted = [...availableClasses].sort((a, b) => b.length - a.length);
  for (const cls of sorted) {
    const clsLower = cls.toLowerCase();
    const clsCompact = clsLower.replace(/\s+/g, '');
    const rawCompact = raw.replace(/\s+/g, '');
    if (raw.includes(clsLower) || rawCompact.includes(clsCompact)) {
      return cls;
    }
  }
  return '';
}

export function buildPromotionRecordId(academicYear: string, studentId: string): string {
  const safeYear = (academicYear || 'ta').trim().replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'ta';
  const safeStudent = (studentId || 'stu').trim().replace(/[^a-zA-Z0-9_-]+/g, '');
  return `prm_${safeYear}_${safeStudent}`.slice(0, 120);
}

export function getLocalDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatIndonesianDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  return `${day} ${MONTH_NAMES[month - 1] || ''} ${year}`;
}

export interface AgeDetail {
  years: number;
  months: number;
  days: number;
  label: string;
  shortLabel: string;
}

export function calculateAgeDetail(
  birthDateIso: string,
  referenceDateIso: string = getLocalDateISO()
): AgeDetail | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDateIso) || !/^\d{4}-\d{2}-\d{2}$/.test(referenceDateIso)) {
    return null;
  }
  const [by, bm, bd] = birthDateIso.split('-').map(Number);
  const [ry, rm, rd] = referenceDateIso.split('-').map(Number);
  const birth = new Date(by, bm - 1, bd);
  const ref = new Date(ry, rm - 1, rd);
  if (
    Number.isNaN(birth.getTime()) ||
    Number.isNaN(ref.getTime()) ||
    birth.getFullYear() !== by ||
    birth.getMonth() !== bm - 1 ||
    birth.getDate() !== bd ||
    birth > ref
  ) {
    return null;
  }

  let years = ry - by;
  let months = rm - bm;
  let days = rd - bd;

  if (days < 0) {
    const prevMonthLastDay = new Date(ry, rm - 1, 0).getDate();
    days += prevMonthLastDay;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }

  return {
    years,
    months,
    days,
    label: `${years} Tahun ${months} Bulan ${days} Hari`,
    shortLabel: `${years} Thn ${months} Bln`,
  };
}

export function generateSafeId(prefix: string = 'stu'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  return `${prefix}_${rand}`;
}

export const DEFAULT_SCHOOL_SETTINGS: SchoolSettings = {
  schoolId: SCHOOL_ID,
  schoolName: 'SD Negeri 06 Nyiur Melambai',
  schoolAddress: 'Jl. Pendidikan No. 1, Kec. Merdeka',
  city: 'Jakarta',
  academicYear: '2026/2027',
  semester: 'Ganjil',
  principalName: '',
  principalNip: '',
};
