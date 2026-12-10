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
    shortDesc: 'Keterangan resmi berstatus siswa aktif SMK Telkom Purwokerto untuk keperluan beasiswa, tunjangan orang tua, atau lomba.',
    fields: [
      { name: 'nama', label: 'Nama Lengkap Siswa', type: 'text', required: true, placeholder: 'Sesuai akta / ijazah' },
      { name: 'nis_nisn', label: 'NIS / NISN', type: 'text', required: true, placeholder: 'Contoh: 541261004 / 009xxxxxxx' },
      { name: 'kelas', label: 'Kelas', type: 'text', required: true, placeholder: 'Contoh: XI PPLG 2' },
      { name: 'no_hp', label: 'Nomor WhatsApp Aktif', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
      { name: 'keperluan', label: 'Keperluan Pengajuan Surat', type: 'textarea', required: true, fullWidth: true, placeholder: 'Contoh: Persyaratan tunjangan gaji orang tua / pendaftaran beasiswa' },
      { name: 'lampiran', label: 'Foto Kartu Pelajar / Pendukung (Opsional)', type: 'file', required: false, fullWidth: true },
    ],
  },
  {
    id: 'pengganti-kartu-pelajar',
    kategori: 'siswa-alumni',
    kodeRingkas: 'PKP',
    unit_tujuan: 'Kesiswaan/SIS',
    title: 'Surat Pengganti Kartu Pelajar',
    shortDesc: 'Surat keterangan sementara pengganti kartu pelajar yang hilang, rusak, atau masih dalam proses cetak.',
    fields: [
      { name: 'nama', label: 'Nama Lengkap Siswa', type: 'text', required: true, placeholder: 'Nama lengkap sesuai rapor' },
      { name: 'nis_nisn', label: 'NIS / NISN', type: 'text', required: true, placeholder: 'Nomor Induk Siswa' },
      { name: 'kelas', label: 'Kelas', type: 'text', required: true, placeholder: 'Contoh: X TJKT 1' },
      { name: 'no_hp', label: 'Nomor WhatsApp', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
      { name: 'keperluan', label: 'Alasan & Keperluan', type: 'textarea', required: true, fullWidth: true, placeholder: 'Contoh: Kartu pelajar hilang, diperlukan untuk verifikasi lomba' },
    ],
  },
  {
    id: 'tidak-ada-un',
    kategori: 'siswa-alumni',
    kodeRingkas: 'SKHUN',
    unit_tujuan: 'Kurikulum/KUR',
    title: 'Surat Keterangan Tidak Ada UN / SKHUN',
    shortDesc: 'Surat keterangan resmi peniadaan Ujian Nasional (UN) dan SKHUN bagi lulusan sesuai kebijakan Kemendikbudristek.',
    fields: [
      { name: 'nama', label: 'Nama Lengkap', type: 'text', required: true, placeholder: 'Sesuai ijazah SMK' },
      { name: 'nis_nisn', label: 'NIS / NISN', type: 'text', required: true, placeholder: 'NIS / NISN' },
      { name: 'tahun_lulus', label: 'Tahun Lulus', type: 'text', required: true, placeholder: 'Contoh: 2025' },
      { name: 'no_hp', label: 'Nomor WhatsApp', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
      { name: 'keperluan', label: 'Keperluan', type: 'textarea', required: true, fullWidth: true, placeholder: 'Contoh: Persyaratan pemberkasan kuliah / melamar kerja' },
      { name: 'lampiran', label: 'Scan Ijazah (Opsional)', type: 'file', required: false, fullWidth: true },
    ],
  },
  {
    id: 'surat-skkb',
    kategori: 'siswa-alumni',
    kodeRingkas: 'SKKB',
    unit_tujuan: 'Kesiswaan/SIS',
    title: 'Surat Keterangan Berkelakuan Baik (SKKB)',
    shortDesc: 'Surat keterangan catatan perilaku baik selama menempuh pendidikan di SMK Telkom Purwokerto.',
    fields: [
      { name: 'nama', label: 'Nama Lengkap', type: 'text', required: true, placeholder: 'Nama lengkap siswa/alumni' },
      { name: 'nis_nisn', label: 'NIS / NISN', type: 'text', required: true, placeholder: 'NIS / NISN' },
      { name: 'kelas', label: 'Kelas / Tahun Lulus', type: 'text', required: true, placeholder: 'Contoh: XII PPLG 3 atau Alumni 2025' },
      { name: 'no_hp', label: 'Nomor WhatsApp', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
      { name: 'keperluan', label: 'Keperluan SKKB', type: 'textarea', required: true, fullWidth: true, placeholder: 'Contoh: Pendaftaran PTN / sekolah kedinasan / seleksi kerja' },
    ],
  },
  {
    id: 'rekomendasi-digiup',
    kategori: 'siswa-alumni',
    kodeRingkas: 'DIGIUP',
    unit_tujuan: 'Kurikulum/KUR',
    title: 'Surat Rekomendasi DIGI UP',
    shortDesc: 'Surat rekomendasi resmi sekolah untuk pendaftaran dan sertifikasi program Telkom DIGI UP.',
    fields: [
      { name: 'nama', label: 'Nama Lengkap Siswa', type: 'text', required: true, placeholder: 'Nama lengkap siswa' },
      { name: 'nis_nisn', label: 'NIS / NISN', type: 'text', required: true, placeholder: 'NIS / NISN' },
      { name: 'kelas', label: 'Kelas', type: 'text', required: true, placeholder: 'Contoh: XI PPLG 1' },
      { name: 'no_hp', label: 'Nomor WhatsApp', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
      { name: 'keperluan', label: 'Bidang Sertifikasi DIGI UP yang Dipilih', type: 'text', required: true, fullWidth: true, placeholder: 'Contoh: Junior Web Developer / Network Administrator / Cyber Security' },
    ],
  },
  {
    id: 'surat-alumni',
    kategori: 'siswa-alumni',
    kodeRingkas: 'ALM',
    unit_tujuan: 'Umum/UM',
    title: 'Surat Keterangan Alumni & Legalisir',
    shortDesc: 'Permohonan surat keterangan alumni, keterangan kesalahan penulisan ijazah, atau layanan administrasi lulusan.',
    fields: [
      { name: 'nama', label: 'Nama Lengkap Alumni', type: 'text', required: true, placeholder: 'Sesuai ijazah' },
      { name: 'tahun_lulus', label: 'Tahun Lulus & Jurusan', type: 'text', required: true, placeholder: 'Contoh: 2024 · RPL' },
      { name: 'no_hp', label: 'Nomor WhatsApp', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
      { name: 'keperluan', label: 'Jenis Surat & Keperluan', type: 'textarea', required: true, fullWidth: true, placeholder: 'Jelaskan jenis surat alumni yang diajukan dan keperluannya' },
      { name: 'lampiran', label: 'Scan Ijazah / Dokumen Pendukung (Opsional)', type: 'file', required: false, fullWidth: true },
    ],
  },
  {
    id: 'permintaan-surat-mahasiswa',
    kategori: 'mahasiswa',
    kodeRingkas: 'MHS',
    unit_tujuan: 'Humas/HUM',
    title: 'Permintaan Surat Mahasiswa (Observasi / Penelitian / Magang)',
    shortDesc: 'Pengajuan surat balasan observasi, penelitian skripsi, wawancara, atau praktik mengajar (PLP/Magang) di SMK Telkom Purwokerto.',
    fields: [
      { name: 'nama', label: 'Nama Lengkap Mahasiswa', type: 'text', required: true, placeholder: 'Nama lengkap mahasiswa' },
      { name: 'nim', label: 'NIM / NPM', type: 'text', required: true, placeholder: 'Nomor Induk Mahasiswa' },
      { name: 'universitas', label: 'Perguruan Tinggi & Program Studi', type: 'text', required: true, fullWidth: true, placeholder: 'Contoh: Telkom University Purwokerto · S1 Informatika' },
      { name: 'no_hp', label: 'Nomor WhatsApp Aktif', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
      { name: 'permintaan_surat', label: 'Jenis Permintaan Surat', type: 'radio', required: true, fullWidth: true, options: ['Izin Observasi / Wawancara', 'Izin Penelitian / Skripsi', 'Izin Magang / PLP / PPL', 'Surat Keterangan Selesai Penelitian'] },
      { name: 'keperluan', label: 'Judul Penelitian / Rincian Keperluan', type: 'textarea', required: true, fullWidth: true, placeholder: 'Tuliskan judul penelitian atau rencana jadwal kegiatan' },
      { name: 'lampiran', label: 'Upload Surat Pengantar Kampus (PDF/Foto)', type: 'file', required: false, fullWidth: true },
    ],
  },
  {
    id: 'pengambilan-surat-mahasiswa',
    kategori: 'mahasiswa',
    kodeRingkas: 'PMHS',
    unit_tujuan: 'Humas/HUM',
    title: 'Pengambilan Surat Mahasiswa',
    shortDesc: 'Konfirmasi pengambilan surat balasan penelitian, surat selesai magang/PLP, atau dokumen mahasiswa yang telah diterbitkan Tata Usaha.',
    fields: [
      { name: 'nama', label: 'Nama Lengkap Mahasiswa', type: 'text', required: true, placeholder: 'Nama lengkap mahasiswa' },
      { name: 'nim', label: 'NIM / NPM', type: 'text', required: true, placeholder: 'Nomor Induk Mahasiswa' },
      { name: 'universitas', label: 'Perguruan Tinggi', type: 'text', required: true, fullWidth: true, placeholder: 'Nama kampus / fakultas' },
      { name: 'no_hp', label: 'Nomor WhatsApp Aktif', type: 'text', required: true, placeholder: '08xxxxxxxxxx' },
      { name: 'surat_diminta', label: 'Surat yang Akan Diambil', type: 'text', required: true, fullWidth: true, placeholder: 'Contoh: Surat Balasan Izin Penelitian / Surat Selesai Magang' },
      { name: 'keperluan', label: 'Catatan Jadwal Pengambilan / Metode (Cetak / PDF)', type: 'textarea', required: false, fullWidth: true, placeholder: 'Contoh: Diambil di loket TU hari Kamis pukul 10.00 WIB' },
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
