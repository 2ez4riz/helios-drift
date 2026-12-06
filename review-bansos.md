# HELIOS DRIFT: Frontier Atlas — Laporan Code Review (Bansos Relay)

- **Reviewer:** subagent reviewer (read-only — tidak ada file kode yang diubah).
- **Tanggal:** Senin 7 Des 2026 ~00:20–01:15 WIB (deadline bounty 19:00 WIB).
- **Ruang lingkup:** `game/src/*.js` (config, world, physics, input, render, sound, ai, shots, main) + `game/index.html` + `main.ts`, diperiksa terhadap `design.md` (spesifikasi) dan `build-log.md` / `verify-log.md`.
- **Metode:** (1) baca penuh semua modul oleh reviewer; (2) kirim per modul (chunk kecil) ke model relay Bansos untuk review independen; (3) tiap temuan model divalidasi ulang terhadap kode sebelum masuk laporan — temuan model yang bertentangan dengan desain atau tidak terbukti dicantumkan di §5 sebagai "ditolak/bukan bug", bukan sebagai temuan.
- **Status relay saat review:** `deepseek-v4.1-flash-1017` **DOWN/503** sepanjang sesi (juga `glm-5.4`, `qwen4-max`, `gpt-6.2-sol` 503 — antrean relay penuh). Review model akhirnya memakai **`kimi-k3.1-pro`** (kelas murah yang sama, ~8,8k cached token/panggilan; total ~15–25k token/panggilan) dan 1 panggilan `gemini-4-carbon` (chunk stepGame, berhasil setelah 3× 503 kimi). **Semua 14 chunk terjawab model.**
- **Verifikasi mandiri (bukan klaim model):** bug scanner dikonfirmasi dengan eksekusi Node langsung terhadap `physics.js` (`mods.scanTime` hilang saat scanner dimiliki, `dt/undefined = NaN`); jumlah asteroid dicek untuk seed 7/42/123/1/99 (tepat 45 kecil + 40 besar, 0 di zona bersih); tidak adanya update partikel dibuktikan dengan grep seluruh `src/` (tidak ada `p.life -=` / `p.x +=` di file mana pun) **dan dikonfirmasi independen oleh model kedua (gemini-4-carbon)**.

## Ringkasan

| Prioritas | Jumlah |
|---|---|
| KRITIS (menghalangi submit) | **1** |
| WAJIB (sebaiknya diperbaiki sebelum submit) | **3** |
| OPSIONAL (polish / robustness / autopilot-only) | **38** |

**Penilaian jujur: ADA 1 temuan yang menghalangi submit — bug Deep-Field Scanner (R-01).** Pemain manusia yang membeli upgrade #3 (30 ORE + 75 DATA) akan mengalami scan macet permanen selama sisa run: `scanProgress` jadi `NaN`, tidak ada situs yang bisa dipetakan lagi, sementara fuel tetap terkuras. Ini bug satu baris dan perbaikannya sudah pasti (lihat R-01). Di luar itu, game dalam kondisi baik: tidak ada bug logika lain yang merusak rantai menang (thrust → scan → dock → beli → refuel/repair → warp → victory → retry), tidak ada `undefined`/`NaN` lain yang ditemukan, dan tidak ada race condition. Tiga temuan WAJIB adalah cacat nyata tapi tidak memblokir kemenangan (partikel yang tidak pernah bergerak/memudar, knockback 44 bukan 110 sesuai desain, dan refuel/repair parsial yang ditolak padahal ORE cukup untuk biaya prorata). Bila R-01 diperbaiki (satu baris + satu tes scan-dengan-scanner), game layak submit. Bila R-01 TIDAK diperbaiki, satu dari empat upgrade yang dijual di outpost adalah jebakan yang merusak save run pemain — dan autopilot yang sengaja tidak membeli scanner justru menyembunyikan bug ini dari semua soak test.

## 1. Temuan KRITIS

### R-01 — KRITIS — Beli Deep-Field Scanner → semua scan macet selamanya (NaN)
- **File/fungsi/baris:** `game/src/physics.js`, `modsFor()`, **baris 41** (dipakai `stepShip()` baris 220; decay baris 237/239).
- **Kode:**
  ```js
  scanTime: upgrades.scanner ? SCAN.scanDurationScanner : FUEL.scanDuration,  // physics.js:41
  ```
- **Bukti:** `config.js` mendefinisikan `scanDurationScanner: 1.8` di objek **`FUEL`** (baris 80), sedangkan objek **`SCAN`** (baris ~84–91) hanya berisi `radius, radiusScanner, maxSpeed, decay, popupTime, floaterTime` — tidak ada `scanDurationScanner`. Maka `SCAN.scanDurationScanner === undefined`.
- **Rantai kegagalan (dieksekusi langsung dengan Node, bukan sekadar dibaca):**
  1. `modsFor({scanner:true})` menghasilkan objek **tanpa field `scanTime`** (hilang saat `JSON.stringify` karena `undefined`): `{…, scanRadius: 220, scanRate: 1.111…, …}` — bandingkan stock `{…, scanTime: 3, …}`.
  2. Tick scan pertama: `ship.scanProgress += dt / mods.scanTime` → `dt / undefined` → **`NaN`** (physics.js:220).
  3. `NaN >= 1` adalah `false` → situs tidak pernah jadi `MAPPED`. `NaN > 0` juga `false` → kedua cabang decay (baris 237/239) tidak pernah jalan → `NaN` **menempel selamanya**, bahkan setelah pindah situs / lepas tombol / keluar radius.
  4. Fuel tetap terkuras `scanRate = 2.0/1.8 = 1.11 FUEL/s` selama tombol scan ditahan — pemain membayar fuel untuk scan yang mustahil selesai.
- **Dampak:** upgrade #3 (30 ORE + 75 DATA) yang dibeli di Dock #2 sesuai simulasi desain §10 berubah menjadi jebakan: run tidak bisa lanjut melewati ATLAS 6/8 (atau berapa pun progres saat membeli). Satu-satunya jalan keluar adalah retry dari awal (kehilangan seluruh progres). Bug ini lolos dari verifier karena tes manualnya tidak pernah membeli scanner, dan lolos dari semua soak test karena autopilot sengaja di-skip membeli scanner (workaround di `ai.js`, dikomentari dengan benar).
- **Konfirmasi model (kimi-k3.1-pro, chunk scan physics):**
  > "When the scanner upgrade is owned, `modsFor()` reads `SCAN.scanDurationScanner`, but `config.js` defines that value as `FUEL.scanDurationScanner`. `SCAN.scanDurationScanner` is `undefined`. … each eligible scan tick therefore does `ship.scanProgress += dt / undefined`, making `scanProgress` `NaN` on the first tick. It stays `NaN`: the completion check (`>= 1`) and decay checks (`> 0`) are all false. The scan never maps a site, while fuel still drains at `2 / 1.8` fuel per second… `scanRate` already references the defined `FUEL.scanTotalScanner` and `FUEL.scanDurationScanner` fields."
- **Perbaikan satu baris (tepat):**
  ```js
  scanTime: upgrades.scanner ? FUEL.scanDurationScanner : FUEL.scanDuration,
  ```
  yaitu `SCAN.` → `FUEL.` di `physics.js:41`. Alternatif yang lebih rapi (mencegah kambuh): pindahkan `scanDuration` + `scanDurationScanner` ke objek `SCAN` di `config.js` dan referensikan dari sana secara konsisten — karena akar masalahnya adalah konstanta scan yang terbelah antara dua objek (`SCAN` untuk radius, `FUEL` untuk durasi/biaya).
- **Tes yang harus ditambahkan setelah perbaikan (tidak ada di verify 27/27):** beli Deep-Field Scanner via keyboard nyata (tombol `3` saat docked, seperti tes Cryo di verify-log §2 butir 7), lalu tahan scan di satu situs: progres harus tetap finite, scan selesai dalam ~1,8 dtk, dan fuel berkurang ~2,0. **Hapus juga skip scanner di `ai.js`** (komentar di buy loop) setelah perbaikan ini, supaya soak test benar-benar menguji jalur scanner.

## 2. Temuan WAJIB

### R-02 — WAJIB — Partikel tidak pernah di-update: tidak bergerak, tidak memudar, tidak mati
- **File/fungsi/baris:** `game/src/main.js` — `spawnThruster()` (~baris 320–340), `explode()` (~342–356), tabrakan (~436); render di `game/src/render.js:225–234`.
- **Bukti (grep seluruh `src/`):** tidak ada satu pun baris `p.life -= …`, `p.x += …`, `p.y += …`, atau `filter` untuk `game.particles`. Bandingkan floater yang di-update dengan benar di `main.js:383–384` (`f.life -= dt` + filter). Render justru mengasumsikan partikel hidup/mati: `alpha = p.life / p.maxLife`, radius `p.r * (0.5 + 0.5 * (p.life / p.maxLife))` — nilai-nilai ini **tidak pernah berubah** karena `life` tidak pernah berkurang.
- **Dampak di permainan nyata (bukan di screenshot — satu frame diam terlihat benar):**
  - Jejak thruster: 2 partikel/step menumpuk di titik spawn; tidak bergerak mengikuti kecepatan (`vx/vy` yang dihitung tidak pernah dipakai) dan tidak memudar — jejak hanya "hilang" mendadak ketika cap 400 di `spawnThruster()` memotong partikel tertua (setelah ~3,3 dtk thrust terus-menerus).
  - Ledakan kapal (24 partikel) dan percikan tabrakan (6/tabrak): **menetap selamanya** di titik kejadian sebagai titik-titik statis terang — kecuali pemain thrust cukup lama sehingga cap 400 memotongnya. Setelah defeat hull, bintik ledakan tetap terlihat di balik overlay defeat.
  - Array `particles` tidak pernah menyusut kecuali lewat cap thruster — bukan leak besar (cap 400), tapi perilaku visualnya salah.
- **Perbaikan yang disarankan** (di `stepGame()`, di samping update floater baris 383–384):
  ```js
  for (const p of game.particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  game.particles = game.particles.filter((p) => p.life > 0);
  ```
  Catatan: `resetRun()` sudah mengosongkan `particles` (lewat `createGame` baru), jadi tidak ada perubahan di sana.
- **Konfirmasi model kedua (gemini-4-carbon, chunk stepGame):** "The function creates particles with velocity and `life`, but has no particle loop to update position, decrement life, or remove expired particles. If no other system handles them, they remain stationary and never expire." — persis temuan reviewer.
- **Catatan:** chunk review model untuk `stepGame` (c2b) akhirnya berhasil dijawab relay (via gemini setelah 3× 503 kimi) dan mengonfirmasi temuan ini; lihat juga §3b untuk temuan stepGame lainnya.

### R-03 — WAJIB — Knockback tabrakan 44 px/s, desain §6.2 minta 110 px/s
- **File/fungsi/baris:** `game/src/physics.js:181–182` (tabrakan asteroid), konstanta `HULL.knockback: 110` di `game/src/config.js:96`.
- **Kode:** `ship.vx += nx * HULL.knockback * 0.4;` → knockback efektif **44 px/s**, bukan 110. Faktor `0.4` tidak diberi komentar/alasan di kode maupun desain. (Refleksi restitusi 0,55 di baris 175–180 sudah benar dan terpisah dari knockback.)
- **Dampak:** pantulan tabrakan lebih lemah dari spesifikasi; efek gameplay kecil (kapal tidak terlempar sejauh yang didesain), tapi ini penyimpangan angka spesifikasi yang eksplisit.
- **Perbaikan:** hapus `* 0.4` (atau, bila 44 memang hasil playtest yang disengaja, ubah `config.js` jadi `knockback: 44` dan perbarui design.md §6.2 — jangan biarkan kode dan desain berbohong satu sama lain).

### R-04 — WAJIB — Refuel/Repair parsial ditolak padahal ORE cukup untuk biaya prorata
- **File/fungsi/baris:** `game/src/main.js` — `doRefuel()` (~baris 134–161), `doRepair()` (~baris 163–172). Ditemukan model (kimi-k3.1-pro, chunk ekonomi), **diverifikasi reviewer terhadap kode**.
- **Kode:** kedua fungsi menolak bila `game.ore < 5` **sebelum** menghitung biaya, padahal biaya dihitung prorata dari kekurangan: `add = Math.min(25, max - saatIni)`, `cost = Math.ceil(add / 5)`. Contoh: fuel kurang 10 (biaya 2 ORE) dengan ORE 2 → ditolak, padahal terjangkau. Hal yang sama untuk repair (hull kurang 10, ORE 2 → ditolak). Pengecualian: bila `ORE < 5` dan `FUEL < 35`, cabang Emergency Fuel (gratis → 35) jalan lebih dulu — jadi kasus ini hanya muncul saat `FUEL ≥ 35` (atau hull) dengan ORE 1–4.
- **Dampak:** kecil dan bukan soft-lock (pemain masih punya ≥35 fuel / bisa terbang), tapi logika bertentangan dengan dirinya sendiri: harga prorata sudah dihitung lalu diabaikan oleh guard `ore < 5`.
- **Perbaikan:** pertahankan cabang emergency, hapus `ore < 5` dari guard transaksi biasa — tolak hanya bila `ore < cost`:
  ```js
  // doRefuel: ganti "if (game.ore < 5 || game.fuel >= game.mods.fuelMax)" → "if (game.fuel >= game.mods.fuelMax)"
  // (pengecekan "ore < cost" yang sudah ada di bawah yang akan menolak bila memang tidak mampu)
  ```
  Berlaku simetris untuk `doRepair()`.

## 3. Temuan OPSIONAL

### 3a. Physics (`physics.js`)
- **O-01 — Thrust bisa melewati `maxSpeed` sedikit.** `stepShip` mengizinkan akselerasi selama speed *sebelum* thrust < `maxSpeed`; satu step menambah ~3 px/s lalu damping — kecepatan puncak ~150,6–153 px/s (dan knockback bisa mendorong lebih jauh). Temuan model (kimi c1b). Perbaikan: clamp magnitudo kecepatan ke `mods.maxSpeed` setelah akselerasi (kecuali knockback). Dampak: tidak terasa.
- **O-02 — Clamp reverse menskalakan seluruh vektor.** Saat komponen mundur melewati `reverseMax` (60 px/s), kode mengalikan **seluruh** `vx, vy` dengan faktor — kecepatan lateral ikut mengecil. Temuan model (kimi c1b). Perbaikan: dekomposisi ke komponen depan/lateral, clamp hanya komponen mundurnya. Dampak: tidak terasa.
- **O-03 — Tabrakan mengabaikan kecepatan asteroid.** `vn` dihitung hanya dari kecepatan kapal; asteroid hanyut 4–10 px/s yang menabrak kapal diam mendapat `vn ≈ 0` (tidak ada refleksi, hanya knockback 44 + damage tetap jalan). Temuan model (kimi c1b, diturunkan dari MAJOR → minor oleh reviewer: selisih ≤10 px/s terhadap kecepatan kapal s.d. 205 px/s). Perbaikan: hitung `vn` dari kecepatan relatif `ship.v - asteroid.v`.
- **O-04 — Knockback diterapkan walau kapal sudah menjauh.** Knockback 44 px/s ditambahkan pada *setiap* kontak overlap, termasuk saat `vn >= 0` (kapal sudah bergerak menjauhi batu). Temuan model (kimi c1b). Perbaikan: terapkan hanya untuk kontak yang datang (`vn < 0`).
- **O-05 — Event `hullZero` bisa terbit 2× dalam satu step.** Bila tabrakan membuat hull 0 dan kapal juga di dalam radiasi, kedua blok mendorong `hullZero`; radiasi juga mendorongnya tiap step selama hull tetap 0. **Tidak berdampak terlihat:** `main.js` menjaga dengan `if (!game.dead)` dan `stepShip` tidak jalan lagi setelah `dead=true`. Temuan model (kimi c1b). Perbaikan defensif: emit hanya pada transisi positif→nol (satu helper/latch).
- **O-06 — `pushOut` zona bersih.** Guard `d > 0.01` berarti asteroid yang tepat di tengah zona tidak dikoreksi (peluang ~0; drift akan menggesernya). Urutan koreksi zona setelah koreksi batas dunia juga berpotensi menaruh asteroid di luar batas selama sisa step itu. Temuan model (kimi c1b). Dampak: dapat diabaikan.
- **O-07 — (catatan reviewer) Progres scan milik kapal, bukan milik situs.** Progres yang diperoleh di situs A bisa menyelesaikan scan di situs B (progress disimpan di `ship.scanProgress`, decay hanya saat keluar radius/lepas tombol). Ini **sesuai keputusan builder yang dicatat** (build-log §3 butir 4) dan perilaku pemain normal tidak akan merasakannya — dicatat di sini supaya tidak dilaporkan ulang sebagai bug.
- **O-08 — (catatan reviewer) Scan membeku (tanpa decay) saat terlalu cepat atau saat fuel 0 sambil tombol ditahan.** Sesuai bunyi design §7.4 (decay hanya saat "keluar radius atau lepas tombol") — bukan bug, tapi layak diketahui: pemain yang menahan Space sambil melaju >95 px/s melihat progres diam tanpa penjelasan selain teks `SLOW DOWN TO SCAN`.
- **O-09 — (catatan reviewer) `nearestSite` menyertakan situs yang sudah MAPPED.** Bila situs terdekat sudah dipetakan, `inRange` false walau situs lain yang belum dipetakan ada dalam radius scan — dan decay tidak jalan (syarat `!site.mapped` gagal). Praktik: jarak antar-situs terdekat ~995 px (Sable–Aurelia) dan radius scan maks 220 px, jadi tidak terjangkau dalam peta ini. Perbaikan (bila mau): pakai `nearestUnmappedSite` di blok scan `physics.js`.

### 3b. Main loop / state machine (`main.js`)
- **O-10 — Input masih diproses saat staging screenshot.** `frame()` memanggil `handleClicks()`/`handleActions()` (baris 541–542) **sebelum** cek `game.staged` (baris 544). Enter/klik saat `?shot=` aktif memanggil `resetRun()` dan menghancurkan frame staging. Temuan model (kimi c2c). Perbaikan: pindahkan cek `staged` ke sebelum handler input. Dampak: hanya jalur staging/verify, bukan pemain biasa.
- **O-11 — Guard akumulator membuang sisa waktu.** `if (guard >= 20) accumulator = 0` (baris 557) membuang sisa fraksional. Temuan model (kimi c2c). Praktik: `frameDt` di-clamp 0,25 → maks ~15 step/frame, guard 20 **tidak pernah tercapai** — tidak berdampak. Perbaikan (bila mau): `accumulator %= STEP`.
- **O-12 — `doWarp()` tanpa cek `docked`.** Temuan model (kimi c2a). Praktik: **tidak terjangkau** — kapal docked ada di (2000,2000), gate di (3420,580), jarak ~1453 px > radius warp 110 px; tidak ada tombol/key warp saat docked; autopilot tidak pernah mengirim `warp` saat docked. Perbaikan hardening satu baris: tambah `!game.docked` di `doWarp()` (baris 223).
- **O-13 — (catatan reviewer) Animasi terus jalan saat pause.** `frame()` menambah `game.animT` saat tidak explore/launch (baris ~536–538) sehingga bintang berkedip/pulsa situs tetap beranimasi di balik overlay pause. Kosmetik; kemungkinan disengaja.

### 3c. Dunia (`world.js` + `config.js`)
- **O-14 — Kuota asteroid tidak dijamin oleh kode (hanya oleh peluang).** `scatterNear` berhenti setelah 400 percobaan dan corridor fill setelah 6000 percobaan tanpa cek akhir; `ASTEROIDS.total` tidak pernah dibaca. Temuan model (kimi c3). **Diverifikasi reviewer:** seed 7/42/123/1/99 semuanya tepat 45 kecil + 40 besar, 0 asteroid di zona bersih (outpost 340 px, situs 190 px, gate 160 px). Perbaikan robustness: assert jumlah akhir / fallback deterministik. Dampak praktik: nihil.
- **O-15 — Salinan situs dangkal berbagi objek `colors` dengan config.** `{...s}` di `createWorld` membuat `world.sites[i].colors` mereferensikan `SITES[i].colors` yang sama. Temuan model (kimi c3). Praktik: tidak ada kode yang memutasi `colors`, jadi aman. Perbaikan: `colors: {...s.colors}`.
- **Dikonfirmasi benar (bukan temuan):** determinisme seed (tidak ada `Math.random` di `world.js`); zona bersih ditegakkan saat penempatan; total reward situs 310 ORE + 600 DATA sesuai design §3 (dihitung ulang reviewer); 6 awan radiasi sesuai posisi/radius design §2.

### 3d. Autopilot (`ai.js`) — hanya dipakai verify/staging, BUKAN pemain manusia
Semua temuan di bawah ini tidak memengaruhi pemain manusia dan tidak menghalangi submit; soak terakhir 3/3 VICTORY. Dicantumkan supaya tidak hilang.
- **O-16 — Pilihan gate mengabaikan diversi aman.** Bila `atlas >= 8`, autopilot menuju gate sebelum cek fuel/hull rendah — bisa mati kehabisan fuel padahal outpost terjangkau. Temuan model (kimi c4b1).
- **O-17 — `committed` hanya dari jarak.** Situs dalam 150 px dianggap "komit" walau scan belum mulai / fuel 0 / tidak memenuhi syarat scan; menekan diversi pulang. Nilai 150 px juga tidak mengikuti radius scanner 220 px (mubazir — autopilot tidak pernah membeli scanner karena R-01). Temuan model (kimi c4b1).
- **O-18 — Detour via-outpost bisa re-arm.** Setelah `via` dibersihkan dalam 220 px, bila kapal hanyut kembali ke timur `x > 2100` selagi target masih Ochre, detour dipasang lagi. Temuan model (kimi c4b1).
- **O-19 — Scan-hold tidak station-keeping.** Komentar bilang "counter drift with a little thrust" tapi kode hanya memutar kapal, tanpa thrust/brake; pada 40–76 px/s kapal bisa hanyut keluar ring selama scan 3 dtk (damping membatasi hanyut total ~111 px). Temuan model (kimi c4b2).
- **O-20 — Stall escape mengabaikan dodge & batas kecepatan.** Escape thrust buta 2,5 dtk ke arah menjauhi batu terdekat — bisa mengarah ke batu lain; `escapeSide` hanya berganti bila tidak ada batu <300 px. Temuan model (kimi c4b2).
- **O-21 — Stall recovery mati dalam 250 px dari target.** Syarat `dist > 250` membuat kapal yang macet dekat target tidak pernah di-escape. Temuan model (kimi c4b2).
- **O-22 — Thrust + brake bisa aktif bersamaan di jarak dekat.** `dist < 120 && speed > 70` menyalakan brake tanpa mematikan thrust. Fisika menerapkan keduanya (brake dominan) dan biaya fuel-nya OR-based (tidak dobel) — hanya inefisiensi kosmetik. Temuan model (kimi c4b2).
- **O-23 — Dodge: kandidat berpusat ke target, bukan ke arah gerak.** Probe ancaman mengikuti arah kecepatan, tapi kandidat ray berpusat ke `toTarget`; saat drift dan arah target berbeda jauh, ray "bersih" bisa tidak menghindari gerak aktual. Temuan model (kimi c4a).
- **O-24 — Dodge mengembalikan kandidat terbaik walau semua terblokir.** Di sabuk padat tidak ada fallback "tidak ada heading aman" (mis. brake). Temuan model (kimi c4a).
- **O-25 — `rayClearance` sampling 25 px.** Jalur sempit bisa lolos di antara sampel; sampel terakhir bisa melampaui `len` s.d. 24 px. Temuan model (kimi c4a).
- **O-26 — Biaya dodge.** Saat dodge: 18 ray × ~11 titik × 85 asteroid ≈ 17 ribu `hypot`/step — trivial di desktop JS; tidak perlu spatial index. Temuan model (kimi c4a) — dicatat sebagai "diperiksa, tidak masalah".

### 3e. Render (`render.js`)
- **O-27 — Gradien dibuat ulang tiap frame.** Gradien background + tiap nebula yang terlihat + vignette radiasi dibuat per frame (60×/dtk). Temuan model (kimi c5a). Perbaikan: buat gradien background sekali di `createRenderer`; nebula statis ke offscreen canvas. Dampak perf: kecil di desktop.
- **O-28 — Alokasi per frame.** `game.uiButtons = []` + 3 closure helper (`toScreenX/toScreenY/inView`) tiap `draw()`. Temuan model (kimi c5a). Dampak: trivial (GC churn kecil).
- **O-29 — Cincin progres scan hilang saat decay.** Beam + cincin hanya digambar bila `ship.scanning && ship.scanTarget`; saat scan terputus, `scanTarget` di-null sehingga progres yang sedang decay (0,50/dtk) tidak terlihat. Temuan model (kimi c5a). Perbaikan UX: gambar cincin progres selama `scanProgress > 0` walau tidak sedang scan. Desain tidak mewajibkannya.
- **Dikonfirmasi benar:** matematika wrap starfield paralaks konsisten untuk viewport 1280×720 (modulo ternormalisasi + overscan 60/70 px); radius partikel maks 7 px < margin culling 20 px (temuan "culling mengabaikan radius" dari model tidak berlaku untuk nilai aktual).

### 3f. StepGame, HUD, input/sound (temuan tambahan dari chunk model terakhir)
- **O-30 — Warp bisa dimulai selama jendela delay defeat (0,8 dtk hull / 2,5 dtk fuel).** Cabang warp di `stepGame()` (main.js baris 387) berjalan **sebelum** cek defeat (baris 402/410), dan `doWarp()` tidak menolak bila `game.dead || game.fuelDead`. Skenario: hull 0 akibat radiasi persis di dekat gate (Cygnus Rift hanya ~310 px dari gate) lalu tekan E dalam 0,8 dtk → warp → victory walau kapal sudah hancur; atau fuel 0 di dekat gate lalu tekan E dalam 2,5 dtk → warp menang (flash warp 1,2 dtk < 2,5 dtk). Temuan model (gemini-4-carbon, chunk stepGame; diturunkan dari MAJOR → OPSIONAL oleh reviewer karena jendelanya sempit dan butuh posisi tepat di gate dengan 8/8). Perbaikan: tolak `doWarp()` bila `game.dead || game.fuelDead`, atau cek fatal state sebelum cabang warp.
- **O-31 — `runTime` tidak mencakup flash warp 1,2 dtk.** `runTime` baru bertambah setelah cabang warp; `bestTime` dan pengumuman victory memakai waktu saat warp dimulai, bukan saat layar victory muncul. Temuan model (gemini-4-carbon). Desain tidak mengatur soal ini — kosmetik; bila sengaja, tidak perlu diubah.
- **O-32 — Ambang warna HULL absolut, bukan persen (bertentangan dengan desain §11.1).** `render.js` (~drawTopBar): `hull < 50` amber / `< 25` merah memakai HP absolut, padahal desain §11.1 menulis `<50%` / `<25%`. Dengan Titanium Hull (maks 140), amber baru muncul di 35,7% dan merah di 17,9% — peringatan datang terlambat secara proporsional. (Fuel sudah benar memakai persen.) Temuan model (kimi c5b1). Perbaikan: bandingkan `game.hull / game.mods.hullMax` dengan 0,5 / 0,25.
- **O-33 — Minimap tidak di-clip; panah kapal bisa keluar panel ~6 px.** `drawMinimap` tidak memanggil `ctx.clip()`; panah kapal di tepi dunia (x=3960 → sx≈1262 + ujung 8 px = 1270 > tepi panel 1264) dan garis waypoint putus-putus bisa menggambar melewati border panel. Temuan model (kimi c5b2), dihitung ulang reviewer. Perbaikan: clip ke rect panel sebelum menggambar isi minimap.
- **O-34 — Input tidak memfilter tombol modifier.** Handler `keydown` di `input.js` tidak mengecek `ctrlKey/metaKey/altKey`: Ctrl+R mengantre `ACTION_REFUEL` bersamaan dengan reload browser (reload menang, jadi aksi tak sempat jalan); tidak ada kontrol editable di halaman ini sehingga bagian "focus" dari temuan tidak berlaku. Temuan model (kimi c6a). Perbaikan: `if (e.ctrlKey || e.metaKey || e.altKey) return;` di awal handler.
- **O-35 — Blur tidak mengosongkan antrean aksi/klik.** `input.js` blur handler membersihkan `keys` + `mouse.down`, tapi `queue` dan `clicks` dibiarkan — aksi yang terantre sebelum kehilangan fokus (mis. Enter di title) bisa tereksekusi setelah fokus kembali. Temuan model (kimi c6a). Perbaikan: kosongkan kedua antrean saat blur.
- **O-36 — `thrusterGain` basi setelah mute-stop.** Cabang mute di `sound.js setThrust()` menyetop osilator dan men-null-kan `thruster`, tapi `thrusterGain` tetap menunjuk gain node yang sudah distop. Temuan model (kimi c6a). Praktik: tidak berdampak — nilai ditimpa sebelum dipakai lagi (`if (on && !sound.thruster)` membuat pasangan osc+gain baru) dan pemakaian dijaga `if (sound.thruster)`. Perbaikan higienis satu baris: `sound.thrusterGain = null` di cabang stop.
- **O-37 — Staging tidak di-reset antar shot bila `api` dipakai ulang.** `stageShot` (shots.js) hanya mengaktifkan upgrade/memeta situs tanpa pernah membersihkan state shot sebelumnya; `stageOutpost` mengeset `docked` tanpa shot lain yang membersihkannya. Temuan model (kimi c6b). Praktik: **tidak terjadi** — `main.js` memanggil `stageShot` sekali per page load (satu `?shot=` = satu game baru), dan verify me-load halaman baru per shot. Perbaikan defensif: reset ke baseline (upgrade/mods, mapping situs, docked) di awal `stageShot`.
- **O-38 — `main.ts` menyalin ke direktori output yang sudah ada tanpa membersihkan.** File yang sudah dihapus dari source tetap tinggal di `out/` dan bisa ikut terhitung `buildDossier`/caps pada run ulang. Temuan model (kimi c6b). Praktik: parent memakai direktori `out/` baru tiap run (dan menghapusnya sesudahnya, per build-log). Perbaikan: bangun di staging dir baru, atau bersihkan `game/` + `screenshots/` tujuan sebelum `cpSync`.

## 4. Kualitas kode untuk judge AI (yang membaca outline source)
- **Struktur modul sangat rapi dan mudah dibaca juri:** satu tanggung jawab per file (`config` = semua angka + data, `world` = bangun dunia + query, `physics` = gerak/tabrak/scan, `ai` = autopilot, `input` = event → state, `render` = gambar murni dari state, `sound` = WebAudio prosedural, `shots` = staging, `main` = orkestrasi + state machine). Header tiap file menjelaskan tugasnya dalam 2–4 baris; referensi `design.md §…` tersebar di komentar (mis. `physics.js`, `config.js`, `shots.js`) sehingga juri bisa menelusuri spesifikasi → kode.
- **Nama jelas:** `createShip/modsFor/stepShip/driveAutopilot/waypointTarget/doRefuel/doFill/doBuy/resetRun` — semua deskriptif; tidak ada singkatan samar. Konstanta bernama (`SCAN.maxSpeed`, `FUEL.scanDurationScanner`) — ironisnya justru di sinilah R-01 bersembunyi: nama konstantanya jelas, tapi penempatannya menyesatkan.
- **Komentar:** cukup dan jujur — yang terbaik adalah komentar riwayat perbaikan di `ai.js` (menjelaskan 18 run soak, keputusan yang dibatalkan, dan workaround scanner dengan pointer ke `physics.js`). Kelemahan: faktor `* 0.4` di knockback (R-03) tanpa komentar; tidak ada komentar yang menjelaskan kenapa progres scan disimpan per-kapal (hanya di build-log, bukan di kode).
- **Kelemahan struktural (akar R-01):** konstanta scan terbelah dua objek — radius di `SCAN`, durasi + biaya di `FUEL`. Pembaca kode wajar mengira semua hal scan ada di `SCAN` (persis yang dilakukan penulis `modsFor`). Saran: satukan seluruh konstanta scan di `SCAN` (atau beri komentar di `FUEL` bahwa durasi/biaya scan tinggal di sana).
- **Performa (dinilai dari kode, bukan benchmark):** loop render didominasi gradien per frame (O-27) dan 490 bintang + asteroid yang sudah di-cull `inView` — masih aman untuk 60 fps desktop. Physics O(85 asteroid)/step + `pushOut` 9 zona — trivial. Autopilot paling berat saat dodge (~17 ribu `hypot`/step) — tetap trivial. Tidak ada alokasi besar per frame kecuali array `uiButtons` + closure helper (O-28). Tidak ada leak tak berbatas kecuali partikel (R-02, dibatasi cap 400 hanya saat thrust).
- **Tidak ada test di repo** (harness ada di luar repo, `~/workspace/helios-verify/`). R-01 adalah contoh tepat kenapa satu tes "beli scanner lalu scan" seharusnya ada di repo.

## 5. Klaim model yang DITOLAK setelah validasi (bukan bug)
1. **"Brake ikut menguras fuel thrust — salah"** (kimi c1b). **Ditolak:** design §6.1 eksplisit — "Thrust aktif (W atau S ditekan): tambahan 2,40 FUEL/s". Kode (`drain += mods.thrustDrain` bila `thrusting || braking`) sesuai desain. Prompt review sayalah yang tidak mencantumkan klausul S.
2. **"Aksi autopilot diterapkan sekali per tick, bukan sekali per keputusan"** (kimi c2c). **Ditolak sebagai bug:** tiap aksi autopilot dijaga idempotensinya atau memajukan state (`dock` hanya dikirim saat belum docked, `buy` dicek `owned`, `warp` dicek `!warping`, `refuel` darurat mengubah fuel jadi 35 sehingga kondisi hilang). Tidak ada toggle `dock`→`undock` dari autopilot.
3. **"`visibilitychange` hanya pause EXPLORE, bukan LAUNCH"** (kimi c2c). **Ditolak dalam praktik:** `requestAnimationFrame` tidak jalan saat tab tersembunyi di browser, jadi simulasi launch tidak berlanjut; saat kembali, `frameDt` di-clamp 0,25 dtk.
4. **"Margin culling partikel 20 px mengabaikan radius"** (kimi c5a). **Ditolak untuk nilai aktual:** radius partikel maks 7 px (ledakan), jadi margin 20 px aman.
5. **"Warp tanpa cek docked"** (kimi c2a) — **bukan bug yang terjangkau** (lihat O-12); hanya hardening.
6. **"Guard akumulator membuang sisa"** (kimi c2c) — **tidak pernah tercapai** (lihat O-11).
7. **"Pause tidak ditegakkan di `stepGame`"** (gemini c2b). **Ditolak:** pause ditegakkan di `frame()` — `stepGame` hanya dipanggil saat `screen` LAUNCH atau EXPLORE (main.js baris ~550–555); saat paused, `stepGame` tidak pernah jalan, jadi fuel/scan tidak berlanjut.
8. **"Fuel-death bisa bertahan melewati docking/refuel"** (gemini c2b). **Ditolak:** `doDock` (main.js:206), `doRefuel` (:138/:149) dan `doFill` (:159) semuanya mengeset `game.fuelDead = false`; dan handler `fuelEmpty` mengeset `fuelDeadT = 0` (:474) setiap kali fuel mencapai 0 — jadi tidak ada countdown "setengah jalan" yang bisa lanjut setelah undock.
9. **"Floater reward tidak naik"** (gemini c2b). **Ditolak:** kenaikan dihitung di render (`render.js` — `sy = toScreenY(f.y) - (1 - f.life/f.maxLife) * 45`), bukan di `stepGame`; secara visual floater memang naik 45 px.
10. **"Teks ORE bisa tabrakan dengan modul DATA"** (kimi c5b1). **Ditolak untuk nilai aktual:** ORE maks yang bisa dicapai 15 + 310 = 325 ("ORE 325" berakhir ~x=632 < DATA di x=736); DATA maks 600 ("DATA 600" berakhir ~x=850 < badge ATLAS ~x=960). Tidak ada overflow pada angka permainan nyata.
11. **"Label waypoint pill bisa meluber"** (kimi c5b1). **Ditolak untuk nilai aktual:** label terpanjang `TARGET: KESTREL SPIRE  •  3,999m` ≈ 32 karakter ≈ 256 px < lebar pill 340 px. Tidak ada guard clip, tapi tidak ada nilai nyata yang meluber.
12. **"Discovery Log hanya menampilkan 3 dari 8 entri"** (kimi c5b2). **Ditolak:** design §11.5 eksplisit — "Menampilkan **3 entri terbaru**". Sesuai spesifikasi.
13. **"Nama log tanpa wrap / teks terpotong 2 baris tanpa elipsis"** (kimi c5b2). **Ditolak untuk nilai aktual:** nama situs terpanjang 13 karakter; teks log terpanjang 75 karakter; kapasitas panel 2 baris × ~60 karakter = 120 karakter — semua teks muat tanpa pemotongan.
14. **"Hint bar tidak menjelaskan hold/conditions"** (kimi c5b2). **Ditolak:** teks hint bar adalah kata-per-kata design §11.6. Bila mau lebih jelas, itu perubahan desain, bukan bug.
15. **"Transform minimap berasumsi origin (0,0) / panel tidak persegi"** (kimi c5b2). **Ditolak:** panel 188×188 dan dunia 4000×4000 — keduanya persegi, jadi satu skala `188/4000` untuk X dan Y sudah benar; cincin grid berpusat di tengah panel yang sama dengan marker.
16. **"Minimap tidak menampilkan angka ATLAS"** (kimi c5b2). **Ditolak:** design §11.7 tidak mewajibkan angka ATLAS di minimap (angka itu ada di top bar + header log). Sinkronisasi yang diwajibkan desain adalah jumlah titik cyan = angka ATLAS — dan itu sudah benar.
17. **"Aim mouse berubah saat scan ditahan"** (kimi c6a). **Ditolak:** `main.js currentDrive()` mematikan aim saat tombol kiri ditahan (`if (game.aimMode && !input.mouse.down …)`).
18. **"Posisi mouse tersimpan tidak di-remap saat resize"** (kimi c6a). **Ditolak:** backing store canvas tetap 1280×720 (atribut tetap); `toCanvas()` menghitung ulang dari `getBoundingClientRect()` tiap event, jadi mapping tetap benar walau ukuran CSS berubah.
19. **"Fuel staging Shot 2 salah: 63,5 berakhir ~61,26 bukan 62%"** (kimi c6b). **Ditolak — aritmetika model double-counting:** scan 0,85→1,0 butuh 0,45 dtk × (idle 0,25 + scan 1,333) = 0,71 fuel, plus 30 step settle idle 0,125 → total ~0,84 → 63,5 − 0,84 = **62,66 → 62%**. Model menambahkan lagi biaya scan penuh 2,0 di atas drain per detik (padahal drain per detik itu sendiri SUDAH adalah biaya scan). Bukti empiris: verify-log re-render shot 2 menunjukkan FUEL 62% persis (27/27 PASS).
20. **"Staging tidak terisolasi antar shot"** (kimi c6b) — **bukan bug yang terjangkau** (lihat O-37): `stageShot` hanya dipanggil sekali per page load; skenario pemakaian ulang tidak terjadi.

## 6. Keterbatasan review ini
- **Relay tidak stabil:** DeepSeek (model yang diminta tugas) 503 sepanjang sesi; `glm-5.4`/`qwen4-max`/`gpt-6.2-sol` juga 503. Yang menjawab: `kimi-k3.1-pro` (13 chunk) dan `gemini-4-carbon` (1 chunk, stepGame). Total ±14 panggilan model yang berhasil + ±35 percobaan 503 yang gagal (tidak memakan kuota jawaban). **Bila parent ingin, chunk yang sama bisa diulang ke DeepSeek saat relay pulih — tapi temuan terbesar (R-01) sudah dikonfirmasi dua jalur independen (model + eksekusi Node), dan R-02 dikonfirmasi dua model independen (kimi + gemini).**
- **Insiden `/tmp` terhapus:** di tengah sesi, seluruh isi `/tmp` hilang (termasuk prompt dan jawaban model yang tersimpan di sana). Laporan ini ditulis dari jawaban model yang sudah dibaca ke dalam konteks + prompt yang dibuat ulang di `~/workspace/review-scratch/` (persisten, di luar repo game). Tidak ada file game yang tersentuh — review ini 100% read-only terhadap repo (satu-satunya eksekusi kode adalah impor read-only `physics.js`/`world.js` di Node untuk mengonfirmasi R-01 dan jumlah asteroid).
- **Insiden `/tmp` terhapus:** di tengah sesi, seluruh isi `/tmp` hilang (termasuk prompt dan jawaban model yang tersimpan di sana). Laporan ini ditulis dari jawaban model yang sudah dibaca ke dalam konteks + prompt yang dibuat ulang di `~/workspace/review-scratch/` (persisten, di luar repo game). Tidak ada file game yang tersentuh — review ini 100% read-only terhadap repo (satu-satunya eksekusi kode adalah impor read-only `physics.js`/`world.js` di Node untuk mengonfirmasi R-01 dan jumlah asteroid).
- **Tidak diverifikasi:** `main.ts`/`serve.ts` hanya dibaca (47/69 baris) — `main.ts` hanya menyalin file + memanggil `buildDossier` vendor; tidak ada logika game di sana. `vendor/makefun-game.ts` tidak direview (kode kit, byte-identik dengan kit resmi per build-log).

## 7. Rekomendasi urutan perbaikan sebelum submit
1. **R-01 (satu baris, wajib):** `physics.js:41` `SCAN.scanDurationScanner` → `FUEL.scanDurationScanner`. Lalu **tes beli scanner + scan sampai selesai** (tambahkan ke verify). Lalu **hapus skip scanner di `ai.js`** dan re-run soak 3 seed — bila autopilot tetap 3/3 victory dengan scanner dibeli, R-01 benar-benar beres.
2. **R-02 (4 baris):** update partikel di `stepGame` (posisi + life + filter).
3. **R-04 (2 baris):** hapus guard `ore < 5` dari `doRefuel`/`doRepair` (biarkan cek `ore < cost` yang bekerja).
4. **R-03 (1 baris atau 1 baris + doc):** putuskan 110 vs 44 untuk knockback, samakan kode dan desain.
5. **Opsional bila sempat:** O-10 (input saat staging), O-29 (cincin decay), O-12 (cek docked di warp), O-30 (tolak warp saat `dead`/`fuelDead`), O-32 (ambang warna HULL pakai persen), O-33 (clip minimap), O-14 (assert jumlah asteroid), O-15 (deep-copy colors), satukan konstanta scan di `SCAN`.

---
*Laporan ini read-only. Tidak ada file game yang diubah, tidak ada push/submit, tidak ada rahasia yang dikirim lewat relay (hanya kode game + desain, sesuai tugas).*
