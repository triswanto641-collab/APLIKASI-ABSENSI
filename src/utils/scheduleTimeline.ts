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
  periodNumber?: number;
  startTime: string;
  endTime: string;
}): boolean {
  if (item.day !== 'Senin') return false;
  const startMin = timeToMinutes(item.startTime);
  const endMin = timeToMinutes(item.endTime);
  return startMin < 7 * 60 + 35 && endMin > 7 * 60;
}

export function normalizeSlotKey(startTime: string, endTime: string): string {
  return `${normalizeDisplayTime(startTime)}-${normalizeDisplayTime(endTime)}`;
}

/**
 * Computes chronological 1-based period numbers for a class's schedule items
 * across the week (grouping identical start–end time windows chronologically,
 * including Monday 07.00–07.35 Upacara Bendera).
 */
export function computeChronologicalPeriodBySlotKey(
  items: ReadonlyArray<{
    day: ScheduleDay;
    startTime: string;
    endTime: string;
  }>
): Map<string, number> {
  const slotMap = new Map<string, { key: string; startMin: number; endMin: number }>();

  const flagKey = normalizeSlotKey(
    STANDARD_FLAG_CEREMONY.startTime,
    STANDARD_FLAG_CEREMONY.endTime
  );
  slotMap.set(flagKey, {
    key: flagKey,
    startMin: timeToMinutes(STANDARD_FLAG_CEREMONY.startTime),
    endMin: timeToMinutes(STANDARD_FLAG_CEREMONY.endTime),
  });

  items.forEach((item) => {
    const start = normalizeDisplayTime(item.startTime);
    const end = normalizeDisplayTime(item.endTime);
    if (!start || !end) return;
    const key = `${start}-${end}`;
    if (!slotMap.has(key)) {
      slotMap.set(key, {
        key,
        startMin: timeToMinutes(start),
        endMin: timeToMinutes(end),
      });
    }
  });

  const sorted = Array.from(slotMap.values()).sort(
    (a, b) => a.startMin - b.startMin || a.endMin - b.endMin || a.key.localeCompare(b.key)
  );

  const result = new Map<string, number>();
  sorted.forEach((slot, idx) => {
    result.set(slot.key, Math.max(1, Math.min(20, idx + 1)));
  });
  return result;
}

export function computeChronologicalPeriodForSlot(params: {
  classItems: LessonScheduleItem[];
  day: ScheduleDay;
  startTime: string;
  endTime: string;
  excludeId?: string;
}): number {
  const filtered = params.classItems.filter((it) => it.id !== params.excludeId);
  const combined = [
    ...filtered.map((it) => ({
      day: it.day,
      startTime: it.startTime,
      endTime: it.endTime,
    })),
    {
      day: params.day,
      startTime: params.startTime,
      endTime: params.endTime,
    },
  ];
  const map = computeChronologicalPeriodBySlotKey(combined);
  return map.get(normalizeSlotKey(params.startTime, params.endTime)) ?? 1;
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

  // Group by normalized time window across all class items so chronological numbering
  // stays consistent regardless of day filter or search query.
  const slotMap = new Map<
    string,
    {
      slotKey: string;
      startTime: string;
      endTime: string;
      startMinutes: number;
      endMinutes: number;
      byDay: Partial<Record<ScheduleDay, TimelineScheduleEntry[]>>;
    }
  >();

  const ensureTimeRow = (startTime: string, endTime: string) => {
    const normStart = normalizeDisplayTime(startTime);
    const normEnd = normalizeDisplayTime(endTime);
    const slotKey = `${normStart}-${normEnd}`;
    let row = slotMap.get(slotKey);
    if (!row) {
      row = {
        slotKey,
        startTime: normStart,
        endTime: normEnd,
        startMinutes: timeToMinutes(normStart),
        endMinutes: timeToMinutes(normEnd),
        byDay: {},
      };
      slotMap.set(slotKey, row);
    }
    return row;
  };

  // Inject fixed Senin 07.00 - 07.35 Upacara Bendera
  const includesMonday = selectedDayFilter === 'ALL' || selectedDayFilter === 'Senin';
  const matchesFlagSearch =
    !q ||
    STANDARD_FLAG_CEREMONY.subject.toLowerCase().includes(q) ||
    STANDARD_FLAG_CEREMONY.notes.toLowerCase().includes(q) ||
    STANDARD_FLAG_CEREMONY.teacherName.toLowerCase().includes(q) ||
    'senin'.includes(q);

  const flagRow = ensureTimeRow(STANDARD_FLAG_CEREMONY.startTime, STANDARD_FLAG_CEREMONY.endTime);
  if (includesMonday && matchesFlagSearch) {
    flagRow.byDay.Senin = [
      {
        id: 'fixed-upacara-senin',
        day: 'Senin',
        periodNumber: 1,
        startTime: STANDARD_FLAG_CEREMONY.startTime,
        endTime: STANDARD_FLAG_CEREMONY.endTime,
        subject: STANDARD_FLAG_CEREMONY.subject,
        teacherName: STANDARD_FLAG_CEREMONY.teacherName,
        notes: STANDARD_FLAG_CEREMONY.notes,
        isFixed: true,
      },
    ];
  }

  // Register all distinct time windows from class items first so period numbering is stable
  items.forEach((item) => {
    if (isFixedMondayFlagSlot(item)) return;
    ensureTimeRow(item.startTime, item.endTime);
  });

  // Sort all time windows chronologically and assign sequential 1, 2, 3...
  const sortedTimeRows = Array.from(slotMap.values()).sort(
    (a, b) =>
      a.startMinutes - b.startMinutes ||
      a.endMinutes - b.endMinutes ||
      a.slotKey.localeCompare(b.slotKey)
  );

  const periodBySlotKey = new Map<string, number>();
  sortedTimeRows.forEach((slot, idx) => {
    periodBySlotKey.set(slot.slotKey, idx + 1);
  });

  // Populate visible entries into matching time rows
  items.forEach((item) => {
    if (selectedDayFilter !== 'ALL' && item.day !== selectedDayFilter) return;
    if (isFixedMondayFlagSlot(item)) return;

    if (q) {
      const hay = [item.subject, item.teacherName, item.notes, item.day]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return;
    }

    const row = ensureTimeRow(item.startTime, item.endTime);
    const assignedPeriod = periodBySlotKey.get(row.slotKey) ?? 1;
    const list = row.byDay[item.day] || [];
    list.push({
      id: item.id,
      day: item.day,
      periodNumber: assignedPeriod,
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

  // Filter rows when a day filter or search query is active so unrelated empty rows are hidden
  const visibleTimeRows = sortedTimeRows.filter((row) => {
    const hasEntries = Object.values(row.byDay).some((entries) => entries && entries.length > 0);
    if (q || selectedDayFilter !== 'ALL') {
      return hasEntries;
    }
    return true;
  });

  const rows: MatrixTimelineRow[] = visibleTimeRows.map((r) => {
    const assignedPeriod = periodBySlotKey.get(r.slotKey) ?? 1;
    if (r.byDay.Senin) {
      r.byDay.Senin = r.byDay.Senin.map((e) => ({ ...e, periodNumber: assignedPeriod }));
    }
    return {
      kind: 'period',
      key: `period-${r.slotKey}`,
      periodNumber: assignedPeriod,
      startTime: r.startTime,
      endTime: r.endTime,
      sortMinutes: r.startMinutes,
      byDay: r.byDay,
    };
  });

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
    const lessonCandidates: Array<{
      id: string;
      day: ScheduleDay;
      startTime: string;
      endTime: string;
      startMinutes: number;
      endMinutes: number;
      subject: string;
      teacherName: string;
      notes: string;
      isFixed: boolean;
      sourceItem?: LessonScheduleItem;
    }> = [];

    if (day === 'Senin') {
      lessonCandidates.push({
        id: 'fixed-upacara-senin',
        day: 'Senin',
        startTime: STANDARD_FLAG_CEREMONY.startTime,
        endTime: STANDARD_FLAG_CEREMONY.endTime,
        startMinutes: timeToMinutes(STANDARD_FLAG_CEREMONY.startTime),
        endMinutes: timeToMinutes(STANDARD_FLAG_CEREMONY.endTime),
        subject: STANDARD_FLAG_CEREMONY.subject,
        teacherName: STANDARD_FLAG_CEREMONY.teacherName,
        notes: STANDARD_FLAG_CEREMONY.notes,
        isFixed: true,
      });
    }

    items
      .filter((item) => item.day === day && !isFixedMondayFlagSlot(item))
      .forEach((item) => {
        const normStart = normalizeDisplayTime(item.startTime);
        const normEnd = normalizeDisplayTime(item.endTime);
        lessonCandidates.push({
          id: item.id,
          day: item.day,
          startTime: normStart,
          endTime: normEnd,
          startMinutes: timeToMinutes(normStart),
          endMinutes: timeToMinutes(normEnd),
          subject: item.subject,
          teacherName: item.teacherName,
          notes: item.notes,
          isFixed: false,
          sourceItem: item,
        });
      });

    // Sort lessons chronologically for the day and assign sequential 1, 2, 3...
    lessonCandidates.sort(
      (a, b) =>
        a.startMinutes - b.startMinutes ||
        a.endMinutes - b.endMinutes ||
        a.subject.localeCompare(b.subject, 'id')
    );

    const dayRows: DailyListTimelineRow[] = lessonCandidates.map((lesson, idx) => ({
      kind: 'lesson',
      id: lesson.id,
      day: lesson.day,
      periodLabel: String(idx + 1),
      startTime: lesson.startTime,
      endTime: lesson.endTime,
      subject: lesson.subject,
      teacherName: lesson.teacherName,
      notes: lesson.notes,
      isFixed: lesson.isFixed,
      sortMinutes: lesson.startMinutes,
      periodOrder: idx + 1,
      sourceItem: lesson.sourceItem,
    }));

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
