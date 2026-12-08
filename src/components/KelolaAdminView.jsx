import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { ADMIN_ROLE_OPTIONS, isSuperAdminEmail, UNIT_OPTIONS } from '../firebase';

function getRoleBadgeClass(role) {
  switch (role) {
    case 'Super Admin':
      return 'bg-red-50 text-[#CD0B20] border-red-200';
    case 'Kepala Sekolah':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Waka':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'Admin TU':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    default:
      return 'bg-zinc-100 text-zinc-700 border-zinc-200';
  }
}

export default function KelolaAdminView({
  admins = [],
  loading = false,
  isDemoMode = true,
  currentUser,
  onCreateAdmin,
  onUpdateAdmin,
  onToggleActive,
  onDeleteAdmin,
  onNavigateDashboard,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const [form, setForm] = useState({
    nama: '',
    nip: '',
    email: '',
    unit: UNIT_OPTIONS[5], // Umum/UM
    role: 'Admin TU',
    aktif: true,
    password: '',
  });

  const isProtectedAccount = (acc) =>
    isSuperAdminEmail(acc?.email) ||
    String(acc?.nip || '').toLowerCase() === 'wisnu';

  const stats = useMemo(() => {
    const activeCount = admins.filter((a) => a.aktif !== false).length;
    const superAdminCount = admins.filter((a) => a.role === 'Super Admin').length;
    return { total: admins.length, activeCount, superAdminCount };
  }, [admins]);

  const filteredAdmins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return admins.filter((a) => {
      if (roleFilter !== 'ALL' && (a.role || 'Admin TU') !== roleFilter) return false;
      if (!q) return true;
      return (
        String(a.nama || '').toLowerCase().includes(q) ||
        String(a.nip || '').toLowerCase().includes(q) ||
        String(a.email || '').toLowerCase().includes(q) ||
        String(a.unit || '').toLowerCase().includes(q)
      );
    });
  }, [admins, searchQuery, roleFilter]);

  const openCreateModal = () => {
    setEditingAdmin(null);
    setFormError('');
    setForm({
      nama: '',
      nip: '',
      email: '',
      unit: 'Umum/UM',
      role: 'Admin TU',
      aktif: true,
      password: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (adminItem) => {
    setEditingAdmin(adminItem);
    setFormError('');
    setForm({
      nama: adminItem.nama || '',
      nip: adminItem.nip || '',
      email: adminItem.email || '',
      unit: adminItem.unit || 'Umum/UM',
      role: adminItem.role || 'Admin TU',
      aktif: adminItem.aktif !== false,
      password: '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const cleanNama = form.nama.trim();
    const cleanNip = form.nip.trim();
    const cleanEmail = form.email.trim().toLowerCase();

    if (cleanNama.length < 2) {
      setFormError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!/^[A-Za-z0-9._-]{3,32}$/.test(cleanNip)) {
      setFormError('NIP harus 3–32 karakter (huruf, angka, titik, atau tanda hubung).');
      return;
    }
    if (!isDemoMode && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cleanEmail)) {
      setFormError('Email Google resmi yang valid wajib diisi pada mode Cloud Firestore.');
      return;
    }
    if (
      cleanEmail &&
      !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cleanEmail)
    ) {
      setFormError('Format email tidak valid.');
      return;
    }
    if (isDemoMode && !editingAdmin && form.password.trim().length < 5) {
      setFormError('Password login NIP wajib diisi minimal 5 karakter.');
      return;
    }
    if (isDemoMode && editingAdmin && form.password.trim() && form.password.trim().length < 5) {
      setFormError('Password baru minimal 5 karakter.');
      return;
    }

    // Cek duplikasi NIP / Email saat tambah baru
    if (!editingAdmin) {
      const dupNip = admins.some((a) => a.nip === cleanNip);
      if (dupNip) {
        setFormError(`NIP "${cleanNip}" sudah terdaftar.`);
        return;
      }
      if (cleanEmail && admins.some((a) => String(a.email || '').toLowerCase() === cleanEmail)) {
        setFormError(`Email "${cleanEmail}" sudah terdaftar sebagai admin.`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        nama: cleanNama,
        nip: cleanNip,
        email: cleanEmail,
        unit: form.unit,
        role: form.role,
        aktif: form.aktif,
        password: form.password.trim(),
      };
      if (editingAdmin) {
        await onUpdateAdmin(editingAdmin, payload);
      } else {
        await onCreateAdmin(payload);
      }
      setModalOpen(false);
      setEditingAdmin(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan data admin. Coba lagi.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (acc) => {
    setBusyId(acc.id);
    try {
      await onToggleActive(acc);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (acc) => {
    setBusyId(acc.id);
    try {
      await onDeleteAdmin(acc);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-7">
      {/* Header & Aksi */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500">
            <button
              type="button"
              onClick={onNavigateDashboard}
              className="hover:text-[#CD0B20] transition-colors"
            >
              Dashboard
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-zinc-800 font-medium">Kelola Admin</span>
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-zinc-950 leading-tight">
            Kelola Akun Admin &amp; Staf Tata Usaha
          </h1>
          <p className="text-sm text-zinc-500">
            Kelola otorisasi akun Google Firebase Cloud dan NIP untuk Kepala Sekolah, Waka, Kepala TU, serta Staf Unit.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Tambah Admin / Staf</span>
        </button>
      </div>

      {/* Ringkasan 4 Kolom */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 overflow-hidden">
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Total Akun Terdaftar</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-zinc-950 tabular-nums mt-2 leading-none">
            {loading ? '—' : stats.total}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Seluruh staf &amp; pimpinan</p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Status Aktif</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-emerald-700 tabular-nums mt-2 leading-none">
            {loading ? '—' : stats.activeCount}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Dapat mengakses portal</p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Super Admin</p>
          <p className="font-display text-3xl sm:text-[34px] font-bold text-[#CD0B20] tabular-nums mt-2 leading-none">
            {loading ? '—' : stats.superAdminCount}
          </p>
          <p className="text-xs text-zinc-500 mt-2">Akses penuh lintas modul</p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-zinc-500">Mode Otorisasi</p>
          <p className="font-display text-lg font-bold text-zinc-950 mt-2.5">
            {isDemoMode ? 'NIP Lokal (Demo)' : 'Google Cloud RBAC'}
          </p>
          <p className="text-xs text-zinc-500 truncate mt-1">
            {isDemoMode
              ? 'Login via NIP & Password'
              : 'Aktif otomatis saat login Google'}
          </p>
        </div>
      </section>

      {/* Info Sinkronisasi */}
      <div className="bg-red-50/50 border border-red-200/70 rounded-2xl px-5 py-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-zinc-700">
        <ShieldCheck className="w-4 h-4 text-[#CD0B20] mt-0.5 shrink-0" aria-hidden="true" />
        <p className="leading-relaxed">
          {isDemoMode ? (
            <>
              Akun baru yang Anda buat di sini dapat langsung digunakan untuk login di halaman{' '}
              <strong>Login NIP</strong>. Hubungkan akun Google Super Admin agar daftar admin
              tersinkronisasi langsung ke Cloud Firestore.
            </>
          ) : (
            <>
              Setiap email Google yang didaftarkan dengan status <strong>Aktif</strong> akan
              langsung memperoleh hak akses Admin Dashboard saat login menggunakan Google.
            </>
          )}
        </p>
      </div>

      {/* Tabel Data Admin */}
      <section className="bg-white rounded-2xl border border-zinc-200/90 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search
                className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, NIP, email, unit..."
                aria-label="Cari akun admin"
                className="w-full h-10 pl-10 pr-3.5 text-sm bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] focus:ring-2 focus:ring-red-100 outline-none"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter peran admin"
              className="h-10 px-3.5 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 rounded-xl focus:border-[#CD0B20] outline-none cursor-pointer"
            >
              <option value="ALL">Semua Peran</option>
              {ADMIN_ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <span className="text-xs text-zinc-500 font-mono tabular-nums">
            {filteredAdmins.length} dari {admins.length} akun
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-50/80 border-b border-zinc-200/80 text-xs font-semibold text-zinc-500">
                <th className="py-3.5 px-4 whitespace-nowrap">Admin / Staf</th>
                <th className="py-3.5 px-4 whitespace-nowrap">NIP</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Unit Kerja</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Peran</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                <th className="py-3.5 px-4 whitespace-nowrap text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-sm text-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-zinc-500">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-[#CD0B20]" />
                      Memuat daftar admin...
                    </span>
                  </td>
                </tr>
              ) : filteredAdmins.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-zinc-500">
                    Tidak ada akun admin yang sesuai pencarian.
                  </td>
                </tr>
              ) : (
                filteredAdmins.map((acc) => {
                  const protectedAcc = isProtectedAccount(acc);
                  const isActive = acc.aktif !== false;
                  const isBusy = busyId === acc.id;
                  const isSelf =
                    (currentUser?.email &&
                      acc.email &&
                      currentUser.email.toLowerCase() === acc.email.toLowerCase()) ||
                    (currentUser?.nip && acc.nip === currentUser.nip);

                  return (
                    <tr key={acc.id || acc.email || acc.nip} className="hover:bg-zinc-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-red-50 text-[#CD0B20] border border-red-200/70 text-[11px] font-bold flex items-center justify-center shrink-0">
                            {String(acc.nama || 'AD')
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-zinc-900 flex items-center gap-1.5">
                              <span className="truncate">{acc.nama}</span>
                              {isSelf && (
                                <span className="text-[10px] font-semibold text-zinc-500 bg-zinc-100 px-1.5 py-0.5 rounded">
                                  Anda
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-zinc-500 font-mono truncate">
                              {acc.email || 'Login NIP lokal'}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 font-mono text-xs text-zinc-700 whitespace-nowrap">
                        {acc.nip}
                      </td>

                      <td className="py-3 px-3 text-xs text-zinc-700 whitespace-nowrap">
                        {acc.unit}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${getRoleBadgeClass(
                            acc.role || 'Admin TU'
                          )}`}
                        >
                          <Shield className="w-3 h-3" aria-hidden="true" />
                          <span>{acc.role || 'Admin TU'}</span>
                        </span>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                          }`}
                        >
                          {isActive ? (
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <UserX className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>{isActive ? 'Aktif' : 'Nonaktif'}</span>
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {protectedAcc ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            <span>Admin Utama</span>
                          </span>
                        ) : confirmDeleteId === acc.id ? (
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(acc)}
                              className="px-2 py-1 text-[11px] font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-md"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-[11px] font-medium text-zinc-600 bg-zinc-100 hover:bg-zinc-200 rounded-md"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openEditModal(acc)}
                              title="Edit akun admin"
                              className="w-7 h-7 rounded-lg text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggle(acc)}
                              title={isActive ? 'Nonaktifkan akun' : 'Aktifkan akun'}
                              className={`w-7 h-7 rounded-lg inline-flex items-center justify-center transition-colors ${
                                isActive
                                  ? 'text-amber-700 hover:bg-amber-50'
                                  : 'text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              {isActive ? (
                                <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(acc.id)}
                              title="Hapus akun admin"
                              className="w-7 h-7 rounded-lg text-zinc-500 hover:text-[#CD0B20] hover:bg-red-50 inline-flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Tambah / Edit Admin */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-3">
              <div>
                <h2 id="admin-modal-title" className="font-display text-base font-bold text-zinc-950">
                  {editingAdmin ? 'Edit Akun Admin / Staf' : 'Tambah Admin / Staf Baru'}
                </h2>
                <p className="text-xs text-zinc-500">
                  Atur identitas pegawai, unit kerja, dan peran akses pada portal persuratan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal admin"
                className="w-8 h-8 rounded-lg text-zinc-500 hover:bg-zinc-100 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#CD0B20] flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="admin-nama"
                    className="block text-xs font-semibold text-zinc-800 mb-1.5"
                  >
                    Nama Lengkap *
                  </label>
                  <input
                    id="admin-nama"
                    type="text"
                    value={form.nama}
                    onChange={(e) => setForm((p) => ({ ...p, nama: e.target.value }))}
                    placeholder="Contoh: Siti Rahmawati"
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-nip"
                    className="block text-xs font-semibold text-zinc-800 mb-1.5"
                  >
                    NIP Pegawai *
                  </label>
                  <input
                    id="admin-nip"
                    type="text"
                    value={form.nip}
                    onChange={(e) => setForm((p) => ({ ...p, nip: e.target.value }))}
                    placeholder="Contoh: 123458"
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-semibold text-zinc-800 mb-1.5"
                >
                  Email Google {isDemoMode ? '(Opsional untuk Cloud RBAC)' : '*'}
                </label>
                <input
                  id="admin-email"
                  type="email"
                  disabled={Boolean(editingAdmin) && !isDemoMode}
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="nama.staf@gmail.com"
                  className="w-full h-10 px-3 text-sm font-mono bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none disabled:bg-zinc-100 disabled:text-zinc-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="admin-unit"
                    className="block text-xs font-semibold text-zinc-800 mb-1.5"
                  >
                    Unit Kerja *
                  </label>
                  <select
                    id="admin-unit"
                    value={form.unit}
                    onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="admin-role"
                    className="block text-xs font-semibold text-zinc-800 mb-1.5"
                  >
                    Peran Akses *
                  </label>
                  <select
                    id="admin-role"
                    value={form.role}
                    onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  >
                    {ADMIN_ROLE_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isDemoMode && (
                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-semibold text-zinc-800 mb-1.5"
                  >
                    {editingAdmin
                      ? 'Password Baru (Kosongkan jika tidak ingin diubah)'
                      : 'Password Login NIP *'}
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                    placeholder="Minimal 5 karakter"
                    className="w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg focus:border-[#CD0B20] outline-none"
                  />
                </div>
              )}

              <label className="flex items-center gap-2.5 text-xs font-medium text-zinc-800 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={form.aktif}
                  onChange={(e) => setForm((p) => ({ ...p, aktif: e.target.checked }))}
                  className="w-4 h-4 rounded accent-[#CD0B20]"
                />
                <span>Akun aktif dan diizinkan mengakses Dashboard Admin</span>
              </label>

              <div className="pt-2 border-t border-zinc-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#CD0B20] hover:bg-[#A8091A] rounded-lg transition-colors disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingAdmin ? 'Simpan Perubahan' : 'Tambahkan Akun'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
