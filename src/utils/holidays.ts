import { MONTH_NAMES, type HolidayItem } from '../types';

export const INDONESIAN_DAY_NAMES = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export interface BuiltInHoliday {
  date: string; // YYYY-MM-DD
  name: string;
}

// Hari Libur Nasional Indonesia (2025 - 2028) sesuai kalender resmi pemerintah / SKB 3 Menteri
export const BUILT_IN_INDONESIA_HOLIDAYS: BuiltInHoliday[] = [
  // 2025
  { date: '2025-01-01', name: 'Tahun Baru 2025 Masehi' },
  { date: '2025-01-27', name: 'Isra Mikraj Nabi Muhammad SAW' },
  { date: '2025-01-29', name: 'Tahun Baru Imlek 2576 Kongzili' },
  { date: '2025-03-29', name: 'Hari Suci Nyepi (Tahun Baru Saka 1947)' },
  { date: '2025-03-31', name: 'Hari Raya Idulfitri 1446 Hijriah' },
  { date: '2025-04-01', name: 'Hari Raya Idulfitri 1446 Hijriah' },
  { date: '2025-04-18', name: 'Wafat Yesus Kristus' },
  { date: '2025-04-20', name: 'Kebangkitan Yesus Kristus (Paskah)' },
  { date: '2025-05-01', name: 'Hari Buruh Internasional' },
  { date: '2025-05-12', name: 'Hari Raya Waisak 2569 BE' },
  { date: '2025-05-29', name: 'Kenaikan Yesus Kristus' },
  { date: '2025-06-01', name: 'Hari Lahir Pancasila' },
  { date: '2025-06-06', name: 'Hari Raya Iduladha 1446 Hijriah' },
  { date: '2025-06-27', name: 'Tahun Baru Islam 1447 Hijriah' },
  { date: '2025-08-17', name: 'Hari Kemerdekaan Republik Indonesia' },
  { date: '2025-09-05', name: 'Maulid Nabi Muhammad SAW' },
  { date: '2025-12-25', name: 'Kelahiran Yesus Kristus (Natal)' },

  // 2026
  { date: '2026-01-01', name: 'Tahun Baru 2026 Masehi' },
  { date: '2026-01-16', name: 'Isra Mikraj Nabi Muhammad SAW' },
  { date: '2026-02-17', name: 'Tahun Baru Imlek 2577 Kongzili' },
  { date: '2026-03-19', name: 'Hari Suci Nyepi (Tahun Baru Saka 1948)' },
  { date: '2026-03-21', name: 'Hari Raya Idulfitri 1447 Hijriah' },
  { date: '2026-03-22', name: 'Hari Raya Idulfitri 1447 Hijriah' },
  { date: '2026-04-03', name: 'Wafat Yesus Kristus' },
  { date: '2026-04-05', name: 'Kebangkitan Yesus Kristus (Paskah)' },
  { date: '2026-05-01', name: 'Hari Buruh Internasional' },
  { date: '2026-05-14', name: 'Kenaikan Yesus Kristus' },
  { date: '2026-05-27', name: 'Hari Raya Iduladha 1447 Hijriah' },
  { date: '2026-05-31', name: 'Hari Raya Waisak 2570 BE' },
  { date: '2026-06-01', name: 'Hari Lahir Pancasila' },
  { date: '2026-06-16', name: 'Tahun Baru Islam 1448 Hijriah' },
  { date: '2026-08-17', name: 'Hari Kemerdekaan Republik Indonesia' },
  { date: '2026-08-25', name: 'Maulid Nabi Muhammad SAW' },
  { date: '2026-12-25', name: 'Kelahiran Yesus Kristus (Natal)' },

  // 2027
  { date: '2027-01-01', name: 'Tahun Baru 2027 Masehi' },
  { date: '2027-01-05', name: 'Isra Mikraj Nabi Muhammad SAW' },
  { date: '2027-02-06', name: 'Tahun Baru Imlek 2578 Kongzili' },
  { date: '2027-03-08', name: 'Hari Suci Nyepi (Tahun Baru Saka 1949)' },
  { date: '2027-03-10', name: 'Hari Raya Idulfitri 1448 Hijriah' },
  { date: '2027-03-11', name: 'Hari Raya Idulfitri 1448 Hijriah' },
  { date: '2027-03-26', name: 'Wafat Yesus Kristus' },
  { date: '2027-03-28', name: 'Kebangkitan Yesus Kristus (Paskah)' },
  { date: '2027-05-01', name: 'Hari Buruh Internasional' },
  { date: '2027-05-06', name: 'Kenaikan Yesus Kristus' },
  { date: '2027-05-17', name: 'Hari Raya Iduladha 1448 Hijriah' },
  { date: '2027-05-20', name: 'Hari Raya Waisak 2571 BE' },
  { date: '2027-06-01', name: 'Hari Lahir Pancasila' },
  { date: '2027-06-06', name: 'Tahun Baru Islam 1449 Hijriah' },
  { date: '2027-08-15', name: 'Maulid Nabi Muhammad SAW' },
  { date: '2027-08-17', name: 'Hari Kemerdekaan Republik Indonesia' },
  { date: '2027-12-25', name: 'Kelahiran Yesus Kristus (Natal)' },

  // 2028
  { date: '2028-01-01', name: 'Tahun Baru 2028 Masehi' },
  { date: '2028-01-26', name: 'Tahun Baru Imlek 2579 Kongzili' },
  { date: '2028-02-27', name: 'Hari Raya Idulfitri 1449 Hijriah' },
  { date: '2028-02-28', name: 'Hari Raya Idulfitri 1449 Hijriah' },
  { date: '2028-03-26', name: 'Hari Suci Nyepi (Tahun Baru Saka 1950)' },
  { date: '2028-04-14', name: 'Wafat Yesus Kristus' },
  { date: '2028-04-16', name: 'Kebangkitan Yesus Kristus (Paskah)' },
  { date: '2028-05-01', name: 'Hari Buruh Internasional' },
  { date: '2028-05-05', name: 'Hari Raya Iduladha 1449 Hijriah' },
  { date: '2028-05-09', name: 'Hari Raya Waisak 2572 BE' },
  { date: '2028-05-25', name: 'Kenaikan Yesus Kristus & Tahun Baru Islam 1450 H' },
  { date: '2028-06-01', name: 'Hari Lahir Pancasila' },
  { date: '2028-08-03', name: 'Maulid Nabi Muhammad SAW' },
  { date: '2028-08-17', name: 'Hari Kemerdekaan Republik Indonesia' },
  { date: '2028-12-15', name: 'Isra Mikraj Nabi Muhammad SAW' },
  { date: '2028-12-25', name: 'Kelahiran Yesus Kristus (Natal)' },
];

// Hari libur nasional tanggal tetap untuk tahun di luar 2025-2028
const FIXED_NATIONAL_MONTH_DAYS: Record<string, string> = {
  '01-01': 'Tahun Baru Masehi',
  '05-01': 'Hari Buruh Internasional',
  '06-01': 'Hari Lahir Pancasila',
  '08-17': 'Hari Kemerdekaan Republik Indonesia',
  '12-25': 'Kelahiran Yesus Kristus (Natal)',
};

const BUILT_IN_YEARS = new Set([2025, 2026, 2027, 2028]);

export interface DayHolidayInfo {
  date: string;
  dayName: string;
  isHoliday: boolean;
  isWeekend: boolean;
  isSaturday: boolean;
  isSunday: boolean;
  isNational: boolean;
  isCustom: boolean;
  reasons: string[];
  label: string;
  nationalOrCustomNames: string[];
}

export function getIndonesianDayName(dateISO: string): string {
  const parts = dateISO.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return INDONESIAN_DAY_NAMES[dt.getDay()] || '';
}

export function formatIndonesianDateWithDay(dateISO: string): string {
  if (!dateISO) return '-';
  const parts = dateISO.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateISO;
  const [year, month, day] = parts;
  const dayName = getIndonesianDayName(dateISO);
  const monthLabel = MONTH_NAMES[month - 1] || '';
  return `${dayName}, ${day} ${monthLabel} ${year}`;
}

export function getDayHolidayInfo(
  dateISO: string,
  customHolidays: HolidayItem[] = []
): DayHolidayInfo {
  const parts = dateISO.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return {
      date: dateISO,
      dayName: '',
      isHoliday: false,
      isWeekend: false,
      isSaturday: false,
      isSunday: false,
      isNational: false,
      isCustom: false,
      reasons: [],
      label: '',
      nationalOrCustomNames: [],
    };
  }

  const [year, month, day] = parts;
  const dt = new Date(year, month - 1, day);
  const dow = dt.getDay();
  const dayName = INDONESIAN_DAY_NAMES[dow] || '';
  const isSunday = dow === 0;
  const isSaturday = dow === 6;
  const isWeekend = isSunday || isSaturday;

  const reasons: string[] = [];
  const nationalOrCustomNames: string[] = [];

  if (isSaturday) {
    reasons.push('Hari Sabtu (Libur Akhir Pekan)');
  } else if (isSunday) {
    reasons.push('Hari Minggu (Libur Akhir Pekan)');
  }

  let isNational = false;
  const builtInMatch = BUILT_IN_INDONESIA_HOLIDAYS.filter((h) => h.date === dateISO);
  if (builtInMatch.length > 0) {
    isNational = true;
    builtInMatch.forEach((h) => {
      reasons.push(h.name);
      nationalOrCustomNames.push(h.name);
    });
  } else if (!BUILT_IN_YEARS.has(year)) {
    const mmdd = dateISO.slice(5);
    if (FIXED_NATIONAL_MONTH_DAYS[mmdd]) {
      isNational = true;
      reasons.push(FIXED_NATIONAL_MONTH_DAYS[mmdd]);
      nationalOrCustomNames.push(FIXED_NATIONAL_MONTH_DAYS[mmdd]);
    }
  }

  let isCustom = false;
  const customMatches = customHolidays.filter((h) => h.date === dateISO);
  if (customMatches.length > 0) {
    isCustom = true;
    customMatches.forEach((h) => {
      if (!reasons.includes(h.name)) {
        reasons.push(h.name);
      }
      if (!nationalOrCustomNames.includes(h.name)) {
        nationalOrCustomNames.push(h.name);
      }
    });
  }

  const isHoliday = isWeekend || isNational || isCustom;

  return {
    date: dateISO,
    dayName,
    isHoliday,
    isWeekend,
    isSaturday,
    isSunday,
    isNational,
    isCustom,
    reasons,
    label: reasons.join(' · '),
    nationalOrCustomNames,
  };
}

export interface MonthlyHolidayListItem {
  date: string;
  day: number;
  dayName: string;
  names: string[];
  isWeekend: boolean;
}

export interface EffectiveMonthStats {
  totalDays: number;
  effectiveDays: number;
  holidayDays: number;
  weekendDays: number;
  nationalOrCustomDays: number;
  dayInfos: DayHolidayInfo[];
  holidayListForMonth: MonthlyHolidayListItem[];
}

export function getEffectiveSchoolDaysInMonth(
  year: number,
  month: number,
  customHolidays: HolidayItem[] = []
): EffectiveMonthStats {
  const totalDays = new Date(year, month, 0).getDate();
  const monthStr = String(month).padStart(2, '0');
  const dayInfos: DayHolidayInfo[] = [];
  const holidayListForMonth: MonthlyHolidayListItem[] = [];

  let effectiveDays = 0;
  let holidayDays = 0;
  let weekendDays = 0;
  let nationalOrCustomDays = 0;

  for (let d = 1; d <= totalDays; d++) {
    const dateISO = `${year}-${monthStr}-${String(d).padStart(2, '0')}`;
    const info = getDayHolidayInfo(dateISO, customHolidays);
    dayInfos.push(info);

    if (info.isHoliday) {
      holidayDays++;
      if (info.isWeekend) weekendDays++;
      if (info.isNational || info.isCustom) {
        nationalOrCustomDays++;
        holidayListForMonth.push({
          date: dateISO,
          day: d,
          dayName: info.dayName,
          names: info.nationalOrCustomNames,
          isWeekend: info.isWeekend,
        });
      }
    } else {
      effectiveDays++;
    }
  }

  return {
    totalDays,
    effectiveDays,
    holidayDays,
    weekendDays,
    nationalOrCustomDays,
    dayInfos,
    holidayListForMonth,
  };
}

export function getHolidaysForYear(
  year: number,
  customHolidays: HolidayItem[] = []
): Array<{
  id: string;
  date: string;
  name: string;
  dayName: string;
  isWeekend: boolean;
  isBuiltIn: boolean;
}> {
  const prefix = `${year}-`;
  const builtInForYear = BUILT_IN_YEARS.has(year)
    ? BUILT_IN_INDONESIA_HOLIDAYS.filter((h) => h.date.startsWith(prefix))
    : Object.entries(FIXED_NATIONAL_MONTH_DAYS).map(([mmdd, name]) => ({
        date: `${year}-${mmdd}`,
        name,
      }));

  const combined = [
    ...builtInForYear.map((h, idx) => {
      const info = getDayHolidayInfo(h.date, []);
      return {
        id: `builtin_${h.date}_${idx}`,
        date: h.date,
        name: h.name,
        dayName: info.dayName,
        isWeekend: info.isWeekend,
        isBuiltIn: true,
      };
    }),
    ...customHolidays
      .filter((h) => h.date.startsWith(prefix))
      .map((h) => {
        const info = getDayHolidayInfo(h.date, []);
        return {
          id: h.id,
          date: h.date,
          name: h.name,
          dayName: info.dayName,
          isWeekend: info.isWeekend,
          isBuiltIn: false,
        };
      }),
  ];

  combined.sort((a, b) => a.date.localeCompare(b.date) || (a.isBuiltIn ? -1 : 1));
  return combined;
}
