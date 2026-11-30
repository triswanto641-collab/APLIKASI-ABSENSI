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

export type ClassName = (typeof CLASS_LIST)[number];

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
export const DEVELOPER_PHOTO_URL = '/assets/aistudio/11111111111111_2b5757cb.png';
export const SCHOOL_VISION_IMAGE_URL = '/assets/aistudio/WhatsApp_Image_2026-11-06_at_10.44.17_e048538d.jpeg';

export type AppTab = 'home' | 'announcements' | 'daily' | 'recap' | 'students' | 'settings' | 'homeroom' | 'custom';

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
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  schoolId: SCHOOL_ID,
  appName: 'ABSENSI SISWA',
  homeLabel: 'Beranda Awal',
  settingsLabel: 'Pengaturan Sekolah',
  rombelLabel: 'Rombongan Belajar',
  dailyLabel: 'Absensi Harian',
  recapLabel: 'Rekap Kehadiran',
  studentsLabel: 'Data Siswa',
  showVisiMisi: true,
  showDeveloperBanner: true,
  showLiveClock: true,
  announcementText: '',
  configVersion: 1,
  forceReloadToken: 0,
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
}

export interface AnnouncementItem {
  id: string;
  schoolId: string;
  title: string;
  content: string;
  priority: 'normal' | 'penting';
  isPinned: boolean;
  authorName: string;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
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
}

export interface HomeroomTeacher {
  schoolId: string;
  className: ClassName;
  name: string;
  nip: string;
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
  return className.toLowerCase().replace(/\s+/g, '_');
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

export function generateSafeId(prefix: string = 'stu'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  return `${prefix}_${rand}`;
}

export const DEFAULT_SCHOOL_SETTINGS: SchoolSettings = {
  schoolId: SCHOOL_ID,
  schoolName: 'SD Negeri 01 Nusantara',
  schoolAddress: 'Jl. Pendidikan No. 1, Kec. Merdeka',
  city: 'Jakarta',
  academicYear: '2026/2027',
  semester: 'Ganjil',
  principalName: '',
  principalNip: '',
};
