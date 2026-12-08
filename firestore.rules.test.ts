/**
 * Security Rules Verification Specification for SMK Telkom Purwokerto Surat Keluar.
 * Documents the 12 Dirty Dozen payloads expected to return PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: 'pegawai' | 'surat_keluar';
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated create on surat_keluar',
    collection: 'surat_keluar',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { no_urut: '001', nomor_surat: 'SNKTel.001/UM/2026' },
  },
  {
    id: 2,
    name: 'Unverified admin email spoofing attempt',
    collection: 'surat_keluar',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow ghost field injection on create',
    collection: 'surat_keluar',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { isApproved: true, role: 'superadmin' },
  },
  {
    id: 4,
    name: 'Cross-user ownerUid spoofing on create',
    collection: 'surat_keluar',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { ownerUid: 'victim_uid_999' },
  },
  {
    id: 5,
    name: 'Client-forged created_at timestamp',
    collection: 'surat_keluar',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { created_at: '2020-01-01T00:00:00Z' },
  },
  {
    id: 6,
    name: 'Unauthorized unit_pengirim outside official enum',
    collection: 'surat_keluar',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { unit_pengirim: 'Eksternal/EXT' },
  },
  {
    id: 7,
    name: 'Malformed tgl_surat date pattern',
    collection: 'surat_keluar',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { tgl_surat: '06-12-2026' },
  },
  {
    id: 8,
    name: 'Oversized perihal string (> 500 chars)',
    collection: 'surat_keluar',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { perihal: 'A'.repeat(1500) },
  },
  {
    id: 9,
    name: 'Invalid document ID path poisoning',
    collection: 'pegawai',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable created_by / ownerUid tampering on update',
    collection: 'surat_keluar',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { created_by: '999999', ownerUid: 'attacker_uid' },
  },
  {
    id: 11,
    name: 'Cross-user read/update/delete by non-admin',
    collection: 'pegawai',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unscoped blanket list query on pegawai by non-admin',
    collection: 'pegawai',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
];
