import {
  Award,
  BookOpen,
  ClipboardCheck,
  FileCheck2,
  FilePlus2,
  FileSignature,
  FileText,
  GraduationCap,
  Inbox,
  KeyRound,
  Layers,
  LayoutGrid,
  LogOut,
  ScrollText,
  Send,
  ShieldCheck,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import MobileKaryawanMenu from './MobileKaryawanMenu';

function navItemClass(isActive) {
  return `group w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all duration-200 whitespace-nowrap cursor-pointer ${
    isActive
      ? 'telkom-sheen bg-gradient-to-r from-[#CD0B20] via-[#D81128] to-[#B5081B] text-white font-semibold shadow-[0_10px_22px_-8px_rgba(205,11,32,0.55)] translate-x-0.5'
      : 'text-zinc-600 hover:bg-red-50/80 hover:text-[#CD0B20] hover:translate-x-0.5 font-medium'
  }`;
}

function navIconClass(isActive) {
  return `w-[17px] h-[17px] shrink-0 transition-transform duration-200 ${
    isActive ? 'text-white scale-105' : 'text-zinc-400 group-hover:text-[#CD0B20] group-hover:scale-110'
  }`;
}

function renderPendingBadge(pendingCount, isActive = false) {
  if (pendingCount > 0) {
    return (
      <span
        title={`${pendingCount} item menunggu tindak lanjut`}
        className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full font-mono text-[11px] font-bold tabular-nums shrink-0 ${
          isActive
            ? 'bg-white/25 text-white ring-1 ring-white/30'
            : 'bg-red-50 text-[#CD0B20] border border-red-200/80'
        }`}
      >
        {pendingCount > 99 ? '99+' : pendingCount}
      </span>
    );
  }
  return null;
}

const SECTION_LABEL_CLASS =
  'px-3.5 text-[10.5px] font-bold tracking-[0.14em] uppercase text-zinc-400 mb-2';

export default function DashboardSidebar({
  user,
  activeView,
  defaultHomeView,
  isKepsek,
  isWaka,
  isKepalaTU,
  isPustakawan = false,
  isStafUnit,
  canManageAdmin,
  tagihanPerpusCount = 0,
  kelolaTagihanCount = 0,
  notifBadges,
  myPendingSuratCount,
  mobileNavOpen,
  onCloseMobileNav,
  onNavigate,
  onOpenTutorial,
  onGoToLobby,
  onOpenChangePassword,
  onLogout,
}) {
  const renderSuratMasukKeluarLinks = () => (
    <>
      <button
        type="button"
        onClick={() => onNavigate('agenda-masuk', 'ALL')}
        aria-current={activeView === 'agenda-masuk' ? 'page' : undefined}
        className={navItemClass(activeView === 'agenda-masuk')}
      >
        <span className="flex items-center gap-3 min-w-0">
          <Inbox className={navIconClass(activeView === 'agenda-masuk')} aria-hidden="true" />
          <span className="truncate">Surat Masuk</span>
        </span>
        {renderPendingBadge(notifBadges.suratMasuk, activeView === 'agenda-masuk')}
      </button>

      <button
        type="button"
        onClick={() => onNavigate('agenda-keluar', 'ALL')}
        aria-current={activeView === 'agenda-keluar' ? 'page' : undefined}
        className={navItemClass(activeView === 'agenda-keluar')}
      >
        <span className="flex items-center gap-3 min-w-0">
          <Send className={navIconClass(activeView === 'agenda-keluar')} aria-hidden="true" />
          <span className="truncate">Surat Keluar</span>
        </span>
        {renderPendingBadge(notifBadges.suratKeluar, activeView === 'agenda-keluar')}
      </button>
    </>
  );

  const renderContent = () => (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-7">
        {isKepsek ? (
          <div className="space-y-7">
            <section aria-label="Navigasi Kepala Sekolah" className="space-y-1">
              <p className={SECTION_LABEL_CLASS}>Disposisi Pimpinan</p>
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => onNavigate('meja-kepsek')}
                  aria-current={activeView === 'meja-kepsek' ? 'page' : undefined}
                  className={navItemClass(activeView === 'meja-kepsek')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Award className={navIconClass(activeView === 'meja-kepsek')} aria-hidden="true" />
                    <span className="truncate">Meja Disposisi</span>
                  </span>
                  {renderPendingBadge(notifBadges.mejaKepsek)}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('disposisi')}
                  aria-current={activeView === 'disposisi' ? 'page' : undefined}
                  className={navItemClass(activeView === 'disposisi')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <FileCheck2 className={navIconClass(activeView === 'disposisi')} aria-hidden="true" />
                    <span className="truncate">Pantau Disposisi</span>
                  </span>
                  {renderPendingBadge(notifBadges.disposisi)}
                </button>
              </nav>
            </section>

            <section aria-label="Data Induk Sekolah" className="space-y-1">
              <p className={SECTION_LABEL_CLASS}>Data Induk</p>
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => onNavigate('data-siswa')}
                  aria-current={activeView === 'data-siswa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'data-siswa')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <GraduationCap className={navIconClass(activeView === 'data-siswa')} aria-hidden="true" />
                    <span className="truncate">Data Siswa</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('data-guru')}
                  aria-current={activeView === 'data-guru' ? 'page' : undefined}
                  className={navItemClass(activeView === 'data-guru')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <UserCheck className={navIconClass(activeView === 'data-guru')} aria-hidden="true" />
                    <span className="truncate">Data Guru &amp; TPA</span>
                  </span>
                </button>
              </nav>
            </section>
          </div>
        ) : isPustakawan ? (
          <div className="space-y-7">
            <section aria-label="Perpustakaan" className="space-y-1">
              <p className={SECTION_LABEL_CLASS}>Perpustakaan</p>
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => onNavigate('tagihan-perpustakaan')}
                  aria-current={activeView === 'tagihan-perpustakaan' ? 'page' : undefined}
                  className={navItemClass(activeView === 'tagihan-perpustakaan')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <BookOpen
                      className={navIconClass(activeView === 'tagihan-perpustakaan')}
                      aria-hidden="true"
                    />
                    <span className="truncate">Tagihan Buku Perpus</span>
                  </span>
                  {renderPendingBadge(tagihanPerpusCount, activeView === 'tagihan-perpustakaan')}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('data-siswa')}
                  aria-current={activeView === 'data-siswa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'data-siswa')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <GraduationCap
                      className={navIconClass(activeView === 'data-siswa')}
                      aria-hidden="true"
                    />
                    <span className="truncate">Data Siswa</span>
                  </span>
                </button>
              </nav>
            </section>

            <section aria-label="Layanan Pegawai" className="space-y-1">
              <p className={SECTION_LABEL_CLASS}>Layanan Pegawai</p>
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => onNavigate('agenda-keluar', 'ALL')}
                  aria-current={activeView === 'agenda-keluar' ? 'page' : undefined}
                  className={navItemClass(activeView === 'agenda-keluar')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Send className={navIconClass(activeView === 'agenda-keluar')} aria-hidden="true" />
                    <span className="truncate">Surat Keluar</span>
                  </span>
                  {renderPendingBadge(notifBadges.suratKeluar, activeView === 'agenda-keluar')}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('pengajuan-surat')}
                  aria-current={activeView === 'pengajuan-surat' ? 'page' : undefined}
                  className={navItemClass(activeView === 'pengajuan-surat')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <FilePlus2
                      className={navIconClass(activeView === 'pengajuan-surat')}
                      aria-hidden="true"
                    />
                    <span className="truncate">Pengajuan Surat</span>
                  </span>
                  {renderPendingBadge(myPendingSuratCount, activeView === 'pengajuan-surat')}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('sertifikat-guru-tpa')}
                  aria-current={activeView === 'sertifikat-guru-tpa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'sertifikat-guru-tpa')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Award
                      className={navIconClass(activeView === 'sertifikat-guru-tpa')}
                      aria-hidden="true"
                    />
                    <span className="truncate">Sertifikat</span>
                  </span>
                  {renderPendingBadge(notifBadges.sertifikat, activeView === 'sertifikat-guru-tpa')}
                </button>
              </nav>
            </section>
          </div>
        ) : isWaka ? (
          <div className="space-y-7">
            <section aria-label="Persuratan & Disposisi Waka" className="space-y-1">
              <p className={SECTION_LABEL_CLASS}>Persuratan &amp; Disposisi</p>
              <nav className="space-y-1">
                {renderSuratMasukKeluarLinks()}

                <button
                  type="button"
                  onClick={() => onNavigate('pengantar-lomba')}
                  aria-current={activeView === 'pengantar-lomba' ? 'page' : undefined}
                  className={navItemClass(activeView === 'pengantar-lomba')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Trophy className={navIconClass(activeView === 'pengantar-lomba')} aria-hidden="true" />
                    <span className="truncate">Pengantar Lomba/Kegiatan Siswa</span>
                  </span>
                  {renderPendingBadge(notifBadges.pengantarLomba)}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('dispen-siswa')}
                  aria-current={activeView === 'dispen-siswa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'dispen-siswa')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <ScrollText className={navIconClass(activeView === 'dispen-siswa')} aria-hidden="true" />
                    <span className="truncate">Surat Dispen Siswa</span>
                  </span>
                  {renderPendingBadge(notifBadges.dispenSiswa)}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('disposisi-unit')}
                  aria-current={activeView === 'disposisi-unit' ? 'page' : undefined}
                  className={navItemClass(activeView === 'disposisi-unit')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <ClipboardCheck className={navIconClass(activeView === 'disposisi-unit')} aria-hidden="true" />
                    <span className="truncate">ACC &amp; Disposisi</span>
                  </span>
                  {renderPendingBadge(notifBadges.disposisiUnit)}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('disposisi')}
                  aria-current={activeView === 'disposisi' ? 'page' : undefined}
                  className={navItemClass(activeView === 'disposisi')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <FileCheck2 className={navIconClass(activeView === 'disposisi')} aria-hidden="true" />
                    <span className="truncate">Pantau Disposisi</span>
                  </span>
                  {renderPendingBadge(notifBadges.disposisi)}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('pengajuan-surat')}
                  aria-current={activeView === 'pengajuan-surat' ? 'page' : undefined}
                  className={navItemClass(activeView === 'pengajuan-surat')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <FilePlus2 className={navIconClass(activeView === 'pengajuan-surat')} aria-hidden="true" />
                    <span className="truncate">Pengajuan Surat</span>
                  </span>
                  {renderPendingBadge(myPendingSuratCount)}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('sertifikat-guru-tpa')}
                  aria-current={activeView === 'sertifikat-guru-tpa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'sertifikat-guru-tpa')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Award className={navIconClass(activeView === 'sertifikat-guru-tpa')} aria-hidden="true" />
                    <span className="truncate">Sertifikat</span>
                  </span>
                  {renderPendingBadge(notifBadges.sertifikat)}
                </button>
              </nav>
            </section>

            <section aria-label="Data Induk" className="space-y-1">
              <p className={SECTION_LABEL_CLASS}>Data Induk</p>
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => onNavigate('data-siswa')}
                  aria-current={activeView === 'data-siswa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'data-siswa')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <GraduationCap className={navIconClass(activeView === 'data-siswa')} aria-hidden="true" />
                    <span className="truncate">Data Siswa</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('data-guru')}
                  aria-current={activeView === 'data-guru' ? 'page' : undefined}
                  className={navItemClass(activeView === 'data-guru')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <UserCheck className={navIconClass(activeView === 'data-guru')} aria-hidden="true" />
                    <span className="truncate">Data Guru</span>
                  </span>
                </button>
              </nav>
            </section>
          </div>
        ) : isStafUnit ? (
          <div className="space-y-7">
            <section aria-label="Persuratan" className="space-y-1">
              <p className={SECTION_LABEL_CLASS}>Persuratan</p>
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => onNavigate('agenda-keluar', 'ALL')}
                  aria-current={activeView === 'agenda-keluar' ? 'page' : undefined}
                  className={navItemClass(activeView === 'agenda-keluar')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Send className={navIconClass(activeView === 'agenda-keluar')} aria-hidden="true" />
                    <span className="truncate">Surat Keluar</span>
                  </span>
                  {renderPendingBadge(notifBadges.suratKeluar)}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('pengantar-lomba')}
                  aria-current={activeView === 'pengantar-lomba' ? 'page' : undefined}
                  className={navItemClass(activeView === 'pengantar-lomba')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Trophy className={navIconClass(activeView === 'pengantar-lomba')} aria-hidden="true" />
                    <span className="truncate">Pengantar Lomba/Kegiatan Siswa</span>
                  </span>
                  {renderPendingBadge(notifBadges.pengantarLomba)}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('dispen-siswa')}
                  aria-current={activeView === 'dispen-siswa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'dispen-siswa')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <ScrollText className={navIconClass(activeView === 'dispen-siswa')} aria-hidden="true" />
                    <span className="truncate">Surat Dispen Siswa</span>
                  </span>
                  {renderPendingBadge(notifBadges.dispenSiswa)}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('disposisi-unit')}
                  aria-current={activeView === 'disposisi-unit' ? 'page' : undefined}
                  className={navItemClass(activeView === 'disposisi-unit')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <ClipboardCheck className={navIconClass(activeView === 'disposisi-unit')} aria-hidden="true" />
                    <span className="truncate">Tugas &amp; Disposisi</span>
                  </span>
                  {renderPendingBadge(notifBadges.disposisiUnit)}
                </button>
              </nav>
            </section>

            <section aria-label="Layanan & Data" className="space-y-1">
              <p className={SECTION_LABEL_CLASS}>Layanan &amp; Data</p>
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => onNavigate('pengajuan-surat')}
                  aria-current={activeView === 'pengajuan-surat' ? 'page' : undefined}
                  className={navItemClass(activeView === 'pengajuan-surat')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <FilePlus2 className={navIconClass(activeView === 'pengajuan-surat')} aria-hidden="true" />
                    <span className="truncate">Pengajuan Surat</span>
                  </span>
                  {renderPendingBadge(myPendingSuratCount)}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('sertifikat-guru-tpa')}
                  aria-current={activeView === 'sertifikat-guru-tpa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'sertifikat-guru-tpa')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Award className={navIconClass(activeView === 'sertifikat-guru-tpa')} aria-hidden="true" />
                    <span className="truncate">Sertifikat</span>
                  </span>
                  {renderPendingBadge(notifBadges.sertifikat)}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('data-siswa')}
                  aria-current={activeView === 'data-siswa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'data-siswa')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <GraduationCap className={navIconClass(activeView === 'data-siswa')} aria-hidden="true" />
                    <span className="truncate">Data Siswa</span>
                  </span>
                </button>
              </nav>
            </section>
          </div>
        ) : (
          <div className="space-y-7">
            <section aria-label="Menu Utama" className="space-y-1">
              <p className={SECTION_LABEL_CLASS}>Persuratan</p>
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  aria-current={activeView === 'dashboard' ? 'page' : undefined}
                  className={navItemClass(activeView === 'dashboard')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <LayoutGrid className={navIconClass(activeView === 'dashboard')} aria-hidden="true" />
                    <span className="truncate">Ringkasan</span>
                  </span>
                </button>

                {renderSuratMasukKeluarLinks()}

                <button
                  type="button"
                  onClick={() => onNavigate('permintaan-surat')}
                  aria-current={activeView === 'permintaan-surat' ? 'page' : undefined}
                  className={navItemClass(activeView === 'permintaan-surat')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <FileText className={navIconClass(activeView === 'permintaan-surat')} aria-hidden="true" />
                    <span className="truncate">Permintaan Surat</span>
                  </span>
                  {renderPendingBadge(notifBadges.permohonanTamu, activeView === 'permintaan-surat')}
                </button>

                {isKepalaTU && (
                  <button
                    type="button"
                    onClick={() => onNavigate('disposisi-unit')}
                    aria-current={activeView === 'disposisi-unit' ? 'page' : undefined}
                    className={navItemClass(activeView === 'disposisi-unit')}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <ClipboardCheck
                        className={navIconClass(activeView === 'disposisi-unit')}
                        aria-hidden="true"
                      />
                      <span className="truncate">ACC &amp; Disposisi</span>
                    </span>
                    {renderPendingBadge(notifBadges.disposisiUnit, activeView === 'disposisi-unit')}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate('kelola-tagihan')}
                  aria-current={activeView === 'kelola-tagihan' ? 'page' : undefined}
                  className={navItemClass(activeView === 'kelola-tagihan')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <ClipboardCheck
                      className={navIconClass(activeView === 'kelola-tagihan')}
                      aria-hidden="true"
                    />
                    <span className="truncate">Kelola Tagihan</span>
                  </span>
                  {renderPendingBadge(kelolaTagihanCount, activeView === 'kelola-tagihan')}
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('perjanjian-kerja')}
                  aria-current={activeView === 'perjanjian-kerja' ? 'page' : undefined}
                  className={navItemClass(activeView === 'perjanjian-kerja')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <FileSignature
                      className={navIconClass(activeView === 'perjanjian-kerja')}
                      aria-hidden="true"
                    />
                    <span className="truncate">Perjanjian Kerja</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('rekapitulasi')}
                  aria-current={activeView === 'rekapitulasi' ? 'page' : undefined}
                  className={navItemClass(activeView === 'rekapitulasi')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Layers className={navIconClass(activeView === 'rekapitulasi')} aria-hidden="true" />
                    <span className="truncate">Rekapitulasi</span>
                  </span>
                </button>
              </nav>
            </section>

            <section aria-label="Data dan Pengaturan" className="space-y-1">
              <p className={SECTION_LABEL_CLASS}>Data &amp; Pengaturan</p>
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => onNavigate('data-siswa')}
                  aria-current={activeView === 'data-siswa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'data-siswa')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <GraduationCap className={navIconClass(activeView === 'data-siswa')} aria-hidden="true" />
                    <span className="truncate">Data Siswa</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('data-guru')}
                  aria-current={activeView === 'data-guru' ? 'page' : undefined}
                  className={navItemClass(activeView === 'data-guru')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <UserCheck className={navIconClass(activeView === 'data-guru')} aria-hidden="true" />
                    <span className="truncate">Data Guru</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('sertifikat-guru-tpa')}
                  aria-current={activeView === 'sertifikat-guru-tpa' ? 'page' : undefined}
                  className={navItemClass(activeView === 'sertifikat-guru-tpa')}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Award className={navIconClass(activeView === 'sertifikat-guru-tpa')} aria-hidden="true" />
                    <span className="truncate">Sertifikat</span>
                  </span>
                  {renderPendingBadge(notifBadges.sertifikat, activeView === 'sertifikat-guru-tpa')}
                </button>
                {canManageAdmin && (
                  <button
                    type="button"
                    onClick={() => onNavigate('kelola-admin')}
                    aria-current={activeView === 'kelola-admin' ? 'page' : undefined}
                    className={navItemClass(activeView === 'kelola-admin')}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <ShieldCheck className={navIconClass(activeView === 'kelola-admin')} aria-hidden="true" />
                      <span className="truncate">Kelola Admin</span>
                    </span>
                  </button>
                )}
              </nav>
            </section>
          </div>
        )}
      </div>

      {/* Footer Sidebar Bersih — Tombol Ubah Sandi & Keluar selalu terlihat jelas */}
      <div className="p-3.5 pb-5 lg:pb-3.5 border-t border-zinc-200/80 space-y-2 shrink-0 bg-zinc-50/70">
        {(onOpenTutorial || onGoToLobby) && (
          <div className="lg:hidden grid grid-cols-2 gap-1.5">
            {onOpenTutorial && (
              <button
                type="button"
                onClick={() => {
                  onCloseMobileNav();
                  onOpenTutorial();
                }}
                className="h-9 px-3 rounded-xl bg-white border border-zinc-200 text-zinc-700 text-xs font-semibold hover:border-red-200 hover:text-[#CD0B20] transition-colors"
              >
                Panduan
              </button>
            )}
            {onGoToLobby && (
              <button
                type="button"
                onClick={() => {
                  onCloseMobileNav();
                  onGoToLobby();
                }}
                className="h-9 px-3 rounded-xl bg-white border border-zinc-200 text-zinc-700 text-xs font-semibold hover:border-red-200 hover:text-[#CD0B20] transition-colors"
              >
                Beranda
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
          <button
            type="button"
            onClick={() => {
              onCloseMobileNav();
              onOpenChangePassword();
            }}
            className="w-full inline-flex items-center justify-center lg:justify-start gap-2 lg:gap-3 px-2.5 lg:px-3.5 h-10 text-xs lg:text-sm font-semibold lg:font-medium text-zinc-700 bg-white lg:bg-transparent border border-zinc-200 lg:border-0 hover:text-zinc-950 hover:bg-white rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            <KeyRound className="w-4 h-4 text-zinc-500 lg:text-zinc-400 shrink-0" aria-hidden="true" />
            <span>Ubah Sandi</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseMobileNav();
              onLogout();
            }}
            className="w-full inline-flex items-center justify-center lg:justify-start gap-2 lg:gap-3 px-2.5 lg:px-3.5 h-10 text-xs lg:text-sm font-bold lg:font-medium text-[#CD0B20] lg:text-zinc-600 bg-red-50 lg:bg-transparent border border-red-200 lg:border-0 hover:text-[#CD0B20] hover:bg-red-100/80 lg:hover:bg-red-50 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside
        aria-label="Navigasi Utama Persuratan"
        className="hidden lg:flex lg:flex-col w-[260px] shrink-0 bg-white/95 backdrop-blur-xl text-zinc-800 border-r border-zinc-200/80 shadow-[8px_0_30px_-24px_rgba(15,23,42,0.12)] sticky top-0 h-screen z-20"
      >
        <div className="h-16 px-5 border-b border-zinc-200/80 flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate(defaultHomeView)}
            aria-label="Dashboard Administrasi Persuratan SMK Telkom Purwokerto"
            className="flex items-center cursor-pointer transition-transform duration-200 hover:scale-[1.02]"
          >
            <img
              src="/logo-smk-telkom.png"
              alt="Logo SMK Telkom Purwokerto"
              className="h-9 w-auto object-contain"
            />
          </button>
        </div>
        <div className="flex-1 min-h-0">{renderContent()}</div>
      </aside>

      {mobileNavOpen && isStafUnit && (
        <MobileKaryawanMenu
          open={mobileNavOpen}
          user={user}
          activeView={activeView}
          notifBadges={notifBadges}
          myPendingSuratCount={myPendingSuratCount}
          onClose={onCloseMobileNav}
          onNavigate={onNavigate}
          onOpenTutorial={onOpenTutorial}
          onOpenChangePassword={onOpenChangePassword}
          onLogout={onLogout}
        />
      )}

      {mobileNavOpen && !isStafUnit && (
        <div className="fixed inset-0 z-[60] lg:hidden flex">
          <div
            className="fixed inset-0 bg-zinc-950/45"
            onClick={onCloseMobileNav}
            aria-hidden="true"
          />
          <aside className="animate-drawer-in relative z-10 w-[292px] max-w-[86vw] bg-white text-zinc-800 h-[100dvh] shadow-[16px_0_48px_-12px_rgba(15,23,42,0.35)] rounded-r-[26px] flex flex-col overflow-hidden pb-safe">
            <div className="h-15 px-5 border-b border-zinc-200/80 flex items-center justify-between gap-2 bg-gradient-to-r from-white via-white to-rose-50/50 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/logo-smk-telkom.png"
                  alt="Logo SMK Telkom Purwokerto"
                  className="h-7 w-auto object-contain shrink-0"
                />
                <span className="text-[11px] font-bold tracking-wider uppercase text-[#CD0B20] bg-red-50 border border-red-100 px-2 py-0.5 rounded-full whitespace-nowrap">
                  Menu App
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseMobileNav}
                aria-label="Tutup navigasi"
                className="w-9 h-9 rounded-full bg-zinc-100/90 text-zinc-600 hover:bg-red-50 hover:text-[#CD0B20] active:scale-95 inline-flex items-center justify-center transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{renderContent()}</div>
          </aside>
        </div>
      )}
    </>
  );
}
