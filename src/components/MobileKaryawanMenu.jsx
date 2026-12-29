import {
  Award,
  ClipboardCheck,
  FilePlus2,
  GraduationCap,
  KeyRound,
  LogOut,
  Play,
  ScrollText,
  Send,
  Trophy,
  X,
} from 'lucide-react';

export default function MobileKaryawanMenu({
  open,
  user,
  activeView,
  notifBadges = {},
  myPendingSuratCount = 0,
  onClose,
  onNavigate,
  onOpenTutorial,
  onOpenChangePassword,
  onLogout,
}) {
  if (!open) return null;

  const menuItems = [
    {
      id: 'agenda-keluar',
      label: 'Surat Tugas',
      Icon: Send,
      badge: notifBadges.suratKeluar || 0,
    },
    {
      id: 'pengantar-lomba',
      label: 'Pengantar Lomba',
      Icon: Trophy,
      badge: notifBadges.pengantarLomba || 0,
    },
    {
      id: 'dispen-siswa',
      label: 'Dispen Siswa',
      Icon: ScrollText,
      badge: notifBadges.dispenSiswa || 0,
    },
    {
      id: 'disposisi-unit',
      label: 'Tugas Masuk',
      Icon: ClipboardCheck,
      badge: notifBadges.disposisiUnit || 0,
    },
    {
      id: 'pengajuan-surat',
      label: 'Surat Lainnya',
      Icon: FilePlus2,
      badge: myPendingSuratCount || 0,
    },
    {
      id: 'sertifikat-guru-tpa',
      label: 'Sertifikat',
      Icon: Award,
      badge: notifBadges.sertifikat || 0,
    },
    {
      id: 'data-siswa',
      label: 'Data Siswa',
      Icon: GraduationCap,
      badge: 0,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu Utama Karyawan"
      className="fixed inset-0 z-[60] lg:hidden bg-[#F7F8FA] flex flex-col h-[100dvh] pb-safe"
    >
      {/* Header Menu — Nama Jelas + Tombol Tutup Besar */}
      <div className="bg-white border-b border-zinc-200 px-5 py-4 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <p className="font-display text-[18px] font-bold text-zinc-950 leading-snug truncate">
            {user?.nama || 'Menu Utama'}
          </p>
          {user?.nip && (
            <p className="text-[13px] font-mono text-zinc-500 mt-0.5">NIP {user.nip}</p>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 h-11 px-4 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-900 text-[15px] font-bold active:scale-95 transition-transform shrink-0 cursor-pointer"
        >
          <span>Tutup</span>
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Grid Menu Besar 2 Kolom — Huruf Besar, Kontras Tinggi, Tanpa Tulisan Panjang */}
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-5">
        <p className="px-1 text-[14px] font-bold text-zinc-600">Pilih Menu</p>

        <div className="grid grid-cols-2 gap-3.5">
          {menuItems.map((item) => {
            const isActive = activeView === item.id;
            const Icon = item.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id, 'ALL');
                  onClose();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`relative min-h-[108px] p-4 rounded-2xl border-2 text-left flex flex-col justify-between gap-3 active:scale-[0.98] transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#CD0B20] border-[#CD0B20] text-white shadow-[0_10px_24px_-10px_rgba(205,11,32,0.55)]'
                    : 'bg-white border-zinc-200 text-zinc-950 hover:border-red-200 shadow-xs'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-red-50 text-[#CD0B20]'
                    }`}
                  >
                    <Icon className="w-6 h-6" aria-hidden="true" />
                  </span>

                  {item.badge > 0 && (
                    <span
                      className={`inline-flex items-center justify-center min-w-[26px] h-7 px-2 rounded-full font-mono text-[13px] font-bold tabular-nums ${
                        isActive
                          ? 'bg-white text-[#CD0B20]'
                          : 'bg-[#CD0B20] text-white'
                      }`}
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </div>

                <span
                  className={`font-display text-[16px] font-bold leading-snug ${
                    isActive ? 'text-white' : 'text-zinc-950'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tombol Bawah Besar & Jelas */}
      <div className="bg-white border-t border-zinc-200 p-4 space-y-2.5 shrink-0">
        <div className="grid grid-cols-2 gap-2.5">
          {onOpenTutorial && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTutorial();
              }}
              className="inline-flex items-center justify-center gap-2 h-12 px-4 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-900 text-[15px] font-bold active:scale-95 transition-transform cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current text-[#CD0B20]" aria-hidden="true" />
              <span>Panduan</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenChangePassword();
            }}
            className={`inline-flex items-center justify-center gap-2 h-12 px-4 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-900 text-[15px] font-bold active:scale-95 transition-transform cursor-pointer ${
              onOpenTutorial ? '' : 'col-span-2'
            }`}
          >
            <KeyRound className="w-4.5 h-4.5 text-zinc-700" aria-hidden="true" />
            <span>Ubah Sandi</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full inline-flex items-center justify-center gap-2 h-12 px-4 rounded-xl bg-red-50 border border-red-200 text-[#CD0B20] text-[15px] font-bold active:scale-95 transition-transform cursor-pointer"
        >
          <LogOut className="w-5 h-5" aria-hidden="true" />
          <span>Keluar Akun</span>
        </button>
      </div>
    </div>
  );
}
