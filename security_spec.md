# Security Specification — Sistem Manajemen Surat Keluar (SMK Telkom Purwokerto)

## 1. Data Invariants
1. **Default Deny**: All unmapped paths are denied for read and write.
2. **Verified Authentication Required**: Every read or write on `/pegawai/{pegawaiId}` and `/surat_keluar/{suratId}` requires `request.auth != null`, and all writes require `request.auth.token.email_verified == true`.
3. **Identity & Ownership Integrity**:
   - A `pegawai` document ID must equal `request.auth.uid` (unless operated by verified bootstrapped Admin `wsnu568@gmail.com`) and `incoming().ownerUid == request.auth.uid`.
   - A `surat_keluar` document must bind `incoming().ownerUid == request.auth.uid` on creation; `ownerUid`, `created_by`, and `created_at` are immutable on update.
4. **Strict Unit Allowlist & Payload Bounds**: `unit` and `unit_pengirim` must belong strictly to the 7 official SMK Telkom Purwokerto units (`Kesiswaan/SIS`, `Kurikulum/KUR`, `Humas/HUM`, `Sarpras/SAR`, `Logistik/LOG`, `Umum/UM`, `SDM/SDM`), and every string field enforces min/max size bounds matching `firebase-blueprint.json`.
5. **Temporal Integrity**: `created_at` on create and `updated_at` on update must equal `request.time` (`serverTimestamp()`).
6. **Scoped List Queries**: `allow list` on `/surat_keluar` enforces `existing().ownerUid == request.auth.uid || isAdmin()` and `/pegawai` disallows blanket listing by non-admins.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Create (`surat_keluar`)**: `auth = null`, valid letter payload.
2. **Unverified Email Spoof (`surat_keluar`)**: `email = "wsnu568@gmail.com"`, `email_verified = false`.
3. **Shadow / Ghost Field Injection**: Valid `surat_keluar` create payload + extra field `{ "isApproved": true }`.
4. **Identity Spoofing (`ownerUid`)**: Authenticated user `uid_a` tries to create `surat_keluar` with `ownerUid: "uid_b"`.
5. **Client-Forged Timestamp (`created_at`)**: Valid create payload with client timestamp `new Date("2020-01-01")` instead of `request.time`.
6. **Invalid Unit Injection**: `unit_pengirim: "UnitPalsu/XXX"` outside the 7 official units.
7. **Invalid Date Format**: `tgl_surat: "2026/13/99"` failing `^\d{4}-\d{2}-\d{2}$`.
8. **Resource Poisoning (Oversized Perihal)**: `perihal` string of length 2000 (> 500 maxLength).
9. **Path ID Poisoning**: Document ID containing illegal characters or length > 128 (`"../admin$$$"`).
10. **Immutable Field Tampering on Update**: Updating `created_by` or `ownerUid` or `created_at` on an existing `surat_keluar`.
11. **Cross-User Read/Update/Delete**: User `uid_b` (non-admin) attempting to read, edit, or delete `uid_a`'s `surat_keluar` or `pegawai` document.
12. **Blanket List Scraping**: Non-admin user querying `/pegawai` list or querying `/surat_keluar` without scoping to own `ownerUid`.
