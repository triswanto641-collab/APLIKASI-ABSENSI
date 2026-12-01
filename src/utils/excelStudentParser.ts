import * as XLSX from 'xlsx';
import type { Model8355ImportRow } from '../services/firestoreService';

const INDONESIAN_MONTH_MAP: Record<string, number> = {
  januari: 1,
  jan: 1,
  februari: 2,
  feb: 2,
  pebruari: 2,
  maret: 3,
  mar: 3,
  april: 4,
  apr: 4,
  mei: 5,
  may: 5,
  juni: 6,
  jun: 6,
  juli: 7,
  jul: 7,
  agustus: 8,
  agu: 8,
  agt: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  okt: 10,
  oct: 10,
  november: 11,
  nov: 11,
  nopember: 11,
  desember: 12,
  des: 12,
  dec: 12,
};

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
    // Preserve leading zeros when Excel didn't format as scientific notation
    if (w && !/[eE][+-]?\d+/.test(w)) {
      return w;
    }
  }
  return cellToCleanString(rawVal);
}

export function parseExcelGender(val: unknown): '' | 'L' | 'P' {
  const raw = cellToCleanString(val).toLowerCase().replace(/\./g, '');
  if (!raw) return '';
  if (
    raw === 'l' ||
    raw === 'lk' ||
    raw === 'laki-laki' ||
    raw === 'laki laki' ||
    raw === 'laki' ||
    raw === 'pria' ||
    raw === 'male' ||
    raw === 'm'
  ) {
    return 'L';
  }
  if (
    raw === 'p' ||
    raw === 'pr' ||
    raw === 'perempuan' ||
    raw === 'wanita' ||
    raw === 'female' ||
    raw === 'f'
  ) {
    return 'P';
  }
  return '';
}

export function parseExcelBirthDate(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'number' && val > 1000 && val < 90000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const y = String(parsed.y).padStart(4, '0');
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  const raw = cellToCleanString(val);
  if (!raw) return '';

  // Support YYYY-MM-DD, YYYY/MM/DD, YYYY,MM,DD, YYYY.MM.DD
  const ymdMatch = raw.match(/^(\d{4})[-/.,\s]+(\d{1,2})[-/.,\s]+(\d{1,2})$/);
  if (ymdMatch) {
    const y = ymdMatch[1];
    const m = ymdMatch[2].padStart(2, '0');
    const d = ymdMatch[3].padStart(2, '0');
    if (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m}-${d}`;
    }
  }

  // Fallback for DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmyMatch) {
    const d = dmyMatch[1].padStart(2, '0');
    const m = dmyMatch[2].padStart(2, '0');
    const y = dmyMatch[3];
    if (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m}-${d}`;
    }
  }

  // Support Indonesian / English month text e.g. "14 Mei 2018" or "14-Mei-2018"
  const textMatch = raw.toLowerCase().match(/^(\d{1,2})[\s\-/]+([a-z]+)[\s\-/,]+(\d{4})$/);
  if (textMatch) {
    const d = textMatch[1].padStart(2, '0');
    const monthNum = INDONESIAN_MONTH_MAP[textMatch[2]];
    const y = textMatch[3];
    if (monthNum && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${String(monthNum).padStart(2, '0')}-${d}`;
    }
  }

  return '';
}

function splitCombinedTtl(raw: string): { birthPlace: string; birthDate: string } {
  const clean = raw.trim();
  if (!clean) return { birthPlace: '', birthDate: '' };
  const commaIdx = clean.indexOf(',');
  if (commaIdx !== -1) {
    const place = clean.slice(0, commaIdx).trim();
    const datePart = clean.slice(commaIdx + 1).trim();
    const parsedDate = parseExcelBirthDate(datePart);
    return {
      birthPlace: place,
      birthDate: parsedDate,
    };
  }
  const asDate = parseExcelBirthDate(clean);
  if (asDate) return { birthPlace: '', birthDate: asDate };
  return { birthPlace: clean, birthDate: '' };
}

function normalizeHeader(cell: unknown): string {
  return String(cell ?? '')
    .replace(/\(.*?\)/g, '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/[._:]/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function isLikelyFooterOrHeaderLabel(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return (
    !lower ||
    lower === '-' ||
    lower.startsWith('rekap ') ||
    lower.startsWith('total ') ||
    lower === 'total' ||
    lower.startsWith('jumlah ') ||
    lower === 'jumlah' ||
    lower.startsWith('mengetahui') ||
    lower.startsWith('kepala sekolah') ||
    lower.startsWith('wali kelas') ||
    lower.startsWith('wali ') ||
    lower.startsWith('nip.') ||
    lower.startsWith('nip ') ||
    lower.startsWith('ringkasan')
  );
}

export interface ParsedExcelResult {
  rows: Model8355ImportRow[];
  hasModel8355Columns: boolean;
}

export function parseStudentExcelBuffer(
  buffer: ArrayBuffer,
  fileName: string = ''
): ParsedExcelResult {
  const data = new Uint8Array(buffer);
  let workbook = XLSX.read(data, { type: 'array' });

  // Handle semicolon-delimited CSV files commonly exported by Indonesian Excel locales
  if (fileName.toLowerCase().endsWith('.csv') && workbook.SheetNames.length > 0) {
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const preview = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, {
      header: 1,
      defval: '',
      raw: true,
    });
    const looksSemicolon = preview.some(
      (r) => r.length === 1 && typeof r[0] === 'string' && r[0].includes(';')
    );
    if (looksSemicolon) {
      const text = new TextDecoder('utf-8').decode(data);
      workbook = XLSX.read(text, { type: 'string', FS: ';' });
    }
  }

  if (workbook.SheetNames.length === 0) {
    throw new Error('File Excel tidak memiliki lembar kerja (sheet).');
  }

  const nameAliases = [
    'nama',
    'nama siswa',
    'nama lengkap',
    'nama lengkap siswa',
    'nama peserta didik',
    'peserta didik',
    'nama murid',
    'student name',
  ];
  const secondaryAliases = [
    'nis',
    'no induk',
    'nomor induk',
    'nipd',
    'nisn',
    'nik',
    'no nik',
    'nomor nik',
    'jenis kelamin',
    'jk',
    'l/p',
    'kelamin',
    'gender',
    'tempat lahir',
    'tmp lahir',
    'tmpt lahir',
    'tanggal lahir',
    'tgl lahir',
    'tempat tanggal lahir',
    'tempat, tanggal lahir',
    'ttl',
    'agama',
    'alamat',
    'alamat lengkap',
    'alamat tinggal',
    'alamat rumah',
    'nama ayah',
    'ayah',
    'nama ayah kandung',
    'nama ibu',
    'ibu',
    'nama ibu kandung',
    'no',
    'nomor',
    'no urut',
  ];

  let matchedSheet: XLSX.WorkSheet | null = null;
  let matchedRows: unknown[][] = [];
  let headerIdx = -1;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      raw: true,
    });
    const idx = rows.findIndex((row) => {
      const cols = row.map(normalizeHeader);
      const hasNama = cols.some((c) => nameAliases.includes(c));
      const hasSecondary = cols.some((c) => secondaryAliases.includes(c));
      return hasNama && hasSecondary;
    });
    if (idx !== -1) {
      matchedSheet = sheet;
      matchedRows = rows;
      headerIdx = idx;
      break;
    }
  }

  if (!matchedSheet || headerIdx === -1) {
    throw new Error(
      'Header kolom siswa tidak dikenali. Gunakan tombol "Download Template Excel" agar urutan dan nama kolom sesuai.'
    );
  }

  const headers = matchedRows[headerIdx].map(normalizeHeader);
  const findCol = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));

  const colIdx = {
    no: findCol(['no', 'nomor', 'no urut', 'urut']),
    name: findCol(nameAliases),
    nis: findCol(['nis', 'no induk', 'nomor induk', 'nipd']),
    gender: findCol(['jenis kelamin', 'jk', 'l/p', 'kelamin', 'gender']),
    nisn: findCol(['nisn']),
    birthPlace: findCol(['tempat lahir', 'tmp lahir', 'tmpt lahir']),
    birthDate: findCol(['tanggal lahir', 'tgl lahir']),
    ttlCombined: findCol(['tempat tanggal lahir', 'tempat, tanggal lahir', 'ttl']),
    nik: findCol(['nik', 'no nik', 'nomor nik']),
    religion: findCol(['agama']),
    address: findCol(['alamat', 'alamat lengkap', 'alamat tinggal', 'alamat rumah']),
    fatherName: findCol(['nama ayah', 'ayah', 'nama ayah kandung']),
    motherName: findCol(['nama ibu', 'ibu', 'nama ibu kandung']),
  };

  const hasModel8355Columns =
    colIdx.gender >= 0 ||
    colIdx.birthPlace >= 0 ||
    colIdx.birthDate >= 0 ||
    colIdx.ttlCombined >= 0 ||
    colIdx.nik >= 0 ||
    colIdx.religion >= 0 ||
    colIdx.address >= 0 ||
    colIdx.fatherName >= 0 ||
    colIdx.motherName >= 0;

  const parsedRows: Model8355ImportRow[] = [];

  for (let r = headerIdx + 1; r < matchedRows.length; r++) {
    const row = matchedRows[r];
    const rowName = cellToCleanString(row[colIdx.name]);
    if (isLikelyFooterOrHeaderLabel(rowName)) continue;

    const rowNo = colIdx.no >= 0 ? cellToCleanString(row[colIdx.no]) : '';
    const rowNis =
      colIdx.nis >= 0 ? getFormattedOrRawCellString(matchedSheet, r, colIdx.nis, row[colIdx.nis]) : '';
    const rowNisn =
      colIdx.nisn >= 0 ? getFormattedOrRawCellString(matchedSheet, r, colIdx.nisn, row[colIdx.nisn]) : '';

    // Skip footer/signature lines where "No" is non-numeric text or empty without any student IDs when "No" column exists
    if (colIdx.no >= 0 && rowNo && !/^\d+\.?$/.test(rowNo) && !rowNis && !rowNisn) {
      continue;
    }

    let birthPlace =
      colIdx.birthPlace >= 0 ? cellToCleanString(row[colIdx.birthPlace]) : '';
    let birthDate =
      colIdx.birthDate >= 0 ? parseExcelBirthDate(row[colIdx.birthDate]) : '';

    if ((!birthPlace || !birthDate) && colIdx.ttlCombined >= 0) {
      const split = splitCombinedTtl(cellToCleanString(row[colIdx.ttlCombined]));
      if (!birthPlace) birthPlace = split.birthPlace;
      if (!birthDate) birthDate = split.birthDate;
    }

    const rowNik =
      colIdx.nik >= 0 ? getFormattedOrRawCellString(matchedSheet, r, colIdx.nik, row[colIdx.nik]) : '';

    parsedRows.push({
      name: rowName,
      nis: rowNis || '-',
      gender: colIdx.gender >= 0 ? parseExcelGender(row[colIdx.gender]) : '',
      nisn: rowNisn || '-',
      birthPlace,
      birthDate,
      nik: rowNik,
      religion: colIdx.religion >= 0 ? cellToCleanString(row[colIdx.religion]) : '',
      address: colIdx.address >= 0 ? cellToCleanString(row[colIdx.address]) : '',
      fatherName: colIdx.fatherName >= 0 ? cellToCleanString(row[colIdx.fatherName]) : '',
      motherName: colIdx.motherName >= 0 ? cellToCleanString(row[colIdx.motherName]) : '',
    });
  }

  if (parsedRows.length === 0) {
    throw new Error('Tidak ditemukan baris data siswa yang valid di dalam file Excel.');
  }

  return {
    rows: parsedRows,
    hasModel8355Columns,
  };
}
