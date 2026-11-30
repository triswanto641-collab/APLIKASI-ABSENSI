// Payload-First Security TDD specification for Sistem Absensi Siswa SD
export interface DirtyDozenCase {
  id: string;
  title: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedResult: 'PERMISSION_DENIED';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    title: 'Unauthenticated read on students',
    collection: 'students',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
    auth: null,
  },
  {
    id: 'DD-02',
    title: 'Email spoofing with email_verified = false',
    collection: 'school_settings',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    auth: { uid: 'spoof-uid', email: 'triswanto641@admin.sd.belajar.id', email_verified: false },
    payload: { schoolName: 'Hacked School' },
  },
  {
    id: 'DD-03',
    title: 'Self-assigned admin role on user registration',
    collection: 'users',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    auth: { uid: 'teacher-1', email: 'guru@example.com', email_verified: true },
    payload: { uid: 'teacher-1', email: 'guru@example.com', displayName: 'Guru', role: 'admin' },
  },
  {
    id: 'DD-04',
    title: 'Role escalation on user profile update',
    collection: 'users',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    auth: { uid: 'teacher-1', email: 'guru@example.com', email_verified: true },
    payload: { role: 'admin' },
  },
  {
    id: 'DD-05',
    title: 'Cross-user PII read on /users/{otherUid}',
    collection: 'users',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
    auth: { uid: 'teacher-1', email: 'guru@example.com', email_verified: true },
  },
  {
    id: 'DD-06',
    title: 'Shadow field injection on student create',
    collection: 'students',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    auth: { uid: 'teacher-1', email: 'guru@example.com', email_verified: true },
    payload: {
      schoolId: 'sd_utama',
      className: 'Kelas 1 A',
      nis: '1001',
      nisn: '0011223344',
      name: 'Budi',
      orderIndex: 0,
      isVerified: true,
    },
  },
  {
    id: 'DD-07',
    title: 'Client-forged createdAt timestamp on student create',
    collection: 'students',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    auth: { uid: 'teacher-1', email: 'guru@example.com', email_verified: true },
    payload: {
      schoolId: 'sd_utama',
      className: 'Kelas 1 A',
      nis: '1001',
      nisn: '0011223344',
      name: 'Budi',
      orderIndex: 0,
      createdAt: '2020-01-01T00:00:00Z',
    },
  },
  {
    id: 'DD-08',
    title: 'Creator UID spoofing on student create',
    collection: 'students',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    auth: { uid: 'teacher-1', email: 'guru@example.com', email_verified: true },
    payload: {
      schoolId: 'sd_utama',
      className: 'Kelas 1 A',
      nis: '1001',
      nisn: '0011223344',
      name: 'Budi',
      orderIndex: 0,
      createdBy: 'other-user-uid',
    },
  },
  {
    id: 'DD-09',
    title: 'Invalid className enum outside the 11 classes',
    collection: 'students',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    auth: { uid: 'teacher-1', email: 'guru@example.com', email_verified: true },
    payload: {
      schoolId: 'sd_utama',
      className: 'Kelas 7 A',
      nis: '1001',
      nisn: '0011223344',
      name: 'Budi',
      orderIndex: 0,
    },
  },
  {
    id: 'DD-10',
    title: 'Invalid attendance status code',
    collection: 'attendance',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    auth: { uid: 'teacher-1', email: 'guru@example.com', email_verified: true },
    payload: {
      schoolId: 'sd_utama',
      className: 'Kelas 1 A',
      date: '2026-11-29',
      monthKey: '2026-11',
      studentId: 'stu_1',
      status: 'X',
      note: '',
    },
  },
  {
    id: 'DD-11',
    title: 'Orphaned attendance record referencing missing student',
    collection: 'attendance',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    auth: { uid: 'teacher-1', email: 'guru@example.com', email_verified: true },
    payload: {
      schoolId: 'sd_utama',
      className: 'Kelas 1 A',
      date: '2026-11-29',
      monthKey: '2026-11',
      studentId: 'non_existent_student',
      status: 'H',
      note: '',
    },
  },
  {
    id: 'DD-12',
    title: 'Resource poisoning with oversized student name (>120 chars)',
    collection: 'students',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    auth: { uid: 'teacher-1', email: 'guru@example.com', email_verified: true },
    payload: {
      schoolId: 'sd_utama',
      className: 'Kelas 1 A',
      nis: '1001',
      nisn: '0011223344',
      name: 'A'.repeat(200),
      orderIndex: 0,
    },
  },
];

export function verifyDirtyDozenSpecs(): boolean {
  return DIRTY_DOZEN_CASES.length === 12 && DIRTY_DOZEN_CASES.every((c) => c.expectedResult === 'PERMISSION_DENIED');
}
