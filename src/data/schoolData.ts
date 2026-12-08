export type ProgramTrack = 'PPLG' | 'TJKT';
export type AchievementLevel = 'Semua' | 'Internasional' | 'Nasional' | 'Provinsi';

export interface InstitutionalMetric {
  value: string;
  label: string;
  detail: string;
}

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
  track: ProgramTrack;
  trackLabel: string;
  tagline: string;
  summary: string;
  overview: string;
  image?: string;
  imageAlt?: string;
  featured?: boolean;
  certifications: string[];
  careers: string[];
  partners: string[];
  curriculum: CurriculumStage[];
  labRatio: string;
}

export interface CampusFacility {
  id: string;
  number: string;
  name: string;
  category: string;
  summary: string;
  image: string;
  imageAlt: string;
  imagePosition?: string;
  specs: { label: string; value: string }[];
  highlights: string[];
}

export interface AchievementRecord {
  id: string;
  year: string;
  title: string;
  event: string;
  level: Exclude<AchievementLevel, 'Semua'>;
  category: string;
  recipient: string;
  impact: string;
}

export interface AlumniStory {
  id: string;
  name: string;
  graduation: string;
  role: string;
  organization: string;
  quote: string;
  outcome: string;
}

export interface AdmissionWave {
  id: string;
  name: string;
  period: string;
  quota: string;
  highlight: string;
  status: 'Dibuka' | 'Mendatang';
}

export const HERO_IMAGE = '/src/assets/images/hero_telkom_campus_1796614336155.jpg';

export const INSTITUTIONAL_METRICS: InstitutionalMetric[] = [
  {
    value: 'A',
    label: 'Akreditasi Unggul',
    detail: 'Seluruh program keahlian terakreditasi A oleh BAN-S/M.',
  },
  {
    value: 'ISO 9001',
    label: 'Standar Mutu 2015',
    detail: 'Tata kelola akademik tersertifikasi manajemen mutu internasional.',
  },
  {
    value: '96,4%',
    label: 'Keterserapan Lulusan',
    detail: 'Bekerja di industri TIK, melanjutkan ke PTN/PTS unggulan, atau berwirausaha.',
  },
  {
    value: '1993',
    label: 'Telkom Schools Purwokerto',
    detail: 'Lebih dari tiga dekade membangun talenta digital di bawah Yayasan Pendidikan Telkom.',
  },
];

export const PROGRAMS: AcademicProgram[] = [
  {
    id: 'rpl',
    number: '01',
    code: 'RPL',
    name: 'Rekayasa Perangkat Lunak',
    track: 'PPLG',
    trackLabel: 'Pengembangan Perangkat Lunak & Gim',
    tagline: 'Arsitektur aplikasi web, mobile, cloud, dan rekayasa sistem skala industri.',
    summary:
      'Mempersiapkan software engineer muda yang menguasai siklus penuh pengembangan perangkat lunak—mulai dari analisis sistem, UI/UX, pemrograman full-stack, hingga deployment berbasis cloud.',
    overview:
      'Konsentrasi Rekayasa Perangkat Lunak dirancang bersama praktisi industri digital Telkom Group. Siswa tidak hanya belajar sintaks, tetapi mengerjakan proyek nyata dengan standar Git workflow, pengujian otomatis, arsitektur API modern, dan manajemen basis data relasional maupun NoSQL.',
    image: '/src/assets/images/lab_software_rpl_1796614338025.jpg',
    imageAlt: 'Laboratorium Rekayasa Perangkat Lunak SMK Telkom Purwokerto dengan workstation modern',
    featured: true,
    certifications: ['BNSP Junior Web Developer', 'Dicoding Cloud & Back-End', 'Oracle Database Foundation'],
    careers: ['Full-Stack Software Engineer', 'Mobile App Developer', 'UI/UX Product Engineer', 'QA Automation Engineer'],
    partners: ['Telkom Indonesia', 'Telkomsel', 'Dicoding Indonesia', 'Infomedia Nusantara'],
    labRatio: '70% Praktik Proyek · 30% Fondasi Teori',
    curriculum: [
      {
        grade: 'Kelas X',
        focus: 'Fondasi Algoritma & Desain Antarmuka',
        modules: ['Logika & Struktur Data', 'HTML, CSS, TypeScript Dasar', 'Desain UI/UX & Prototyping', 'Basis Data Relasional'],
      },
      {
        grade: 'Kelas XI',
        focus: 'Pengembangan Full-Stack & Mobile',
        modules: ['Web Framework Modern & REST API', 'Aplikasi Mobile Lintas Platform', 'Arsitektur Cloud & Docker Dasar', 'Teaching Factory Proyek Mitra'],
      },
      {
        grade: 'Kelas XII',
        focus: 'Praktik Kerja Lapangan & Uji Kompetensi',
        modules: ['Magang Industri 6 Bulan', 'Integrasi AI & Keamanan Aplikasi', 'Sertifikasi Kompetensi BNSP', 'Capstone Produk Digital'],
      },
    ],
  },
  {
    id: 'pg',
    number: '02',
    code: 'PG',
    name: 'Pengembangan Gim',
    track: 'PPLG',
    trackLabel: 'Pengembangan Perangkat Lunak & Gim',
    tagline: 'Desain interaktif, pemrograman engine 2D/3D, dan produksi aset gim komersial.',
    summary:
      'Menggabungkan seni visual digital dan rekayasa pemrograman untuk membangun gim lintas platform, simulasi interaktif, serta pengalaman realitas virtual (AR/VR).',
    overview:
      'Konsentrasi Pengembangan Gim membekali siswa dengan dua disiplin inti: Game Programming dan Game Art Pipeline. Di studio khusus berstandar produksi, siswa berkolaborasi dalam tim layaknya studio independen—mulai dari Game Design Document, pemodelan 3D, fisika interaktif, hingga publikasi ke etalase digital.',
    image: '/src/assets/images/studio_game_dev_1796614337868.jpg',
    imageAlt: 'Studio Pengembangan Gim dan 3D Modelling SMK Telkom Purwokerto',
    certifications: ['Unity Certified User: Programmer', 'BNSP Pengembang Gim', 'Blender 3D Asset Pipeline'],
    careers: ['Game Programmer', '3D Environment Artist', 'Technical Artist', 'AR/VR Interactive Developer'],
    partners: ['Agate Academy', 'Telkom Indigo Game', 'Asosiasi Game Indonesia'],
    labRatio: '75% Produksi Studio · 25% Desain & Teori',
    curriculum: [
      {
        grade: 'Kelas X',
        focus: 'Desain Gim & Aset Visual Dasar',
        modules: ['Prinsip Game Design Document', 'Pemrograman C# Dasar', 'Ilustrasi Digital & Aset 2D', 'Pemodelan 3D Dasar'],
      },
      {
        grade: 'Kelas XI',
        focus: 'Game Engine & Interaktivitas 3D',
        modules: ['Unity & Unreal Engine Pipeline', 'Animasi Karakter & Shaders', 'Audio Design & UX Gim', 'Kolaborasi Game Jam Nasional'],
      },
      {
        grade: 'Kelas XII',
        focus: 'Publikasi Studio & Magang Industri',
        modules: ['Magang Studio Gim & Kreatif', 'Optimasi Performa Multi-Platform', 'Monetisasi & Publikasi Store', 'Pameran Karya Akhir'],
      },
    ],
  },
  {
    id: 'tkj',
    number: '03',
    code: 'TKJ',
    name: 'Teknik Komputer & Jaringan',
    track: 'TJKT',
    trackLabel: 'Teknik Jaringan Komputer & Telekomunikasi',
    tagline: 'Infrastruktur server, routing enterprise, cloud computing, dan keamanan siber.',
    summary:
      'Mencetak administrator jaringan dan praktisi infrastruktur IT yang terampil merancang, mengamankan, serta mengotomatisasi sistem jaringan korporasi dan pusat data.',
    overview:
      'Didukung perangkat keras enterprise Cisco, MikroTik, dan lingkungan virtualisasi server lokal, siswa TKJ berlatih membangun topologi jaringan multi-cabang, mengelola Linux Server, menerapkan firewall & deteksi intrusi, serta menguasai otomasi infrastruktur berbasis cloud.',
    image: '/src/assets/images/lab_network_telecom_1796614338692.jpg',
    imageAlt: 'Laboratorium Jaringan Komputer, Server Rack, dan Telekomunikasi SMK Telkom Purwokerto',
    certifications: ['MikroTik MTCNA', 'Cisco Networking Academy (CCNA)', 'BNSP Network Administrator'],
    careers: ['Network & Infrastructure Engineer', 'Cyber Security Analyst', 'Linux System Administrator', 'Cloud Operations Engineer'],
    partners: ['Telkom Sigma', 'Cisco Networking Academy', 'MikroTik Academy', 'Biznet Networks'],
    labRatio: '70% Lab Perangkat Keras · 30% Arsitektur Jaringan',
    curriculum: [
      {
        grade: 'Kelas X',
        focus: 'Perangkat Keras & Jaringan Dasar',
        modules: ['Arsitektur Komputer & BIOS', 'Dasar Routing & Switching', 'Administrasi Sistem Operasi Linux', 'Kabel Terstruktur & Topologi LAN'],
      },
      {
        grade: 'Kelas XI',
        focus: 'Routing Enterprise & Keamanan Jaringan',
        modules: ['Konfigurasi MikroTik & Cisco WAN', 'Administrasi Server & Virtualisasi', 'Keamanan Jaringan & Firewall', 'Monitoring Trafik & VoIP'],
      },
      {
        grade: 'Kelas XII',
        focus: 'Cloud Infrastructure & Uji Industri',
        modules: ['Magang Data Center & ISP', 'Automasi Jaringan & Container', 'Ujian Sertifikasi MTCNA / BNSP', 'Audit Infrastruktur Akhir'],
      },
    ],
  },
  {
    id: 'tja',
    number: '04',
    code: 'TJA',
    name: 'Teknik Jaringan Akses Telekomunikasi',
    track: 'TJKT',
    trackLabel: 'Teknik Jaringan Komputer & Telekomunikasi',
    tagline: 'Fiber optik FTTH, transmisi nirkabel 5G, dan jaringan akses telekomunikasi modern.',
    summary:
      'Program unggulan khas Telkom Schools yang berfokus pada perencanaan, instalasi, penyambungan, serta pemeliharaan jaringan akses kabel serat optik dan seluler.',
    overview:
      'Sebagai bagian dari ekosistem Yayasan Pendidikan Telkom, TJA menghadirkan kurikulum presisi tinggi yang selaras langsung dengan standar operasional lapangan PT Telkom Akses. Siswa mempraktikkan fusion splicing, pengukuran redaman OTDR, desain jaringan FTTH (OLT hingga ONT), serta integrasi sensor IoT telekomunikasi.',
    certifications: ['Sertifikasi Teknisi Fiber Optik Telkom Akses', 'BNSP Jaringan Akses Telekomunikasi', 'K3 Telekomunikasi Lapangan'],
    careers: ['Fiber Optic Network Engineer', 'FTTH Planning Specialist', 'Telecom Field Operations', 'IoT Connectivity Technician'],
    partners: ['PT Telkom Akses', 'Telkom Indonesia', 'Mitratel', 'Telkom CorpU'],
    labRatio: '75% Praktik Optik & Lapangan · 25% Sistem Transmisi',
    curriculum: [
      {
        grade: 'Kelas X',
        focus: 'Dasar Telekomunikasi & Elektronika',
        modules: ['Prinsip Sinyal & Transmisi', 'Keselamatan Kerja (K3) Telekomunikasi', 'Pengenalan Media Tembaga & Optik', 'Pengukuran Listrik & Frekuensi'],
      },
      {
        grade: 'Kelas XI',
        focus: 'Jaringan Serat Optik FTTH & Nirkabel',
        modules: ['Fusion Splicing & Terminasi ODP/ODC', 'Pengujian OTDR & Optical Power Meter', 'Perencanaan Topologi GPON', 'Jaringan Akses Seluler & Wi-Fi Enterprise'],
      },
      {
        grade: 'Kelas XII',
        focus: 'Operasional Lapangan & Integrasi IoT',
        modules: ['Magang Operasional PT Telkom Akses', 'Troubleshooting Jaringan Akses', 'Integrasi Telemetry & Smart IoT', 'Uji Kompetensi Nasional'],
      },
    ],
  },
];

export const FACILITIES: CampusFacility[] = [
  {
    id: 'fiber-lab',
    number: '01',
    name: 'Laboratorium Fiber Optik & Cisco Enterprise',
    category: 'Infrastruktur & Telekomunikasi',
    summary:
      'Ruang praktik berstandar operasional Telkom Group lengkap dengan rak server modular, perangkat routing Cisco & MikroTik, mesin fusion splicer, dan pengukur redaman OTDR.',
    image: '/src/assets/images/lab_network_telecom_1796614338692.jpg',
    imageAlt: 'Laboratorium Fiber Optik dan Jaringan Enterprise SMK Telkom Purwokerto',
    specs: [
      { label: 'Kapasitas Praktik', value: '36 Siswa / Sesi' },
      { label: 'Perangkat Inti', value: 'Cisco · MikroTik · OLT GPON' },
      { label: 'Konektivitas', value: '1 Gbps Dedicated Fiber' },
    ],
    highlights: [
      'Simulasi jaringan akses FTTH ujung-ke-ujung dari OLT, ODC, ODP, hingga perangkat pelanggan.',
      'Area uji fusion splicing individual dengan standar K3 industri telekomunikasi.',
      'Rak server virtualisasi lokal untuk latihan keamanan siber dan administrasi Linux.',
    ],
  },
  {
    id: 'software-lab',
    number: '02',
    name: 'Laboratorium Rekayasa Perangkat Lunak',
    category: 'Software & Cloud Engineering',
    summary:
      'Lingkungan pengembangan perangkat lunak yang tenang dan ergonomis dengan pencahayaan alami penuh, dirancang menyerupai ruang kerja engineering perusahaan teknologi.',
    image: '/src/assets/images/lab_software_rpl_1796614338025.jpg',
    imageAlt: 'Laboratorium Rekayasa Perangkat Lunak dengan pencahayaan alami dan workstation modern',
    specs: [
      { label: 'Workstation', value: '40 Unit High-Spec PC' },
      { label: 'Ekosistem', value: 'Linux · Docker · Cloud Sandbox' },
      { label: 'Teaching Factory', value: 'Aktif 5 Hari / Pekan' },
    ],
    highlights: [
      'Layar resolusi tinggi dengan tata letak kolaboratif untuk code review dan pair programming.',
      'Akses sandbox cloud dan repository internal untuk pengerjaan proyek mitra industri.',
      'Ruang presentasi proyek terintegrasi untuk demo produk dan sidang karya siswa.',
    ],
  },
  {
    id: 'game-studio',
    number: '03',
    name: 'Studio Pengembangan Gim & 3D Interaktif',
    category: 'Creative Tech & Game Dev',
    summary:
      'Studio produksi dengan workstation dual-monitor bertenaga GPU khusus untuk pemodelan 3D, rendering real-time, animasi karakter, dan uji coba gim lintas perangkat.',
    image: '/src/assets/images/studio_game_dev_1796614337868.jpg',
    imageAlt: 'Studio Pengembangan Gim dengan workstation dual-monitor',
    specs: [
      { label: 'Konfigurasi Layar', value: 'Dual Monitor Kalibrasi Warna' },
      { label: 'Perangkat Lunak', value: 'Unity · Unreal · Blender' },
      { label: 'Dukungan Visual', value: 'Pen Tablet & Uji AR/VR' },
    ],
    highlights: [
      'Ruang berperedam akustik untuk perekaman efek suara dan koordinasi tim produksi.',
      'Peralatan drawing tablet untuk ilustrasi konsep, tekstur aset, dan animasi 2D/3D.',
      'Sudut playtesting khusus untuk evaluasi pengalaman pemain secara langsung.',
    ],
  },
  {
    id: 'technopreneur-hub',
    number: '04',
    name: 'Technopreneur Hub & Perpustakaan Digital',
    category: 'Inovasi & Literasi Digital',
    summary:
      'Ruang kolaborasi terbuka dan perpustakaan modern tempat siswa merancang rintisan digital, berdiskusi lintas jurusan, serta mengakses ribuan referensi teknologi.',
    image: '/src/assets/images/hub_technopreneur_1796614340084.jpg',
    imageAlt: 'Technopreneur Hub dan Perpustakaan Digital SMK Telkom Purwokerto',
    specs: [
      { label: 'Zona Ruang', value: 'Co-Working · Baca · Inkubator' },
      { label: 'Koleksi Digital', value: '12.000+ E-Book & Jurnal TIK' },
      { label: 'Akses Kampus', value: 'Wi-Fi 6 Seluruh Area' },
    ],
    highlights: [
      'Menghadap taman hijau kampus untuk menjaga fokus belajar dan kenyamanan riset siswa.',
      'Menjadi pusat kegiatan ekstrakurikuler pemrograman, robotika, dan inkubasi startup pelajar.',
      'Terhubung dengan ruang mentoring untuk persiapan olimpiade nasional dan beasiswa PTN.',
    ],
  },
];

export const ACHIEVEMENTS: AchievementRecord[] = [
  {
    id: 'ach-1',
    year: '2025',
    title: 'Juara 1 LKS Nasional — IT Software Solutions for Business',
    event: 'Lomba Kompetensi Siswa (LKS) SMK Tingkat Nasional',
    level: 'Nasional',
    category: 'Rekayasa Perangkat Lunak',
    recipient: 'Kontingen PPLG SMK Telkom Purwokerto',
    impact: 'Menyelesaikan arsitektur sistem manajemen berbasis API dan aplikasi mobile di bawah batas waktu ketat dengan skor tertinggi nasional.',
  },
  {
    id: 'ach-2',
    year: '2025',
    title: 'Medali Emas — Cyber Security & Network Defense Challenge',
    event: 'Olimpiade Jaringan & Keamanan Siber Pelajar',
    level: 'Nasional',
    category: 'Teknik Komputer & Jaringan',
    recipient: 'Tim TJKT Telkom Purwokerto',
    impact: 'Unggul dalam skenario mitigasi serangan jaringan enterprise dan pemulihan layanan server Linux secara real-time.',
  },
  {
    id: 'ach-3',
    year: '2024',
    title: 'Best Technical Innovation — ASEAN Student Game & App Expo',
    event: 'Kompetisi Inovasi Digital Pelajar Regional Asia Tenggara',
    level: 'Internasional',
    category: 'Pengembangan Gim',
    recipient: 'Tim Studio Gim Telkom Schools',
    impact: 'Membangun gim edukasi mitigasi bencana berbasis 3D interaktif yang diuji langsung pada 300+ siswa sekolah dasar.',
  },
  {
    id: 'ach-4',
    year: '2024',
    title: 'Juara 1 LKS Jawa Tengah — Information Network Cabling',
    event: 'LKS SMK Provinsi Jawa Tengah',
    level: 'Provinsi',
    category: 'Jaringan Akses Telekomunikasi',
    recipient: 'Perwakilan TJA SMK Telkom Purwokerto',
    impact: 'Mencapai akurasi penyambungan serat optik dengan redaman di bawah 0,03 dB sesuai standar kompetensi WorldSkills.',
  },
  {
    id: 'ach-5',
    year: '2024',
    title: 'Predikat Sekolah Berintegritas & Pusat Keunggulan TIK',
    event: 'Kementerian Pendidikan, Kebudayaan, Riset, dan Teknologi',
    level: 'Nasional',
    category: 'Tata Kelola Institusi',
    recipient: 'SMK Telkom Purwokerto',
    impact: 'Diakui secara konsisten atas tata kelola mutu ISO 9001:2015, kemitraan industri aktif, dan integritas evaluasi akademik.',
  },
  {
    id: 'ach-6',
    year: '2023',
    title: 'Juara Umum — Olimpiade Jaringan MikroTik Nasional',
    event: 'APJII & MikroTik Academy Indonesia',
    level: 'Nasional',
    category: 'Teknik Komputer & Jaringan',
    recipient: 'Tim Networking SMK Telkom Purwokerto',
    impact: 'Mengalahkan 240+ tim SMK se-Indonesia dalam studi kasus routing BGP, failover multi-ISP, dan manajemen bandwidth.',
  },
];

export const ALUMNI_STORIES: AlumniStory[] = [
  {
    id: 'alu-1',
    name: 'Raka Pratama Wijaya',
    graduation: 'Alumni RPL 2021',
    role: 'Software Engineer',
    organization: 'PT Telkom Indonesia (Digital Tribe)',
    quote:
      'Sebelum masuk SMK Telkom Purwokerto, saya belum pernah menyentuh baris kode. Melalui budaya praktik proyek harian dan magang industri di kelas XII, saya sudah membawa portofolio aplikasi produksi sebelum lulus.',
    outcome: 'Langsung direkrut sebagai Junior Engineer 2 bulan setelah kelulusan.',
  },
  {
    id: 'alu-2',
    name: 'Nadia Kusuma Wardani',
    graduation: 'Alumni TKJ 2022',
    role: 'Mahasiswa Informatika & Cloud Specialist',
    organization: 'Institut Teknologi Bandung (ITB)',
    quote:
      'Fondasi jaringan, Linux, dan disiplin riset dari laboratorium TKJ membuat transisi saya ke perkuliahan teknik terasa sangat mulus. Sertifikasi MTCNA dan pembinaan olimpiade menjadi nilai pembeda saat seleksi.',
    outcome: 'Diterima melalui jalur prestasi serta aktif sebagai asisten laboratorium jaringan.',
  },
  {
    id: 'alu-3',
    name: 'Dimas Aditya Nugroho',
    graduation: 'Alumni TJA 2020',
    role: 'FTTH Network Planning Lead',
    organization: 'PT Telkom Akses Regional Jawa Tengah',
    quote:
      'Praktik fusion splicing dan pengukuran OTDR di sekolah menggunakan perangkat yang sama persis dengan di lapangan. Saat hari pertama bekerja, saya langsung memahami standar operasional tim teknis.',
    outcome: 'Memimpin perencanaan perluasan jaringan serat optik di 4 kabupaten.',
  },
];

export const ADMISSION_WAVES: AdmissionWave[] = [
  {
    id: 'wave-1',
    name: 'Jalur Prestasi & Undangan',
    period: '1 Oktober 2026 – 15 Januari 2027',
    quota: 'Kuota 120 Kursi',
    highlight: 'Seleksi rapor & sertifikat prestasi akademik/non-akademik dengan potongan dana pengembangan.',
    status: 'Dibuka',
  },
  {
    id: 'wave-2',
    name: 'Gelombang Reguler I',
    period: '16 Januari 2027 – 30 April 2027',
    quota: 'Kuota 240 Kursi',
    highlight: 'Tes potensi akademik berbasis komputer (CBT) dan wawancara minat bakat teknologi.',
    status: 'Mendatang',
  },
  {
    id: 'wave-3',
    name: 'Gelombang Reguler II',
    period: '1 Mei 2027 – 30 Juni 2027',
    quota: 'Sisa Kuota Tersedia',
    highlight: 'Dibuka apabila kuota program keahlian PPLG dan TJKT masih tersedia.',
    status: 'Mendatang',
  },
];

export const PARTNER_NAMES = [
  'Telkom Indonesia',
  'Telkomsel',
  'PT Telkom Akses',
  'Telkom University',
  'Cisco Networking Academy',
  'MikroTik Academy',
  'Dicoding Indonesia',
  'Mitratel',
];
