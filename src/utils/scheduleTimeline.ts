import {
  SCHEDULE_DAYS,
  type LessonScheduleItem,
  type ScheduleDay,
} from '../types';

export const STANDARD_FLAG_CEREMONY = {
  day: 'Senin' as ScheduleDay,
  periodNumber: 1,
  startTime: '07.00',
  endTime: '07.35',
  subject: 'Upacara Bendera',
  teacherName: 'Seluruh Guru & Siswa',
  notes: 'Jadwal Baku · Lapangan Sekolah',
} as const;

export interface StandardBreakSlot {
  id: string;
  label: string;
  startTime: string;
  endTime: string;
  notes: string;
}

export const STANDARD_BREAK_SLOTS: readonly StandardBreakSlot[] = [
  {
    id: 'istirahat-1',
    label: 'Istirahat I',
    startTime: '08.45',
    endTime: '09.00',
    notes: 'Jam Istirahat Pertama (Semua Kelas)',
  },
  {
    id: 'istirahat-2',
    label: 'Istirahat II',
    startTime: '10.45',
    endTime: '11.00',
    notes: 'Jam Istirahat Kedua (Semua Kelas)',
  },
] as const;

export function timeToMinutes(raw: string): number {
  const cleaned = String(raw || '').trim().replace(':', '.');
  const match = /^(\d{1,2})\.(\d{2})$/.exec(cleaned);
  if (!match) return 24 * 60;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function normalizeDisplayTime(raw: string): string {
  return String(raw || '').trim().replace(':', '.');
}

export function isFixedMondayFlagSlot(item: {
  day: ScheduleDay;
  periodNumber: number;
  startTime: string;
  endTime: string;
}): boolean {
  if (item.day !== 'Senin') return false;
  if (item.periodNumber === 1) return true;
  const startMin = timeToMinutes(item.startTime);
  const endMin = timeToMinutes(item.endTime);
  return startMin < 7 * 60 + 35 && endMin > 7 * 60;
}

export interface TimelineScheduleEntry {
  id: string;
  day: ScheduleDay;
  periodNumber: number;
  startTime: string;
  endTime: string;
  subject: string;
  teacherName: string;
  notes: string;
  isFixed?: boolean;
  sourceItem?: LessonScheduleItem;
}

export type MatrixTimelineRow =
  | {
      kind: 'period';
      key: string;
      periodNumber: number;
      startTime: string;
      endTime: string;
      sortMinutes: number;
      byDay: Partial<Record<ScheduleDay, TimelineScheduleEntry[]>>;
    }
  | {
      kind: 'break';
      key: string;
      breakSlot: StandardBreakSlot;
      sortMinutes: number;
    };

export function buildMatrixTimelineRows(params: {
  items: LessonScheduleItem[];
  selectedDayFilter: 'ALL' | ScheduleDay;
  searchQuery?: string;
}): MatrixTimelineRow[] {
  const { items, selectedDayFilter, searchQuery = '' } = params;
  const q = searchQuery.trim().toLowerCase();

  const periodMap = new Map<
    number,
    {
      periodNumber: number;
      startTime: string;
      endTime: string;
      byDay: Partial<Record<ScheduleDay, TimelineScheduleEntry[]>>;
    }
  >();

  const ensurePeriodRow = (periodNumber: number, startTime: string, endTime: string) => {
    let row = periodMap.get(periodNumber);
    if (!row) {
      row = {
        periodNumber,
        startTime: normalizeDisplayTime(startTime),
        endTime: normalizeDisplayTime(endTime),
        byDay: {},
      };
      periodMap.set(periodNumber, row);
    }
    return row;
  };

  // Inject fixed Senin 07.00 - 07.35 Upacara Bendera unless filtered out by day or search
  const includesMonday = selectedDayFilter === 'ALL' || selectedDayFilter === 'Senin';
  const matchesFlagSearch =
    !q ||
    STANDARD_FLAG_CEREMONY.subject.toLowerCase().includes(q) ||
    STANDARD_FLAG_CEREMONY.notes.toLowerCase().includes(q) ||
    STANDARD_FLAG_CEREMONY.teacherName.toLowerCase().includes(q) ||
    'senin'.includes(q);

  if (includesMonday && matchesFlagSearch) {
    const p1 = ensurePeriodRow(
      STANDARD_FLAG_CEREMONY.periodNumber,
      STANDARD_FLAG_CEREMONY.startTime,
      STANDARD_FLAG_CEREMONY.endTime
    );
    p1.startTime = STANDARD_FLAG_CEREMONY.startTime;
    p1.endTime = STANDARD_FLAG_CEREMONY.endTime;
    p1.byDay.Senin = [
      {
        id: 'fixed-upacara-senin',
        day: 'Senin',
        periodNumber: STANDARD_FLAG_CEREMONY.periodNumber,
        startTime: STANDARD_FLAG_CEREMONY.startTime,
        endTime: STANDARD_FLAG_CEREMONY.endTime,
        subject: STANDARD_FLAG_CEREMONY.subject,
        teacherName: STANDARD_FLAG_CEREMONY.teacherName,
        notes: STANDARD_FLAG_CEREMONY.notes,
        isFixed: true,
      },
    ];
  }

  // Merge user-configured items (skipping any custom override on Senin period 1 / 07.00-07.35)
  items.forEach((item) => {
    if (selectedDayFilter !== 'ALL' && item.day !== selectedDayFilter) return;
    if (isFixedMondayFlagSlot(item)) return;

    if (q) {
      const hay = [item.subject, item.teacherName, item.notes, item.day]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return;
    }

    const row = ensurePeriodRow(item.periodNumber, item.startTime, item.endTime);
    const list = row.byDay[item.day] || [];
    list.push({
      id: item.id,
      day: item.day,
      periodNumber: item.periodNumber,
      startTime: normalizeDisplayTime(item.startTime),
      endTime: normalizeDisplayTime(item.endTime),
      subject: item.subject,
      teacherName: item.teacherName,
      notes: item.notes,
      isFixed: false,
      sourceItem: item,
    });
    row.byDay[item.day] = list;
  });

  const rows: MatrixTimelineRow[] = Array.from(periodMap.values()).map((r) => ({
    kind: 'period',
    key: `period-${r.periodNumber}`,
    periodNumber: r.periodNumber,
    startTime: r.startTime,
    endTime: r.endTime,
    sortMinutes: timeToMinutes(r.startTime),
    byDay: r.byDay,
  }));

  STANDARD_BREAK_SLOTS.forEach((b) => {
    const matchesBreakSearch =
      !q ||
      b.label.toLowerCase().includes(q) ||
      b.notes.toLowerCase().includes(q) ||
      'istirahat'.includes(q);
    if (matchesBreakSearch) {
      rows.push({
        kind: 'break',
        key: `break-${b.id}`,
        breakSlot: b,
        sortMinutes: timeToMinutes(b.startTime),
      });
    }
  });

  rows.sort((a, b) => {
    if (a.sortMinutes !== b.sortMinutes) return a.sortMinutes - b.sortMinutes;
    if (a.kind !== b.kind) return a.kind === 'break' ? -1 : 1;
    if (a.kind === 'period' && b.kind === 'period') {
      return a.periodNumber - b.periodNumber;
    }
    return 0;
  });

  return rows;
}

export interface DailyListTimelineRow {
  kind: 'lesson' | 'break';
  id: string;
  day: ScheduleDay;
  periodLabel: string;
  startTime: string;
  endTime: string;
  subject: string;
  teacherName: string;
  notes: string;
  isFixed: boolean;
  sortMinutes: number;
  periodOrder: number;
  sourceItem?: LessonScheduleItem;
}

export function buildDailyListTimelineRows(params: {
  items: LessonScheduleItem[];
  selectedDayFilter: 'ALL' | ScheduleDay;
  searchQuery?: string;
}): DailyListTimelineRow[] {
  const { items, selectedDayFilter, searchQuery = '' } = params;
  const q = searchQuery.trim().toLowerCase();
  const days = selectedDayFilter === 'ALL' ? SCHEDULE_DAYS : [selectedDayFilter];

  const rows: DailyListTimelineRow[] = [];

  days.forEach((day) => {
    const dayRows: DailyListTimelineRow[] = [];

    if (day === 'Senin') {
      dayRows.push({
        kind: 'lesson',
        id: 'fixed-upacara-senin',
        day: 'Senin',
        periodLabel: String(STANDARD_FLAG_CEREMONY.periodNumber),
        startTime: STANDARD_FLAG_CEREMONY.startTime,
        endTime: STANDARD_FLAG_CEREMONY.endTime,
        subject: STANDARD_FLAG_CEREMONY.subject,
        teacherName: STANDARD_FLAG_CEREMONY.teacherName,
        notes: STANDARD_FLAG_CEREMONY.notes,
        isFixed: true,
        sortMinutes: timeToMinutes(STANDARD_FLAG_CEREMONY.startTime),
        periodOrder: STANDARD_FLAG_CEREMONY.periodNumber,
      });
    }

    STANDARD_BREAK_SLOTS.forEach((b) => {
      dayRows.push({
        kind: 'break',
        id: `${day}-${b.id}`,
        day,
        periodLabel: 'Istirahat',
        startTime: b.startTime,
        endTime: b.endTime,
        subject: b.label,
        teacherName: '-',
        notes: b.notes,
        isFixed: true,
        sortMinutes: timeToMinutes(b.startTime),
        periodOrder: 0,
      });
    });

    items
      .filter((item) => item.day === day && !isFixedMondayFlagSlot(item))
      .forEach((item) => {
        dayRows.push({
          kind: 'lesson',
          id: item.id,
          day: item.day,
          periodLabel: String(item.periodNumber),
          startTime: normalizeDisplayTime(item.startTime),
          endTime: normalizeDisplayTime(item.endTime),
          subject: item.subject,
          teacherName: item.teacherName,
          notes: item.notes,
          isFixed: false,
          sortMinutes: timeToMinutes(item.startTime),
          periodOrder: item.periodNumber,
          sourceItem: item,
        });
      });

    dayRows.sort((a, b) => {
      if (a.sortMinutes !== b.sortMinutes) return a.sortMinutes - b.sortMinutes;
      if (a.kind !== b.kind) return a.kind === 'break' ? -1 : 1;
      return a.periodOrder - b.periodOrder;
    });

    dayRows.forEach((r) => {
      if (!q) {
        rows.push(r);
        return;
      }
      const hay = [r.subject, r.teacherName, r.notes, r.day].join(' ').toLowerCase();
      if (hay.includes(q)) rows.push(r);
    });
  });

  return rows;
}
