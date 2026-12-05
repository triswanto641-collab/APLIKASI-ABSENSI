import * as XLSX from 'xlsx';
import { CLASS_LIST, type ClassName } from '../types';

export interface TeacherImportRow {
  name: string;
  nip: string;
  position: string;
  subject: string;
  assignedClass: ClassName | '';
  isActive: boolean;
}

function cellToCleanString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    if (Number.isInteger(val)) {
      return val.toLocaleString('fullwide', { useGrouping: false });
    }
    return String(val).trim();
  }
  return String(val).trim();
}

function getFormattedOrRawCellString(
  sheet: XLSX.WorkSheet,
  rowIdx: number,
  colIdx: number,
  rawVal: unknown
): string {
  if (colIdx < 0) return '';
  const addr = XLSX.utils.encode_cell({ r: rowIdx, c: colIdx });
  const cell = sheet[addr];
  if (cell && typeof cell.w === 'string') {
    const w = cell.w.trim();
    if (w && !/[eE][+-]?\d+/.test(w)) {
      return w;
    }
  }
  return cellToCleanString(rawVal);
}

function normalizeTeacherClassName(raw: string): ClassName | '' {
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, 40);
  const cleaned = trimmed.toLowerCase().replace(/\s+/g, '');
  if (!cleaned || cleaned === '-' || cleaned.includes('lintas') || cleaned.includes('semua')) {
    return '';
  }
  for (const cls of CLASS_LIST) {
    const compact = cls.toLowerCase().replace(/\s+/g, '');
    const shortCompact = compact.replace('kelas', '');
    if (cleaned === compact || cleaned === shortCompact || cleaned === `kls${shortCompact}`) {
      return cls;
    }
  }
  return trimmed;
}

function parseTeacherActiveStatus(raw: string): boolean {
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return true;
  if (
    normalized === 'nonaktif' ||
    normalized === 'non-aktif' ||
    normalized === 'non aktif' ||
    normalized === 'tidak aktif' ||
    normalized === 'pensiun' ||
    normalized === 'keluar' ||
    normalized === 'mutasi' ||
    normalized === 'false' ||
    normalized === '0' ||
    normalized === 'tidak'
  ) {
    return false;
  }
  return true;
}

export function parseTeacherExcelBuffer(
  buffer: ArrayBuffer,
  fileName: string
): { rows: TeacherImportRow[]; sheetName: string } {
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: 'array' });
  } catch {
    throw new Error(`File "${fileName}" tidak dapat dibaca sebagai file Excel (.xlsx/.xls/.csv).`);
  }

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      raw: true,
    });

    if (matrix.length === 0) continue;

    let headerRowIdx = -1;
    let colName = -1;
    let colNip = -1;
    let colPosition = -1;
    let colSubject = -1;
    let colClass = -1;
    let colStatus = -1;

    const maxScan = Math.min(matrix.length, 20);
    for (let r = 0; r < maxScan; r++) {
      const row = matrix[r] || [];
      const normalizedCells = row.map((c) =>
        cellToCleanString(c)
          .toLowerCase()
          .replace(/[\r\n]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      );

      let foundName = -1;
      let foundNip = -1;
      let foundPosition = -1;
      let foundSubject = -1;
      let foundClass = -1;
      let foundStatus = -1;

      normalizedCells.forEach((h, idx) => {
        if (!h) return;
        if (
          foundName === -1 &&
          (h === 'nama' ||
            h === 'nama guru' ||
            h === 'nama lengkap' ||
            h === 'nama lengkap guru' ||
            h.includes('nama guru') ||
            h.includes('nama pendidik') ||
            h === 'guru')
        ) {
          foundName = idx;
          return;
        }
        if (
          foundNip === -1 &&
          (h === 'nip' || h === 'nuptk' || h.includes('nip') || h.includes('nuptk'))
        ) {
          foundNip = idx;
          return;
        }
        if (
          foundPosition === -1 &&
          (h === 'jabatan' ||
            h === 'tugas' ||
            h.includes('jabatan') ||
            h.includes('jenis ptk') ||
            h === 'ptk')
        ) {
          foundPosition = idx;
          return;
        }
        if (
          foundSubject === -1 &&
          (h === 'mapel' ||
            h === 'mata pelajaran' ||
            h.includes('mata pelajaran') ||
            h.includes('mapel') ||
            h.includes('bidang'))
        ) {
          foundSubject = idx;
          return;
        }
        if (
          foundClass === -1 &&
          (h === 'rombel' ||
            h === 'kelas' ||
            h === 'rombel tugas' ||
            h.includes('rombel') ||
            h.includes('kelas'))
        ) {
          foundClass = idx;
          return;
        }
        if (
          foundStatus === -1 &&
          (h === 'status' || h === 'aktif' || h.includes('status'))
        ) {
          foundStatus = idx;
        }
      });

      if (foundName !== -1) {
        headerRowIdx = r;
        colName = foundName;
        colNip = foundNip;
        colPosition = foundPosition;
        colSubject = foundSubject;
        colClass = foundClass;
        colStatus = foundStatus;
        break;
      }
    }

    if (headerRowIdx === -1) {
      // Fallback: assume row 0 is header or data without header if columns match
      continue;
    }

    const parsed: TeacherImportRow[] = [];
    for (let r = headerRowIdx + 1; r < matrix.length; r++) {
      const row = matrix[r] || [];
      const rawName = getFormattedOrRawCellString(sheet, r, colName, row[colName]).trim();
      if (!rawName || /^contoh[:\s]/i.test(rawName) || rawName === '-') continue;

      const rawNip =
        colNip >= 0 ? getFormattedOrRawCellString(sheet, r, colNip, row[colNip]).trim() : '';
      const rawPosition =
        colPosition >= 0
          ? getFormattedOrRawCellString(sheet, r, colPosition, row[colPosition]).trim()
          : '';
      const rawSubject =
        colSubject >= 0
          ? getFormattedOrRawCellString(sheet, r, colSubject, row[colSubject]).trim()
          : '';
      const rawClass =
        colClass >= 0 ? getFormattedOrRawCellString(sheet, r, colClass, row[colClass]).trim() : '';
      const rawStatus =
        colStatus >= 0
          ? getFormattedOrRawCellString(sheet, r, colStatus, row[colStatus]).trim()
          : '';

      parsed.push({
        name: rawName,
        nip: rawNip === '-' ? '' : rawNip,
        position: rawPosition && rawPosition !== '-' ? rawPosition : 'Guru Kelas',
        subject: rawSubject === '-' ? '' : rawSubject,
        assignedClass: normalizeTeacherClassName(rawClass),
        isActive: parseTeacherActiveStatus(rawStatus),
      });
    }

    if (parsed.length > 0) {
      return { rows: parsed, sheetName };
    }
  }

  throw new Error(
    'Tidak ada data guru yang terbaca. Pastikan file Excel memiliki kolom "Nama Guru" (dan opsional NIP, Jabatan, Mata Pelajaran, Rombel Tugas, Status) sesuai template.'
  );
}
