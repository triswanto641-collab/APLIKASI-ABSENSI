import * as XLSX from 'xlsx';
import {
  LIBRARY_BOOK_CATEGORIES,
  type LibraryCondition,
} from '../types';

export interface LibraryBookImportRow {
  bookCode: string;
  title: string;
  category: string;
  author: string;
  totalCopies: number;
  availableStock: number;
  condition: LibraryCondition;
}

export interface LibraryAssetImportRow {
  assetCode: string;
  assetName: string;
  quantity: number;
  condition: LibraryCondition;
  notes: string;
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

function readWorkbookWithCsvSupport(buffer: ArrayBuffer, fileName: string): XLSX.WorkBook {
  try {
    const lowerName = fileName.toLowerCase();
    if (lowerName.endsWith('.csv')) {
      const text = new TextDecoder('utf-8').decode(buffer);
      const firstLine = text.split(/\r?\n/)[0] || '';
      const semiCount = (firstLine.match(/;/g) || []).length;
      const commaCount = (firstLine.match(/,/g) || []).length;
      const fsSep = semiCount > commaCount ? ';' : ',';
      return XLSX.read(text, { type: 'string', FS: fsSep });
    }
    return XLSX.read(buffer, { type: 'array' });
  } catch {
    throw new Error(`File "${fileName}" tidak dapat dibaca sebagai file Excel (.xlsx/.xls/.csv).`);
  }
}

function parsePositiveInt(raw: string, fallback: number, min = 1, max = 10000): number {
  const cleaned = raw.replace(/[^0-9-]/g, '');
  if (!cleaned) return fallback;
  const parsed = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

function normalizeConditionInput(raw: string): LibraryCondition {
  const lower = raw.trim().toLowerCase();
  if (!lower || lower === 'baik' || lower === 'bagus' || lower === 'layak') {
    return 'Baik';
  }
  if (lower.includes('berat') || lower === 'rusak berat') {
    return 'Rusak Berat';
  }
  if (lower.includes('ringan') || lower.includes('rusak') || lower.includes('sedang')) {
    return 'Rusak Ringan';
  }
  return 'Baik';
}

function normalizeCategoryInput(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!cleaned) return LIBRARY_BOOK_CATEGORIES[0];
  const matched = LIBRARY_BOOK_CATEGORIES.find(
    (c) => c.toLowerCase() === cleaned.toLowerCase()
  );
  return matched || cleaned;
}

function isSummaryOrExampleRow(text: string): boolean {
  const lower = text.trim().toLowerCase();
  if (!lower) return true;
  return (
    /^contoh[:\s]/i.test(lower) ||
    lower === 'total' ||
    lower === 'jumlah' ||
    lower.startsWith('total ') ||
    lower.startsWith('jumlah ') ||
    lower.startsWith('rekap ') ||
    lower.startsWith('mengetahui') ||
    lower.startsWith('catatan:')
  );
}

export function parseLibraryBooksExcelBuffer(
  buffer: ArrayBuffer,
  fileName: string
): { rows: LibraryBookImportRow[]; sheetName: string } {
  const workbook = readWorkbookWithCsvSupport(buffer, fileName);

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
    let colCode = -1;
    let colTitle = -1;
    let colCategory = -1;
    let colAuthor = -1;
    let colTotal = -1;
    let colAvailable = -1;
    let colCondition = -1;

    const maxScan = Math.min(matrix.length, 25);
    for (let r = 0; r < maxScan; r++) {
      const row = matrix[r] || [];
      const normalizedCells = row.map((c) =>
        cellToCleanString(c)
          .toLowerCase()
          .replace(/[\r\n]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      );

      let fCode = -1;
      let fTitle = -1;
      let fCategory = -1;
      let fAuthor = -1;
      let fTotal = -1;
      let fAvailable = -1;
      let fCondition = -1;

      normalizedCells.forEach((h, idx) => {
        if (!h) return;
        if (
          fCode === -1 &&
          (h === 'kode' ||
            h === 'kode buku' ||
            h === 'no buku' ||
            h === 'nomor buku' ||
            h === 'book code' ||
            h === 'code')
        ) {
          fCode = idx;
          return;
        }
        if (
          fTitle === -1 &&
          (h === 'judul' ||
            h === 'judul buku' ||
            h === 'nama buku' ||
            h === 'title' ||
            h === 'book title' ||
            h.includes('judul buku'))
        ) {
          fTitle = idx;
          return;
        }
        if (
          fCategory === -1 &&
          (h === 'kategori' ||
            h === 'jenis' ||
            h === 'jenis buku' ||
            h === 'kategori buku' ||
            h === 'category')
        ) {
          fCategory = idx;
          return;
        }
        if (
          fAuthor === -1 &&
          (h === 'pengarang' ||
            h === 'penulis' ||
            h === 'penerbit' ||
            h === 'pengarang / penerbit' ||
            h === 'author')
        ) {
          fAuthor = idx;
          return;
        }
        if (
          fTotal === -1 &&
          (h === 'jumlah' ||
            h === 'jumlah total' ||
            h === 'total' ||
            h === 'total eksemplar' ||
            h === 'eksemplar' ||
            h === 'stok total' ||
            h === 'total copies')
        ) {
          fTotal = idx;
          return;
        }
        if (
          fAvailable === -1 &&
          (h === 'stok' ||
            h === 'stok tersedia' ||
            h === 'tersedia' ||
            h === 'sisa' ||
            h === 'available' ||
            h === 'available stock')
        ) {
          fAvailable = idx;
          return;
        }
        if (
          fCondition === -1 &&
          (h === 'kondisi' || h === 'kondisi buku' || h === 'keadaan' || h === 'condition')
        ) {
          fCondition = idx;
        }
      });

      if (fTitle !== -1) {
        headerRowIdx = r;
        colCode = fCode;
        colTitle = fTitle;
        colCategory = fCategory;
        colAuthor = fAuthor;
        colTotal = fTotal;
        colAvailable = fAvailable;
        colCondition = fCondition;
        break;
      }
    }

    if (headerRowIdx === -1 || colTitle === -1) {
      continue;
    }

    const parsedRows: LibraryBookImportRow[] = [];
    for (let r = headerRowIdx + 1; r < matrix.length; r++) {
      const row = matrix[r] || [];
      const title = getFormattedOrRawCellString(sheet, r, colTitle, row[colTitle])
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 200);

      if (!title || isSummaryOrExampleRow(title)) continue;

      const rawCode =
        colCode !== -1
          ? getFormattedOrRawCellString(sheet, r, colCode, row[colCode])
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 40)
          : '';
      const bookCode =
        rawCode || `BK-${String(parsedRows.length + 1).padStart(3, '0')}`;

      const rawCategory =
        colCategory !== -1
          ? getFormattedOrRawCellString(sheet, r, colCategory, row[colCategory])
          : '';
      const rawAuthor =
        colAuthor !== -1
          ? getFormattedOrRawCellString(sheet, r, colAuthor, row[colAuthor])
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 120)
          : '';
      const rawTotal =
        colTotal !== -1
          ? getFormattedOrRawCellString(sheet, r, colTotal, row[colTotal])
          : '';
      const rawAvailable =
        colAvailable !== -1
          ? getFormattedOrRawCellString(sheet, r, colAvailable, row[colAvailable])
          : '';
      const rawCondition =
        colCondition !== -1
          ? getFormattedOrRawCellString(sheet, r, colCondition, row[colCondition])
          : '';

      const totalCopies = parsePositiveInt(rawTotal, 1, 1, 10000);
      const parsedAvail = rawAvailable
        ? parsePositiveInt(rawAvailable, totalCopies, 0, totalCopies)
        : totalCopies;
      const availableStock = Math.max(0, Math.min(totalCopies, parsedAvail));

      parsedRows.push({
        bookCode,
        title,
        category: normalizeCategoryInput(rawCategory),
        author: rawAuthor || '-',
        totalCopies,
        availableStock,
        condition: normalizeConditionInput(rawCondition),
      });
    }

    if (parsedRows.length > 0) {
      return { rows: parsedRows, sheetName };
    }
  }

  throw new Error(
    'Kolom "Judul Buku" tidak ditemukan atau tidak ada baris data buku yang valid pada file Excel/CSV. Gunakan tombol "Template Excel" agar format kolom sesuai.'
  );
}

export function parseLibraryAssetsExcelBuffer(
  buffer: ArrayBuffer,
  fileName: string
): { rows: LibraryAssetImportRow[]; sheetName: string } {
  const workbook = readWorkbookWithCsvSupport(buffer, fileName);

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
    let colCode = -1;
    let colName = -1;
    let colQuantity = -1;
    let colCondition = -1;
    let colNotes = -1;

    const maxScan = Math.min(matrix.length, 25);
    for (let r = 0; r < maxScan; r++) {
      const row = matrix[r] || [];
      const normalizedCells = row.map((c) =>
        cellToCleanString(c)
          .toLowerCase()
          .replace(/[\r\n]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      );

      let fCode = -1;
      let fName = -1;
      let fQuantity = -1;
      let fCondition = -1;
      let fNotes = -1;

      normalizedCells.forEach((h, idx) => {
        if (!h) return;
        if (
          fCode === -1 &&
          (h === 'kode' ||
            h === 'kode aset' ||
            h === 'kode barang' ||
            h === 'no aset' ||
            h === 'asset code' ||
            h === 'code')
        ) {
          fCode = idx;
          return;
        }
        if (
          fName === -1 &&
          (h === 'nama barang' ||
            h === 'nama aset' ||
            h === 'barang' ||
            h === 'aset' ||
            h === 'inventaris' ||
            h === 'asset name' ||
            h.includes('nama barang') ||
            h.includes('nama aset'))
        ) {
          fName = idx;
          return;
        }
        if (
          fQuantity === -1 &&
          (h === 'jumlah' || h === 'qty' || h === 'banyaknya' || h === 'quantity')
        ) {
          fQuantity = idx;
          return;
        }
        if (
          fCondition === -1 &&
          (h === 'kondisi' || h === 'kondisi barang' || h === 'keadaan' || h === 'condition')
        ) {
          fCondition = idx;
          return;
        }
        if (
          fNotes === -1 &&
          (h === 'keterangan' || h === 'catatan' || h === 'notes' || h === 'note')
        ) {
          fNotes = idx;
        }
      });

      if (fName !== -1) {
        headerRowIdx = r;
        colCode = fCode;
        colName = fName;
        colQuantity = fQuantity;
        colCondition = fCondition;
        colNotes = fNotes;
        break;
      }
    }

    if (headerRowIdx === -1 || colName === -1) {
      continue;
    }

    const parsedRows: LibraryAssetImportRow[] = [];
    for (let r = headerRowIdx + 1; r < matrix.length; r++) {
      const row = matrix[r] || [];
      const assetName = getFormattedOrRawCellString(sheet, r, colName, row[colName])
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120);

      if (!assetName || isSummaryOrExampleRow(assetName)) continue;

      const rawCode =
        colCode !== -1
          ? getFormattedOrRawCellString(sheet, r, colCode, row[colCode])
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 40)
          : '';
      const assetCode =
        rawCode || `AST-${String(parsedRows.length + 1).padStart(3, '0')}`;

      const rawQuantity =
        colQuantity !== -1
          ? getFormattedOrRawCellString(sheet, r, colQuantity, row[colQuantity])
          : '';
      const rawCondition =
        colCondition !== -1
          ? getFormattedOrRawCellString(sheet, r, colCondition, row[colCondition])
          : '';
      const rawNotes =
        colNotes !== -1
          ? getFormattedOrRawCellString(sheet, r, colNotes, row[colNotes])
              .replace(/\s+/g, ' ')
              .trim()
              .slice(0, 250)
          : '';

      parsedRows.push({
        assetCode,
        assetName,
        quantity: parsePositiveInt(rawQuantity, 1, 1, 10000),
        condition: normalizeConditionInput(rawCondition),
        notes: rawNotes,
      });
    }

    if (parsedRows.length > 0) {
      return { rows: parsedRows, sheetName };
    }
  }

  throw new Error(
    'Kolom "Nama Barang" tidak ditemukan atau tidak ada baris data aset yang valid pada file Excel/CSV. Gunakan tombol "Template Excel" agar format kolom sesuai.'
  );
}
