import {
  Award,
  ClipboardCheck,
  FileCheck2,
  FilePlus2,
  FileText,
  GraduationCap,
  Inbox,
  LayoutGrid,
  Menu,
  Send,
  UserCheck,
} from 'lucide-react';

export default function MobileBottomNav({
  activeView,
  isKepsek,
  isWaka,
  isStafUnit,
  notifBadges = {},
  myPendingSuratCount = 0,
  mobileNavOpen,
  onNavigate,
  onOpenMoreMenu,
}) {
  const otherAdminBadge =
    Number(notifBadges.disposisi || 0) +
    Number(notifBadges.booking || 0) +
    Number(notifBadges.sertifikat || 0) +
    Number(notifBadges.pengantarLomba || 0) +
    Number(notifBadges.dispenSiswa || 0);

  let tabs;
  if (isKepsek) {
    tabs = [
      { id: 'meja-kepsek', label: 'Meja KS', Icon: Award, badge: notifBadges.mejaKepsek || 0 },
      { id: 'disposisi', label: 'Disposisi', Icon: FileCheck2, badge: notifBadges.disposisi || 0 },
      { id: 'data-siswa', label: 'Siswa', Icon: GraduationCap, badge: 0 },
      { id: 'data-guru', label: 'Guru', Icon: UserCheck, badge: 0 },
      { id: '__menu__', label: 'Menu', Icon: Menu, badge: 0 },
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
      { id: 'agenda-masuk', label: 'Masuk', Icon: Inbox, badge: notifBadges.suratMasuk || 0 },
      { id: 'pengajuan-surat', label: 'Ajukan', Icon: FilePlus2, badge: myPendingSuratCount || 0 },
      { id: '__menu__', label: 'Menu', Icon: Menu, badge: 0 },
    ];
  } else if (isStafUnit) {
    tabs = [
      { id: 'agenda-keluar', label: 'Surat', Icon: Send, badge: 0 },
      { id: 'pengajuan-surat', label: 'Ajukan', Icon: FilePlus2, badge: myPendingSuratCount || 0 },
      {
        id: 'disposisi-unit',
        label: 'Disposisi',
        Icon: ClipboardCheck,
        badge: notifBadges.disposisiUnit || 0,
      },
      {
        id: 'sertifikat-guru-tpa',
        label: 'Sertifikat',
        Icon: Award,
        badge: notifBadges.sertifikat || 0,
      },
      { id: '__menu__', label: 'Menu', Icon: Menu, badge: 0 },
    ];
  } else {
    // Admin / Petugas Administrasi / Kepala TU
    tabs = [
      { id: 'dashboard', label: 'Beranda', Icon: LayoutGrid, badge: 0 },
      { id: 'agenda-keluar', label: 'Keluar', Icon: Send, badge: notifBadges.suratKeluar || 0 },
      {
        id: 'permintaan-surat',
        label: 'Permintaan',
        Icon: FileText,
        badge: notifBadges.permintaanSurat || 0,
      },
      { id: 'agenda-masuk', label: 'Masuk', Icon: Inbox, badge: notifBadges.suratMasuk || 0 },
      { id: '__menu__', label: 'Menu', Icon: Menu, badge: otherAdminBadge },
    ];
  }

  const visibleTabIds = new Set(tabs.map((t) => t.id));

  return (
    <nav
      aria-label="Navigasi Cepat Aplikasi Mobile"
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white/95 backdrop-blur-xl border-t border-zinc-200/90 shadow-[0_-10px_28px_-14px_rgba(15,23,42,0.18)] pb-safe"
    >
      <div className="grid grid-cols-5 h-[62px] max-w-lg mx-auto px-1.5">
        {tabs.map((tab) => {
          const isMenuTab = tab.id === '__menu__';
          const isActive = isMenuTab
            ? mobileNavOpen || !visibleTabIds.has(activeView)
            : activeView === tab.id;
          const Icon = tab.Icon;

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
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-all duration-150 active:scale-95 cursor-pointer select-none ${
                isActive ? 'text-[#CD0B20]' : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              {/* Indikator garis merah halus di atas tab aktif */}
              <span
                aria-hidden="true"
                className={`absolute top-0.5 h-[3px] rounded-full bg-[#CD0B20] transition-all duration-200 ${
                  isActive ? 'w-7 opacity-100' : 'w-0 opacity-0'
                }`}
              />

              <span
                className={`relative inline-flex items-center justify-center w-10 h-7 rounded-full transition-colors ${
                  isActive ? 'bg-red-50' : ''
                }`}
              >
                <Icon
                  className={`w-[19px] h-[19px] transition-transform duration-150 ${
                    isActive ? 'stroke-[2.3] scale-105' : 'stroke-[1.9]'
                  }`}
                  aria-hidden="true"
                />
                {tab.badge > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#CD0B20] text-white font-mono text-[9.5px] font-bold leading-none inline-flex items-center justify-center ring-2 ring-white tabular-nums">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </span>

              <span
                className={`text-[10.5px] leading-tight truncate max-w-full px-0.5 ${
                  isActive ? 'font-bold text-[#CD0B20]' : 'font-medium text-zinc-500'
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
