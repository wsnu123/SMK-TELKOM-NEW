import {
  Award,
  BookOpen,
  ClipboardCheck,
  FileCheck2,
  FilePlus2,
  FileText,
  GraduationCap,
  Home,
  LayoutGrid,
  Menu,
  Send,
} from 'lucide-react';

export default function MobileBottomNav({
  activeView,
  isKepsek,
  isWaka,
  isPustakawan = false,
  isStafUnit,
  tagihanPerpusCount = 0,
  notifBadges = {},
  myPendingSuratCount = 0,
  mobileNavOpen,
  onNavigate,
  onGoToLobby,
  onOpenMoreMenu,
}) {
  const otherAdminBadge =
    Number(notifBadges.suratMasuk || 0) +
    Number(notifBadges.disposisi || 0) +
    Number(notifBadges.bookingFasilitas || 0) +
    Number(notifBadges.sertifikat || 0) +
    Number(notifBadges.pengantarLomba || 0) +
    Number(notifBadges.dispenSiswa || 0);

  let tabs;
  if (isKepsek) {
    tabs = [
      { id: 'meja-kepsek', label: 'Meja KS', Icon: Award, badge: notifBadges.mejaKepsek || 0 },
      { id: 'disposisi', label: 'Disposisi', Icon: FileCheck2, badge: notifBadges.disposisi || 0 },
      { id: '__beranda__', label: 'Beranda', Icon: Home, badge: 0, isCenterHero: true },
      { id: 'data-siswa', label: 'Siswa', Icon: GraduationCap, badge: 0 },
      { id: '__menu__', label: 'Menu', Icon: Menu, badge: 0 },
    ];
  } else if (isPustakawan) {
    tabs = [
      {
        id: 'tagihan-perpustakaan',
        label: 'Tagihan',
        Icon: BookOpen,
        badge: tagihanPerpusCount || 0,
      },
      { id: 'data-siswa', label: 'Siswa', Icon: GraduationCap, badge: 0 },
      { id: '__beranda__', label: 'Beranda', Icon: Home, badge: 0, isCenterHero: true },
      { id: 'agenda-keluar', label: 'Surat', Icon: Send, badge: 0 },
      { id: '__menu__', label: 'Menu', Icon: Menu, badge: myPendingSuratCount || 0 },
    ];
  } else if (isWaka) {
    tabs = [
      {
        id: 'disposisi-unit',
        label: 'ACC Unit',
        Icon: ClipboardCheck,
        badge: notifBadges.disposisiUnit || 0,
      },
      { id: 'agenda-keluar', label: 'Keluar', Icon: Send, badge: notifBadges.suratKeluar || 0 },
      { id: '__beranda__', label: 'Beranda', Icon: Home, badge: 0, isCenterHero: true },
      { id: 'pengajuan-surat', label: 'Ajukan', Icon: FilePlus2, badge: myPendingSuratCount || 0 },
      { id: '__menu__', label: 'Menu', Icon: Menu, badge: notifBadges.suratMasuk || 0 },
    ];
  } else if (isStafUnit) {
    tabs = [
      { id: 'agenda-keluar', label: 'Surat', Icon: Send, badge: 0 },
      {
        id: 'disposisi-unit',
        label: 'Tugas',
        Icon: ClipboardCheck,
        badge: notifBadges.disposisiUnit || 0,
      },
      { id: '__beranda__', label: 'Beranda', Icon: Home, badge: 0, isCenterHero: true },
      {
        id: 'sertifikat-guru-tpa',
        label: 'Sertifikat',
        Icon: Award,
        badge: notifBadges.sertifikat || 0,
      },
      { id: '__menu__', label: 'Menu', Icon: LayoutGrid, badge: myPendingSuratCount || 0 },
    ];
  } else {
    tabs = [
      { id: 'dashboard', label: 'Ringkasan', Icon: LayoutGrid, badge: 0 },
      { id: 'agenda-keluar', label: 'Keluar', Icon: Send, badge: notifBadges.suratKeluar || 0 },
      { id: '__beranda__', label: 'Beranda', Icon: Home, badge: 0, isCenterHero: true },
      {
        id: 'permintaan-surat',
        label: 'Permintaan',
        Icon: FileText,
        badge: notifBadges.permohonanTamu || 0,
      },
      { id: '__menu__', label: 'Menu', Icon: Menu, badge: otherAdminBadge },
    ];
  }

  const visibleTabIds = new Set(tabs.map((t) => t.id));

  return (
    <nav
      aria-label="Navigasi Cepat Aplikasi Mobile"
      className="lg:hidden fixed inset-x-0 bottom-0 z-50 bg-white/95 backdrop-blur-md border-t border-zinc-200/90 shadow-[0_-6px_24px_-10px_rgba(15,23,42,0.14)] pb-safe overflow-visible"
    >
      <div
        className={`grid grid-cols-5 ${
          isStafUnit ? 'h-[66px]' : 'h-[62px]'
        } max-w-lg mx-auto px-1.5 items-end overflow-visible`}
      >
        {tabs.map((tab) => {
          const isMenuTab = tab.id === '__menu__';
          const isBerandaTab = tab.id === '__beranda__';
          const isActive = isMenuTab
            ? mobileNavOpen || !visibleTabIds.has(activeView)
            : !isBerandaTab && activeView === tab.id;
          const Icon = tab.Icon;

          if (tab.isCenterHero) {
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (onGoToLobby) onGoToLobby();
                }}
                aria-label="Kembali ke Halaman Beranda"
                className="relative h-full flex flex-col items-center justify-end pb-2 group active:scale-95 transition-transform cursor-pointer select-none"
              >
                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-[52px] h-[52px] rounded-[17px] bg-gradient-to-br from-[#18181B] to-[#09090B] group-hover:from-[#CD0B20] group-hover:to-[#A8091A] border-[3.5px] border-white shadow-[0_8px_18px_-4px_rgba(15,23,42,0.3)] flex items-center justify-center transition-all">
                  <Icon
                    className="w-5 h-5 text-[#FFE082] group-hover:text-white stroke-[2.2] transition-colors"
                    aria-hidden="true"
                  />
                </span>
                <span
                  className={`${
                    isStafUnit ? 'text-[11.5px]' : 'text-[10.5px]'
                  } font-bold text-zinc-900 leading-none`}
                >
                  {tab.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (isMenuTab) {
                  onOpenMoreMenu();
                } else {
                  onNavigate(tab.id, 'ALL');
                }
              }}
              aria-current={isActive && !isMenuTab ? 'page' : undefined}
              className={`relative h-full flex flex-col items-center justify-end pb-2 gap-1 transition-colors active:scale-95 cursor-pointer select-none ${
                isActive
                  ? 'text-[#CD0B20]'
                  : isStafUnit
                  ? 'text-zinc-700 hover:text-zinc-950'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute top-0 left-1/2 -translate-x-1/2 h-[2.5px] rounded-b-full bg-[#CD0B20] transition-all duration-200 ${
                  isActive ? 'w-7 opacity-100' : 'w-0 opacity-0'
                }`}
              />

              <span
                className={`relative inline-flex items-center justify-center w-9 h-7 rounded-xl transition-colors ${
                  isActive ? 'bg-red-50' : 'bg-transparent'
                }`}
              >
                <Icon
                  className={`${isStafUnit ? 'w-[20px] h-[20px]' : 'w-[19px] h-[19px]'} ${
                    isActive ? 'stroke-[2.3]' : 'stroke-[1.9]'
                  }`}
                  aria-hidden="true"
                />
                {tab.badge > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#CD0B20] text-white font-mono text-[9.5px] font-bold leading-none inline-flex items-center justify-center ring-2 ring-white tabular-nums">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </span>

              <span
                className={`${
                  isStafUnit ? 'text-[11.5px]' : 'text-[10.5px]'
                } leading-none truncate max-w-full px-0.5 ${
                  isActive
                    ? 'font-bold text-[#CD0B20]'
                    : isStafUnit
                    ? 'font-semibold text-zinc-700'
                    : 'font-medium text-zinc-500'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
