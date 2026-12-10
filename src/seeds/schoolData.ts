export interface CurriculumStage {
  grade: string;
  focus: string;
  modules: string[];
}

export interface AcademicProgram {
  id: string;
  number: string;
  code: string;
  name: string;
  track: string;
  trackLabel: string;
  labRatio: string;
  overview: string;
  image?: string;
  imageAlt?: string;
  certifications: string[];
  curriculum: CurriculumStage[];
  careers: string[];
  partners: string[];
}

export interface FacilitySpec {
  label: string;
  value: string;
}

export interface SchoolFacility {
  id: string;
  number: string;
  category: string;
  name: string;
  summary: string;
  image: string;
  imageAlt: string;
  specs: FacilitySpec[];
  highlights: string[];
}

export type AchievementLevel = 'Semua' | 'Internasional' | 'Nasional' | 'Provinsi';

export interface AchievementRecord {
  id: string;
  year: string;
  title: string;
  event: string;
  category: string;
  level: Exclude<AchievementLevel, 'Semua'>;
  impact: string;
  recipient: string;
}

export interface AlumniStory {
  id: string;
  graduation: string;
  quote: string;
  outcome: string;
  name: string;
  role: string;
  organization: string;
}

export interface AdmissionWave {
  id: string;
  name: string;
  period: string;
  status: string;
  quota: string;
  highlight: string;
}

export const PROGRAMS: AcademicProgram[] = [
  {
    id: 'pplg-rpl',
    number: '01',
    code: 'PPLG',
    name: 'Pengembangan Perangkat Lunak dan Gim',
    track: 'Software Engineering',
    trackLabel: 'Full-Stack Web, Mobile & Game Development',
    labRatio: '70% Praktik Laboratorium · 30% Teori Terapan',
    overview:
      'Mempersiapkan talenta digital yang menguasai arsitektur perangkat lunak modern, pengembangan aplikasi web & mobile, cloud deployment, serta produksi gim interaktif berstandar industri.',
    image: '/assets/aistudio/image_0f326952.png',
    imageAlt: 'Laboratorium Rekayasa Perangkat Lunak SMK Telkom Purwokerto',
    certifications: [
      'Telkom DIGI UP — Junior Web & Mobile Developer',
      'BNSP Kompetensi Rekayasa Perangkat Lunak',
      'AWS Cloud Practitioner & GitHub Foundations',
    ],
    curriculum: [
      {
        grade: 'Kelas X',
        focus: 'Fondasi Logika & Antarmuka Web',
        modules: ['Algoritma & Pemrograman Dasar', 'HTML5, CSS3 & UI/UX Design', 'Basis Data Relasional'],
      },
      {
        grade: 'Kelas XI',
        focus: 'Full-Stack & Mobile Engineering',
        modules: ['React, TypeScript & REST API', 'Pengembangan Aplikasi Android/Flutter', 'Version Control & DevOps'],
      },
      {
        grade: 'Kelas XII',
        focus: 'Magang Industri & Proyek Akhir',
        modules: ['PKL di Perusahaan Teknologi Nasional', 'Cloud Architecture & QA Testing', 'Uji Kompetensi Keahlian BNSP'],
      },
    ],
    careers: ['Full-Stack Developer', 'Mobile App Engineer', 'UI/UX Designer', 'QA Automation Engineer', 'Game Programmer'],
    partners: ['Telkom Indonesia', 'Telkom Sigma', 'Agate Studio', 'Dicoding Indonesia', 'Telkom University'],
  },
  {
    id: 'tjkt-tkj',
    number: '02',
    code: 'TJKT',
    name: 'Teknik Jaringan Komputer dan Telekomunikasi',
    track: 'Network & Fiber Infrastructure',
    trackLabel: 'Enterprise Networking, Fiber Optic & Cybersecurity',
    labRatio: '75% Praktik Infrastruktur · 25% Teori Terapan',
    overview:
      'Mencetak teknisi infrastruktur jaringan, fiber optik FTTH, sistem server Linux, dan keamanan siber melalui kurikulum sinkron bersama Telkom Akses dan Cisco Networking Academy.',
    certifications: [
      'MikroTik Certified Network Associate (MTCNA)',
      'Cisco CCNA / CyberOps Associate',
      'Sertifikasi Instalasi Fiber Optik Telkom Akses',
    ],
    curriculum: [
      {
        grade: 'Kelas X',
        focus: 'Dasar Jaringan & Sistem Operasi',
        modules: ['Perakitan & Arsitektur Komputer', 'Topologi & Pengalamatan IP', 'Administrasi Linux Dasar'],
      },
      {
        grade: 'Kelas XI',
        focus: 'Routing, Fiber Optic & Cloud Server',
        modules: ['Routing & Switching Enterprise', 'Splicing & Pengukuran Fiber Optik FTTH', 'Keamanan Jaringan & Firewall'],
      },
      {
        grade: 'Kelas XII',
        focus: 'Operasional NOC & Sertifikasi Industri',
        modules: ['Magang di Telkom Akses & ISP Mitra', 'Monitoring Jaringan & Virtualisasi', 'Uji Kompetensi BNSP & MTCNA'],
      },
    ],
    careers: ['Network Engineer', 'Fiber Optic Specialist', 'System Administrator', 'SOC / Cybersecurity Analyst', 'Cloud Ops'],
    partners: ['Telkom Akses', 'Cisco Networking Academy', 'MikroTik Academy', 'Telkomsel', 'Lintasarta'],
  },
];

export const FACILITIES: SchoolFacility[] = [
  {
    id: 'lab-software',
    number: '01',
    category: 'Software & Cloud Studio',
    name: 'Laboratorium Rekayasa Perangkat Lunak & Gim',
    summary:
      'Ruang praktik berstandar studio teknologi dengan workstation spesifikasi tinggi dan jaringan serat optik berkecepatan tinggi.',
    image: '/assets/aistudio/image_0f326952.png',
    imageAlt: 'Studio Perangkat Lunak SMK Telkom Purwokerto',
    specs: [
      { label: 'Kapasitas', value: '36 Workstation / Lab' },
      { label: 'Koneksi', value: '1 Gbps Fiber Dedicated' },
      { label: 'Standar', value: 'Telkom Schools NextGen' },
    ],
    highlights: [
      'Workstation modern untuk kompilasi Android, Web Full-Stack, dan Engine 3D.',
      'Dilengkapi layar presentasi interaktif dan ruang review kode kolaboratif.',
      'Terintegrasi dengan server staging internal untuk simulasi deployment.',
    ],
  },
  {
    id: 'lab-network',
    number: '02',
    category: 'Telecom & Fiber Lab',
    name: 'Laboratorium Fiber Optik & Keamanan Jaringan',
    summary:
      'Fasilitas pelatihan infrastruktur jaringan perusahaan, perangkat router Cisco & MikroTik, serta alat penyambungan serat optik FTTH.',
    image: '/assets/aistudio/image_0f326952.png',
    imageAlt: 'Laboratorium Jaringan dan Fiber Optik SMK Telkom Purwokerto',
    specs: [
      { label: 'Perangkat', value: 'Cisco, MikroTik & OLT' },
      { label: 'Fiber Tools', value: 'Fusion Splicer & OTDR' },
      { label: 'Sertifikasi', value: 'MTCNA & Fiber BNSP' },
    ],
    highlights: [
      'Simulasi rack server produksi dan topologi jaringan multi-gedung.',
      'Praktik terminasi, splicing, dan pengukuran redaman serat optik.',
      'Lingkungan sandbox cybersecurity untuk latihan pertahanan jaringan.',
    ],
  },
];

export const ACHIEVEMENTS: AchievementRecord[] = [
  {
    id: 'ach-1',
    year: '2026',
    title: 'Juara 1 LKS SMK Tingkat Provinsi Jawa Tengah — Bidang Cyber Security',
    event: 'Lomba Kompetensi Siswa SMK Jawa Tengah',
    category: 'Keamanan Siber & Jaringan',
    level: 'Provinsi',
    impact: 'Mewakili Provinsi Jawa Tengah pada ajang LKS SMK Tingkat Nasional dengan skor tertinggi pada skenario incident response.',
    recipient: 'Tim Delegasi Cyber Security SMK Telkom Purwokerto',
  },
  {
    id: 'ach-2',
    year: '2025',
    title: 'Medali Emas Olimpiade Inovasi Teknologi & Aplikasi Pelajar Nasional',
    event: 'Festival Inovasi & Kewirausahaan Siswa Indonesia',
    category: 'Rekayasa Perangkat Lunak',
    level: 'Nasional',
    impact: 'Mengembangkan platform pemantauan kualitas lingkungan berbasis IoT dan analitik web real-time.',
    recipient: 'Tim Riset PPLG SMK Telkom Purwokerto',
  },
  {
    id: 'ach-3',
    year: '2025',
    title: 'Best Technical Architecture Award — ASEAN Youth Tech Challenge',
    event: 'ASEAN Youth Digital Innovation Summit',
    category: 'Cloud & AI Application',
    level: 'Internasional',
    impact: 'Diakui juri internasional atas efisiensi arsitektur microservices dan aksesibilitas aplikasi layanan publik.',
    recipient: 'Delegasi NextGen Innovators Stematel',
  },
];

export const ALUMNI_STORIES: AlumniStory[] = [
  {
    id: 'alu-1',
    graduation: 'Angkatan 2022 · RPL',
    quote: 'Budaya proyek nyata dan sertifikasi industri sejak kelas XI membuat proses adaptasi di tim engineering perusahaan teknologi terasa sangat mulus.',
    outcome: 'Diterima bekerja sebelum kelulusan',
    name: 'Raka Pratama Putra',
    role: 'Software Engineer',
    organization: 'Telkom Indonesia Digital Business',
  },
  {
    id: 'alu-2',
    graduation: 'Angkatan 2021 · TKJ',
    quote: 'Praktik langsung di lab fiber optik dan konfigurasi jaringan enterprise membentuk kepercayaan diri saya menangani infrastruktur skala nasional.',
    outcome: 'Tersertifikasi MTCNA & CCNA',
    name: 'Nadia Kusuma Wardhani',
    role: 'Network Operations Engineer',
    organization: 'PT Telkom Akses',
  },
  {
    id: 'alu-3',
    graduation: 'Angkatan 2023 · PPLG',
    quote: 'Bimbingan guru produktif dan dukungan lomba LKS membuka jalan saya meraih beasiswa penuh di perguruan tinggi impian.',
    outcome: 'Beasiswa Unggulan S1 Informatika',
    name: 'Dimas Aditya Nugroho',
    role: 'Mahasiswa Berprestasi',
    organization: 'Telkom University',
  },
];

export const PARTNER_NAMES: string[] = [
  'Telkom Indonesia',
  'Yayasan Pendidikan Telkom',
  'Telkom Akses',
  'Telkomsel',
  'Telkom University',
  'Cisco Networking Academy',
  'MikroTik Academy',
  'Dicoding Indonesia',
];

export const ADMISSION_WAVES: AdmissionWave[] = [
  {
    id: 'gel-1',
    name: 'Gelombang Inden / Prestasi',
    period: 'Oktober – Desember 2026',
    status: 'Dibuka',
    quota: 'Kuota 120 Kursi',
    highlight: 'Prioritas pemilihan jurusan & potongan dana pengembangan prestasi.',
  },
  {
    id: 'gel-2',
    name: 'Gelombang Reguler I',
    period: 'Januari – Maret 2027',
    status: 'Segera',
    quota: 'Kuota 180 Kursi',
    highlight: 'Seleksi tes potensi akademik & wawancara minat teknologi.',
  },
  {
    id: 'gel-3',
    name: 'Gelombang Reguler II',
    period: 'April – Juni 2027',
    status: 'Terjadwal',
    quota: 'Kuota Sisa Rombel',
    highlight: 'Kesempatan terakhir sesuai ketersediaan kuota rombel.',
  },
];
