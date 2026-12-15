import {
  Award,
  ClipboardCheck,
  FileCheck2,
  FilePlus2,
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

function navItemClass(isActive, accent = 'red') {
  return `w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] transition-all whitespace-nowrap cursor-pointer ${
    isActive
      ? accent === 'indigo'
        ? 'bg-white text-zinc-950 font-semibold shadow-sm'
        : 'bg-[#CD0B20] text-white font-semibold shadow-[0_8px_20px_-6px_rgba(205,11,32,0.55)]'
      : 'text-zinc-400 hover:bg-white/[0.06] hover:text-white font-medium'
  }`;
}

function navIconClass(isActive, accent = 'red') {
  return `w-[17px] h-[17px] shrink-0 transition-colors ${
    isActive
      ? accent === 'indigo'
        ? 'text-zinc-950'
        : 'text-white'
      : 'text-zinc-500'
  }`;
}

function renderPendingBadge(pendingCount, isActive = false) {
  if (pendingCount > 0) {
    return (
      <span
        title={`${pendingCount} item menunggu tindak lanjut`}
        className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full font-mono text-[11px] font-bold tabular-nums shrink-0 ${
          isActive
            ? 'bg-white/20 text-white'
            : 'bg-[#CD0B20] text-white'
        }`}
      >
        {pendingCount > 99 ? '99+' : pendingCount}
      </span>
    );
  }
  return null;
}

export default function DashboardSidebar({
  activeView,
  defaultHomeView,
  isKepsek,
  isWaka,
  isKepalaTU,
  isStafUnit,
  canManageAdmin,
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
        {renderPendingBadge(notifBadges.suratMasuk)}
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
        {renderPendingBadge(notifBadges.suratKeluar)}
      </button>
    </>
  );

  const renderContent = () => (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-7">
        {isKepsek ? (
          <div className="space-y-7">
            <section aria-label="Navigasi Kepala Sekolah" className="space-y-1">
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Disposisi Pimpinan</p>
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
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Data Induk</p>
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
        ) : isWaka ? (
          <div className="space-y-7">
            <section aria-label="Persuratan & Disposisi Waka" className="space-y-1">
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Persuratan &amp; Disposisi</p>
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
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Data Induk</p>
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
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Persuratan</p>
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
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Layanan &amp; Data</p>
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
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Persuratan</p>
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
                  {renderPendingBadge(notifBadges.permohonanTamu)}
                </button>

                {isKepalaTU && (
                  <button
                    type="button"
                    onClick={() => onNavigate('disposisi-unit')}
                    aria-current={activeView === 'disposisi-unit' ? 'page' : undefined}
                    className={navItemClass(activeView === 'disposisi-unit', 'indigo')}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <ClipboardCheck
                        className={navIconClass(activeView === 'disposisi-unit', 'indigo')}
                        aria-hidden="true"
                      />
                      <span className="truncate">ACC &amp; Disposisi</span>
                    </span>
                    {renderPendingBadge(notifBadges.disposisiUnit)}
                  </button>
                )}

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
              <p className="px-3.5 text-xs font-medium text-zinc-400 mb-2">Data &amp; Pengaturan</p>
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
                  {renderPendingBadge(notifBadges.sertifikat)}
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

      {/* Footer Sidebar Obsidian */}
      <div className="p-3.5 border-t border-white/[0.08] space-y-1 shrink-0">
        {(onOpenTutorial || onGoToLobby) && (
          <div className="lg:hidden grid grid-cols-2 gap-1.5 pb-2 mb-1.5 border-b border-white/[0.08]">
            {onOpenTutorial && (
              <button
                type="button"
                onClick={() => {
                  onCloseMobileNav();
                  onOpenTutorial();
                }}
                className="h-9 px-3 rounded-lg bg-[#CD0B20] text-white text-xs font-semibold hover:bg-[#A8091A] transition-colors"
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
                className="h-9 px-3 rounded-lg bg-white/10 text-white text-xs font-semibold hover:bg-white/15 transition-colors"
              >
                Beranda
              </button>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            onCloseMobileNav();
            onOpenChangePassword();
          }}
          className="w-full flex items-center gap-3 px-3.5 h-10 text-sm font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
        >
          <KeyRound className="w-4 h-4 text-zinc-500 shrink-0" aria-hidden="true" />
          <span>Ubah Kata Sandi</span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3.5 h-10 text-sm font-medium text-zinc-400 hover:text-white hover:bg-[#CD0B20]/90 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        aria-label="Navigasi Utama Persuratan"
        className="hidden lg:flex lg:flex-col w-[264px] shrink-0 bg-[#0F0F12] text-zinc-200 border-r border-white/[0.08] sticky top-0 h-screen"
      >
        <div className="h-16 px-5 border-b border-white/[0.08] flex items-center justify-between shrink-0 relative">
          <button
            type="button"
            onClick={() => onNavigate(defaultHomeView)}
            aria-label="Dashboard Administrasi Persuratan SMK Telkom Purwokerto"
            className="flex items-center cursor-pointer"
          >
            <img
              src="/logo-smk-telkom.png"
              alt="Logo SMK Telkom Purwokerto"
              className="h-8 w-auto object-contain brightness-0 invert"
            />
          </button>
          <span className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase text-zinc-500 border border-white/10 px-2 py-0.5 rounded-full">
            TU
          </span>
          <div
            className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#CD0B20] via-[#CD0B20]/50 to-transparent"
            aria-hidden="true"
          />
        </div>
        <div className="flex-1 min-h-0">{renderContent()}</div>
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={onCloseMobileNav}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[276px] max-w-[85vw] bg-[#0F0F12] text-zinc-200 h-full shadow-2xl flex flex-col">
            <div className="h-16 px-5 border-b border-white/[0.08] flex items-center justify-between gap-2 relative">
              <img
                src="/logo-smk-telkom.png"
                alt="Logo SMK Telkom Purwokerto"
                className="h-7 w-auto object-contain brightness-0 invert"
              />
              <button
                type="button"
                onClick={onCloseMobileNav}
                aria-label="Tutup navigasi"
                className="w-9 h-9 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 inline-flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
              <div
                className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#CD0B20] via-[#CD0B20]/50 to-transparent"
                aria-hidden="true"
              />
            </div>
            <div className="flex-1 min-h-0">{renderContent()}</div>
          </aside>
        </div>
      )}
    </>
  );
}
