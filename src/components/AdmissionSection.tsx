import { FormEvent, useEffect, useState } from 'react';
import { ArrowRight, Check, Copy, RotateCcw } from 'lucide-react';
import { ADMISSION_WAVES, PROGRAMS } from '../seeds/schoolData';

interface AdmissionSectionProps {
  preselectedProgram: string;
}

interface FormState {
  fullName: string;
  originSchool: string;
  email: string;
  whatsapp: string;
  program: string;
  wave: string;
}

interface FormErrors {
  fullName?: string;
  originSchool?: string;
  email?: string;
  whatsapp?: string;
}

export function AdmissionSection({ preselectedProgram }: AdmissionSectionProps) {
  const [form, setForm] = useState<FormState>({
    fullName: '',
    originSchool: '',
    email: '',
    whatsapp: '',
    program: preselectedProgram || `${PROGRAMS[0].name} (${PROGRAMS[0].code})`,
    wave: ADMISSION_WAVES[0].name,
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [submittedRecord, setSubmittedRecord] = useState<{
    regCode: string;
    data: FormState;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (preselectedProgram) {
      setForm((prev) => ({ ...prev, program: preselectedProgram }));
      setSubmittedRecord(null);
    }
  }, [preselectedProgram]);

  const validate = (state: FormState): FormErrors => {
    const nextErrors: FormErrors = {};
    if (state.fullName.trim().length < 3) {
      nextErrors.fullName = 'Masukkan nama lengkap calon siswa minimal 3 karakter.';
    }
    if (state.originSchool.trim().length < 3) {
      nextErrors.originSchool = 'Masukkan asal sekolah (SMP/MTs) yang valid.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(state.email.trim())) {
      nextErrors.email = 'Format alamat email belum valid.';
    }
    const digits = state.whatsapp.replace(/[\s-]/g, '');
    if (!/^(\+62|62|0)8[1-9][0-9]{7,11}$/.test(digits)) {
      nextErrors.whatsapp = 'Gunakan nomor WhatsApp Indonesia yang valid (contoh: 081234567890).';
    }
    return nextErrors;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validate(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    const suffix = Math.floor(1000 + Math.random() * 9000);
    setSubmittedRecord({
      regCode: `SPMB-PWT-26-${suffix}`,
      data: { ...form },
    });
  };

  const handleCopyCode = async () => {
    if (!submittedRecord) return;
    try {
      await navigator.clipboard.writeText(submittedRecord.regCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="spmb"
      aria-labelledby="spmb-heading"
      className="bg-[#F7F7F6] py-24 lg:py-32 border-t border-black/[0.08]"
    >
      <div className="max-w-[1360px] mx-auto px-6 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left Column: Schedule & Institutional Contact */}
          <div className="lg:col-span-6 space-y-12">
            <div>
              <p className="text-xs font-mono text-[#C8102E] mb-3">
                SPMB Tahun Ajaran 2026/2027
              </p>
              <h2
                id="spmb-heading"
                className="text-3xl sm:text-4xl font-bold tracking-tight leading-[1.14] text-[#111113]"
              >
                Mulai perjalanan pendidikan teknologi di Purwokerto.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#52525B] max-w-xl">
                Daftarkan minat calon siswa untuk mendapatkan panduan jadwal tes potensi
                akademik, rincian jalur beasiswa prestasi, serta penjadwalan kunjungan kampus.
              </p>
            </div>

            {/* Admission waves hairline timeline */}
            <div className="divide-y divide-black/10 border-t border-b border-black/10">
              {ADMISSION_WAVES.map((wave, idx) => (
                <div key={wave.id} className="py-5 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs text-[#71717A] tabular-nums">
                        0{idx + 1}.
                      </span>
                      <h3 className="font-display text-base font-semibold text-[#111113]">
                        {wave.name}
                      </h3>
                    </div>
                    <span
                      className={`text-xs font-mono font-medium ${
                        wave.status === 'Dibuka' ? 'text-[#C8102E]' : 'text-[#71717A]'
                      }`}
                    >
                      Status: {wave.status}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-[#52525B] tabular-nums">
                    {wave.period} · {wave.quota}
                  </p>
                  <p className="text-sm leading-relaxed text-[#52525B]">
                    {wave.highlight}
                  </p>
                </div>
              ))}
            </div>

            {/* Campus location details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
              <div className="space-y-1">
                <p className="font-display font-semibold text-[#111113]">Alamat Kampus</p>
                <p className="text-[#52525B] leading-relaxed">
                  Jl. D.I. Panjaitan No. 128, Purwokerto Kulon, Kec. Purwokerto Selatan,
                  Kabupaten Banyumas, Jawa Tengah 53147
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-display font-semibold text-[#111113]">Sekretariat SPMB</p>
                <p className="text-[#52525B]">office@smktelkom-pwt.sch.id</p>
                <p className="text-[#52525B] tabular-nums">Senin – Jumat · 07.30 – 15.30 WIB</p>
              </div>
            </div>
          </div>

          {/* Right Column: Validated Lead Capture Form */}
          <div className="lg:col-span-6">
            <div className="bg-white rounded-xl border border-black/10 p-6 sm:p-10">
              {submittedRecord ? (
                <div className="space-y-6 py-4">
                  <div className="space-y-2">
                    <p className="text-xs font-mono text-[#C8102E]">
                      Praregistrasi Tercatat · Simulasi Antarmuka
                    </p>
                    <h3 className="text-2xl font-bold tracking-tight text-[#111113]">
                      Terima kasih, {submittedRecord.data.fullName}.
                    </h3>
                    <p className="text-sm leading-relaxed text-[#52525B]">
                      Ringkasan minat pendaftaran SPMB Anda telah dibuat. Simpan kode
                      referensi berikut untuk tahap verifikasi atau kunjungan kampus.
                    </p>
                  </div>

                  <div className="p-5 rounded-lg bg-[#F7F7F6] border border-black/[0.08] space-y-4">
                    <div className="flex items-center justify-between gap-4 pb-3 border-b border-black/[0.08]">
                      <div>
                        <p className="text-xs text-[#52525B]">Kode Referensi Minat</p>
                        <p className="font-mono text-lg font-semibold text-[#111113] tabular-nums mt-0.5">
                          {submittedRecord.regCode}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#111113] bg-white border border-black/10 rounded-md hover:bg-[#F4F4F5] transition-colors whitespace-nowrap shrink-0"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                            <span>Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Salin Kode</span>
                          </>
                        )}
                      </button>
                    </div>

                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div>
                        <dt className="text-xs text-[#71717A]">Asal Sekolah</dt>
                        <dd className="font-medium text-[#111113] mt-0.5">
                          {submittedRecord.data.originSchool}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#71717A]">Jalur Pilihan</dt>
                        <dd className="font-medium text-[#111113] mt-0.5">
                          {submittedRecord.data.wave}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-[#71717A]">Konsentrasi Keahlian</dt>
                        <dd className="font-medium text-[#111113] mt-0.5">
                          {submittedRecord.data.program}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#71717A]">WhatsApp</dt>
                        <dd className="font-mono text-xs text-[#111113] tabular-nums mt-0.5">
                          {submittedRecord.data.whatsapp}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#71717A]">Email</dt>
                        <dd className="text-xs text-[#111113] mt-0.5 truncate">
                          {submittedRecord.data.email}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedRecord(null);
                      setForm({
                        fullName: '',
                        originSchool: '',
                        email: '',
                        whatsapp: '',
                        program: `${PROGRAMS[0].name} (${PROGRAMS[0].code})`,
                        wave: ADMISSION_WAVES[0].name,
                      });
                    }}
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#111113] hover:text-[#C8102E] transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Isi formulir calon siswa lain</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-6">
                  <div className="space-y-1.5 pb-4 border-b border-black/[0.08]">
                    <h3 className="text-xl font-bold tracking-tight text-[#111113]">
                      Formulir Praregistrasi & Konsultasi SPMB
                    </h3>
                    <p className="text-sm text-[#52525B]">
                      Lengkapi data singkat berikut untuk menerima brosur digital dan jadwal seleksi.
                    </p>
                  </div>

                  <div className="space-y-5">
                    <div>
                      <label
                        htmlFor="spmb-fullname"
                        className="block text-sm font-medium text-[#111113] mb-1.5"
                      >
                        Nama Lengkap Calon Siswa
                      </label>
                      <input
                        id="spmb-fullname"
                        type="text"
                        value={form.fullName}
                        onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                        placeholder="Contoh: Bagas Mahendra Putra"
                        className={`w-full px-3.5 py-2.5 text-sm bg-white rounded-lg border transition-colors ${
                          errors.fullName
                            ? 'border-[#C8102E] focus:border-[#C8102E]'
                            : 'border-black/15 focus:border-[#111113]'
                        } outline-none`}
                      />
                      {errors.fullName && (
                        <p className="mt-1.5 text-xs text-[#C8102E]">{errors.fullName}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="spmb-school"
                        className="block text-sm font-medium text-[#111113] mb-1.5"
                      >
                        Asal Sekolah (SMP / MTs)
                      </label>
                      <input
                        id="spmb-school"
                        type="text"
                        value={form.originSchool}
                        onChange={(e) => setForm({ ...form, originSchool: e.target.value })}
                        placeholder="Contoh: SMP Negeri 2 Purwokerto"
                        className={`w-full px-3.5 py-2.5 text-sm bg-white rounded-lg border transition-colors ${
                          errors.originSchool
                            ? 'border-[#C8102E] focus:border-[#C8102E]'
                            : 'border-black/15 focus:border-[#111113]'
                        } outline-none`}
                      />
                      {errors.originSchool && (
                        <p className="mt-1.5 text-xs text-[#C8102E]">{errors.originSchool}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label
                          htmlFor="spmb-email"
                          className="block text-sm font-medium text-[#111113] mb-1.5"
                        >
                          Alamat Email
                        </label>
                        <input
                          id="spmb-email"
                          type="email"
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                          placeholder="nama@email.com"
                          className={`w-full px-3.5 py-2.5 text-sm bg-white rounded-lg border transition-colors ${
                            errors.email
                              ? 'border-[#C8102E] focus:border-[#C8102E]'
                              : 'border-black/15 focus:border-[#111113]'
                          } outline-none`}
                        />
                        {errors.email && (
                          <p className="mt-1.5 text-xs text-[#C8102E]">{errors.email}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="spmb-whatsapp"
                          className="block text-sm font-medium text-[#111113] mb-1.5"
                        >
                          Nomor WhatsApp
                        </label>
                        <input
                          id="spmb-whatsapp"
                          type="tel"
                          value={form.whatsapp}
                          onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                          placeholder="081234567890"
                          className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white rounded-lg border transition-colors ${
                            errors.whatsapp
                              ? 'border-[#C8102E] focus:border-[#C8102E]'
                              : 'border-black/15 focus:border-[#111113]'
                          } outline-none`}
                        />
                        {errors.whatsapp && (
                          <p className="mt-1.5 text-xs text-[#C8102E]">{errors.whatsapp}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label
                          htmlFor="spmb-program"
                          className="block text-sm font-medium text-[#111113] mb-1.5"
                        >
                          Minat Jurusan
                        </label>
                        <select
                          id="spmb-program"
                          value={form.program}
                          onChange={(e) => setForm({ ...form, program: e.target.value })}
                          className="w-full px-3.5 py-2.5 text-sm bg-white rounded-lg border border-black/15 focus:border-[#111113] outline-none"
                        >
                          {PROGRAMS.map((prog) => {
                            const label = `${prog.name} (${prog.code})`;
                            return (
                              <option key={prog.id} value={label}>
                                {label}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="spmb-wave"
                          className="block text-sm font-medium text-[#111113] mb-1.5"
                        >
                          Jalur Pendaftaran
                        </label>
                        <select
                          id="spmb-wave"
                          value={form.wave}
                          onChange={(e) => setForm({ ...form, wave: e.target.value })}
                          className="w-full px-3.5 py-2.5 text-sm bg-white rounded-lg border border-black/15 focus:border-[#111113] outline-none"
                        >
                          {ADMISSION_WAVES.map((wave) => (
                            <option key={wave.id} value={wave.name}>
                              {wave.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-medium text-white bg-[#C8102E] hover:bg-[#A00C24] rounded-lg transition-colors duration-150"
                    >
                      <span>Kirim Praregistrasi SPMB</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
