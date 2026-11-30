import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ADMIN_EMAIL,
  CLASS_LIST,
  classToSlug,
  DEFAULT_APP_CONFIG,
  generateSafeId,
  SCHOOL_ID,
  type AppConfig,
  type AttendanceRecord,
  type AttendanceStatus,
  type ClassName,
  type HomeroomTeacher,
  type SchoolSettings,
  type Student,
  type UserProfile,
} from '../types';

function clampStr(value: string | undefined | null, max: number): string {
  return String(value ?? '').trim().slice(0, max);
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const email = clampStr(user.email, 200) || 'pengguna@sekolah.id';
  const displayName = clampStr(user.displayName, 120) || email.split('@')[0] || 'Pengguna';
  const isBootAdmin = email.toLowerCase() === ADMIN_EMAIL && user.emailVerified;

  try {
    const snap = await getDoc(userRef);
    let isExplicitAdmin = isBootAdmin;

    if (!isExplicitAdmin) {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        if (adminSnap.exists()) isExplicitAdmin = true;
      } catch {
        // Ignore if not admin
      }
    }

    if (!snap.exists()) {
      const role: 'admin' | 'user' = isBootAdmin ? 'admin' : 'user';
      await setDoc(userRef, {
        uid: user.uid,
        email,
        displayName,
        role,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
      return {
        uid: user.uid,
        email,
        displayName,
        role: isExplicitAdmin ? 'admin' : role,
      };
    }

    const existing = snap.data();
    await updateDoc(userRef, {
      displayName,
      lastLoginAt: serverTimestamp(),
    });

    const resolvedRole: 'admin' | 'user' =
      isExplicitAdmin || existing.role === 'admin' ? 'admin' : 'user';

    return {
      uid: user.uid,
      email: existing.email || email,
      displayName,
      role: resolvedRole,
    };
  } catch (error) {
    const errText = error instanceof Error ? error.message.toLowerCase() : '';
    if (errText.includes('offline') || errText.includes('unavailable') || !navigator.onLine) {
      return {
        uid: user.uid,
        email,
        displayName,
        role: isBootAdmin ? 'admin' : 'user',
      };
    }
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function saveSchoolSettingsAndTeachers(params: {
  settings: SchoolSettings;
  hasExistingSettings: boolean;
  teachers: Record<ClassName, { name: string; nip: string }>;
  existingTeacherClasses: Set<ClassName>;
  uid: string;
}): Promise<void> {
  const { settings, hasExistingSettings, teachers, existingTeacherClasses, uid } = params;
  const batch = writeBatch(db);
  const settingsRef = doc(db, 'school_settings', 'main');

  const safeSettings = {
    schoolName: clampStr(settings.schoolName, 150) || 'SD Negeri',
    schoolAddress: clampStr(settings.schoolAddress, 250),
    city: clampStr(settings.city, 100) || 'Jakarta',
    academicYear: clampStr(settings.academicYear, 30) || '2026/2027',
    semester: settings.semester === 'Genap' ? 'Genap' : 'Ganjil',
    principalName: clampStr(settings.principalName, 120),
    principalNip: clampStr(settings.principalNip, 40),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  if (hasExistingSettings) {
    batch.update(settingsRef, safeSettings);
  } else {
    batch.set(settingsRef, {
      schoolId: SCHOOL_ID,
      ...safeSettings,
    });
  }

  CLASS_LIST.forEach((cls) => {
    const slug = classToSlug(cls);
    const tRef = doc(db, 'homeroom_teachers', slug);
    const tData = teachers[cls] || { name: '', nip: '' };
    const safeTeacher = {
      name: clampStr(tData.name, 120),
      nip: clampStr(tData.nip, 40),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    };
    if (existingTeacherClasses.has(cls)) {
      batch.update(tRef, safeTeacher);
    } else {
      batch.set(tRef, {
        schoolId: SCHOOL_ID,
        className: cls,
        ...safeTeacher,
      });
    }
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'school_settings/main');
  }
}

export async function saveSchoolSettingsOnly(params: {
  settings: SchoolSettings;
  hasExistingSettings: boolean;
  uid: string;
}): Promise<void> {
  const { settings, hasExistingSettings, uid } = params;
  const settingsRef = doc(db, 'school_settings', 'main');

  const safeSettings = {
    schoolName: clampStr(settings.schoolName, 150) || 'SD Negeri',
    schoolAddress: clampStr(settings.schoolAddress, 250),
    city: clampStr(settings.city, 100) || 'Jakarta',
    academicYear: clampStr(settings.academicYear, 30) || '2026/2027',
    semester: settings.semester === 'Genap' ? 'Genap' : 'Ganjil',
    principalName: clampStr(settings.principalName, 120),
    principalNip: clampStr(settings.principalNip, 40),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    if (hasExistingSettings) {
      await updateDoc(settingsRef, safeSettings);
    } else {
      await setDoc(settingsRef, {
        schoolId: SCHOOL_ID,
        ...safeSettings,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'school_settings/main');
  }
}

export async function saveHomeroomTeachersOnly(params: {
  teachers: Record<ClassName, { name: string; nip: string }>;
  existingTeacherClasses: Set<ClassName>;
  uid: string;
}): Promise<void> {
  const { teachers, existingTeacherClasses, uid } = params;
  const batch = writeBatch(db);

  CLASS_LIST.forEach((cls) => {
    const slug = classToSlug(cls);
    const tRef = doc(db, 'homeroom_teachers', slug);
    const tData = teachers[cls] || { name: '', nip: '' };
    const safeTeacher = {
      name: clampStr(tData.name, 120),
      nip: clampStr(tData.nip, 40),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    };
    if (existingTeacherClasses.has(cls)) {
      batch.update(tRef, safeTeacher);
    } else {
      batch.set(tRef, {
        schoolId: SCHOOL_ID,
        className: cls,
        ...safeTeacher,
      });
    }
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'homeroom_teachers');
  }
}

export async function createStudentInFirestore(params: {
  className: ClassName;
  nis: string;
  nisn: string;
  name: string;
  orderIndex: number;
  uid: string;
}): Promise<string> {
  const id = generateSafeId('stu');
  const path = `students/${id}`;
  try {
    await setDoc(doc(db, 'students', id), {
      schoolId: SCHOOL_ID,
      className: params.className,
      nis: clampStr(params.nis, 30) || '-',
      nisn: clampStr(params.nisn, 30) || '-',
      name: clampStr(params.name, 120) || 'Siswa',
      orderIndex: Math.max(0, Math.min(100000, Math.floor(params.orderIndex))),
      createdBy: params.uid,
      createdAt: serverTimestamp(),
      updatedBy: params.uid,
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudentInFirestore(params: {
  studentId: string;
  className: ClassName;
  nis: string;
  nisn: string;
  name: string;
  orderIndex: number;
  uid: string;
}): Promise<void> {
  const path = `students/${params.studentId}`;
  try {
    await updateDoc(doc(db, 'students', params.studentId), {
      className: params.className,
      nis: clampStr(params.nis, 30) || '-',
      nisn: clampStr(params.nisn, 30) || '-',
      name: clampStr(params.name, 120) || 'Siswa',
      orderIndex: Math.max(0, Math.min(100000, Math.floor(params.orderIndex))),
      updatedBy: params.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

async function commitBatchedOperations(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>,
  errorPath: string,
  chunkSize: number = 400
): Promise<void> {
  const safeChunk = Math.max(1, Math.min(400, chunkSize));
  for (let i = 0; i < ops.length; i += safeChunk) {
    const batch = writeBatch(db);
    const slice = ops.slice(i, i + safeChunk);
    slice.forEach((fn) => fn(batch));
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, errorPath);
    }
  }
}

export async function deleteStudentAndAttendance(studentId: string): Promise<void> {
  try {
    const attSnap = await getDocs(
      query(collection(db, 'attendance'), where('schoolId', '==', SCHOOL_ID))
    );
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    attSnap.forEach((d) => {
      if (d.data().studentId === studentId) {
        ops.push((b) => b.delete(d.ref));
      }
    });
    ops.push((b) => b.delete(doc(db, 'students', studentId)));
    await commitBatchedOperations(ops, `students/${studentId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `students/${studentId}`);
  }
}

export async function clearClassStudentsAndAttendance(
  className: ClassName,
  classStudents: Student[]
): Promise<void> {
  try {
    const attSnap = await getDocs(
      query(collection(db, 'attendance'), where('schoolId', '==', SCHOOL_ID))
    );
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    attSnap.forEach((d) => {
      if (d.data().className === className) {
        ops.push((b) => b.delete(d.ref));
      }
    });
    classStudents.forEach((stu) => {
      ops.push((b) => b.delete(doc(db, 'students', stu.id)));
    });
    await commitBatchedOperations(ops, 'students');
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'students');
  }
}

export async function importStudentsBatch(params: {
  className: ClassName;
  rows: Array<{ nis: string; nisn: string; name: string }>;
  mode: 'append' | 'replace';
  existingClassStudents: Student[];
  uid: string;
}): Promise<void> {
  const { className, rows, mode, existingClassStudents, uid } = params;

  if (mode === 'replace' && existingClassStudents.length > 0) {
    await clearClassStudentsAndAttendance(className, existingClassStudents);
  }

  const startIndex =
    mode === 'append'
      ? existingClassStudents.reduce((max, s) => Math.max(max, s.orderIndex + 1), 0)
      : 0;

  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = rows.map((row, idx) => {
    const id = generateSafeId('stu');
    const ref = doc(db, 'students', id);
    return (batch) => {
      batch.set(ref, {
        schoolId: SCHOOL_ID,
        className,
        nis: clampStr(row.nis, 30) || '-',
        nisn: clampStr(row.nisn, 30) || '-',
        name: clampStr(row.name, 120) || 'Siswa',
        orderIndex: Math.min(100000, startIndex + idx),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    };
  });

  await commitBatchedOperations(ops, 'students');
}

export function buildAttendanceDocId(
  className: ClassName,
  date: string,
  studentId: string
): string {
  return `${classToSlug(className)}_${date}_${studentId}`.slice(0, 128);
}

export async function upsertAttendanceRecord(params: {
  className: ClassName;
  date: string;
  studentId: string;
  status: AttendanceStatus;
  note: string;
  uid: string;
  existingRecord?: AttendanceRecord;
}): Promise<void> {
  const { className, date, studentId, status, note, uid, existingRecord } = params;
  const docId = existingRecord?.id || buildAttendanceDocId(className, date, studentId);
  const path = `attendance/${docId}`;
  const ref = doc(db, 'attendance', docId);
  const safeNote = clampStr(note, 200);

  try {
    await setDoc(ref, {
      schoolId: SCHOOL_ID,
      className,
      date,
      monthKey: date.slice(0, 7),
      studentId,
      status,
      note: safeNote,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function markAllPresentInFirestore(params: {
  className: ClassName;
  date: string;
  students: Student[];
  existingByStudent: Record<string, AttendanceRecord>;
  noteDrafts?: Record<string, string>;
  uid: string;
}): Promise<void> {
  const { className, date, students, existingByStudent, noteDrafts, uid } = params;
  const monthKey = date.slice(0, 7);

  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = students.map((stu) => {
    const existing = existingByStudent[stu.id];
    const docId = existing?.id || buildAttendanceDocId(className, date, stu.id);
    const ref = doc(db, 'attendance', docId);
    const safeNote = clampStr(noteDrafts?.[stu.id] ?? existing?.note ?? '', 200);

    return (batch) => {
      batch.set(ref, {
        schoolId: SCHOOL_ID,
        className,
        date,
        monthKey,
        studentId: stu.id,
        status: 'H',
        note: safeNote,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    };
  });

  // Chunk size 5 prevents hitting Firestore Security Rules' 20-call batch exists() limit
  await commitBatchedOperations(ops, 'attendance', 5);
}

export async function migrateLegacyLocalStorageToFirestore(params: {
  rawJson: string;
  uid: string;
  hasExistingSettings: boolean;
  existingTeacherClasses: Set<ClassName>;
}): Promise<{ studentCount: number; attendanceCount: number }> {
  const parsed = JSON.parse(params.rawJson);
  const { uid, hasExistingSettings, existingTeacherClasses } = params;

  if (parsed.settings) {
    const teachersObj = {} as Record<ClassName, { name: string; nip: string }>;
    CLASS_LIST.forEach((cls) => {
      const t = parsed.settings?.homeroomTeachers?.[cls];
      teachersObj[cls] = {
        name: clampStr(t?.name, 120),
        nip: clampStr(t?.nip, 40),
      };
    });

    await saveSchoolSettingsAndTeachers({
      settings: {
        schoolId: SCHOOL_ID,
        schoolName: clampStr(parsed.settings.schoolName, 150) || 'SD Negeri',
        schoolAddress: clampStr(parsed.settings.schoolAddress, 250),
        city: clampStr(parsed.settings.city, 100) || 'Jakarta',
        academicYear: clampStr(parsed.settings.academicYear, 30) || '2026/2027',
        semester: parsed.settings.semester === 'Genap' ? 'Genap' : 'Ganjil',
        principalName: clampStr(parsed.settings.principalName, 120),
        principalNip: clampStr(parsed.settings.principalNip, 40),
      },
      hasExistingSettings,
      teachers: teachersObj,
      existingTeacherClasses,
      uid,
    });
  }

  const studentIdMap: Record<string, string> = {};
  const studentOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  let studentCount = 0;

  CLASS_LIST.forEach((cls) => {
    const list = Array.isArray(parsed.students?.[cls]) ? parsed.students[cls] : [];
    list.forEach((stu: { id?: string; nis?: string; nisn?: string; name?: string }, idx: number) => {
      const newId = generateSafeId('stu');
      if (stu.id) studentIdMap[`${cls}__${stu.id}`] = newId;
      const ref = doc(db, 'students', newId);
      studentCount++;
      studentOps.push((batch) => {
        batch.set(ref, {
          schoolId: SCHOOL_ID,
          className: cls,
          nis: clampStr(stu.nis, 30) || '-',
          nisn: clampStr(stu.nisn, 30) || '-',
          name: clampStr(stu.name, 120) || 'Siswa',
          orderIndex: idx,
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      });
    });
  });

  if (studentOps.length > 0) {
    await commitBatchedOperations(studentOps, 'students');
  }

  const attOps: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  let attendanceCount = 0;

  CLASS_LIST.forEach((cls) => {
    const classAtt = parsed.attendance?.[cls];
    if (!classAtt || typeof classAtt !== 'object') return;
    Object.entries(classAtt).forEach(([dateStr, dayMap]) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !dayMap || typeof dayMap !== 'object') return;
      Object.entries(dayMap as Record<string, { status?: string; note?: string }>).forEach(
        ([oldStuId, rec]) => {
          const mappedId = studentIdMap[`${cls}__${oldStuId}`];
          const status = rec?.status;
          if (!mappedId || !status || !['H', 'S', 'I', 'A'].includes(status)) return;
          const docId = buildAttendanceDocId(cls, dateStr, mappedId);
          const ref = doc(db, 'attendance', docId);
          attendanceCount++;
          attOps.push((batch) => {
            batch.set(ref, {
              schoolId: SCHOOL_ID,
              className: cls,
              date: dateStr,
              monthKey: dateStr.slice(0, 7),
              studentId: mappedId,
              status,
              note: clampStr(rec.note, 200),
              updatedBy: uid,
              updatedAt: serverTimestamp(),
            });
          });
        }
      );
    });
  });

  if (attOps.length > 0) {
    await commitBatchedOperations(attOps, 'attendance');
  }

  return { studentCount, attendanceCount };
}

export async function createHolidayInFirestore(params: {
  date: string;
  name: string;
  uid: string;
}): Promise<string> {
  const id = generateSafeId('hol');
  const path = `holidays/${id}`;
  try {
    await setDoc(doc(db, 'holidays', id), {
      schoolId: SCHOOL_ID,
      date: clampStr(params.date, 10),
      name: clampStr(params.name, 150) || 'Hari Libur Sekolah',
      createdBy: params.uid,
      createdAt: serverTimestamp(),
      updatedBy: params.uid,
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteHolidayInFirestore(holidayId: string): Promise<void> {
  const path = `holidays/${holidayId}`;
  try {
    await deleteDoc(doc(db, 'holidays', holidayId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function buildSafeAppConfigPayload(
  config: AppConfig,
  uid: string,
  overrides?: Partial<{ configVersion: number; forceReloadToken: number }>
) {
  const safeVersion = Math.max(
    0,
    Math.min(1000000, Math.floor(overrides?.configVersion ?? config.configVersion ?? 1))
  );
  const safeReloadToken = Math.max(
    0,
    Math.min(10000000000000, Math.floor(overrides?.forceReloadToken ?? config.forceReloadToken ?? 0))
  );

  return {
    schoolId: SCHOOL_ID,
    appName: clampStr(config.appName, 80) || DEFAULT_APP_CONFIG.appName,
    homeLabel: clampStr(config.homeLabel, 50) || DEFAULT_APP_CONFIG.homeLabel,
    settingsLabel: clampStr(config.settingsLabel, 60) || DEFAULT_APP_CONFIG.settingsLabel,
    rombelLabel: clampStr(config.rombelLabel, 50) || DEFAULT_APP_CONFIG.rombelLabel,
    dailyLabel: clampStr(config.dailyLabel, 50) || DEFAULT_APP_CONFIG.dailyLabel,
    recapLabel: clampStr(config.recapLabel, 50) || DEFAULT_APP_CONFIG.recapLabel,
    studentsLabel: clampStr(config.studentsLabel, 50) || DEFAULT_APP_CONFIG.studentsLabel,
    showVisiMisi: Boolean(config.showVisiMisi),
    showDeveloperBanner: Boolean(config.showDeveloperBanner),
    showLiveClock: Boolean(config.showLiveClock),
    announcementText: clampStr(config.announcementText, 300),
    configVersion: safeVersion,
    forceReloadToken: safeReloadToken,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };
}

export async function saveAppConfigInFirestore(params: {
  config: AppConfig;
  hasExistingAppConfig: boolean;
  uid: string;
}): Promise<number> {
  const { config, hasExistingAppConfig, uid } = params;
  const nextVersion = Math.min(1000000, Math.max(1, Math.floor((config.configVersion || 0) + 1)));
  const ref = doc(db, 'app_config', 'main');
  const payload = buildSafeAppConfigPayload(config, uid, { configVersion: nextVersion });

  try {
    if (hasExistingAppConfig) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
    return nextVersion;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'app_config/main');
  }
}

export async function broadcastGlobalReloadInFirestore(params: {
  config: AppConfig;
  hasExistingAppConfig: boolean;
  uid: string;
}): Promise<number> {
  const { config, hasExistingAppConfig, uid } = params;
  const nextToken = Math.min(10000000000000, Date.now());
  const nextVersion = Math.min(1000000, Math.max(1, Math.floor((config.configVersion || 0) + 1)));
  const ref = doc(db, 'app_config', 'main');
  const payload = buildSafeAppConfigPayload(config, uid, {
    configVersion: nextVersion,
    forceReloadToken: nextToken,
  });

  try {
    if (hasExistingAppConfig) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
    return nextToken;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'app_config/main');
  }
}

function clampHttpsUrl(raw: string | undefined | null): string {
  const trimmed = clampStr(raw, 300);
  if (!trimmed) return '';
  if (!/^https:\/\/[^\s]{1,292}$/.test(trimmed)) {
    throw new Error('URL tautan menu harus diawali dengan https:// dan tanpa spasi.');
  }
  return trimmed;
}

export async function createCustomMenuInFirestore(params: {
  title: string;
  menuType: 'page' | 'link';
  content: string;
  url: string;
  orderIndex: number;
  isVisible: boolean;
  uid: string;
}): Promise<string> {
  const id = generateSafeId('menu');
  const path = `custom_menus/${id}`;
  const safeUrl = params.menuType === 'link' ? clampHttpsUrl(params.url) : '';
  const safeContent = params.menuType === 'page' ? clampStr(params.content, 2000) : '';

  try {
    await setDoc(doc(db, 'custom_menus', id), {
      schoolId: SCHOOL_ID,
      title: clampStr(params.title, 60) || 'Menu Baru',
      menuType: params.menuType === 'link' ? 'link' : 'page',
      content: safeContent,
      url: safeUrl,
      orderIndex: Math.max(0, Math.min(1000, Math.floor(params.orderIndex))),
      isVisible: Boolean(params.isVisible),
      createdBy: params.uid,
      createdAt: serverTimestamp(),
      updatedBy: params.uid,
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomMenuInFirestore(params: {
  menuId: string;
  title: string;
  menuType: 'page' | 'link';
  content: string;
  url: string;
  orderIndex: number;
  isVisible: boolean;
  uid: string;
}): Promise<void> {
  const path = `custom_menus/${params.menuId}`;
  const safeUrl = params.menuType === 'link' ? clampHttpsUrl(params.url) : '';
  const safeContent = params.menuType === 'page' ? clampStr(params.content, 2000) : '';

  try {
    await updateDoc(doc(db, 'custom_menus', params.menuId), {
      title: clampStr(params.title, 60) || 'Menu Baru',
      menuType: params.menuType === 'link' ? 'link' : 'page',
      content: safeContent,
      url: safeUrl,
      orderIndex: Math.max(0, Math.min(1000, Math.floor(params.orderIndex))),
      isVisible: Boolean(params.isVisible),
      updatedBy: params.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCustomMenuInFirestore(menuId: string): Promise<void> {
  const path = `custom_menus/${menuId}`;
  try {
    await deleteDoc(doc(db, 'custom_menus', menuId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createAnnouncementInFirestore(params: {
  title: string;
  content: string;
  priority: 'normal' | 'penting';
  isPinned: boolean;
  authorName: string;
  uid: string;
}): Promise<string> {
  const id = generateSafeId('ann');
  const path = `announcements/${id}`;
  try {
    await setDoc(doc(db, 'announcements', id), {
      schoolId: SCHOOL_ID,
      title: clampStr(params.title, 120) || 'Pengumuman Sekolah',
      content: clampStr(params.content, 2000) || '-',
      priority: params.priority === 'penting' ? 'penting' : 'normal',
      isPinned: Boolean(params.isPinned),
      authorName: clampStr(params.authorName, 120) || 'Admin Sekolah',
      createdBy: params.uid,
      createdAt: serverTimestamp(),
      updatedBy: params.uid,
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAnnouncementInFirestore(params: {
  announcementId: string;
  title: string;
  content: string;
  priority: 'normal' | 'penting';
  isPinned: boolean;
  authorName: string;
  uid: string;
}): Promise<void> {
  const path = `announcements/${params.announcementId}`;
  try {
    await updateDoc(doc(db, 'announcements', params.announcementId), {
      title: clampStr(params.title, 120) || 'Pengumuman Sekolah',
      content: clampStr(params.content, 2000) || '-',
      priority: params.priority === 'penting' ? 'penting' : 'normal',
      isPinned: Boolean(params.isPinned),
      authorName: clampStr(params.authorName, 120) || 'Admin Sekolah',
      updatedBy: params.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAnnouncementInFirestore(announcementId: string): Promise<void> {
  const path = `announcements/${announcementId}`;
  try {
    await deleteDoc(doc(db, 'announcements', announcementId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export type { HomeroomTeacher };
