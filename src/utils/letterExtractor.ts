import { unzipSync, strFromU8 } from 'fflate';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import * as XLSX from 'xlsx';
import { getLocalDateISO, type LetterType, type SchoolLetter } from '../types';

const ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'] as const;

const INDONESIAN_MONTHS: Record<string, string> = {
  januari: '01',
  jan: '01',
  februari: '02',
  pebruari: '02',
  feb: '02',
  peb: '02',
  maret: '03',
  mar: '03',
  april: '04',
  apr: '04',
  mei: '05',
  juni: '06',
  jun: '06',
  juli: '07',
  jul: '07',
  agustus: '08',
  agu: '08',
  agt: '08',
  ags: '08',
  september: '09',
  sep: '09',
  sept: '09',
  oktober: '10',
  okt: '10',
  oct: '10',
  november: '11',
  nopember: '11',
  nov: '11',
  nop: '11',
  desember: '12',
  des: '12',
  dec: '12',
};

export type LetterNumberSource = 'content' | 'filename' | 'archive' | 'auto' | 'manual';

export interface ExtractedLetterMetadata {
  matchedArchive: SchoolLetter | null;
  letterType: LetterType;
  agendaNumber: string;
  letterNumber: string;
  letterNumberSource: LetterNumberSource;
  letterDate: string;
  archiveDate: string;
  senderOrRecipient: string;
  subject: string;
  description: string;
  extractedTextPreview?: string;
}

export function normalizeNameKey(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\.[a-z0-9]{1,8}$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function toLocalIsoFromMs(ms: number | undefined, fallbackIso: string): string {
  if (!ms || !Number.isFinite(ms)) return fallbackIso;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return fallbackIso;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const iso = `${y}-${m}-${day}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : fallbackIso;
}

export function buildNextAgendaNumber(
  letters: SchoolLetter[],
  letterType: LetterType,
  isoDate: string
): string {
  const year = /^\d{4}/.test(isoDate) ? isoDate.slice(0, 4) : String(new Date().getFullYear());
  const prefix =
    letterType === 'Surat Masuk' ? 'SM' : letterType === 'Surat Keluar' ? 'SK' : 'SL';
  const sameBucket = letters.filter(
    (l) => l.letterType === letterType && (l.archiveDate || l.letterDate || '').startsWith(year)
  );
  const seqPattern = new RegExp(`^${prefix}-(\\d+)\\/${year}$`, 'i');
  let maxSeq = sameBucket.length;
  for (const item of sameBucket) {
    const m = String(item.agendaNumber || '').trim().match(seqPattern);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  const nextSeq = maxSeq + 1;
  return `${prefix}-${String(nextSeq).padStart(3, '0')}/${year}`.slice(0, 40);
}

export function buildAutoLetterNumber(
  letters: SchoolLetter[],
  letterType: LetterType,
  isoDate: string
): string {
  const year = /^\d{4}/.test(isoDate) ? isoDate.slice(0, 4) : String(new Date().getFullYear());
  const monthIdx = /^\d{4}-\d{2}/.test(isoDate)
    ? Math.max(0, Math.min(11, Number(isoDate.slice(5, 7)) - 1))
    : new Date().getMonth();
  const romanMonth = ROMAN_MONTHS[monthIdx] || 'I';
  const sameYearLetters = letters.filter((l) => (l.letterDate || '').startsWith(year));
  const code = letterType === 'Surat Keluar' ? '421.2' : letterType === 'Surat Masuk' ? '421.1' : '421';
  const autoPattern = /^421(?:\.\d+)?\/(\d+)\/SD\/[IVX]+\/\d{4}$/i;
  let maxSeq = sameYearLetters.length;
  for (const item of sameYearLetters) {
    const m = String(item.letterNumber || '').trim().match(autoPattern);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  const nextSeq = maxSeq + 1;
  return `${code}/${String(nextSeq).padStart(3, '0')}/SD/${romanMonth}/${year}`.slice(0, 80);
}

export function defaultPartyForType(letterType: LetterType, schoolName: string): string {
  if (letterType === 'Surat Masuk') return 'Pengirim / Instansi Terlampir';
  if (letterType === 'Surat Keluar') return 'Penerima / Tujuan Terlampir';
  return (schoolName || 'Arsip Internal Sekolah').slice(0, 150);
}

function cleanLetterNumberCandidate(raw: string): string {
  let cleaned = String(raw || '')
    // Cut off trailing right-column fields on the same line
    .replace(
      /\s+(?:Sifat|Lampiran|Lamp\.?|Hal|Perihal|Tanggal|Tgl|Kepada|Yth\.?)\b.*$/i,
      ''
    )
    // Cut off trailing city & Indonesian date on the same line (e.g., "Manado, 02 Desember 2026")
    .replace(
      /\s+[A-Z][a-zA-Z.\s]{2,25},\s*\d{1,2}\s+(?:Januari|Februari|Pebruari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Nopember|Desember|Jan|Feb|Peb|Mar|Apr|Jun|Jul|Agu|Agt|Sep|Okt|Nov|Nop|Des)\s+\d{4}.*$/i,
      ''
    )
    // Cut off wide column gaps (3+ spaces) if there are unrelated words after it
    .split(/\s{3,}/)[0]
    .trim();

  // Normalize spaces around slashes: "421.2 / 015 / SD / 2026" -> "421.2/015/SD/2026"
  cleaned = cleaned
    .replace(/\s*\/\s*/g, '/')
    .replace(/^[:：;=\-.\s]+/, '')
    .replace(/[,;.\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned.slice(0, 80);
}

function isLikelyDateOnly(value: string): boolean {
  const s = value.trim();
  if (/^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(s)) return true;
  if (/^\d{4}[/-]\d{1,2}[/-]\d{1,2}$/.test(s)) return true;
  return false;
}

function isValidExtractedLetterNumber(value: string): boolean {
  if (!value || value.length < 3 || value.length > 80) return false;
  if (!/\d/.test(value)) return false;
  if (isLikelyDateOnly(value)) return false;
  if (/^(https?:|www\.|telp|fax|email)/i.test(value)) return false;
  if (/^(penting|segera|rahasia|biasa|terbatas|lampiran|-|—)$/i.test(value)) return false;
  // Must look like an identifier (contains slash, dot, dash, or >= 3 digits/chars)
  return /[/.\\-]/.test(value) || /[0-9]{2,}/.test(value);
}

function extractLetterNumberFromText(text: string): string {
  if (!text) return '';
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  // Pass 1: Explicit "Nomor Surat" / "Nomor" / "No." label
  const explicitLabelRe =
    /^(?:[|•\-\s]*)?(?:Nomor\s*Surat|No\.?\s*Surat|Nomor|No\.?|N0\.?)\s*[:：;=-]\s*(.*)$/i;
  const embeddedLabelRe =
    /(?:^|\s)(?:Nomor\s*Surat|No\.?\s*Surat|Nomor|No\.?|N0\.?)\s*[:：;=]\s*(.+)$/i;
  const excludedContextRe =
    /\b(?:agenda|hp|handphone|telepon|telp|wa|whatsapp|fax|rekening|rek\.?|induk|nip|nik|nis|nisn|npsn|nss|nuptk|kk|ktp|urut|peserta|registrasi|reg\.?|halaman|hal\.?\s*\d|skhu|ijazah|npwp)\b/i;

  for (let i = 0; i < Math.min(lines.length, 60); i++) {
    const line = lines[i];
    if (excludedContextRe.test(line.slice(0, 32))) continue;

    let rawCandidate = '';
    const mDirect = explicitLabelRe.exec(line);
    if (mDirect) {
      rawCandidate = mDirect[1];
    } else {
      const mEmbedded = embeddedLabelRe.exec(line);
      if (mEmbedded) {
        const prefix = line.slice(0, mEmbedded.index + 15);
        if (!excludedContextRe.test(prefix)) {
          rawCandidate = mEmbedded[1];
        }
      }
    }

    if (rawCandidate !== '' || mDirect) {
      let cleaned = cleanLetterNumberCandidate(rawCandidate);
      if (!isValidExtractedLetterNumber(cleaned) && i + 1 < lines.length) {
        // Sometimes value is on the very next line (e.g. "Nomor :" followed by newline)
        const nextLineCandidate = cleanLetterNumberCandidate(lines[i + 1]);
        if (isValidExtractedLetterNumber(nextLineCandidate)) {
          cleaned = nextLineCandidate;
        }
      }
      if (isValidExtractedLetterNumber(cleaned)) {
        return cleaned;
      }
    }
  }

  // Pass 2: "Nomor <kode>" without colon (e.g., "Nomor 421.2/015/SD/2026" right under "SURAT TUGAS")
  const noColonRe =
    /\b(?:Nomor\s*Surat|No\.?\s*Surat|Nomor|No\.?)\s+((?:[A-Za-z]{1,6}\/)?\d{1,5}(?:\.\d{1,4})?(?:\/[A-Za-z0-9._-]{1,25}){1,6})\b/i;
  for (let i = 0; i < Math.min(lines.length, 40); i++) {
    const line = lines[i];
    if (excludedContextRe.test(line.slice(0, 32))) continue;
    const m = noColonRe.exec(line);
    if (m) {
      const cleaned = cleanLetterNumberCandidate(m[1]);
      if (isValidExtractedLetterNumber(cleaned)) return cleaned;
    }
  }

  // Pass 3: Unlabeled Indonesian official slash-delimited letter code in the top 35 lines
  const slashCodeRe =
    /\b((?:[A-Z]{1,5}\s*\/\s*)?\d{1,4}(?:\.\d{1,3}){0,3}\s*\/\s*[A-Za-z0-9._-]{1,20}(?:\s*\/\s*[A-Za-z0-9._-]{1,20}){1,5})\b/g;
  for (let i = 0; i < Math.min(lines.length, 35); i++) {
    const line = lines[i];
    if (/(?:jalan|jl\.|telp|email|http|www\.|npsn|nss|kode\s*pos)/i.test(line)) continue;
    let match: RegExpExecArray | null;
    while ((match = slashCodeRe.exec(line)) !== null) {
      const cleaned = cleanLetterNumberCandidate(match[1]);
      // Require at least 2 slashes (3 segments) to avoid matching fractions/dates
      const segments = cleaned.split('/').filter(Boolean);
      if (segments.length >= 3 && isValidExtractedLetterNumber(cleaned)) {
        return cleaned;
      }
    }
  }

  return '';
}

function extractLetterNumberFromFilename(fileName: string): string {
  const stem = fileName.replace(/\.[a-z0-9]{1,8}$/i, '').trim();
  if (!stem) return '';

  // Remove common date patterns first so dates aren't misread as letter numbers
  const withoutDates = stem
    .replace(/\b\d{4}[-_.]\d{2}[-_.]\d{2}\b/g, ' ')
    .replace(/\b\d{2}[-_.]\d{2}[-_.]\d{4}\b/g, ' ');

  // 1. Explicit "No_" / "Nomor_" token in filename
  const explicitFileMatch =
    /(?:^|[_\s-])(?:nomor|no)\.?[_\s-]*([a-z0-9]+(?:[./_-][a-z0-9]+){1,5})/i.exec(withoutDates);
  if (explicitFileMatch) {
    const rawSeg = explicitFileMatch[1];
    // Convert separators '-' or '_' to '/' when it has >= 3 segments like 421.2-015-SD-2026
    const parts = rawSeg.split(/[-_/]+/).filter(Boolean);
    if (parts.length >= 2 && /\d/.test(rawSeg) && !/^(agenda|sm|sk|sl)$/i.test(parts[0])) {
      const candidate = parts.length >= 3 ? parts.join('/') : rawSeg;
      if (isValidExtractedLetterNumber(candidate)) {
        return candidate.slice(0, 80);
      }
    }
  }

  // 2. Standard Indonesian classification number pattern in filename (e.g., 421.2-015-SD-XII-2026 or 800_012_SDN_2026)
  const codePattern =
    /\b((?:[A-Z]{1,4}[-_])?\d{2,4}(?:\.\d{1,3})?[-_]\d{1,4}(?:[-_][A-Za-z0-9.]{1,16}){1,4})\b/i.exec(
      withoutDates
    );
  if (codePattern) {
    const parts = codePattern[1].split(/[-_]+/).filter(Boolean);
    if (parts.length >= 3) {
      const normalized = parts.join('/');
      if (isValidExtractedLetterNumber(normalized)) {
        return normalized.slice(0, 80);
      }
    }
  }

  return '';
}

function extractIndonesianDateFromText(text: string): string {
  if (!text) return '';
  // Pattern 1: "02 Desember 2026" / "2 Jan 2026"
  const monthNames = Object.keys(INDONESIAN_MONTHS).join('|');
  const indoDateRe = new RegExp(
    `\\b(\\d{1,2})\\s+(${monthNames})\\s+(\\d{4})\\b`,
    'gi'
  );
  let m: RegExpExecArray | null;
  while ((m = indoDateRe.exec(text)) !== null) {
    const day = Number(m[1]);
    const month = INDONESIAN_MONTHS[m[2].toLowerCase()];
    const year = Number(m[3]);
    if (day >= 1 && day <= 31 && month && year >= 2000 && year <= 2099) {
      return `${year}-${month}-${String(day).padStart(2, '0')}`;
    }
  }

  // Pattern 2: ISO YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/.exec(text);
  if (isoMatch) {
    const mNum = Number(isoMatch[2]);
    const dNum = Number(isoMatch[3]);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      return `${isoMatch[1]}-${String(mNum).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`;
    }
  }

  // Pattern 3: DD/MM/YYYY or DD-MM-YYYY (common in Indonesian letters / receipts)
  const dmyRe = /\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b/g;
  let dmyMatch: RegExpExecArray | null;
  while ((dmyMatch = dmyRe.exec(text)) !== null) {
    const dNum = Number(dmyMatch[1]);
    const mNum = Number(dmyMatch[2]);
    const yNum = Number(dmyMatch[3]);
    if (dNum >= 1 && dNum <= 31 && mNum >= 1 && mNum <= 12 && yNum >= 2000 && yNum <= 2099) {
      return `${yNum}-${String(mNum).padStart(2, '0')}-${String(dNum).padStart(2, '0')}`;
    }
  }

  return '';
}

function extractSubjectFromText(text: string): string {
  if (!text) return '';
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  for (let i = 0; i < Math.min(lines.length, 55); i++) {
    const m = /(?:^|\s)(?:Perihal|Hal)\s*[:：;=-]\s*(.*)$/i.exec(lines[i]);
    if (m) {
      let rawVal = m[1]
        .replace(/\s+(?:Kepada|Yth\.?|Tanggal|Sifat|Lampiran)\b.*$/i, '')
        .replace(/\s+/g, ' ')
        .trim();
      if ((!rawVal || /^[:.-]+$/.test(rawVal)) && i + 1 < lines.length) {
        rawVal = lines[i + 1]
          .replace(/\s+(?:Kepada|Yth\.?|Tanggal)\b.*$/i, '')
          .trim();
      }
      if (rawVal && rawVal.length >= 2 && !/^[:.-]+$/.test(rawVal)) {
        return rawVal.slice(0, 200);
      }
    }
  }

  // Fallback: look for centered uppercase title like "SURAT TUGAS", "SURAT KEPUTUSAN", "SURAT UNDANGAN"
  for (let i = 0; i < Math.min(lines.length, 25); i++) {
    if (
      /^(?:SURAT\s+(?:TUGAS|KEPUTUSAN|EDARAN|KETERANGAN|UNDANGAN|PEMBERITAHUAN|REKOMENDASI|IZIN|PERINTAH|PENGANTAR)|BERITA\s+ACARA|PIAGAM)\b/i.test(
        lines[i]
      )
    ) {
      return lines[i].slice(0, 200);
    }
  }

  return '';
}

function extractPartyAndTypeFromText(
  text: string,
  schoolName: string,
  fallbackType: LetterType
): { letterType: LetterType; party: string } {
  if (!text) return { letterType: fallbackType, party: '' };
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const headerText = lines.slice(0, 12).join(' ').toLowerCase();
  const normalizedSchoolTokens = (schoolName || '')
    .toLowerCase()
    .replace(/\b(sd|sdn|negeri|sekolah|dasar)\b/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  const isSchoolHeader =
    normalizedSchoolTokens.length > 0 &&
    normalizedSchoolTokens.every((token) => headerText.includes(token));

  // Extract institution name in top Kop Surat (first 6 lines)
  const institutionLine = lines
    .slice(0, 6)
    .find(
      (l) =>
        /(?:DINAS|KEMENTERIAN|PEMERINTAH|UPTD|SD\s*NEGERI|SDN|SMP|SMA|PUSKESMAS|KECAMATAN|KELURAHAN|BPMP|BGP|KWARTIR|PGRI|YAYASAN|KOMITE)/i.test(
          l
        ) && !/^(?:PEMERINTAH\s+(?:KABUPATEN|KOTA|PROVINSI))/i.test(l)
    ) ||
    lines
      .slice(0, 4)
      .find((l) => /(?:PEMERINTAH|DINAS|KEMENTERIAN|UPTD)/i.test(l)) ||
    '';

  // Extract explicit Tujuan / Kepada / Yth recipient
  let recipient = '';
  for (let i = 0; i < Math.min(lines.length, 45); i++) {
    const m = /(?:^|\s)(?:Tujuan\s*Surat|Tujuan|Kepada\s*Yth\.?|Kepada|Yth\.?)\s*[:：]?\s*(.*)$/i.exec(
      lines[i]
    );
    if (m) {
      let cand = m[1].replace(/^(?:Bapak\/Ibu|Sdr\.?\/Sdri\.?|Yth\.?)\s*/i, '').trim();
      if ((cand.length < 3 || /^(?:di|tempat|-)$/i.test(cand)) && i + 1 < lines.length) {
        const nextCand = lines[i + 1].replace(/^(?:Bapak\/Ibu|Sdr\.?\/Sdri\.?|Yth\.?)\s*/i, '').trim();
        if (nextCand && !/^(?:di|tempat|-|dengan\s+hormat)$/i.test(nextCand)) {
          cand = nextCand;
        }
      }
      if (cand && cand.length >= 2 && !/^(?:di|tempat|-)$/i.test(cand)) {
        recipient = cand.slice(0, 150);
        break;
      }
    }
  }

  // Extract explicit Pengirim / Dari label if present
  let explicitSender = '';
  for (let i = 0; i < Math.min(lines.length, 30); i++) {
    const m = /^(?:Pengirim|Asal\s*Surat|Dari)\s*[:：]\s*(.+)$/i.exec(lines[i]);
    if (m && m[1].trim().length >= 2) {
      explicitSender = m[1].trim().slice(0, 150);
      break;
    }
  }

  if (isSchoolHeader) {
    return {
      letterType: 'Surat Keluar',
      party: recipient || defaultPartyForType('Surat Keluar', schoolName),
    };
  }

  if (explicitSender) {
    return {
      letterType: 'Surat Masuk',
      party: explicitSender,
    };
  }

  if (institutionLine) {
    return {
      letterType: fallbackType === 'Surat Keluar' && recipient ? 'Surat Keluar' : 'Surat Masuk',
      party:
        fallbackType === 'Surat Keluar' && recipient
          ? recipient
          : institutionLine.slice(0, 150),
    };
  }

  if (recipient) {
    return {
      letterType: fallbackType,
      party: recipient,
    };
  }

  return {
    letterType: fallbackType,
    party: '',
  };
}

async function extractTextFromPdfFile(file: File): Promise<{ text: string; needsOcr: boolean }> {
  try {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    const buffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
    const pdf = await loadingTask.promise;
    const maxPages = Math.min(pdf.numPages, 3);
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const items = content.items as Array<{
        str?: string;
        transform?: number[];
      }>;

      // Group text items by rounded Y position to preserve letter lines
      const rows = new Map<number, Array<{ x: number; str: string }>>();
      for (const item of items) {
        const s = typeof item.str === 'string' ? item.str : '';
        if (!s.trim()) continue;
        const x = Array.isArray(item.transform) ? Number(item.transform[4] || 0) : 0;
        const rawY = Array.isArray(item.transform) ? Number(item.transform[5] || 0) : 0;
        // Bucket Y within ~4 units
        const yBucket = Math.round(rawY / 4) * 4;
        const list = rows.get(yBucket) || [];
        list.push({ x, str: s });
        rows.set(yBucket, list);
      }

      const sortedY = Array.from(rows.keys()).sort((a, b) => b - a);
      const lines = sortedY.map((y) => {
        const parts = (rows.get(y) || []).sort((a, b) => a.x - b.x);
        return parts.map((p) => p.str).join(' ').replace(/\s+/g, ' ').trim();
      });

      pageTexts.push(lines.filter(Boolean).join('\n'));
    }

    const combined = pageTexts.join('\n').trim();
    if (combined.length >= 25) {
      return { text: combined, needsOcr: false };
    }

    // Scanned PDF (image-only): render page 1 to canvas for OCR
    if (pdf.numPages >= 1) {
      const firstPage = await pdf.getPage(1);
      const viewport = firstPage.getViewport({ scale: 1.8 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(2200, Math.max(400, Math.round(viewport.width)));
      canvas.height = Math.min(3000, Math.max(400, Math.round(viewport.height)));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await firstPage.render({ canvas, canvasContext: ctx, viewport }).promise;
        const ocrText = await runOcrWithTimeout(canvas);
        return { text: ocrText, needsOcr: true };
      }
    }

    return { text: combined, needsOcr: true };
  } catch {
    return { text: '', needsOcr: false };
  }
}

async function runOcrWithTimeout(
  source: File | HTMLCanvasElement,
  timeoutMs = 15000
): Promise<string> {
  try {
    const { createWorker } = await import('tesseract.js');
    const ocrPromise = (async () => {
      const worker = await createWorker('eng');
      try {
        const result = await worker.recognize(source);
        return (result?.data?.text || '').trim();
      } finally {
        await worker.terminate();
      }
    })();

    const timeoutPromise = new Promise<string>((resolve) => {
      setTimeout(() => resolve(''), timeoutMs);
    });

    return await Promise.race([ocrPromise, timeoutPromise]);
  } catch {
    return '';
  }
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractTextFromWordXml(xml: string): string {
  const withStructure = xml
    .replace(/<w:tab\b[^>]*\/?>/gi, ' ')
    .replace(/<w:br\b[^>]*\/?>/gi, '\n')
    .replace(/<\/w:tc>/gi, ' ')
    .replace(/<\/w:p>/gi, '\n')
    .replace(/<\/w:tr>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return decodeXmlEntities(withStructure)
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

async function extractTextFromDocxFile(file: File): Promise<string> {
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const entries = unzipSync(bytes);
    const xmlNames = Object.keys(entries)
      .filter((k) => /^word\/(header\d*|document)\.xml$/i.test(k))
      .sort((a, b) => (a.includes('header') ? -1 : 1) - (b.includes('header') ? -1 : 1));
    const parts: string[] = [];
    for (const name of xmlNames) {
      const xml = strFromU8(entries[name]);
      const extracted = extractTextFromWordXml(xml);
      if (extracted) parts.push(extracted);
    }
    return parts.join('\n').trim();
  } catch {
    return '';
  }
}

async function extractTextFromSpreadsheet(file: File): Promise<string> {
  try {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = wb.SheetNames[0];
    if (!firstSheetName) return '';
    const sheet = wb.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Array<string | number | boolean | null>>(sheet, {
      header: 1,
      defval: '',
    });
    return rows
      .slice(0, 60)
      .map((row) =>
        row
          .map((cell) => String(cell ?? '').trim())
          .filter(Boolean)
          .join(' ')
      )
      .filter(Boolean)
      .join('\n');
  } catch {
    return '';
  }
}

async function extractTextFromLegacyDoc(file: File): Promise<string> {
  try {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    // Extract readable ASCII runs (length >= 4)
    const chunks: string[] = [];
    let current = '';
    for (let i = 0; i < Math.min(bytes.length, 350000); i++) {
      const b = bytes[i];
      if ((b >= 32 && b <= 126) || b === 10 || b === 13 || b === 9) {
        current += String.fromCharCode(b);
      } else {
        if (current.trim().length >= 4) chunks.push(current.trim());
        current = '';
      }
    }
    if (current.trim().length >= 4) chunks.push(current.trim());
    return chunks.join('\n');
  } catch {
    return '';
  }
}

export async function extractTextFromLetterFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();

  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    const res = await extractTextFromPdfFile(file);
    return res.text;
  }

  if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    name.endsWith('.docx')
  ) {
    return extractTextFromDocxFile(file);
  }

  if (
    name.endsWith('.xlsx') ||
    name.endsWith('.xls') ||
    mime.includes('spreadsheet') ||
    mime.includes('ms-excel')
  ) {
    return extractTextFromSpreadsheet(file);
  }

  if (name.endsWith('.doc') || mime === 'application/msword') {
    return extractTextFromLegacyDoc(file);
  }

  if (
    mime.startsWith('text/') ||
    name.endsWith('.txt') ||
    name.endsWith('.csv') ||
    name.endsWith('.html') ||
    name.endsWith('.htm') ||
    name.endsWith('.md')
  ) {
    try {
      const raw = await file.text();
      return raw.replace(/<[^>]+>/g, ' ').trim();
    } catch {
      return '';
    }
  }

  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(name)) {
    return runOcrWithTimeout(file);
  }

  return '';
}

export function extractLetterMetadataFromFilenameOnly(params: {
  fileName: string;
  fileSizeBytes?: number;
  lastModifiedMs?: number;
  existingLetters: SchoolLetter[];
  fallbackType: LetterType;
  schoolName: string;
}): ExtractedLetterMetadata {
  const {
    fileName,
    fileSizeBytes,
    lastModifiedMs,
    existingLetters,
    fallbackType,
    schoolName,
  } = params;

  const today = getLocalDateISO();
  const normTarget = normalizeNameKey(fileName);
  const matchedArchive =
    existingLetters.find(
      (l) =>
        (l.fileName && l.fileName.trim().toLowerCase() === fileName.trim().toLowerCase()) ||
        (normTarget && l.fileName && normalizeNameKey(l.fileName) === normTarget) ||
        (normTarget && normalizeNameKey(l.subject) === normTarget)
    ) || null;

  if (matchedArchive) {
    return {
      matchedArchive,
      letterType: matchedArchive.letterType,
      agendaNumber: matchedArchive.agendaNumber,
      letterNumber: matchedArchive.letterNumber,
      letterNumberSource: 'archive',
      letterDate: matchedArchive.letterDate || today,
      archiveDate: matchedArchive.archiveDate || today,
      senderOrRecipient: matchedArchive.senderOrRecipient,
      subject: matchedArchive.subject,
      description: matchedArchive.description,
    };
  }

  const lower = fileName.toLowerCase();
  let detectedType: LetterType = fallbackType;
  if (/surat[\s_-]*keluar|\bsk[-_\s/]?\d{2,4}/i.test(lower)) {
    detectedType = 'Surat Keluar';
  } else if (/surat[\s_-]*masuk|\bsm[-_\s/]?\d{2,4}/i.test(lower)) {
    detectedType = 'Surat Masuk';
  } else if (/surat[\s_-]*lain|\bsl[-_\s/]?\d{2,4}/i.test(lower)) {
    detectedType = 'Surat Lainnya';
  }

  let detectedDate = toLocalIsoFromMs(lastModifiedMs, today);
  const isoMatch = /(\d{4})[-_](\d{2})[-_](\d{2})/.exec(fileName);
  const dmyMatch = /(\d{2})[-_](\d{2})[-_](\d{4})/.exec(fileName);
  if (isoMatch) {
    const candidate = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    const mNum = Number(isoMatch[2]);
    const dNum = Number(isoMatch[3]);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      detectedDate = candidate;
    }
  } else if (dmyMatch) {
    const candidate = `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
    const mNum = Number(dmyMatch[2]);
    const dNum = Number(dmyMatch[1]);
    if (mNum >= 1 && mNum <= 12 && dNum >= 1 && dNum <= 31) {
      detectedDate = candidate;
    }
  }

  const agendaMatch = /\b(SM|SK|SL)[-_ ]?(\d{1,4})[-_/]?(\d{4})?/i.exec(fileName);
  const agendaNumber = agendaMatch
    ? `${agendaMatch[1].toUpperCase()}-${agendaMatch[2].padStart(3, '0')}/${agendaMatch[3] || detectedDate.slice(0, 4)}`.slice(
        0,
        40
      )
    : buildNextAgendaNumber(existingLetters, detectedType, today);

  const fromFile = extractLetterNumberFromFilename(fileName);
  const letterNumber = fromFile || buildAutoLetterNumber(existingLetters, detectedType, detectedDate);
  const letterNumberSource: LetterNumberSource = fromFile ? 'filename' : 'auto';

  const cleanStem = fileName
    .replace(/\.[a-z0-9]{1,8}$/i, '')
    .replace(/^(Surat_(Masuk|Keluar|Lainnya)|Surat\s+(Masuk|Keluar|Lainnya))[-_\s]*/i, '')
    .replace(/^(SM|SK|SL)[-_ ]?\d{1,4}[-_/]?\d{0,4}[-_\s]*/i, '')
    .replace(/\b\d{4}[-_]\d{2}[-_]\d{2}\b/g, '')
    .replace(/\b\d{2}[-_]\d{2}[-_]\d{4}\b/g, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const subject = (cleanStem || 'Arsip Surat').slice(0, 200);
  const sizeKb = fileSizeBytes && fileSizeBytes > 0 ? Math.max(1, Math.round(fileSizeBytes / 1024)) : 0;
  const description = `Diarsipkan di aplikasi dari lampiran "${fileName}"${sizeKb ? ` (${sizeKb} KB)` : ''}.`.slice(
    0,
    2000
  );

  return {
    matchedArchive: null,
    letterType: detectedType,
    agendaNumber,
    letterNumber,
    letterNumberSource,
    letterDate: detectedDate,
    archiveDate: today,
    senderOrRecipient: defaultPartyForType(detectedType, schoolName),
    subject,
    description,
  };
}

export async function extractLetterMetadataAsync(params: {
  file: File;
  existingLetters: SchoolLetter[];
  fallbackType: LetterType;
  schoolName: string;
}): Promise<ExtractedLetterMetadata> {
  const { file, existingLetters, fallbackType, schoolName } = params;
  const base = extractLetterMetadataFromFilenameOnly({
    fileName: file.name,
    fileSizeBytes: file.size,
    lastModifiedMs: file.lastModified,
    existingLetters,
    fallbackType,
    schoolName,
  });

  if (base.matchedArchive) {
    return base;
  }

  const text = await extractTextFromLetterFile(file);
  if (!text) {
    return base;
  }

  const numberFromContent = extractLetterNumberFromText(text);
  const dateFromContent = extractIndonesianDateFromText(text);
  const subjectFromContent = extractSubjectFromText(text);
  const partyAndType = extractPartyAndTypeFromText(text, schoolName, base.letterType);

  const finalType = partyAndType.letterType;
  const finalDate = dateFromContent || base.letterDate;
  const finalAgenda =
    finalType !== base.letterType && !/\b(SM|SK|SL)[-_ ]?\d{1,4}/i.test(file.name)
      ? buildNextAgendaNumber(existingLetters, finalType, base.archiveDate)
      : base.agendaNumber;

  let finalLetterNumber = base.letterNumber;
  let finalSource = base.letterNumberSource;
  if (numberFromContent) {
    finalLetterNumber = numberFromContent;
    finalSource = 'content';
  } else if (finalSource === 'auto' && finalType !== base.letterType) {
    finalLetterNumber = buildAutoLetterNumber(existingLetters, finalType, finalDate);
  }

  return {
    matchedArchive: null,
    letterType: finalType,
    agendaNumber: finalAgenda,
    letterNumber: finalLetterNumber,
    letterNumberSource: finalSource,
    letterDate: finalDate,
    archiveDate: base.archiveDate,
    senderOrRecipient: partyAndType.party || defaultPartyForType(finalType, schoolName),
    subject: subjectFromContent || base.subject,
    description: base.description,
    extractedTextPreview: text.slice(0, 300),
  };
}
