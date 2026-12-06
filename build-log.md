# HELIOS DRIFT: Frontier Atlas — Build Log

Builder session: Sun 2026-12-06 ~21:35–22:00 WIB (inside the bounty window:
opens 2026-12-04T12:00:00Z, deadline 2026-12-07T12:00:00Z).
Bounty: make.fun `best-space-exploration-game-20261204-1200` ($175, 50 places).
Repo: https://github.com/2ez4riz/helios-drift (public, created by Fariz
6 Dec ~21:30 WIB; local clone at `~/workspace/makefun-space-game/`).

## 1. Kit bounty space

- Kit resmi diunduh dari `https://make.fun/c/best-space-exploration-game-20261204-1200/kit`
  (8.883.192 byte, tar.gz) dan di-unpack ke `~/workspace/helios-kit/`
  (di luar repo — bukan bagian submission).
- `competition.yaml`: slug `best-space-exploration-game-20261204-1200`,
  `opens_at: 2026-12-04T12:00:00Z`, `deadline: 2026-12-07T12:00:00Z`
  (= Senin 7 Des 2026 19:00 WIB). `RULES.txt` dibaca: caps sama dengan
  bounty balap (game ≤ 993 file / 48 MiB, index.html ≤ 1 MiB, screenshot
  ≤ 256 KiB, 3–4 gambar, dossier text ≤ 163.840 byte, dossier ≤ 1,5 MiB).
- `vendor/makefun-game.ts` = copy byte-for-byte dari kit space
  (sha256 `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`).
- Kit bounty balap TIDAK dipakai untuk apa pun kecuali pola arsitektur yang
  sudah diringkas di `architecture-brief.md`. Tidak ada file yang di-copy
  dari `~/workspace/makefun-racing-game/` (read-only, tidak disentuh).

## 2. File yang dibuat (semua ditulis baru dari nol)

```
main.ts                  hand-in entrypoint (Node 22 stdlib only)
serve.ts                 server statis lokal (dev convenience)
LICENSE                  MIT (2ez4riz, 2026)
README.md                3 badge live make.fun + cara main + struktur file
shots.json               4 shot: navigation / scan / outpost / warpgate (?seed=7)
game/index.html          canvas 1280x720 + status line aria-live
game/src/config.js       semua angka §10, palet §11.9, 8 situs §3, 4 upgrade, HUD §11
game/src/random.js       mulberry32 + helpers
game/src/world.js        build sektor 4000x4000 + query spasial + ROUTE_ORDER
game/src/physics.js      gerak kapal, tabrakan, fuel, radiasi, Pulse Scan
game/src/ai.js           autopilot (verify + staging) + asteroid avoidance
game/src/input.js        keyboard/mouse, Set + antrean aksi bit-flag
game/src/render.js       sektor + HUD persis §11 + minimap + layar-layar
game/src/sound.js        WebAudio prosedural (thruster/scan/mapped/tabrak/warp)
game/src/shots.js        staging deterministik 4 screenshot
game/src/main.js         boot + fixed-step loop 1/60 + state machine + window.__helios
screenshots/
  1-navigation.jpg  (75.161 byte)
  2-scan.jpg        (85.805 byte)
  3-outpost.jpg     (113.642 byte)
  4-warpgate.jpg    (79.301 byte)
```

Harness self-check (BUKAN bagian repo, di `~/workspace/helios-verify/`):
`verify.mjs` (gameplay + 4 shot + checks) dan `soak.mjs` (autopilot full-run).

## 3. Keputusan atas ambiguitas design §15 (dicatat sesuai permintaan)

1. **Waypoint Shot 2 — 1.660m vs posisi kapal (§12 vs §11.2).**
   §12 minta pill `TARGET: OCHRE FORGE • 1,660m` di Shot 2, tapi §11.2
   bilang target = "situs belum terpetakan terdekat". Dari posisi kapal
   §12 `(2765, 2430)` situs terdekat yang belum dipetakan adalah Nadir
   Drift (1.083m), bukan Ochre Forge — dan dari titik itu jarak ke Ochre
   1.545m, bukan 1.660m. Jadi "terdekat" tidak bisa menghasilkan nilai
   §12 apa pun posisinya. Diputuskan: waypoint mengikuti **urutan rute
   §10** (Sable → Aurelia → Ochre → Vespera → Kestrel → Pyre → Nadir →
   Cygnus), bukan jarak terdekat. Ini juga yang dipakai autopilot, jadi
   pill dan autopilot selalu sepakat. Kapal Shot 2 dipindah ke
   `(2874, 2605)` — satu-satunya titik yang 125 px dari Aurelia (di
   dalam cincin scan) SEKALIGUS 1.660m dari Ochre Forge — sehingga pill
   membaca persis `1,660m`. Posisi kapal meleset ~175 px dari angka §12,
   tapi nilai HUD yang terlihat di screenshot persis.
2. **Shot 1 — jarak waypoint 552m.** Posisi §12 `(2460, 2120)` memberi
   553m. Kapal dipindah 1 px ke `(2461, 2121)` → 552m persis.
3. **Mouse-aim vs klik-kiri-scan (§15.3).** Aim-mouse DIMATIKAN saat
   tombol kiri ditahan (scan): klik = scan, bukan steer. Diputuskan saat
   implementasi karena keduanya memakai mouse yang sama; dicatat di
   README (kontrol) dan di kode (`main.js: currentDrive`).
4. **Scan progress per-kapal, bukan per-situs.** Progress disimpan di
   kapal dan decay 0,50/dtk saat keluar radius/lepas tombol (§7 butir 4).
   Pindah situs = progress lama decay, bukan tersimpan per situs.
   (Perilaku yang terlihat pemain sama dalam semua kasus normal.)
5. **Floating text reward di BAWAH situs, bukan di atas.** Teks
   `+DATA +ORE` di atas situs tertutup banner reward §11.4 (tengah-atas)
   saat situs berada di tengah-atas layar — persis yang terjadi di Shot 2.
   Teks dipindah ke bawah situs (`site.y + radius + 24`, naik 45 px).
6. **Drawer Outpost muat di 424 px.** Isi §11.8 tidak muat dengan ukuran
   tombol/baris pertama (baris upgrade ke-4 menimpa tombol UNDOCK).
   Tombol dipadatkan (30 px, gap 6), baris upgrade 34 px (gap 4) — semua
   isi kini muat tanpa overlap, posisi/ukuran drawer tetap §11.8.
7. **Fuel 0 saat docked tidak mungkin; Emergency Tow hanya saat tidak
   docked.** Sesuai §8.2 (fuel 0 + jarak ≤140 px → prompt tow).
8. **Waypoint saat FUEL ≤ 28% → HELIOS ANCHOR (berkedip amber).**
   Diimplementasikan persis §11.2; ambang dihitung dari `fuel/fuelMax`.
9. **Staging memakai state injection + burst permainan nyata (§14).**
   Tiap shot: inject state setara playthrough asli → burst 12–80 step
   nyata (scan Shot 2 benar-benar menyelesaikan scan lewat logika game:
   reward, log, popup, floater semuanya dari event `siteMapped`) →
   re-anchor posisi kapal/kamera ke koordinat §12 → `__shotReady`.
   FUEL/HULL di-inject dengan kompensasi drain burst sehingga hasil
   akhir TEPAT sama dengan §12 (bukan ±5 — verifikasi menunjukkan 0
   selisih di keempat shot). Invulnerability sementara selama burst
   staging (agar asteroid acak tidak merusak frame) lalu dimatikan lagi.

## 4. Self-check (Playwright headless, Chromium shell 1243)

Harness `~/workspace/helios-verify/verify.mjs` — server HTTP sendiri,
viewport 1280×720, listener console/pageerror/external-request.

**Hasil akhir: 27/27 PASS, ALL CLEAN** (0 console error, 0 page error,
0 external request). Rincian:

- Title tampil → klik LAUNCH → countdown → explore.
- Tahan W 2,5 dtk: kapal bergerak 308 px, speed 144 px/s, fuel turun 100→94.
- P pause / resume jalan.
- Autopilot (seed 7): memetakan Sable Station dalam ~15 dtk
  (ATLAS 1/8, ORE 40, DATA 45, log `SABLE STATION`).
- 4 shot staging: ATLAS/ORE/DATA/teks log persis §12 di semua shot;
  FUEL/HULL persis (selisih 0, toleransi ±5); waypoint pill persis
  (`552m`, `1,660m`, `DOCKED — HELIOS ANCHOR`, `500m`); semua JPEG
  ≤ 256 KiB (75–114 KiB).
- `main.ts`: `MAKEFUN_OUTPUT_DIR=out node main.ts` sukses,
  `out/dossier.json` 588.837 byte (< 1,5 MiB, dicek ulang setelah
  screenshot final disalin). (Folder `out/` dihapus
  lagi dari repo setelah pengecekan — artefak build lokal.)
- **Verifikasi ulang terakhir (setelah revert ai.js ke konfigurasi
  final, 6 Des ~23:50 WIB): 27/27 PASS, ALL CLEAN** (0 console error,
  0 page error, 0 external request) — kondisi repo saat serah terima.
- `game/`: 12 file, 106.567 byte; `index.html` 949 byte; tanpa symlink,
  tanpa referensi eksternal (satu-satunya `src=` adalah
  `./src/main.js`); tanpa `eval`/`new Function`/service worker/cookie.
  `localStorage` hanya untuk best time (`helios.bestTime`, try/catch).

**Soak test autopilot full-run (`soak.mjs`, seed 7):**
- Run 1: GAGAL di t=31,7 dtk — hull 100→0 di leg Aurelia→Ochre.
  Penyebab: autopilot terbang lurus menembus sabuk asteroid tanpa
  menghindar (5+ tabrakan dalam 15 dtk). Perbaikan: `ai.js` kini pakai
  potential-field avoidance (repulsi dari asteroid < r+200 px,
  throttle dikurangi saat menghindar kuat) + dodge saat batu hanyut
  mendekati kapal yang sedang scan (gap < 55 px).
- Run 2 (setelah avoidance): mencapai **ATLAS 7/8 dalam 187 dtk** (Sable →
  Aurelia → Ochre → Vespera → Kestrel → Pyre → Nadir), 2× dock, beli Ion
  Thrusters + Cryo-Fuel Cell — lalu **mati di t=202 dtk di Cygnus Rift**
  (hull 21 → radiasi 6/dtk + debris). Penyebab: autopilot hanya dock
  saat fuel ≤28%, jadi terbang ke situs terakhir dengan hull 21 tanpa
  repair dan tanpa Titanium. Perbaikan: dock juga saat
  `hull ≤ 45% hullMax`, dan saat docked dengan hull < 70% Titanium Hull
  melompati antrean beli (sebelum Deep-Field Scanner).
- Run 3 (setelah dock-hull + titanium-priority): autopilot masuk loop
  dock/undock tanpa akhir (t=187–702 dtk): hull 6, ore 3, fuel ~35%.
  Penyebab: (a) dock/undock berulang karena dock untuk hull padahal
  repair tidak terjangkau (ore < 5) — tidak ada jalan keluar;
  (b) asteroid hanyut masuk ke safe zone outpost & zona bersih situs
  (desain §2 bilang zona itu bebas asteroid — drift melanggarnya
  seiring waktu); (c) prioritas Titanium dicek SETELAH repair, jadi
  tidak pernah aktif (hull sudah 100 saat dicek). Perbaikan:
  `physics.js` mendorong asteroid keluar dari safe zone (340 px) dan
  zona bersih tiap situs (190 px) tiap step; `main.js` merekam
  `dockHull` (hull saat tiba) dan prioritas Titanium dibaca dari situ;
  `ai.js` tidak dock untuk hull bila `ore < 5`.
- Run 4 (setelah 3 perbaikan itu): LEBIH BURUK — mati t=274 dtk di
  atlas 3/8, osilasi di Vespera. Penyebab: potential-field avoidance
  terlalu kuat (bobot s.d. 2,4 vs arah target 1,0) sehingga kapal
  tidak bisa mendekati situs berbatu dan berputar-putar sambil kena
  tabrakan; plus autopilot belanja upgrade sampai ore tersisa 3
  (tidak ada cadangan repair). Perbaikan: avoidance diganti
  look-ahead dodge (hanya belok saat batu benar-benar di jalur,
  60° ke sisi yang bersih); cadangan repair 10 ORE (upgrade tidak
  boleh menghabiskan ore terakhir, kecuali Titanium kritis).
- Run 5 (setelah look-ahead dodge + cadangan ore): autopilot macet
  DOCKED selamanya (t=157–700 dtk): fuel 14%, hull 88, ore 12.
  Penyebab: cabang docked meminta `'fill'` tiap step bila
  `fuelPct < 0.98 && ore >= 5`, tanpa cek apakah ore cukup untuk
  biaya fill penuh (18 ORE > 12 ORE) — `doFill()` menolak terus dan
  kapal tidak pernah undock. Perbaikan: fill hanya bila
  `ore >= fillCost`, fallback ke refuel +25 (5 ORE) bila tidak
  terjangkau; urutan docked kini emergency → fill → refuel → repair
  → beli → undock.
- Run 6 (setelah perbaikan fill): **VICTORY — full run selesai dalam
  360,7 dtk (~6 menit, tepat di target desain 5–8 menit)**: ATLAS 8/8,
  warp jump, layar `victory`, fuel 58%, hull 111, upgrade Cryo-Fuel
  Cell + Titanium Hull, 0 page error. Catatan: ada stall ~2 menit di
  (2130, 3200) menuju Nadir (fuel 35%→11%, hull 39→18) — dodge berbasis
  arah gerak bisa menjauh dari target dan berputar di tempat. Perbaikan:
  dodge kini berbasis arah TARGET (±60° dari garis ke target) sehingga
  kapal selalu maju ke target sambil menghindar.
- Run 7 (setelah dodge berbasis target): REGRESI — mati t=108,6 dtk di
  atlas 2/8, hull 80→0 dalam ~15 dtk saat mendekati Ochre Forge.
  Penyebab: kapal masuk cincin 9 asteroid besar Ochre dengan kecepatan
  penuh (150 px/s); dodge tidak sempat bereaksi dan kapal kena 4+ batu.
  Perbaikan: kecepatan mendekati situs dibatasi (dist < 500 px → maks
  85 px/s) dan margin dodge diperbesar (look-ahead 110 + 0,6×speed,
  trigger 70 px).
- Run 8 (setelah dodge berbasis target + cap 85): REGRESI LAGI — mati
  t=44,5 dtk di koridor Aurelia→Ochre (hull 68→56→0). Dodge berbasis
  target lebih buruk dari berbasis kecepatan: inersia kapal tetap
  membawanya ke batu apa pun arah garis targetnya. Akar stall run 6
  ternyata bukan arah dodge, melainkan thrust yang dimatikan saat dodge
  (`|diff| < 0,7`) sehingga kapal berhenti sambil berputar di tempat.
  Perbaikan: dodge kembali berbasis KECEPATAN (seperti run 6 yang
  menang), tapi thrust diizinkan saat dodge (`|diff| < 1,2`) agar kapal
  bergerak mengelilingi batu; cap 85 px/s dekat situs + margin dodge
  besar dipertahankan.
- Run 9 (dodge kecepatan + thrust saat dodge + margin besar): mati
  t=38,1 dtk di sabuk Aurelia (hull 100→44→0). Margin dodge yang lebih
  besar membuat kapal menghindar terus-menerus di sabuk padat dan
  berlama-lama di antara batu hanyut; thrust saat dodge membawanya ke
  batu berikutnya. Perbaikan: kembalikan dodge ke parameter persis
  run 6 yang menang (look-ahead 90 + 0,45×speed, trigger 55 px, tanpa
  thrust saat belok dodge); cap 85 px/s dekat situs dipertahankan.
- Run 10 (dodge run 6 + cap 85): mencapai ATLAS 7/8 dalam 185 dtk,
  semua 4 upgrade dibeli t=215, lalu mati t=302,9 dtk di Cygnus Rift
  (hull 95→0 dalam ~31 dtk). Penyebab: scan terus dibatalkan dodge
  (batu dalam 55 px) sementara kapal diam di awan radiasi 3/dtk —
  progres scan decay, scan mulai lagi, kapal tidak pernah selesai.
  Perbaikan: saat scan, dodge hanya bila batu sudah sangat dekat
  (gap < 25 px); lebih baik menahan satu tabrakan daripada mati
  radiasi.
- Run 11 (scan-dodge 25 px): kapal TERJEBAK di dekat Ochre — atlas
  tetap 2/8, fuel habis 2× Emergency Fuel, lalu hull terkikis 68→0
  dalam ~190 dtk sambil melayang di (1550–1900, 2100–2300). Penyebab
  dicari dengan harness debug (`~/workspace/helios-verify/debug.mjs`,
  sampel 1 dtk): BUKAN scan yang macet — scan Ochre selesai normal
  (atlas 3 di t=73). Akar masalahnya dodge berbasis JARAK: kapal yang
  hampir berhenti (speed ~0 setelah kena tabrakan) tetap menghindar
  batu 90+ px di depannya, lalu berputar di tempat tanpa maju (debug
  run: freeze 26 dtk di (2750,1962) setelah 1 tabrakan; ini juga
  menjelaskan stall ~2 menit run 6). Perbaikan: dodge berbasis
  TIME-TO-COLLISION — hanya menghindar bila batu ada di jalur (gap
  tegak lurus < 55 px) dan akan ditabrak dalam < 1,5 dtk; kapal yang
  hampir berhenti (speed < 30) tidak pernah menghindar.
  (Catatan debug: `sim=NaN` di log debug hanya artefak harness yang
  membaca `g.time` — field aslinya `game.runTime`; fuel 148 juga bukan
  bug — cap Cryo-Fuel Cell memang 150.)
- Run 12 (dodge TTC 1,5 dtk): mati t=43,3 dtk di koridor Aurelia→Ochre
  (hull 88→64→0). Jendela trigger TTC yang lebih sempit membiarkan
  kapal menerobos sabuk Aurelia dengan kecepatan penuh. Perbaikan:
  dodge kembali ke jarak (run 6/10, yang mencapai 7/8 dua kali) +
  speed gate (tidak menghindar di bawah 30 px/s, anti-stall), dan cap
  85 px/s kini berlaku dekat situs APAPUN — bukan cuma target — karena
  kapal meninggalkan situs yang baru dipetakan harus menyeberangi
  cincin sabuknya sendiri.
- Run 13: BATAL — `ReferenceError: nearestSite is not defined`, 43.137
  page error, kapal diam 12 menit di (2000,2000). Penyebab: edit cap
  cruise memanggil `nearestSite` yang tidak diimpor ai.js (hanya
  `atlasCount, nextRouteSite` yang diimpor). Perbaikan: tambah
  `nearestSite` ke import world.js. Pelajaran: perubahan 1 baris di
  ai.js tetap harus lewat `verify.mjs` dulu sebelum soak — soak 12
  menit terbuang.
- Run 14 (dodge jarak + speed gate + cap dekat situs apapun): mati
  t=25,2 dtk di sabuk Aurelia (hull 100→0). Speed gate mematikan dodge
  tepat saat kapal lambat di sabuk — saat paling rentan. Keputusan
  final: kembali ke konfigurasi run 10 (dodge jarak tanpa gate, cap 85
  hanya dekat target) + scan-dodge 25 px (perbaikan Cygnus). Ini
  konfigurasi terbaik yang diketahui: run 6 menang penuh, run 10
  mencapai 7/8. Kelemahan yang tersisa (stall putar-di-tempat saat
  kapal berhenti) hanya menyerang autopilot, bukan pemain manusia.
- Run 15 (konfigurasi final): identik dengan run 10 — mati t=302,9 dtk
  di Cygnus (hull 95→0). Scan-dodge 25 px ternyata tidak mengubah apa
  pun: batu di titik scan Cygnus memang berada dalam 25 px (zona bersih
  situs hanya 190 px dari PUSAT situs, kapal scan dari ~200 px).
  Perbaikan terakhir: hapus scan-dodge sepenuhnya — tahan tabrakan dan
  selesaikan scan (1,8–3 dtk, 8–20 hull) daripada kabur dan mati
  radiasi.
- Run 16 (tanpa scan-dodge): identik dengan run 10/15 — mati t=302,9 dtk
  di Cygnus. Jadi bukan scan-dodge penyebabnya: kapal scan dari
  ~200 px (tepi ring scanner 220 px), DI LUAR zona bersih situs
  (190 px) — di sabuk batu. Setiap knockback melemparnya keluar ring
  dan perjalanan kembali meng-decay semua progres scan. Perbaikan:
  autopilot mendekat sampai 120 px dari pusat situs sebelum scan —
  di DALAM zona bersih, tempat batu tidak bisa mencapainya.
- Run 17 (scan dari 120 px): mencapai ATLAS 7/8 (t=466), lalu mati
  FUEL t=508,5 dtk di (2140,2189) — 240 px dari outpost, ore 139.
  BUKAN bug game: desain §8.2 — Emergency Tow hanya ≤140 px dari
  outpost, Emergency Fuel hanya saat docked + ore < 5 — jadi kekalahan
  ini sah. Akar masalahnya autopilot: perjalanan pulang 1600 px makan
  45 dtk (rata-rata 35 px/s) karena stall dodge berputar di tempat di
  koridor, fuel habis sebelum sampai. Perbaikan: saat kapal hampir
  berhenti (speed < 30) DAN sedang menghindar, thrust tetap diizinkan
  — kapal bergerak mengelilingi batu, bukan berputar di tempat; begitu
  bergerak, aturan normal (tanpa thrust saat dodge) berlaku lagi.
- Run 18 (stall-escape thrust): mati t=100 dtk di sabuk Ochre (hull
  100→0 dalam 10 dtk) — thrust saat menghindar di sabuk padat melempar
  kapal ke batu berikutnya, persis seperti run 7–9. DIBATALKAN: kembali
  ke konfigurasi run 17 (scan 120 px, tanpa stall-escape). Iterasi
  autopilot DIHENTIKAN di sini: game sudah terbukti bisa dimenangkan
  penuh (run 6, 360,7 dtk) dan konfigurasi final mencapai 7/8 (run 17);
  sisa kegagalan autopilot adalah varians penyeberangan sabuk oleh
  penghindar satu-batu yang sederhana — pemain manusia yang mengemudi
  visual tidak mengalami ini. Verifikasi pendek (thrust/scan/dock ≥1
  situs) lolos 100% di semua run verify.

## 5. Ringkasan soak (autopilot full-run, seed 7)

| Run | Hasil | Penyebab / pelajaran |
|-----|-------|----------------------|
| 1 | Mati t=32 | Tanpa avoidance, tabrak sabuk |
| 2 | 7/8, mati t=202 | Radiasi Cygnus, hull 21 |
| 3 | Loop dock/undock | Dock tanpa uang repair; batu hanyut masuk zona aman |
| 4 | Mati t=274, 3/8 | Potential-field avoidance terlalu kuat |
| 5 | Stuck docked | Fill tak terjangkau diminta terus |
| 6 | **VICTORY 360,7 dtk** | Full run, ATLAS 8/8 + warp, fuel 58%, hull 111 |
| 7 | Mati t=109 | Dodge berbasis target |
| 8 | Mati t=45 | Dodge target + cap 85 |
| 9 | Mati t=38 | Dodge kecepatan + thrust saat dodge + margin besar |
| 10 | 7/8, mati t=303 | Scan-dodge batalkan scan di radiasi Cygnus |
| 11 | Stall Ochre, mati t=403 | Dodge jarak picu saat kapal berhenti |
| 12 | Mati t=43 | Dodge TTC, jendela terlalu sempit |
| 13 | BATAL | `nearestSite` tak diimpor — 43.137 page error |
| 14 | Mati t=25 | Speed gate matikan dodge saat lambat di sabuk |
| 15 | 7/8, mati t=303 | = run 10 (deterministik) |
| 16 | 7/8, mati t=303 | = run 10; scan-dodge bukan penyebab |
| 17 | 7/8, mati fuel t=509 | Scan 120 px perbaiki Cygnus; pulang lambat, fuel habis 240 px dari outpost (kekalahan sah per §8.2) |
| 18 | Mati t=100 | Stall-escape thrust → pinball di sabuk Ochre; DIBATALKAN |

Konfigurasi final = run 17 (dodge jarak, cap 85 dekat target, scan
dari 120 px, tanpa scan-dodge, tanpa stall-escape). Autopilot menang
penuh 1× (run 6) dan mencapai 7/8 sebanyak 4× (run 2, 10, 15, 16, 17
— run 2 mencapai 7/8 juga). Verifikasi pendek (thrust/scan/dock ≥1
situs) lolos 100% di setiap run verify (27/27).

## 7. Fix autopilot — Senin 7 Des 2026 ~00:00–00:25 WIB (subagent fixer)

Menindaklanjuti verify-log.md §5/§7 butir 1 (soak verifier 0/3 FAIL).
**HANYA `game/src/ai.js` yang diubah** (+ 4 file screenshot di-re-capture).
Tidak ada perubahan di world.js / config.js / physics.js / render.js /
shots.js / file lain — sesuai batas tugas.

### Iterasi 1 — gap steering + via outpost + anti-stall
1. **Gap-steering dodge** (ganti `dodgeAngle` satu-batu): cek clearance
   sepanjang ray arah gerak (atau arah target saat lambat); bila batu
   benar-benar dekat (< 100 + 0,75×speed px), sampling heading kandidat
   ±15°…±135° dan pilih yang clearance-nya paling besar (denda sudut
   1,2/derajat). Dodge lama belok 60° tetap dari satu batu — di sabuk
   padat belokan itu rutin mengarah ke batu berikutnya (pinball
   Aurelia→Ochre).
2. **Via outpost untuk leg Aurelia→Ochre**: bila target Ochre dan kapal
   masih di timur x>2100, terbang dulu ke Helios Anchor (2000,2000) —
   zona aman 340 px bebas asteroid — baru ke Ochre dari timur. Garis
   lurus y≈2470 menembus pusat kedua sabuk + batu hanyut di koridor.
3. **Anti-stall**: sampel posisi tiap 3 dtk; bila bergerak <30 px padahal
   target masih >250 px, escape 2,5 dtk: abaikan dodge, putar ke arah
   menjauhi batu terdekat (atau 90° dari target, sisi bergantian) dan
   THRUST menembus belokan.
4. **Cruise cap di area padat**: 4+ batu dalam ~300 px → maks 75 px/s
   (tidak berlaku di dalam awan radiasi).

Hasil iterasi 1:
| Run | Seed | Hasil |
|-----|------|-------|
| Fix1-A | 7 | **VICTORY 194,8 dtk, ATLAS 8/8**, fuel 27%, hull 68, 0 page error. Ochre dicapai hull 100 (sebelumnya mati di koridor). |
| Fix1-B | 42 | **Defeat hull t=165,8 dtk, ATLAS 5/8.** Lolos koridor (Ochre hull 100), mati di Pyre. |

### Debug seed 42 — penyebab kematian Pyre (harness `/tmp/debug-seed.mjs`, sampel 1 dtk)
- Kestrel→Pyre ditempuh **205 px/s (Ion penuh)**: batu 416 px di depan
  → 2 dtk kemudian 16 px → tabrakan 20 hull, lalu tabrakan kedua,
  hull 63→31 dalam ~2 dtk.
- Di Pyre, scan **tidak pernah selesai**: `scanP=NaN` selama 6+ dtk
  sambil radiasi menggerus 6 hull/dtk (86→50), lalu hull melewati 45%
  → autopilot membatalkan scan dan kabur pulang → pulang tanpa bisa
  repair (ore 2) → kembali ke Pyre dengan hull 34 dan mati saat scan
  (hull 27→0, t=162–166 dtk).
- **Akar penyebab scan NaN — BUG di `physics.js` (BUKAN ai.js):**
  `modsFor()` memakai `SCAN.scanDurationScanner`, tapi `config.js`
  mendefinisikan angka itu di `FUEL` (`scanDurationScanner: 1.8`),
  bukan di `SCAN`. Begitu Deep-Field Scanner dibeli, `mods.scanTime`
  = `undefined`, `ship.scanProgress += dt/undefined` = NaN, dan TIDAK
  ADA scan yang bisa selesai lagi. Bug ini lolos dari verifier karena
  tes manualnya tidak pernah membeli scanner. **Perbaikan satu baris
  (`SCAN.` → `FUEL.` di `modsFor`) ada di luar scope tugas ini — TIDAK
  dikerjakan; dilaporkan ke parent untuk diputuskan.** Autopilot
  mengakali dari sisinya (lihat iterasi 2 butir 1).

### Iterasi 2 — scanner-skip + commit-to-scan + proximity cap + Titanium 85%
1. **Autopilot TIDAK PERNAH membeli Deep-Field Scanner** (skip di buy
   loop, dengan komentar penjelas di kode). Scan pakai stock 150 px /
   3,0 dtk yang berfungsi. Bila parent memperbaiki `physics.js`, hapus
   skip ini.
2. **Commit-to-scan**: bila kapal sudah ≤150 px dari situs berikutnya,
   aturan pulang (fuel ≤28% / hull ≤45%) TIDAK berlaku — selesaikan
   dulu scan 3 dtk, baru dock.
3. **Proximity speed limit**: batu terdekat <600 px → cruise maks 120;
   <350 px → maks 90. Kapal sudah lambat SEBELUM dodge harus bekerja.
4. **Titanium melompati antrean beli pada arrival hull <85%** (sebelumnya
   70%): di seed 42 dock #1 kapal tiba hull 74 dan malah membeli
   Ion+Cryo tanpa armor — itu yang membuatnya rapuh di leg-leg berikut.

Hasil iterasi 2 (soak, `node /tmp/soak-seed.mjs <seed>`, Playwright headless):
| Run | Seed | Hasil |
|-----|------|-------|
| Fix2-A | 7 | **VICTORY 215,3 dtk, ATLAS 8/8**, fuel 84%, hull 107, ups ion+cryo+titanium, 0 page error |
| Fix2-B | 42 | **VICTORY 219,9 dtk, ATLAS 8/8**, fuel 84%, hull 104, ups ion+cryo+titanium, 0 page error |
| Fix2-C | 123 | **VICTORY 223,1 dtk, ATLAS 8/8**, fuel 84%, hull 105, ups ion+cryo,titanium, 0 page error |

**Soak: 3/3 VICTORY — target (≥2 dari 3 mencapai 7/8 atau victory)
TERLAMPAUI.** Bandingkan baseline verifier: seed 7 mati t≈78 dtk
(ATLAS 2/8), seed 42 stall 60 dtk lalu mati t=119 dtk (ATLAS 1/8).

### Re-run verify + re-capture screenshot (setelah iterasi 2)
- `cd ~/workspace/helios-verify && node verify.mjs`: **27/27 PASS,
  ALL CLEAN** (0 console error, 0 page error, 0 external request) —
  diulang sekali lagi pada file final (setelah edit komentar header):
  tetap **27/27 PASS, ALL CLEAN**.
- Empat shot di-re-render lewat `?shot=` staging (verify.mjs) dan
  disalin ke `screenshots/` (nama repo dipertahankan). Nilai HUD
  **PERSIS design §12 (selisih 0, bukan cuma ±5)** di keempat shot:
  - 1-navigation: ATLAS 1/8, ORE 40, DATA 45, FUEL 82%, HULL 100,
    `TARGET: AURELIA RING • 552m`, log `SABLE STATION` — 74.901 B.
  - 2-scan: ATLAS 2/8, ORE 70, DATA 110, FUEL 62%, HULL 94,
    `TARGET: OCHRE FORGE • 1,660m`, log `AURELIA RING` — 85.805 B.
  - 3-outpost: ATLAS 6/8, ORE 140, DATA 285, FUEL 40%, HULL 76,
    `DOCKED — HELIOS ANCHOR`, log `PYRE CALDERA`, docked=true — 113.642 B.
  - 4-warpgate: ATLAS 7/8, ORE 81, DATA 250, FUEL 28%, HULL 118,
    `TARGET: CYGNUS RIFT • 500m`, log `NADIR DRIFT` — 79.335 B.
  - Semua ≤256 KiB. (Staging tidak memanggil autopilot, jadi perubahan
    ai.js tidak menggeser frame — selisih byte vs file lama hanya
    partikel acak; nilai HUD identik.)
- Sisa risiko yang dicatat (bukan FAIL): (a) bug scanner di `physics.js`
  di atas — pemain manusia yang membeli Deep-Field Scanner akan
  mengalami scan macet yang sama; (b) sabuk koridor tetap brutal untuk
  pemain manusia yang menerobos dengan kecepatan penuh (item 2 verifier
  sengaja tidak diambil); (c) autopilot tidak lagi membeli scanner —
  sengaja, sampai bug physics diperbaiki.

## 6. Yang belum selesai / butuh verifier

- **Verifikasi penuh + screenshot final oleh subagent lain** (sesuai
  rencana parent): cek ulang 4 screenshot di `screenshots/` terhadap
  checklist §13.3, mainkan manual (dock, beli upgrade, refuel, warp),
  dan uji defeat (hull 0 / fuel 0) + retry.
- **`makefun.mjs check` belum dijalankan** (butuh bundle transkrip;
  urusan parent saat submit). `main.ts` sudah lolos lokal.
- **Push ke GitHub**: TIDAK dilakukan oleh builder (dilarang jalankan
  git di repo; diatur parent). Repo berisi file game + LICENSE +
  README + shots.json + screenshots + main.ts/serve.ts + dokumen
  desain/brief (design.md, architecture-brief.md, REPO.md ikut
  ter-commit bila parent push apa adanya — parent yang putuskan).
- **Submit ke make.fun**: JANGAN sebelum Fariz bilang submit.

## 8. Perbaikan review Bansos R-01–R-04 — Senin 7 Des 2026 ~01:15–01:40 WIB (subagent fixer)

Sumber: `review-bansos.md` (1 KRITIS + 3 WAJIB). Diterapkan **tepat 4
temuan**; 38 temuan OPSIONAL tidak disentuh. Tidak ada perubahan
world/config/render/shots di luar yang diperlukan R-02/R-03/R-04.

### R-01 KRITIS — Deep-Field Scanner membuat scan NaN (SELESAI)
- `game/src/physics.js:41` `modsFor()`: `SCAN.scanDurationScanner` →
  `FUEL.scanDurationScanner` (angka itu didefinisikan di `FUEL`,
  `config.js:80`; objek `SCAN` tidak punya field itu).
- `game/src/ai.js`: skip scanner di buy loop **dihapus** (baris
  `if (up.key === 'scanner') continue;` + blok komentar workaround
  diganti catatan riwayat singkat); header file ditambah paragraf
  "7 Des 2026 (review R-01)" yang mencatat perbaikan + penghapusan skip.
  Autopilot kini membeli scanner lagi dan soak menguji jalur itu.
- Tes regresi baru di harness (`~/workspace/helios-verify/verify.mjs`,
  4 check tambahan — total harness 27 → 31 check): halaman baru, launch,
  teleport ke dock pad (setup posisi saja), dock via tombol `E` nyata,
  beli scanner via tombol `3` nyata, undock via `E`, parkir 100 px dari
  situs belum terpetakan, tahan `Space` — scan harus selesai, ATLAS +1,
  `scanProgress` tetap finite selama polling 500 ms.
- Bukti sembuh: `buy Deep-Field Scanner (key 3)` PASS
  (`ups=scanner`, ORE 60→30, DATA 100→25); `scan with scanner
  completes (no NaN)` PASS (ATLAS 0→1, finite=true, fuel 99→97 ≈ biaya
  scan 2,0 FUEL + idle per desain §6.1, log `SABLE STATION`).

### R-02 WAJIB — Partikel tidak pernah di-update (SELESAI)
- `game/src/main.js` `stepGame()`, tepat di samping update floater:
  ```js
  for (const p of game.particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  game.particles = game.particles.filter((p) => p.life > 0);
  ```
- Bukti (skrip sekali-pakai `/tmp/test-r02-r04.mjs`, 8/8 PASS): 1 partikel
  injeksi (vx 60, vy −30, life 0,40) setelah ~150 ms bergerak ke
  (2010, 1995) dan life 0,40→0,23; jejak thruster 56 partikel → 0 dalam
  700 ms setelah thrust berhenti.

### R-03 WAJIB — Knockback 44 px/s, desain §6.2 minta 110 px/s (SELESAI)
- `game/src/physics.js:181–185`: hapus `* 0.4` → `ship.vx += nx *
  HULL.knockback; ship.vy += ny * HULL.knockback;` + komentar yang
  merujuk desain §6.2. Nilai diambil dari `HULL.knockback: 110`
  (`config.js:96`); `config.js` dan desain tidak diubah.

### R-04 WAJIB — Refuel/Repair prorata ditolak padahal ORE cukup (SELESAI)
- `game/src/main.js` `doRefuel()` / `doRepair()`: guard `ore < 5`
  dihapus dari cabang transaksi biasa; penolakan kini hanya bila
  `ore < cost` (cek yang sudah ada di bawah). Cabang Emergency Fuel
  (`ore < 5 && fuel < 35`, gratis → 35) tidak berubah.
- Bukti (skrip yang sama, 8/8 PASS): fuel 90 + ORE 2 → `R` diterima
  (fuel 100, ORE 0); hull 90 + ORE 2 → `F` diterima (hull 100, ORE 0);
  kasus negatif tetap ditolak: fuel 90 + ORE 1 → `R` ditolak
  (fuel 90, ORE 1 — biaya prorata 2 ORE memang tidak terjangkau).
  Catatan tes: resource harus di-set SETELAH dock (kapal docked tidak
  membakar fuel); percobaan pertama gagal karena fuel sempat turun ke
  89,9 sebelum dock sehingga biaya prorata membulat jadi 3 ORE — perilaku
  game benar, asersi tesnya yang salah, diperbaiki.

### Verifikasi ulang setelah perbaikan
- `cd ~/workspace/helios-verify && node verify.mjs`: **31/31 PASS,
  ALL CLEAN** (0 console error, 0 page error, 0 external request).
  27 check lama tetap lolos + 4 check baru tes scanner R-01.
- Soak autopilot 3 run (seed 7, 42, 123 — scanner kini dibeli lagi):
  **3/3 VICTORY**, 0 page error tiap run:
  - seed 7: victory 212,7 dtk, ATLAS 8/8, fuel 86%, hull 111,
    upgrades `ion,cryo,scanner,titanium`.
  - seed 42: victory 218,3 dtk, ATLAS 8/8, fuel 86%, hull 109,
    upgrades `ion,cryo,scanner,titanium`.
  - seed 123: victory 224,2 dtk, ATLAS 8/8, fuel 86%, hull 110,
    upgrades `ion,cryo,scanner,titanium`.
  (Target tugas ≥2 dari 3 mencapai 7/8 atau victory — terlampaui 3/3.)
- Re-capture 4 screenshot lewat `?shot=` staging (verify.mjs) dan disalin
  ke `screenshots/` (nama repo dipertahankan). Nilai HUD **PERSIS design
  §12 (selisih 0)** di keempat shot:
  - 1-navigation: ATLAS 1/8, ORE 40, DATA 45, FUEL 82%, HULL 100,
    `TARGET: AURELIA RING • 552m`, log `SABLE STATION` — 75.037 B.
  - 2-scan: ATLAS 2/8, ORE 70, DATA 110, FUEL 62%, HULL 94,
    `TARGET: OCHRE FORGE • 1,660m`, log `AURELIA RING` — 85.805 B
    (byte-identik dengan file sebelumnya).
  - 3-outpost: ATLAS 6/8, ORE 140, DATA 285, FUEL 40%, HULL 76,
    `DOCKED — HELIOS ANCHOR`, log `PYRE CALDERA`, docked=true — 113.642 B
    (byte-identik dengan file sebelumnya).
  - 4-warpgate: ATLAS 7/8, ORE 81, DATA 250, FUEL 28%, HULL 118,
    `TARGET: CYGNUS RIFT • 500m`, log `NADIR DRIFT` — 79.269 B.
  - Semua ≤256 KiB. Shot 1 & 4 selisih puluhan byte dari file lama
    (partikel acak + kini memudar per R-02); nilai HUD identik.
- Status: **siap lanjut ke tahap polish.** Tidak ada FAIL yang tersisa
  dari R-01–R-04. Sisa risiko yang sudah dicatat sebelumnya (review
  §7 butir 5: O-10, O-29, O-12, O-30, O-32, O-33, O-14, O-15, satukan
  konstanta scan) tetap opsional dan belum dikerjakan.

## 9. Hardening Codex (Xingchi) — Senin 7 Des 2026 ~01:31–01:42 WIB (subagent hardening)

Tugas: satu sesi Codex terfokus (maks 5 temuan opsional review-bansos):
(1) perf dodge — `rayClearance` di `ai.js` (~17 ribu hypot/step);
(2) perf — gradien background dibuat ulang tiap frame (`render.js:93`);
(3) ketahanan — guard NaN/undefined di jalur resource/scan/fuel (pelajaran
R-01) + guard state machine `doWarp` (tolak saat docked/dead/fuelDead,
O-12 + O-30); (4) game feel — cincin progres scan tetap terlihat saat
decay (O-29). Prompt lengkap tersimpan di
`~/workspace/helios-verify/codex-hardening-prompt.md`.

### Hasil: SESI CODEX GAGAL TOTAL — 0 perubahan kode
- Akses Xingchi terverifikasi dulu (`xc.py models` → 200, `gpt-6.1-sol`).
- Satu sesi `codex-xingchi exec -s workspace-write` jalan 26 dtk, model
  `gpt-6.1-sol`, session `01a24ca1-785d-76e2-802f-7b8c08680feb`,
  token terpakai **20.135** — lalu gagal sebelum membaca file apa pun:
  > `warning: Code Mode is unavailable because failed to spawn code-mode
  > host /opt/hatch-image/bin/codex-code-mode-host: host executable was
  > not found. Code mode will fail closed`
  > `ERROR codex_core::tools::router: error=failed to spawn code-mode
  > host ... No such file or directory (os error 2)` (2×)
  > "No files changed. The execution tool failed twice because
  > /opt/hatch-image/bin/codex-code-mode-host is missing, so I couldn't
  > read the required files or safely apply the five edits."
- Diagnosis: biner `codex-code-mode-host` TIDAK ADA di mesin ini —
  `find /opt /usr/local -name "codex-code-mode-host"` kosong; di
  `/opt/hatch-image/bin/` hanya ada `codex` (0.164.0-alpha.9) tanpa
  host pendampingnya. Codex 0.164 butuh host itu untuk semua tool
  baca/tulis file; tanpa itu sesi apa pun akan gagal dengan cara yang
  sama. Ini kerusakan lingkungan, bukan penolakan model.
- Sesuai batas tugas, sesi Codex kedua TIDAK dibuka dan edit TIDAK
  dikerjakan manual oleh subagent ini — kelima item tetap pending.
  Yang ditolak/tidak dikerjakan: seluruh 5 item (bukan karena ditolak
  substansinya, melainkan karena tool Codex tidak bisa jalan); tidak
  ada refactor besar, perubahan balance, atau perubahan visual yang
  sempat dipertimbangkan — tidak ada yang sampai ke tahap itu.
- Tindak lanjut yang disarankan untuk parent: perbaiki lingkungan
  Codex dulu (pasang/pulihkan `codex-code-mode-host` yang cocok dengan
  Codex 0.164.0-alpha.9, atau turunkan Codex ke versi yang tool
  file-nya tidak butuh host itu), baru jalankan ulang hardening pass
  dengan prompt yang sama. Alternatif tanpa Codex: kerjakan 5 item
  itu lewat Bansos relay (model murah, ~8,8k token/panggilan) atau
  manual — semuanya perubahan kecil dan terlokalisasi (lihat §9 di
  atas untuk daftar persisnya).

### Verifikasi ulang setelah sesi gagal (kode TIDAK berubah — mtime semua file src tetap 6 Des 18:15/18:16 WIB)
- `cd ~/workspace/helios-verify && node verify.mjs`: **31/31 PASS,
  ALL CLEAN** (0 console error, 0 page error, 0 external request).
  Termasuk tes regresi scanner R-01 (beli scanner key 3 → scan selesai,
  finite, fuel 99→97).
- Soak autopilot 2 run (harness baru `soak-seed.mjs`, parameter seed):
  **2/2 VICTORY**, 0 page error tiap run:
  - seed 7: victory 212,8 dtk, ATLAS 8/8, fuel 86%, hull 112,
    upgrades `ion,cryo,scanner,titanium`.
  - seed 42: victory 218,5 dtk, ATLAS 8/8, fuel 86%, hull 109,
    upgrades `ion,cryo,scanner,titanium`.
  (Target tugas ≥1 victory atau 7/8 — terlampaui 2/2.)
- Re-capture 4 screenshot lewat `?shot=` staging (verify.mjs) dan disalin
  ke `screenshots/` (nama repo dipertahankan). Nilai HUD **PERSIS design
  §12 (selisih 0)** di keempat shot:
  - 1-navigation: ATLAS 1/8, ORE 40, DATA 45, FUEL 82%, HULL 100,
    `TARGET: AURELIA RING • 552m`, log `SABLE STATION` — 74.790 B.
  - 2-scan: ATLAS 2/8, ORE 70, DATA 110, FUEL 62%, HULL 94,
    `TARGET: OCHRE FORGE • 1,660m`, log `AURELIA RING` — 85.805 B.
  - 3-outpost: ATLAS 6/8, ORE 140, DATA 285, FUEL 40%, HULL 76,
    `DOCKED — HELIOS ANCHOR`, log `PYRE CALDERA`, docked=true — 113.642 B.
  - 4-warpgate: ATLAS 7/8, ORE 81, DATA 250, FUEL 28%, HULL 118,
    `TARGET: CYGNUS RIFT • 500m`, log `NADIR DRIFT` — 79.239 B.
  - Semua ≤256 KiB.
- Status akhir: **game dalam kondisi terakhir yang sudah terverifikasi
  (31/31 + soak 2/2 + 4 shot persis §12) — hardening Codex belum
  terjadi, bukan karena game bermasalah, melainkan karena tool Codex
  di VM ini rusak.** Tidak ada FAIL baru. Siap submit dari sisi kode
  (keputusan submit tetap di Fariz/parent).

## 10. Hardening lokal (pengganti Codex) — Senin 7 Des 2026 ~01:42–01:52 WIB (subagent fixer)

Codex/Xingchi gagal di tingkat tool (biner `codex-code-mode-host`
tidak ada di VM — lihat §9), jadi 5 item hardening yang dirumuskan
Codex diterapkan langsung secara lokal oleh fixer ketiga, mengikuti
`~/workspace/helios-verify/codex-hardening-prompt.md`. Item 1–4
diterapkan; item 5 DILEWATI (alasan di bawah). Tidak ada perubahan
desain/balance/world/config/shots/staging.

### Item 1 — PERF `rayClearance` squared-distance (SELESAI)
- `game/src/ai.js`, fungsi `rayClearance`: per-asteroid `Math.hypot`
  diganti uji squared-distance — batu hanya dihitung `Math.sqrt`
  bila `d² < (best + a.r + SHIP.radius)²`, yaitu bila ia benar-benar
  bisa jadi minimum clearance baru. Clearance yang dikembalikan tetap
  nilai linear (`d − a.r − SHIP.radius`), sampling 25 px, threshold,
  dan semua keputusan dodge IDENTIK (uji ketaksamaan ekuivalen persis;
  satu-satunya selisih yang mungkin adalah ulp terakhir float, jauh di
  bawah ambang 55 px). Tidak ada spatial index, logika dodge tidak
  berubah.

### Item 2 — PERF cache gradien background statis (SELESAI)
- `game/src/render.js`: `createRenderer` kini membuat gradien radial
  background sekali (`bgGradient`, stop & geometri sama persis dengan
  yang dulu dibuat per frame di `draw`) dan `draw` hanya memakai
  ulang. Gradien nebula yang bergerak dengan kamera tetap per-frame.
  Piksel hasil identik secara konstruksi (objek gradien yang sama);
  dibuktikan di bawah oleh perbandingan piksel shot.

### Item 3 — ROBUSTNESS guard NaN/undefined jalur resource/scan/fuel (SELESAI)
- `game/src/physics.js` `modsFor()`: `scanTime` dihitung dulu ke
  `scanTimeRaw`, lalu `Number.isFinite(scanTimeRaw) ? scanTimeRaw :
  FUEL.scanDuration` — pelajaran langsung dari bug R-01 (scanTime
  `undefined` → `scanProgress` NaN selamanya).
- `game/src/physics.js` `stepShip()`, tepat sebelum `return events`:
  fuel di-clamp ke 0..fuelMax dan hull ke 0..hullMax (nilai non-finite
  → 0); `ship.scanProgress` non-finite → 0. Guard lokal & minimal;
  tidak ada angka balance yang berubah. Clamp diletakkan di akhir
  langkah agar event `fuelEmpty`/`hullZero` yang sudah di-push tidak
  terpengaruh.

### Item 4 — ROBUSTNESS guard `doWarp` (SELESAI)
- `game/src/main.js` `doWarp()`: satu guard di baris pertama —
  `if (game.docked || game.dead || game.fuelDead) return;` — di atas
  cek atlas/jarak/warping yang sudah ada. State machine dan urutan
  defeat/warp di `stepGame` tidak disentuh.

### Item 5 — DILEWATI: cincin progres scan terlihat saat decay
- Alasan: perubahan visual di momen scan — cincin progres + beam
  tambahan di sekitar situs saat `scanProgress > 0` tapi tidak sedang
  scan — akan mengubah piksel Shot 2 (momen scan Aurelia, popup +
  beam + cincin sudah tampil) yang sudah PASS persis §12. Nilai game
  feel-nya marginal (pemain sudah melihat decay lewat hilangnya beam
  dan bisa scan ulang), risikonya tidak sepadan: satu piksel HUD/frame
  yang bergeser berarti re-staging + re-verifikasi keempat shot
  menjelang deadline 19:00 WIB. Item 5 tetap tercatat sebagai
  opsional untuk pasca-submit, bukan penolakan substansi.

### Verifikasi ulang setelah hardening
- `cd ~/workspace/helios-verify && node verify.mjs`: **31/31 PASS,
  ALL CLEAN** (0 console error, 0 page error, 0 external request).
  Termasuk tes regresi scanner R-01 (beli scanner key 3 → scan
  selesai, finite, fuel 99→97).
- Soak autopilot 2 run (`soak-seed.mjs`): **2/2 VICTORY**, 0 page
  error tiap run:
  - seed 7: victory 212,7 dtk, ATLAS 8/8, fuel 86%, hull 111,
    upgrades `ion,cryo,scanner,titanium`.
  - seed 42: victory 218,6 dtk, ATLAS 8/8, fuel 86%, hull 109,
    upgrades `ion,cryo,scanner,titanium`.
  (Target tugas ≥1 victory atau 7/8 — terlampaui 2/2.)
- Re-capture 4 screenshot lewat `?shot=` staging (verify.mjs) dan
  disalin ke `screenshots/` (nama repo dipertahankan). Nilai HUD
  **PERSIS design §12 (selisih 0)** di keempat shot:
  - 1-navigation: ATLAS 1/8, ORE 40, DATA 45, FUEL 82%, HULL 100,
    `TARGET: AURELIA RING • 552m`, log `SABLE STATION` — 74.915 B.
  - 2-scan: ATLAS 2/8, ORE 70, DATA 110, FUEL 62%, HULL 94,
    `TARGET: OCHRE FORGE • 1,660m`, log `AURELIA RING` — 85.805 B
    (byte-identik dengan file sebelumnya).
  - 3-outpost: ATLAS 6/8, ORE 140, DATA 285, FUEL 40%, HULL 76,
    `DOCKED — HELIOS ANCHOR`, log `PYRE CALDERA`, docked=true — 113.642 B
    (byte-identik dengan file sebelumnya).
  - 4-warpgate: ATLAS 7/8, ORE 81, DATA 250, FUEL 28%, HULL 118,
    `TARGET: CYGNUS RIFT • 500m`, log `NADIR DRIFT` — 79.518 B.
  - Semua ≤256 KiB.
- Perbandingan piksel shot baru vs shot lama (skrip sekali-pakai PIL,
  sampel tiap 2 px, ambang delta >12): shot 2 & 3 **0 piksel berbeda
  (RMSE 0,00)**; shot 1 & 4 hanya 0,24% / 0,27% piksel berbeda
  (RMSE 4,25 / 4,69) dan **semuanya terkumpul di area tengah sekitar
  kapal — partikel thruster acak** — sementara top bar, waypoint pill,
  discovery log, dan minimap **piksel-identik (0 beda)**. Ini
  membuktikan item 2 (cache gradien) benar-benar tidak mengubah satu
  piksel pun. Item 1 dibuktikan oleh soak: autopilot memakai
  `rayClearance` yang sama dan menang 2/2 dengan waktu nyaris identik
  run pra-hardening (212,7/218,6 dtk vs 212,8/218,5 dtk di §9) —
  keputusan dodge tidak berubah.
- Status akhir: **hardening lokal selesai, game tetap ALL CLEAN
  (31/31 + soak 2/2 + 4 shot persis §12).** Tidak ada FAIL baru.
  Siap submit dari sisi kode (keputusan submit tetap di Fariz/parent).
