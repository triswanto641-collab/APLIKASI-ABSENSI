export const SEMESTER_OPTIONS = ['Ganjil', 'Genap'] as const;

export const FASE_KELAS_OPTIONS = [
  'Fase A - Kelas 1',
  'Fase A - Kelas 2',
  'Fase B - Kelas 3',
  'Fase B - Kelas 4',
  'Fase C - Kelas 5',
  'Fase C - Kelas 6',
] as const;

export const MODEL_PEMBELAJARAN_OPTIONS = [
  'Tatap Muka (Konvensional)',
  'Problem-Based Learning (PBL)',
  'Project-Based Learning (PjBL)',
  'Discovery Learning',
  'Cooperative Learning',
] as const;

export type ModelPembelajaran = (typeof MODEL_PEMBELAJARAN_OPTIONS)[number];

export const MODEL_PEMBELAJARAN_DESCRIPTIONS: Record<ModelPembelajaran, string> = {
  'Tatap Muka (Konvensional)':
    'Interaksi langsung di kelas lewat penjelasan, tanya jawab, diskusi, dan latihan terbimbing.',
  'Problem-Based Learning (PBL)':
    'Belajar melalui analisis dan penyelesaian masalah nyata.',
  'Project-Based Learning (PjBL)':
    'Belajar lewat perancangan dan pembuatan produk atau karya nyata.',
  'Discovery Learning':
    'Menemukan konsep atau aturan sendiri lewat pengamatan, eksplorasi, dan percobaan.',
  'Cooperative Learning':
    'Belajar berkelompok kecil yang saling membantu mencapai tujuan bersama.',
};

export const MAPEL_SD_OPTIONS = [
  'Bahasa Indonesia',
  'Matematika',
  'IPAS (Ilmu Pengetahuan Alam dan Sosial)',
  'Pendidikan Pancasila',
  'Seni Budaya dan Prakarya (SBdP)',
  'Seni Rupa',
  'Seni Musik',
  'Seni Tari',
  'Seni Teater',
  'PJOK (Pendidikan Jasmani, Olahraga, dan Kesehatan)',
  'Pendidikan Agama Islam dan Budi Pekerti',
  'Pendidikan Agama Kristen dan Budi Pekerti',
  'Pendidikan Agama Katolik dan Budi Pekerti',
  'Pendidikan Agama Hindu dan Budi Pekerti',
  'Pendidikan Agama Buddha dan Budi Pekerti',
  'Bahasa Inggris',
  'Koding dan Kecerdasan Artifisial',
  'Muatan Lokal',
] as const;

export const PROFIL_PANCASILA_OPTIONS = [
  'Beriman, Bertakwa kepada Tuhan YME, dan Berakhlak Mulia',
  'Berkebinekaan Global',
  'Bergotong Royong',
  'Mandiri',
  'Bernalar Kritis',
  'Kreatif',
] as const;

export interface ModulFormData {
  namaPenyusun: string;
  nipPenyusun: string;
  namaSekolah: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  tahunPenyusunan: string;
  semester: (typeof SEMESTER_OPTIONS)[number];
  faseKelas: (typeof FASE_KELAS_OPTIONS)[number];
  mataPelajaran: string;
  bab: string;
  topikMateri: string;
  alokasiWaktu: string;
  modelPembelajaran: ModelPembelajaran;
  profilPancasila: string[];
  tujuanPembelajaran: string;
  catatanTambahan: string;
}

export const DEFAULT_FORM_DATA: ModulFormData = {
  namaPenyusun: '',
  nipPenyusun: '',
  namaSekolah: '',
  namaKepalaSekolah: '',
  nipKepalaSekolah: '',
  tahunPenyusunan: '2026/2027',
  semester: 'Ganjil',
  faseKelas: 'Fase B - Kelas 4',
  mataPelajaran: '',
  bab: '',
  topikMateri: '',
  alokasiWaktu: '2 x 35 Menit (1 Pertemuan)',
  modelPembelajaran: 'Problem-Based Learning (PBL)',
  profilPancasila: ['Bernalar Kritis', 'Bergotong Royong'],
  tujuanPembelajaran: '',
  catatanTambahan: '',
};
