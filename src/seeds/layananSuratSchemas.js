export const KATEGORI_PEMOHON_META = {
  guru: {
    label: 'Guru & Pegawai',
    badgeClass: 'bg-red-50 text-[#CD0B20] border-red-200',
  },
  'siswa-alumni': {
    label: 'Siswa & Alumni',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  mahasiswa: {
    label: 'Mahasiswa',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  tamu: {
    label: 'Tamu / Instansi',
    badgeClass: 'bg-zinc-100 text-zinc-700 border-zinc-200',
  },
};

export const LAYANAN_SURAT_SCHEMAS = [
  {
    id: 'guru-surat-tugas',
    kategori: 'guru',
    kodeRingkas: 'STG',
    unit_tujuan: 'Umum/UM',
    title: 'Surat Tugas Guru & Pegawai',
    shortDesc: 'Pengajuan surat tugas resmi kegiatan dinas, pelatihan, pendampingan lomba, atau kunjungan industri.',
    fields: [
      { name: 'nama', label: 'Nama Lengkap & Gelar', type: 'text', required: true, placeholder: 'Contoh: Agung Restu Saputra, S.Kom' },
      { name: 'nip', label: 'NIP', type: 'text', required: true, placeholder: 'Contoh: 25990015' },
      { name: 'jabatan_unit', label: 'Jabatan / Unit Kerja', type: 'text', required: true, placeholder: 'Contoh: Guru Produktif · Kurikulum/KUR' },
      { name: 'no_hp', label: 'Nomor WhatsApp Aktif', type: 'text', required: true, placeholder: 'Contoh: 0812xxxxxxxx' },
      { name: 'nama_kegiatan', label: 'Nama Kegiatan / Perihal Tugas', type: 'text', required: true, fullWidth: true, placeholder: 'Contoh: Pendampingan LKS Tingkat Provinsi Jawa Tengah' },
      { name: 'tgl_pelaksanaan', label: 'Tanggal Pelaksanaan', type: 'date', required: true },
      { name: 'waktu_kegiatan', label: 'Waktu Pelaksanaan', type: 'text', required: true, placeholder: 'Contoh: 08.00 s.d. 15.00 WIB' },
      { name: 'penyelenggara', label: 'Tempat / Instansi Penyelenggara', type: 'text', required: true, fullWidth: true, placeholder: 'Contoh: Hotel Aston Purwokerto / Dinas Pendidikan Prov. Jateng' },
      { name: 'peserta_tambahan', label: 'Nama Pegawai / Guru Lain yang Ditugaskan (Opsional)', type: 'textarea', required: false, fullWidth: true, placeholder: 'Satu baris per pegawai, format: Nama | NIP | Keterangan' },
      { name: 'lampiran', label: 'Lampiran Undangan / Dasar Tugas (Opsional)', type: 'file', required: false, fullWidth: true },
    ],
  },
  {
    id: 'surat-pengantar-lomba',
    kategori: 'guru',
    kodeRingkas: 'LMB',
    unit_tujuan: 'Kesiswaan/SIS',
    title: 'Surat Pengantar Lomba / Dispensasi',
    shortDesc: 'Pengajuan surat pengantar delegasi lomba atau dispensasi kegiatan siswa dan pembina.',
    fields: [
      { name: 'nama', label: 'Nama Pembina / Penanggung Jawab', type: 'text', required: true, placeholder: 'Nama lengkap pembina' },
      { name: 'nip', label: 'NIP', type: 'text', required: true, placeholder: 'NIP pegawai' },
      { name: 'no_hp', label: 'Nomor WhatsApp', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
      { name: 'nama_kegiatan', label: 'Nama Lomba / Kompetisi', type: 'text', required: true, fullWidth: true, placeholder: 'Contoh: LKS Cybersecurity Nasional 2026' },
      { name: 'penyelenggara', label: 'Penyelenggara & Lokasi Lomba', type: 'text', required: true, fullWidth: true, placeholder: 'Contoh: Puspresnas · Semarang' },
      { name: 'tgl_pelaksanaan', label: 'Tanggal Pelaksanaan', type: 'date', required: true },
      { name: 'peserta_tambahan', label: 'Daftar Siswa Peserta (Nama & Kelas)', type: 'textarea', required: true, fullWidth: true, placeholder: '1. Nama Siswa (XI PPLG 1)\n2. Nama Siswa (XI TJKT 2)' },
      { name: 'lampiran', label: 'Lampiran Juknis / Undangan Lomba (Opsional)', type: 'file', required: false, fullWidth: true },
    ],
  },
  {
    id: 'surat-siswa-aktif',
    kategori: 'siswa-alumni',
    kodeRingkas: 'SSA',
    unit_tujuan: 'Kesiswaan/SIS',
    title: 'Surat Keterangan Siswa Aktif',
    shortDesc: 'Keterangan resmi berstatus peserta didik aktif SMK Telkom Purwokerto sesuai template resmi sekolah.',
    fields: [
      { name: 'nama', label: 'Nama Peserta Didik', type: 'text', required: true, placeholder: 'Nama lengkap sesuai rapor / akta' },
      { name: 'tempat_tanggal_lahir', label: 'Tempat, Tanggal Lahir', type: 'text', required: true, placeholder: 'Contoh: Banyumas, 12 Mei 2008' },
      { name: 'nama_orang_tua', label: 'Nama Orang Tua', type: 'text', required: true, placeholder: 'Nama lengkap orang tua / wali' },
      { name: 'nis_nisn', label: 'NIS / NISN', type: 'text', required: true, placeholder: 'Contoh: 541261004 / 0091234567' },
      { name: 'kelas_program', label: 'Kelas / Program Keahlian', type: 'text', required: true, placeholder: 'Contoh: XI PPLG 2 / Pengembangan Perangkat Lunak dan Gim' },
      { name: 'tahun_pelajaran', label: 'Tahun Pelajaran', type: 'text', required: true, defaultValue: '2025/2026', placeholder: 'Contoh: 2025/2026' },
      { name: 'alamat', label: 'Alamat Lengkap', type: 'text', required: true, fullWidth: true, placeholder: 'Alamat lengkap sesuai KK / domisili' },
      { name: 'nama_sekolah', label: 'Nama Sekolah', type: 'text', required: true, defaultValue: 'SMK Telkom Purwokerto', placeholder: 'SMK Telkom Purwokerto' },
      { name: 'no_hp', label: 'Nomor WhatsApp Aktif', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
    ],
  },
  {
    id: 'pengganti-kartu-pelajar',
    kategori: 'siswa-alumni',
    kodeRingkas: 'PKP',
    unit_tujuan: 'Kesiswaan/SIS',
    title: 'Surat Pengganti Kartu Pelajar',
    shortDesc: 'Surat keterangan resmi pengganti sementara kartu pelajar SMK Telkom Purwokerto sesuai template resmi sekolah.',
    fields: [
      { name: 'nama', label: 'Nama Peserta Didik', type: 'text', required: true, placeholder: 'Nama lengkap sesuai rapor / akta' },
      { name: 'tempat_tanggal_lahir', label: 'Tempat, Tanggal Lahir', type: 'text', required: true, placeholder: 'Contoh: Banyumas, 12 Mei 2008' },
      { name: 'nama_orang_tua', label: 'Nama Orang Tua', type: 'text', required: true, placeholder: 'Nama lengkap orang tua / wali' },
      { name: 'nis_nisn', label: 'NIS / NISN', type: 'text', required: true, placeholder: 'Contoh: 541261004 / 0091234567' },
      { name: 'kelas_program', label: 'Kelas / Program Keahlian', type: 'text', required: true, placeholder: 'Contoh: X TJKT 1 / Teknik Jaringan Komputer dan Telekomunikasi' },
      { name: 'tahun_pelajaran', label: 'Tahun Pelajaran', type: 'text', required: true, defaultValue: '2025/2026', placeholder: 'Contoh: 2025/2026' },
      { name: 'alamat', label: 'Alamat Lengkap', type: 'text', required: true, fullWidth: true, placeholder: 'Alamat lengkap sesuai KK / domisili' },
      { name: 'nama_sekolah', label: 'Nama Sekolah', type: 'text', required: true, defaultValue: 'SMK Telkom Purwokerto', placeholder: 'SMK Telkom Purwokerto' },
      { name: 'no_hp', label: 'Nomor WhatsApp Aktif', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
    ],
  },
  {
    id: 'tidak-ada-un',
    kategori: 'siswa-alumni',
    kodeRingkas: 'SKHUN',
    unit_tujuan: 'Kurikulum/KUR',
    title: 'Surat Keterangan Tidak Ada UN / SKHUN',
    shortDesc: 'Surat keterangan resmi peniadaan Ujian Nasional (UN) dan SKHUN bagi lulusan sesuai template resmi SMK Telkom Purwokerto.',
    fields: [
      { name: 'nama', label: 'Nama Peserta Didik', type: 'text', required: true, placeholder: 'Nama lengkap sesuai ijazah' },
      { name: 'tempat_tanggal_lahir', label: 'Tempat, Tanggal Lahir', type: 'text', required: true, placeholder: 'Contoh: Banyumas, 12 Mei 2007' },
      { name: 'nis_nisn', label: 'NIS / NISN', type: 'text', required: true, placeholder: 'Contoh: 541221004 / 0071234567' },
      { name: 'program_keahlian', label: 'Program Keahlian', type: 'text', required: true, placeholder: 'Contoh: Pengembangan Perangkat Lunak dan Gim' },
      { name: 'kompetensi_keahlian', label: 'Kompetensi Keahlian', type: 'text', required: true, placeholder: 'Contoh: Rekayasa Perangkat Lunak' },
      { name: 'nama_sekolah', label: 'Nama Sekolah', type: 'text', required: true, defaultValue: 'SMK Telkom Purwokerto', placeholder: 'SMK Telkom Purwokerto' },
      { name: 'tahun_ajaran', label: 'Tahun Ajaran Kelulusan', type: 'text', required: true, placeholder: 'Contoh: 2024/2025' },
      { name: 'nomor_ijazah', label: 'Nomor Ijazah', type: 'text', required: true, placeholder: 'Contoh: M-SMK/K13-3/24/0123456' },
      { name: 'tanggal_ijazah', label: 'Tanggal Ijazah', type: 'text', required: true, placeholder: 'Contoh: 06 Mei 2025' },
      { name: 'no_hp', label: 'Nomor WhatsApp Aktif', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
      { name: 'lampiran', label: 'Scan Ijazah (Opsional)', type: 'file', required: false, fullWidth: true },
    ],
  },
  {
    id: 'surat-skkb-telu',
    kategori: 'siswa-alumni',
    kodeRingkas: 'SKKB-TELU',
    unit_tujuan: 'Kesiswaan/SIS',
    title: 'Surat SKKB Tel-U',
    shortDesc: 'Surat Keterangan Berkelakuan Baik (SKKB) bagi lulusan untuk persyaratan pendaftaran Telkom University (Tel-U) sesuai template resmi sekolah.',
    fields: [
      { name: 'nama', label: 'Nama Peserta Didik', type: 'text', required: true, placeholder: 'Nama lengkap sesuai ijazah' },
      { name: 'tempat_tanggal_lahir', label: 'Tempat, Tanggal Lahir', type: 'text', required: true, placeholder: 'Contoh: Banyumas, 12 Mei 2007' },
      { name: 'nama_orang_tua', label: 'Nama Orang Tua', type: 'text', required: true, placeholder: 'Nama lengkap orang tua / wali' },
      { name: 'nis_nisn', label: 'NIS / NISN', type: 'text', required: true, placeholder: 'Contoh: 541221004 / 0071234567' },
      { name: 'kelas_program', label: 'Kelas / Program Keahlian', type: 'text', required: true, placeholder: 'Contoh: XII PPLG 3 / Pengembangan Perangkat Lunak dan Gim' },
      { name: 'tahun_pelajaran', label: 'Tahun Pelajaran Kelulusan', type: 'text', required: true, placeholder: 'Contoh: 2025/2026' },
      { name: 'alamat', label: 'Alamat Lengkap', type: 'text', required: true, fullWidth: true, placeholder: 'Alamat lengkap sesuai KK / KTP' },
      { name: 'nama_sekolah', label: 'Nama Sekolah', type: 'text', required: true, defaultValue: 'SMK Telkom Purwokerto', placeholder: 'SMK Telkom Purwokerto' },
      { name: 'npsn', label: 'NPSN Sekolah', type: 'text', required: true, defaultValue: '20301902', placeholder: '20301902' },
      { name: 'keperluan', label: 'Keperluan Surat', type: 'text', required: true, defaultValue: 'Calon Mahasiswa Baru', placeholder: 'Contoh: Calon Mahasiswa Baru' },
      { name: 'no_hp', label: 'Nomor WhatsApp Aktif', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
    ],
  },
  {
    id: 'surat-skkb-utbk',
    kategori: 'siswa-alumni',
    kodeRingkas: 'SKKB-UTBK',
    unit_tujuan: 'Kesiswaan/SIS',
    title: 'Surat SKKB UTBK',
    shortDesc: 'Surat Keterangan Berkelakuan Baik (SKKB) siswa aktif (dengan kotak tempat pas foto 4x6) untuk persyaratan pendaftaran UTBK-SNBT / PTN.',
    fields: [
      { name: 'nama', label: 'Nama Peserta Didik', type: 'text', required: true, placeholder: 'Nama lengkap sesuai rapor / KK' },
      { name: 'tempat_tanggal_lahir', label: 'Tempat, Tanggal Lahir', type: 'text', required: true, placeholder: 'Contoh: Banyumas, 12 Mei 2008' },
      { name: 'nama_orang_tua', label: 'Nama Orang Tua', type: 'text', required: true, placeholder: 'Nama lengkap orang tua / wali' },
      { name: 'nis_nisn', label: 'NIS / NISN', type: 'text', required: true, placeholder: 'Contoh: 541231004 / 0081234567' },
      { name: 'kelas_program', label: 'Kelas / Program Keahlian', type: 'text', required: true, placeholder: 'Contoh: XII TJKT 1 / Teknik Jaringan Komputer dan Telekomunikasi' },
      { name: 'tingkat_kelas', label: 'Duduk di Kelas (Tingkat Kelas)', type: 'text', required: true, placeholder: 'Contoh: XII (Dua Belas) atau XII TJKT 1' },
      { name: 'alamat', label: 'Alamat Lengkap', type: 'text', required: true, fullWidth: true, placeholder: 'Alamat lengkap sesuai KK / domisili' },
      { name: 'no_hp', label: 'No. Telp. / HP', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
      { name: 'tahun_pelajaran', label: 'Tahun Pelajaran', type: 'text', required: true, defaultValue: '2025/2026', placeholder: 'Contoh: 2025/2026' },
      { name: 'nama_sekolah', label: 'Nama Sekolah', type: 'text', required: true, defaultValue: 'SMK Telkom Purwokerto', placeholder: 'SMK Telkom Purwokerto' },
      { name: 'npsn', label: 'NPSN Sekolah', type: 'text', required: true, defaultValue: '20301902', placeholder: '20301902' },
      { name: 'keperluan', label: 'Keperluan Surat', type: 'text', required: true, fullWidth: true, defaultValue: 'Calon Mahasiswa Baru', placeholder: 'Contoh: Calon Mahasiswa Baru (UTBK-SNBT)' },
    ],
  },
  {
    id: 'surat-skkb-alumni',
    kategori: 'siswa-alumni',
    kodeRingkas: 'SKKB-ALM',
    unit_tujuan: 'Kesiswaan/SIS',
    title: 'Surat SKKB Alumni',
    shortDesc: 'Surat Keterangan Berkelakuan Baik (SKKB) resmi bagi alumni / lulusan SMK Telkom Purwokerto sesuai template resmi sekolah.',
    fields: [
      { name: 'nama', label: 'Nama Alumni / Peserta Didik', type: 'text', required: true, placeholder: 'Nama lengkap sesuai ijazah' },
      { name: 'tempat_tanggal_lahir', label: 'Tempat, Tanggal Lahir', type: 'text', required: true, placeholder: 'Contoh: Banyumas, 12 Mei 2007' },
      { name: 'nama_orang_tua', label: 'Nama Orang Tua', type: 'text', required: true, placeholder: 'Nama lengkap orang tua / wali' },
      { name: 'nis_nisn', label: 'NIS / NISN', type: 'text', required: true, placeholder: 'Contoh: 541221004 / 0071234567' },
      { name: 'jurusan', label: 'Jurusan', type: 'text', required: true, placeholder: 'Contoh: Rekayasa Perangkat Lunak (RPL)' },
      { name: 'program_keahlian', label: 'Program Keahlian', type: 'text', required: true, placeholder: 'Contoh: Pengembangan Perangkat Lunak dan Gim' },
      { name: 'alamat', label: 'Alamat Lengkap', type: 'text', required: true, fullWidth: true, placeholder: 'Alamat lengkap sesuai KK / KTP' },
      { name: 'tahun_pelajaran', label: 'Tahun Pelajaran', type: 'text', required: true, placeholder: 'Contoh: 2024/2025' },
      { name: 'tahun_lulus', label: 'Tahun Lulus', type: 'text', required: true, placeholder: 'Contoh: 2025' },
      { name: 'nama_sekolah', label: 'Nama Sekolah', type: 'text', required: true, defaultValue: 'SMK Telkom Purwokerto', placeholder: 'SMK Telkom Purwokerto' },
      { name: 'npsn', label: 'NPSN Sekolah', type: 'text', required: true, defaultValue: '20301902', placeholder: '20301902' },
      { name: 'keperluan', label: 'Keperluan Surat', type: 'text', required: true, fullWidth: true, placeholder: 'Contoh: Beasiswa MEXT / Melamar Pekerjaan / Pendaftaran Kuliah' },
      { name: 'no_hp', label: 'Nomor WhatsApp Aktif', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
    ],
  },
  {
    id: 'permintaan-surat-mahasiswa',
    kategori: 'mahasiswa',
    kodeRingkas: 'MHS-OBS',
    unit_tujuan: 'Humas/HUM',
    title: 'Surat Mahasiswa Observasi',
    shortDesc: 'Surat keterangan selesai melaksanakan observasi di SMK Telkom Purwokerto sesuai template resmi sekolah.',
    fields: [
      { name: 'nama', label: 'Nama Mahasiswa / Peserta', type: 'text', required: true, placeholder: 'Nama lengkap mahasiswa' },
      { name: 'lembaga', label: 'Lembaga / Universitas', type: 'text', required: true, placeholder: 'Contoh: Universitas Muhammadiyah Purwokerto' },
      { name: 'nim_semester', label: 'NIM / Semester', type: 'text', required: true, placeholder: 'Contoh: 2201010012 / Semester 6' },
      { name: 'fakultas_prodi', label: 'Fakultas / Prodi', type: 'text', required: true, placeholder: 'Contoh: Fakultas Teknik / S1 Informatika' },
      { name: 'tahun_akademik', label: 'Tahun Akademik', type: 'text', required: true, placeholder: 'Contoh: 2025/2026' },
      { name: 'nama_kegiatan', label: 'Nama Kegiatan Observasi', type: 'text', required: true, defaultValue: 'Observasi Pendahuluan', placeholder: 'Contoh: Observasi Pendahuluan' },
      { name: 'nama_sekolah', label: 'Nama Sekolah', type: 'text', required: true, defaultValue: 'SMK Telkom Purwokerto', placeholder: 'SMK Telkom Purwokerto' },
      { name: 'hari_tanggal', label: 'Hari / Tanggal Kegiatan', type: 'text', required: true, placeholder: 'Contoh: Kamis, 10 Desember 2026' },
      { name: 'narasumber', label: 'Narasumber', type: 'text', required: true, placeholder: 'Contoh: Arif Munandar, S.Si' },
      { name: 'mapel_diampu', label: 'Mapel yang Diampu', type: 'text', required: true, placeholder: 'Contoh: Pemrograman Web & Perangkat Bergerak' },
      { name: 'no_hp', label: 'Nomor WhatsApp Aktif', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
      { name: 'lampiran', label: 'Upload Surat Pengantar Observasi dari Kampus (Opsional)', type: 'file', required: false, fullWidth: true },
    ],
  },
  {
    id: 'mahasiswa-penelitian',
    kategori: 'mahasiswa',
    kodeRingkas: 'MHS-PEN',
    unit_tujuan: 'Humas/HUM',
    title: 'Mahasiswa Penelitian',
    shortDesc: 'Surat keterangan selesai melaksanakan Penelitian / Riset Individu di SMK Telkom Purwokerto sesuai template resmi sekolah.',
    fields: [
      { name: 'nama', label: 'Nama Mahasiswa / Peneliti', type: 'text', required: true, placeholder: 'Nama lengkap mahasiswa peneliti' },
      { name: 'lembaga', label: 'Lembaga / Universitas', type: 'text', required: true, placeholder: 'Contoh: Telkom University Purwokerto' },
      { name: 'nim_semester', label: 'NIM / Semester', type: 'text', required: true, placeholder: 'Contoh: 22102045 / Semester 7' },
      { name: 'fakultas_prodi', label: 'Fakultas / Prodi', type: 'text', required: true, placeholder: 'Contoh: Fakultas Informatika / S1 RPL' },
      { name: 'tahun_akademik', label: 'Tahun Akademik', type: 'text', required: true, placeholder: 'Contoh: 2025/2026' },
      { name: 'nama_sekolah', label: 'Nama Sekolah', type: 'text', required: true, defaultValue: 'SMK Telkom Purwokerto', placeholder: 'SMK Telkom Purwokerto' },
      { name: 'hari_tanggal', label: 'Hari / Tanggal Kegiatan', type: 'text', required: true, placeholder: 'Contoh: 01 s.d. 10 Desember 2026' },
      { name: 'narasumber', label: 'Narasumber', type: 'text', required: true, placeholder: 'Contoh: Agung Restu Saputra, S.Kom' },
      { name: 'mapel_diampu', label: 'Mapel yang Diampu', type: 'text', required: true, placeholder: 'Contoh: Dasar-Dasar PPLG' },
      { name: 'no_hp', label: 'Nomor WhatsApp Aktif', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
      { name: 'lampiran', label: 'Upload Surat Pengantar Penelitian dari Kampus (Opsional)', type: 'file', required: false, fullWidth: true },
    ],
  },
];

export function getSchemasByKategori(kategori) {
  return LAYANAN_SURAT_SCHEMAS.filter((s) => s.kategori === kategori);
}

export function parseDetailIsian(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.filter((item) => item && (item.label || item.value));
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter((item) => item && (item.label || item.value));
      }
    } catch {
      return [{ label: 'Keterangan', value: trimmed }];
    }
  }
  return [];
}
