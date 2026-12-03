import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ModulRequestBody {
  namaPenyusun?: string;
  nipPenyusun?: string;
  namaSekolah?: string;
  namaKepalaSekolah?: string;
  nipKepalaSekolah?: string;
  tahunPenyusunan?: string;
  semester?: string;
  faseKelas?: string;
  mataPelajaran?: string;
  bab?: string;
  topikMateri?: string;
  alokasiWaktu?: string;
  modelPembelajaran?: string;
  profilPancasila?: string[];
  tujuanPembelajaran?: string;
  catatanTambahan?: string;
  stream?: boolean;
}

function formatGeminiErrorMessage(err: unknown): { message: string; statusCode: number } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      message: 'Kunci API Gemini tidak valid atau belum memiliki izin. Periksa pengaturan Secrets aplikasi.',
      statusCode: 403,
    };
  }
  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      message: 'Kuota layanan penyusunan modul sedang penuh sementara. Silakan coba kembali beberapa saat lagi.',
      statusCode: 429,
    };
  }
  if (lower.includes('503') || lower.includes('unavailable') || lower.includes('overloaded') || lower.includes('high demand')) {
    return {
      message: 'Server AI sedang mengalami permintaan tinggi. Silakan coba klik "Buat Modul Ajar Sekarang" kembali.',
      statusCode: 503,
    };
  }
  if (lower.includes('404') || lower.includes('not_found')) {
    return {
      message: 'Model AI yang diminta tidak tersedia saat ini. Silakan coba kembali.',
      statusCode: 404,
    };
  }
  return {
    message: 'Terjadi kendala saat menyusun Modul Ajar. Silakan periksa koneksi dan coba kembali.',
    statusCode: 502,
  };
}

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const PRIMARY_QUOTA_COOLDOWN_MS = 15 * 60 * 1000;
let primaryCooldownUntilMs = 0;

function isQuotaLimitError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  return (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota')
  );
}

function isTransientUpstreamError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('429') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('high demand') ||
    lower.includes('resource_exhausted') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('fetch failed')
  );
}

function getFaseGuidance(faseKelas: string): string {
  if (faseKelas.includes('Fase A')) {
    return 'Fase A (Kelas 1-2 SD, usia 6-8 tahun): Gunakan bahasa sederhana, konkret, visual, kegiatan bermain sambil belajar/bercerita/peraga nyata, serta soal & LKPD dengan instruksi singkat ramah anak.';
  }
  if (faseKelas.includes('Fase B')) {
    return 'Fase B (Kelas 3-4 SD, usia 8-10 tahun): Gunakan pendekatan kontekstual, pengamatan langsung/percobaan sederhana, diskusi kelompok kecil terpandu, soal cerita kontekstual, dan LKPD bertahap.';
  }
  return 'Fase C (Kelas 5-6 SD, usia 10-12 tahun): Gunakan pemecahan masalah bertingkat, investigasi/analisis konsep, presentasi kelompok, soal penalaran (HOTS ringan), dan LKPD berbasis proyek/studi kasus.';
}

function buildModulPrompt(body: ModulRequestBody): { systemInstruction: string; userPrompt: string } {
  const safeStr = (val?: string, fallback = '-') =>
    typeof val === 'string' && val.trim() ? val.trim() : fallback;
  const profilList =
    Array.isArray(body.profilPancasila) && body.profilPancasila.length > 0
      ? body.profilPancasila.join(', ')
      : 'Bernalar Kritis, Bergotong Royong';
  const faseKelas = safeStr(body.faseKelas, 'Fase B - Kelas 4');
  const faseGuidance = getFaseGuidance(faseKelas);

  const systemInstruction = `Anda adalah Pakar Kurikulum Merdeka Sekolah Dasar (Kemendikbudristek RI) dan Guru Penggerak SD berpengalaman.
Tugas Anda adalah menyusun **Modul Ajar Kurikulum Merdeka Jenjang SD** yang mendalam, operasional, mudah langsung dipraktikkan guru di kelas, sesuai perkembangan siswa SD, dan rapi saat dicetak.

ATURAN FORMAT & ISI KETAT:
1. Mulai dokumen LANGSUNG dari heading \`## I. INFORMASI UMUM\` (jangan tulis judul H1 \`# MODUL AJAR KURIKULUM MERDEKA\` karena kop dokumen sudah ditampilkan oleh aplikasi).
2. Gunakan Markdown standar yang bersih: \`##\`, \`###\`, daftar bernomor/poin, blockquote (\`>\`), dan tabel Markdown GFM yang valid (\`| Header 1 | Header 2 |\` diikuti \`| --- | --- |\`).
3. Setiap baris tabel harus memiliki jumlah kolom yang persis sama dengan header, tanpa tag HTML mentah seperti \`<br>\` atau \`<ul>\` di dalam sel tabel (gunakan teks ringkas dipisahkan titik koma atau nomor 1), 2), 3)).
4. JANGAN membungkus seluruh dokumen dalam blok kode \`\`\`markdown.
5. JANGAN mencantumkan Nama Kepala Sekolah maupun NIP Kepala Sekolah di dalam kotak/tabel Identitas Modul maupun di isi modul.
6. Akhiri dokumen tepat setelah bagian **Daftar Pustaka**. JANGAN membuat bagian Lembar Pengesahan atau tabel tanda tangan di akhir Markdown karena aplikasi menampilkannya otomatis dengan data resmi.`;

  const userPrompt = `Susunlah Modul Ajar Kurikulum Merdeka Sekolah Dasar yang lengkap, sistematis, dan siap cetak berdasarkan parameter berikut:

- **Nama Penyusun**: ${safeStr(body.namaPenyusun)}
- **NIP Penyusun**: ${safeStr(body.nipPenyusun, '-')}
- **Institusi / Nama Sekolah (SD)**: ${safeStr(body.namaSekolah)}
- **Tahun Penyusunan**: ${safeStr(body.tahunPenyusunan, '2026/2027')}
- **Semester**: ${safeStr(body.semester, 'Ganjil')}
- **Jenjang**: Sekolah Dasar (SD)
- **Fase & Kelas**: ${faseKelas}
- **Karakteristik Fase**: ${faseGuidance}
- **Mata Pelajaran**: ${safeStr(body.mataPelajaran)}
- **Bab**: ${safeStr(body.bab, 'Sesuaikan dengan materi')}
- **Topik / Materi Pokok**: ${safeStr(body.topikMateri)}
- **Alokasi Waktu**: ${safeStr(body.alokasiWaktu, '2 x 35 Menit (1 Pertemuan)')}
- **Model Pembelajaran**: ${safeStr(body.modelPembelajaran, 'Problem-Based Learning (PBL)')}
- **Dimensi Profil Pelajar Pancasila**: ${profilList}
- **Tujuan / Capaian Pembelajaran (masukan guru)**: ${safeStr(body.tujuanPembelajaran, 'Rumuskan tujuan pembelajaran yang terukur (menggunakan KKO yang tepat) sesuai Fase/Kelas dan topik materi.')}
- **Catatan Tambahan / Kondisi Kelas**: ${safeStr(body.catatanTambahan, 'Pembelajaran tatap muka reguler di ruang kelas SD.')}

Pastikan seluruh bagian berikut ditulis lengkap, spesifik terhadap topik "${safeStr(body.topikMateri)}", dan operasional:

## I. INFORMASI UMUM
### A. Identitas Modul
Buat tabel Markdown 2 kolom (\`| Komponen | Keterangan |\`) berisi tepat baris-baris berikut: Nama Penyusun, NIP Penyusun, Institusi, Tahun Penyusunan, Semester, Jenjang (SD), Fase / Kelas, Mata Pelajaran, Bab, Topik / Materi Pokok, dan Alokasi Waktu. (DILARANG memasukkan Nama/NIP Kepala Sekolah di sini.)
### B. Kompetensi Awal
Tuliskan 2-3 kompetensi prasyarat spesifik yang sudah dimiliki siswa sebelum mempelajari materi ini.
### C. Profil Pelajar Pancasila
Jabarkan secara konkret perilaku/sikap yang dikembangkan untuk setiap dimensi terpilih (${profilList}) selama aktivitas pembelajaran berlangsung.
### D. Sarana dan Prasarana
Rinci alat, bahan, media ajar, LKPD, dan sumber belajar yang relevan (serta akomodasi catatan guru jika ada).
### E. Target Peserta Didik
Jelaskan penyesuaian layanan untuk peserta didik reguler, peserta didik dengan kesulitan belajar (perlu bimbingan), dan peserta didik dengan pencapaian tinggi (pengayaan).
### F. Model Pembelajaran
Jelaskan secara singkat bagaimana sintaks **${safeStr(body.modelPembelajaran)}** diterapkan pada topik ini.

## II. KOMPONEN INTI
### A. Tujuan Pembelajaran
Rumuskan 2-4 Tujuan Pembelajaran yang spesifik, terukur (KKO sesuai tingkat kognitif ${faseKelas}), serta indikator ketercapaiannya.
### B. Pemahaman Bermakna
Tuliskan manfaat kontekstual materi dalam kehidupan sehari-hari siswa SD.
### C. Pertanyaan Pemantik
Buat 3 pertanyaan terbuka yang menggugah rasa ingin tahu siswa SD.
### D. Kegiatan Pembelajaran
Rincikan menjadi 3 tahap dengan estimasi durasi menit yang jumlahnya tepat sesuai **${safeStr(body.alokasiWaktu)}**:
1. **Kegiatan Pendahuluan** (salam, doa bersama, cek kehadiran & kesiapan siswa, ice breaking singkat, apersepsi, pertanyaan pemantik, penyampaian tujuan pembelajaran).
2. **Kegiatan Inti** (uraikan langkah demi langkah mengikuti **sintaks resmi ${safeStr(body.modelPembelajaran)}** secara jelas, interaktif, dan menyenangkan; sertakan aktivitas guru, aktivitas siswa, serta diferensiasi proses/produk).
3. **Kegiatan Penutup** (penyimpulan bersama, refleksi singkat siswa, umpan balik & apresiasi guru, tindak lanjut/pesan moral, doa penutup).
### E. Asesmen (Penilaian)
1. **Asesmen Diagnostik (Awal)**: 2-3 pertanyaan lisan/singkat pemetaan kesiapan awal siswa.
2. **Asesmen Formatif (Proses)**: Penilaian sikap & keterampilan selama kegiatan, disertai **Tabel Rubrik Penilaian** (kolom: Aspek Penilaian | Perlu Bimbingan (1) | Cukup (2) | Baik (3) | Sangat Baik (4)) dengan deskriptor yang spesifik terhadap topik.
3. **Asesmen Sumatif (Akhir)**: Buat **5 soal evaluasi lengkap** (3 Pilihan Ganda A-D + 2 Uraian Singkat yang ramah anak SD) lengkap dengan **Kunci Jawaban dan Pedoman Penskoran**.
### F. Pengayaan dan Remedial
Berikan rencana kegiatan konkret untuk siswa yang cepat paham (pengayaan) dan siswa yang masih membutuhkan bimbingan (remedial).
### G. Refleksi Peserta Didik dan Guru
Buat **Tabel Refleksi Peserta Didik** (menggunakan kotak centang \`[ ] Ya\` / \`[ ] Belum\`) dan daftar pertanyaan refleksi untuk guru.

## III. LAMPIRAN
### A. Lembar Kerja Peserta Didik (LKPD)
Buat LKPD siap cetak dan langsung dapat dikerjakan siswa SD, berisi: Judul LKPD, Identitas Siswa/Kelompok (Nama, Kelas, Tanggal), Tujuan Kegiatan, Alat & Bahan, Petunjuk Pengerjaan yang jelas, dan 3-4 aktivitas/pertanyaan terstruktur.
### B. Bahan Bacaan Guru dan Peserta Didik
Tulis ringkasan materi ajar yang akurat secara konsep namun bahasanya komunikatif, hangat, dan mudah dipahami anak ${faseKelas}.
### C. Glosarium
Buat daftar 5-8 istilah kunci materi dalam format tabel 2 kolom (\`| Istilah | Arti Sederhana |\`).
### D. Daftar Pustaka
Cantumkan referensi buku teks Kurikulum Merdeka (Kemendikbudristek) dan sumber belajar relevan lainnya.

(Akhiri tepat setelah Daftar Pustaka.)`;

  return { systemInstruction, userPrompt };
}

async function createApp() {
  const app = express();

  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(
    express.json({
      limit: '1mb',
      type: ['application/json', 'text/plain'],
    })
  );

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (
        err instanceof SyntaxError &&
        'status' in err &&
        (err as { status?: number }).status === 400 &&
        'body' in err
      ) {
        if (req.path.startsWith('/api/')) {
          res.status(400).json({ error: 'Format data JSON tidak valid.' });
          return;
        }
      }
      next(err);
    }
  );

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      status: 'ready',
      hasGeminiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/generate-modul', async (req, res) => {
    req.setTimeout?.(0);
    res.socket?.setTimeout?.(0);

    const body = (req.body ?? {}) as ModulRequestBody;
    const useStreaming = body.stream !== false;

    if (
      !body.namaPenyusun?.trim() ||
      !body.namaSekolah?.trim() ||
      !body.mataPelajaran?.trim() ||
      !body.topikMateri?.trim() ||
      !body.alokasiWaktu?.trim()
    ) {
      res.status(400).json({
        error: 'Lengkapi Nama Penyusun, Nama Sekolah, Mata Pelajaran, Topik Materi, dan Alokasi Waktu terlebih dahulu.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(500).json({
        error: 'Konfigurasi API Gemini di server belum tersedia. Periksa panel Settings > Secrets aplikasi.',
      });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const { systemInstruction, userPrompt } = buildModulPrompt(body);

    let clientDisconnected = false;
    res.on('close', () => {
      if (!res.writableFinished) {
        clientDisconnected = true;
      }
    });

    const executeGeneration = async (
      emitChunk?: (text: string) => void,
      emitReset?: () => void
    ): Promise<string> => {
      let accumulatedText = '';
      let lastErr: unknown = null;

      const streamWithModel = async (
        model: string,
        thinkingLevel: ThinkingLevel,
        promptText: string
      ): Promise<void> => {
        const stream = await ai.models.generateContentStream({
          model,
          contents: promptText,
          config: {
            systemInstruction,
            thinkingConfig: {
              thinkingLevel,
            },
          },
        });

        for await (const chunk of stream) {
          if (clientDisconnected) {
            break;
          }
          const text = chunk.text;
          if (typeof text === 'string' && text.length > 0) {
            accumulatedText += text;
            emitChunk?.(text);
          }
        }
      };

      const runFallback = async () => {
        for (let attempt = 0; attempt < 2; attempt++) {
          const isContinuation = accumulatedText.length >= 600;
          if (!isContinuation && accumulatedText.length > 0) {
            emitReset?.();
            accumulatedText = '';
          }
          const promptText = isContinuation
            ? `${userPrompt}\n\n---\nSebagian Modul Ajar berikut sudah tertulis. Lanjutkan TEPAT dari kalimat/baris terakhir di bawah ini hingga Daftar Pustaka selesai tanpa mengulang bagian sebelumnya:\n\n${accumulatedText.slice(-1800)}`
            : userPrompt;

          try {
            await streamWithModel(FALLBACK_MODEL, ThinkingLevel.MINIMAL, promptText);
            lastErr = null;
            return;
          } catch (fbErr) {
            if (
              attempt === 0 &&
              !clientDisconnected &&
              isTransientUpstreamError(fbErr)
            ) {
              await new Promise((resolve) => setTimeout(resolve, 900));
              continue;
            }
            throw fbErr;
          }
        }
      };

      if (Date.now() < primaryCooldownUntilMs) {
        await runFallback();
      } else {
        try {
          await streamWithModel(PRIMARY_MODEL, ThinkingLevel.LOW, userPrompt);
        } catch (err) {
          lastErr = err;
          if (isQuotaLimitError(err)) {
            const wasCoolingDown = Date.now() < primaryCooldownUntilMs;
            primaryCooldownUntilMs = Date.now() + PRIMARY_QUOTA_COOLDOWN_MS;
            if (!wasCoolingDown) {
              console.info(
                `[generate-modul] ${PRIMARY_MODEL} quota reached; routing requests directly to ${FALLBACK_MODEL} for 15 minutes.`
              );
            }
          }

          if (!clientDisconnected && isTransientUpstreamError(err)) {
            await new Promise((resolve) =>
              setTimeout(resolve, isQuotaLimitError(err) ? 200 : 700)
            );
            if (!clientDisconnected) {
              await runFallback();
            }
          } else {
            throw err;
          }
        }
      }

      if (lastErr && !accumulatedText && !clientDisconnected) {
        throw lastErr;
      }

      return accumulatedText;
    };

    if (!useStreaming) {
      try {
        const markdownText = await executeGeneration();
        if (clientDisconnected) return;
        if (!markdownText.trim()) {
          res.status(502).json({
            error: 'Model tidak menghasilkan teks modul. Silakan coba kembali.',
          });
          return;
        }
        res.json({ markdown: markdownText });
      } catch (err) {
        if (!clientDisconnected) {
          console.error('[generate-modul] error:', err);
          const { message, statusCode } = formatGeminiErrorMessage(err);
          res.status(statusCode).json({ error: message });
        }
      }
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const heartbeat = setInterval(() => {
      if (!clientDisconnected && !res.writableEnded) {
        res.write(': keep-alive\n\n');
      }
    }, 4000);

    const sendEvent = (payload: Record<string, unknown>) => {
      if (clientDisconnected || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const generatedText = await executeGeneration(
        (text) => sendEvent({ type: 'chunk', text }),
        () => sendEvent({ type: 'reset' })
      );

      if (!clientDisconnected) {
        if (!generatedText.trim()) {
          sendEvent({
            type: 'error',
            message: 'Model tidak menghasilkan teks modul. Silakan coba kembali.',
          });
        } else {
          sendEvent({ type: 'done' });
        }
      }
    } catch (err) {
      if (!clientDisconnected) {
        console.error('[generate-modul] error:', err);
        const { message } = formatGeminiErrorMessage(err);
        sendEvent({
          type: 'error',
          message,
        });
      }
    } finally {
      clearInterval(heartbeat);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isDevScript =
    process.env.npm_lifecycle_event === 'dev' ||
    process.argv.some((arg) => arg.includes('tsx'));
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (!isDevScript && fs.existsSync(path.join(distDir, 'index.html')));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`SI-NYIUR server listening on http://0.0.0.0:${port}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
