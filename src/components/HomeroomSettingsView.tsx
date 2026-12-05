import React, { useEffect, useMemo, useState } from 'react';
import { Save, UserCheck } from 'lucide-react';
import { saveHomeroomTeachersOnly } from '../services/firestoreService';
import { CLASS_LIST, type ClassName, type HomeroomTeacher } from '../types';
import { useToast } from './Toast';

interface HomeroomSettingsViewProps {
  teachersByClass: Partial<Record<ClassName, HomeroomTeacher>>;
  existingTeacherClasses: Set<ClassName>;
  availableClasses?: ClassName[];
  uid: string;
}

export const HomeroomSettingsView: React.FC<HomeroomSettingsViewProps> = ({
  teachersByClass,
  existingTeacherClasses,
  availableClasses,
  uid,
}) => {
  const classList = useMemo(
    () => (availableClasses && availableClasses.length > 0 ? availableClasses : [...CLASS_LIST]),
    [availableClasses]
  );
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);

  const [teacherForms, setTeacherForms] = useState<
    Record<ClassName, { name: string; nip: string }>
  >(() => {
    const init = {} as Record<ClassName, { name: string; nip: string }>;
    classList.forEach((cls) => {
      init[cls] = {
        name: teachersByClass[cls]?.name || '',
        nip: teachersByClass[cls]?.nip || '',
      };
    });
    return init;
  });

  useEffect(() => {
    const next = {} as Record<ClassName, { name: string; nip: string }>;
    classList.forEach((cls) => {
      next[cls] = {
        name: teachersByClass[cls]?.name || '',
        nip: teachersByClass[cls]?.nip || '',
      };
    });
    setTeacherForms(next);
  }, [teachersByClass, classList]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveHomeroomTeachersOnly({
        teachers: teacherForms,
        existingTeacherClasses,
        classes: classList,
        uid,
      });
      showToast(
        `Data Wali Kelas (${classList.length} Rombel) berhasil disimpan ke Cloud Firestore.`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? `Gagal menyimpan wali kelas: ${err.message}` : 'Gagal menyimpan data wali kelas.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-6">
      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-white">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-navy-900">
                Pengaturan Wali Kelas ({classList.length} Rombongan Belajar)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Isikan Nama dan NIP Wali Kelas untuk masing-masing rombongan belajar. Data otomatis tampil pada kop absensi harian dan tanda tangan laporan rekap.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Wali Kelas'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {classList.map((cls, idx) => (
            <div key={cls} className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
              <p className="mb-3 text-sm font-bold text-navy-900">{cls}</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={`teacher-name-${idx}`}
                    className="mb-1 block text-xs font-medium text-slate-600"
                  >
                    Nama Wali Kelas
                  </label>
                  <input
                    id={`teacher-name-${idx}`}
                    type="text"
                    maxLength={120}
                    value={teacherForms[cls]?.name || ''}
                    onChange={(e) =>
                      setTeacherForms((prev) => ({
                        ...prev,
                        [cls]: { ...prev[cls], name: e.target.value },
                      }))
                    }
                    placeholder="Nama beserta gelar"
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-1 focus:ring-navy-700"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`teacher-nip-${idx}`}
                    className="mb-1 block text-xs font-medium text-slate-600"
                  >
                    NIP Wali Kelas
                  </label>
                  <input
                    id={`teacher-nip-${idx}`}
                    type="text"
                    maxLength={40}
                    value={teacherForms[cls]?.nip || ''}
                    onChange={(e) =>
                      setTeacherForms((prev) => ({
                        ...prev,
                        [cls]: { ...prev[cls], nip: e.target.value },
                      }))
                    }
                    placeholder="NIP (opsional / -)"
                    className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-1 focus:ring-navy-700"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">
            Seluruh perubahan Wali Kelas langsung disinkronkan ke Cloud Firestore untuk seluruh perangkat tertaut.
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-navy-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Semua Wali Kelas'}</span>
          </button>
        </div>
      </form>
    </section>
  );
};
