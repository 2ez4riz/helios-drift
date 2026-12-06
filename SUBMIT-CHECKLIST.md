# SUBMIT CHECKLIST — HELIOS DRIFT: Frontier Atlas

Bounty: "Make the best space exploration game" — $175, 50 tempat (1st $35).
Deadline: **Senin 7 Des 2026 19:00 WIB**. Slug: `best-space-exploration-game-20261204-1200`.
Repo: https://github.com/2ez4riz/helios-drift (PUBLIC, sudah di-clone lokal).
Status game: **SELESAI + TERVERIFIKASI PENUH — siap push + submit (menunggu Fariz bilang submit).**

## Sudah selesai (di ~/workspace/makefun-space-game/)
- [x] Game lengkap: main.ts, serve.ts, vendor/makefun-game.ts (kit SPACE resmi), game/ (10 modul), LICENSE MIT, README.md, shots.json
- [x] 4 screenshot (screenshots/1-navigation.jpg, 2-scan.jpg, 3-outpost.jpg, 4-warpgate.jpg) — nilai HUD persis design §12, semua ≤256 KiB
- [x] Verify 31/31 PASS, ALL CLEAN (0 console/page error, 0 external request) — termasuk tes regresi scanner R-01
- [x] Soak autopilot 3/3 VICTORY (212–224 dtk, 8/8, semua upgrade termasuk scanner)
- [x] Bug kritis diperbaiki: R-01 scanner NaN, R-02 partikel, R-03 knockback 110 px/s, R-04 refuel/repair prorata, fix autopilot (rute + anti-stall), hardening lokal (perf + guard NaN + guard warp)
- [x] Evaluasi akhir Gemini: rekomendasi SUBMIT — tidak ada yang harus diperbaiki dulu
- [x] Dokumen: design.md, architecture-brief.md, build-log.md (§7–§10), verify-log.md, review-bansos.md, eval-gemini-final.md

## Masih harus dilakukan (oleh parent / Fariz — BUKAN subagent)
- [ ] 1. PUSH ke GitHub: `git add -A && git commit -m "..." && git push origin main` dari ~/workspace/makefun-space-game/ — CATATAN: subagent dilarang menjalankan perintah git di folder repo (aturan tugas + runtime execution-risk check mem-flag operasi git). Parent yang eksekusi.
- [ ] 2. Bundle transkrip sesi agent (wajib make.fun): lihat architecture-brief.md §1.5 langkah 3 — `makefun.mjs bundle transcripts` dengan --system-prompt + --effort + --muse-usage; pakai --dry-run dulu, --no-discover bila menarik sesi tak terkait.
- [ ] 3. `makefun.mjs check --kit ~/workspace/helios-kit --repo ~/workspace/makefun-space-game --transcripts transcripts.tar.gz` — semua check lokal harus PASS sebelum submit.
- [ ] 4. SUBMIT via CLI (keypair ~/.makefun/keypairs/https_make.fun.json) — HANYA setelah Fariz bilang "submit".
- [ ] 5. Keputusan Fariz: submit / tidak. (Catatan jujur Gemini: peluang top 50 di bawah 50-50; kuat menembus ~5% atas dari 16.863 entri.)

## Yang TIDAK perlu dilakukan lagi
- Tidak ada perbaikan kode yang tertunda (38 temuan OPSIONAL review sengaja tidak diambil).
- Item hardening Codex yang gagal (biner codex-code-mode-host hilang di VM) sudah dikerjakan lokal (item 1–4); item 5 (cincin progres scan) sengaja di-skip — ubah piksel Shot 2, nilai marginal.
- Jangan submit sebelum langkah 1–3 di atas selesai.
