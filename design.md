# HELIOS DRIFT: Frontier Atlas — Design Doc Final (Build-Ready)

> **Status:** FINAL — semua angka, nama, teks, warna, dan layout sudah dikunci.
> Builder membangun game HANYA dari dokumen ini. Tidak ada "terserah builder".
> **Bounty:** make.fun "Make the best space exploration game" — $175, 50 tempat dibayar,
> deadline **Senin 7 Des 2026 19:00 WIB**. Free entry.
> **Teknologi:** HTML5 Canvas 2D, 1280×720, offline di browser desktop, keyboard+mouse.
> Arsitektur mengikuti `architecture-brief.md` di folder ini (pola Sunset Loop:
> `main.ts` + `game/` static, fixed-step loop 1/60, modul `config/world/physics/ai/input/render/sound/shots/main`).
> **Sumber desain:** finalisasi Gemini via Antigravity CLI (`agy -p`, 6 Des 2026 ~21:31 WIB),
> jawaban mentah di `/tmp/helios-gemini-design-raw.txt`. Tiga koreksi konsistensi sudah
> diterapkan di dokumen ini (nilai HUD Shot 2–3 dan jarak waypoint Shot 2 disamakan
> dengan simulasi §10 — lihat §15 butir 1).

---

## 1. Ringkasan Game (1 paragraf)

Top-down space exploration 2D. Pemain menerbangkan satu kapal dari outpost pusat
**Helios Anchor**, memetakan **8 situs** di peta dunia 4000×4000 dengan **Pulse Scan**
(tahan Space/klik kiri 3 detik dalam radius situs), mengumpulkan **ORE** dan **DATA**,
menghindari asteroid dan zona radiasi, kembali ke outpost untuk refuel/repair/upgrade,
lalu setelah **ATLAS 8/8** terbang ke **Aether Gate** dan tekan E untuk Warp Jump = menang.
Satu run optimal **~6 menit 10 detik** (target 5–8 menit), 2× refuel. Tanpa musuh
menembak — tantangan = navigasi, fuel management, dan hazard.

**Layar (state machine):** `title → launch → explore ⇄ paused → victory / defeat`.
`launch` = countdown singkat 3-2-1-GO dari Helios Anchor. `victory` = layar
"FRONTIER ATLAS COMPLETE". `defeat` = "HULL BREACHED" atau "FUEL DEPLETED".

---

## 2. Dunia & Peta (4000×4000 px)

- **Ukuran dunia:** 4000×4000 px. Batas dunia clamp `[40, 3960]` di X dan Y.
  Menyentuh batas: kecepatan normal dipantulkan `0.3x` + label peringatan
  `"SECTOR BOUNDARY"` di tengah atas layar.
- **Spawn pemain:** `(2000, 2000)` — di Helios Anchor, menghadap ke atas (utara, -90°).
- **Bintang/dekorasi:** starfield 3 layer paralaks (jauh/sedang/dekat, kepadatan
  berbeda, warna `#E2E8F0`, `#94A3B8`, `#60A5FA`), nebula lembut radial
  `#162447` & `#241744` di atas background `#060913` → `#0B132B`.
- **Safe zone outpost:** radius `340 px` di sekitar `(2000, 2000)` — bebas asteroid
  dan radiasi.
- **Zona bebas hazard di tiap situs:** radius `190 px` dari pusat situs bebas
  asteroid (radiasi tetap ada di situs yang memang punya radiasi, lihat §3).
- **Asteroid field:** total **85 asteroid** tersebar di koridor antar-situs:
  45 kecil (radius `20 px`), 40 besar (radius `34 px`). Drift lambat
  (kecepatan drift 4–10 px/s, arah acak tetap per asteroid, seed deterministik).
  Visual: fill `#475569`, rim `#94A3B8`, 2–3 kawah gelap.
- **Zona radiasi:** **6 awan** (radius 210–280 px): di dekat situs 4, 5, 6, 8,
  plus 2 di koridor tengah `(2750, 1050)` dan `(2900, 2950)`.
  Visual: fill `rgba(168, 85, 247, 0.16)`, border `#C084FC` putus-putus,
  partikel hijau `#A3E635` melayang pelan.

### 2.1 Hub & Endgame (bukan bagian dari 8 situs)

| Objek | Posisi | Visual |
|---|---|---|
| **Helios Anchor** (outpost) | `(2000, 2000)` | Stasiun cincin oktagonal berputar pelan, struktur `#CBD5E1`, cincin docking hijau-emerald `#10B981`, pad docking `#FBBF24`. Zona aman radius 340 px. |
| **Aether Gate** (warp gate) | `(3420, 580)` | Gerbang cincin kembar diameter `130 px`, ring `#A855F7`, inti plasma `#22D3EE`. Sebelum ATLAS 8/8: redup + label `"AETHER GATE • LOCKED (X/8 ATLAS)"`. Setelah 8/8: menyala terang cyan-violet + waypoint otomatis ke sini. |

---

## 3. Delapan Situs Frontier Atlas

Total reward: **310 ORE, 600 DATA** (+15 ORE awal = 325 ORE).

| # | Nama | Tipe | Posisi (x, y) | Hazard sekitar | ORE | DATA | Discovery Log (teks in-game, Bahasa Inggris) |
|---|---|---|---|---|---|---|---|
| 1 | **Sable Station** | Stasiun riset terbengkalai | `(2620, 1520)` | 5 asteroid kecil di timur | +25 | +45 | `Solar arrays frozen mid-rotation; emergency log ends mid-transmission.` |
| 2 | **Aurelia Ring** | Planet gas bercincin | `(2880, 2480)` | Sabuk asteroid es di cincin | +30 | +65 | `Silicate rings glitter with cryo-methane; resonance pings echo deep inside.` |
| 3 | **Ochre Forge** | Reruntuhan tambang | `(1220, 2460)` | Klaster 9 asteroid logam padat | +45 | +40 | `Automated smelters still glow ember-red beneath cracked basalt plates.` |
| 4 | **Vespera Vault** | Reruntuhan monolit kuno | `(960, 1180)` | Sabuk asteroid + kantong radiasi kecil | +35 | +80 | `Obsidian monoliths hum at 432 Hz, carving star charts into solid vacuum.` |
| 5 | **Kestrel Spire** | Stasiun relai pecah | `(1960, 680)` | Zona radiasi sedang (radius 240 px) | +30 | +85 | `Broken dish still loops a century-old distress beacon toward the core.` |
| 6 | **Pyre Caldera** | Planet vulkanik rogue | `(640, 3260)` | Asteroid rapat + korona radiasi panas | +55 | +75 | `Magma oceans fracture a thin iron crust; magnetosphere spikes violently.` |
| 7 | **Nadir Drift** | Komet kristal | `(3320, 3360)` | 8 asteroid es drift pelan | +50 | +90 | `A hyper-dense quartz tail vents ionized xenon across three sectors.` |
| 8 | **Cygnus Rift** | Anomali singularity | `(3640, 380)` | Zona radiasi kuat (280 px) + debris | +40 | +120 | `Event horizon bends starlight into twin halos; space-time ripples outward.` |

Semua teks log ≤ 90 karakter (terpanjang 75 karakter). Visual tiap situs:
- Sable Station: stasiun besi `#94A3B8` + panel surya beku `#F59E0B`, radius visual ~55 px.
- Aurelia Ring: planet emas `#F59E0B` + cincin `#FDE68A`, radius visual ~85 px (planet terbesar).
- Ochre Forge: reruntuhan basalt gelap + bara oranye `#F97316`, radius ~60 px.
- Vespera Vault: monolit obsidian `#312E81` + ukiran ungu `#818CF8`, radius ~60 px.
- Kestrel Spire: menara relai patah + dish miring, radius ~55 px.
- Pyre Caldera: planet vulkanik `#EF4444` + lava `#F97316`, radius ~80 px.
- Nadir Drift: komet kristal cyan `#67E8F9` + ekor `#ECFEFF`, radius ~55 px.
- Cygnus Rift: inti hitam `#020617` + halo pink `#EC4899`, radius ~70 px.

---

## 4. Kontrol

| Input | Fungsi |
|---|---|
| `W` / `↑` | Main Thruster — dorong maju ke arah hadap kapal (partikel api + konsumsi fuel thrust) |
| `S` / `↓` | Retro-Brake / Reverse — pengereman aktif 140 px/s² sampai berhenti, lalu mundur lambat (maks 60 px/s) |
| `A` / `D` atau `←` / `→` | Rotasi manual kapal (3.6 rad/s) |
| Mouse gerak (> 6 px delta) | Mode aim kursor: kapal berputar halus ke arah kursor di world-space (4.8 rad/s). `A`/`D`/panah meng-override ke rotasi manual sampai mouse digerakkan lagi |
| `Space` (tahan) atau klik kiri (tahan) | Orbital Scanner — pancarkan cincin & beam scan ke situs terdekat dalam jangkauan |
| `E` | Context Action — Dock/Undock di Helios Anchor, atau Engage Warp Jump di Aether Gate |
| `1` / `2` / `3` / `4` (saat docked) | Beli Upgrade 1–4 (semua tombol outpost juga bisa diklik mouse langsung) |
| `R` (saat docked) | Refuel +25 FUEL (atau klik tombol FILL) |
| `F` (saat docked) | Repair +25 HULL (atau klik tombol FULL) |
| `P` / `Esc` | Pause / Resume. Saat docked, `Esc` menutup panel dan Undock |
| `M` | Mute toggle (suara WebAudio prosedural) |

Pakai `event.code` (bukan `key`). `preventDefault()` untuk Arrow + Space agar
halaman tidak scroll. `visibilitychange` (tab disembunyikan saat explore) → auto-pause.

---

## 5. Fisika & Kapal

- **Hitbox kapal:** lingkaran radius `16 px`. Visual: segitiga ramping panjang
  `38 px`, lebar `28 px`, hull `#F8FAFC`, kokpit & sayap `#38BDF8`,
  thruster flare `#FB923C` → `#FEF08A`.
- **Akselerasi maju:** `180 px/s²` (dengan Ion Thrusters: `250 px/s²`).
- **Max speed:** `150 px/s` (dengan Ion Thrusters: `205 px/s`).
- **Drag/inersia:** damping eksponensial frame-independent
  `v *= Math.exp(-0.55 * dt)`. Kapal meluncur ~3 detik sebelum melambat halus.
- **Rotasi manual:** `3.6 rad/s`. **Aim mouse:** `4.8 rad/s`.

---

## 6. Fuel, Hull, Hazard

### 6.1 Fuel
- **Kapasitas awal:** 100 (maks 100). Dengan Cryo-Fuel Cell: 150.
- **Fuel awal game:** 100/100. **Start resource:** 15 ORE, 0 DATA.
- **Idle / life support:** `0.25 FUEL/s` (selalu aktif saat tidak docked).
- **Thrust aktif (W atau S ditekan):** tambahan `2.40 FUEL/s`
  (dengan Ion Thrusters: `1.90 FUEL/s`).
- **Scan situs:** total `4.0 FUEL` per scan selesai, dikurangi bertahap
  `1.33 FUEL/s` selama `3.0 s` scanning (dengan Deep-Field Scanner: `2.0 FUEL`
  total selama `1.8 s`, yaitu `1.11 FUEL/s`).
- **Saat docked:** `0 FUEL/s`.

### 6.2 Hull & damage
- **Hull awal:** 100/100. Dengan Titanium Hull: 140/140.
- **Tabrakan asteroid kecil (r 20 px):** `12 HULL`. **Asteroid besar (r 34 px):** `20 HULL`.
  Dengan Titanium Hull: `8` / `13 HULL` (−35%).
  Efek: pantulan elastis (restitution 0.55), knockback impulse `110 px/s`,
  screen shake `6 px` (`0.25 s`), invulnerability window `0.65 s` (kapal berkedip putih).
- **Zona radiasi:** `6.0 HULL/s` kontinu selama pusat kapal di dalam radius awan.
  Dengan Titanium Hull: `3.0 HULL/s` (−50%).
  Feedback: tepi viewport berkedip vignette ungu-merah + badge
  `"RADIATION HAZARD"` di atas kapal.

---

## 7. Pulse Scan (mekanik inti)

1. Syarat: situs belum `MAPPED`; jarak pusat kapal ke pusat situs `<= scanRadius`;
   kecepatan kapal `<= 95 px/s` (jika lebih cepat saat menahan tombol scan,
   progress tidak naik + teks amber `"SLOW DOWN TO SCAN"` di dekat kapal).
2. **Scan radius:** `150 px` (dengan Deep-Field Scanner: `220 px`).
3. Tahan `Space` / klik kiri selama **`3.0 detik`** (dengan Deep-Field Scanner: `1.8 detik`).
   Visual: cincin scan cyan mengembang dari kapal + beam ke situs + progress ring
   di sekitar situs.
4. **Decay:** keluar radius atau lepas tombol sebelum 100% → progress turun `0.50/s`
   (tidak langsung reset).
5. **Saat scan selesai:** situs jadi `MAPPED`, `ATLAS +1`, ORE & DATA bertambah
   sesuai §3, entri Discovery Log baru masuk ke baris teratas log, popup reward
   tampil `3.2 detik` (banner HUD + floating text di atas situs `2.2 s`).

---

## 8. Outpost — Docking, Refuel, Repair, Upgrade

### 8.1 Docking
- Syarat dock: jarak ke `(2000, 2000)` `<= 140 px` dan kecepatan `<= 100 px/s`.
  Prompt kuning-emerald: `"PRESS [E] TO DOCK — HELIOS ANCHOR"`.
- Tekan `E`: kapal snap perlahan ke dock pad `(2000, 2000)`, kecepatan jadi 0,
  idle fuel drain berhenti, **Outpost Side Drawer** terbuka di kanan layar
  (kapal, stasiun, HUD atas, Discovery Log, Minimap tetap terlihat — kamera
  digeser agar fokus di `x ≈ 410 px` viewport saat docked).
- `Esc` atau `E` lagi = Undock (panel tertutup, kapal bebas terbang).

### 8.2 Refuel & Repair (harga ORE)
- **Refuel +25 FUEL:** `5 ORE`. Tombol `FILL TANK` proporsional: `1 ORE = +5 FUEL`
  (isi sampai penuh, bayar sesuai kebutuhan).
- **Repair +25 HULL:** `5 ORE`. Tombol `REPAIR FULL` proporsional: `1 ORE = +5 HULL`.
- **Emergency Fuel (anti soft-lock):** jika `ORE < 5` dan `FUEL < 35`, tombol
  Refuel otomatis berubah menjadi **`EMERGENCY FUEL (FREE → 35)`** — isi gratis
  sampai 35 FUEL. Pemain tidak pernah soft-lock.
- **Emergency Tow:** jika `FUEL` habis saat jarak ke Helios Anchor `<= 140 px`,
  prompt `[E] EMERGENCY TOW & DOCK` tetap aktif (kapal ditarik ke dock).

### 8.3 Empat Upgrade (harga ORE + DATA, sekali beli, permanen per run)

| # | Nama | Harga | Efek |
|---|---|---|---|
| 1 | **Ion Thrusters** | 40 ORE + 60 DATA | Max speed 150 → 205 px/s; akselerasi 180 → 250 px/s²; drain thrust 2.40 → 1.90 FUEL/s |
| 2 | **Cryo-Fuel Cell** | 35 ORE + 45 DATA | Kapasitas tangki 100 → 150 FUEL; langsung isi fuel penuh (150/150) |
| 3 | **Deep-Field Scanner** | 30 ORE + 75 DATA | Scan radius 150 → 220 px; durasi scan 3.0 → 1.8 s; biaya scan 4.0 → 2.0 FUEL |
| 4 | **Titanium Hull + Rad Shield** | 55 ORE + 50 DATA | Max Hull 100 → 140 HP (+40 HP langsung); damage radiasi −50% (6.0 → 3.0/s); damage asteroid −35% |

Total harga 4 upgrade: **160 ORE + 230 DATA**. Total reward 8 situs 310 ORE + 600 DATA,
jadi setelah semua upgrade tersisa **165 ORE** untuk refuel/repair — ekonomi aman.
Urutan beli yang disarankan: Cryo-Fuel Cell + Ion Thrusters di Dock #1,
Deep-Field Scanner + Titanium Hull di Dock #2 (lihat simulasi §10).

---

## 9. Warp Gate, Menang & Kalah

- **Aether Gate** di `(3420, 580)`. Selama `ATLAS < 8/8`: label
  `"AETHER GATE • LOCKED (X/8 ATLAS)"`, cincin redup.
  Begitu `ATLAS === 8/8`: cincin menyala cyan-violet terang, waypoint otomatis
  mengarah ke `(3420, 580)`.
- **MENANG:** `ATLAS === 8/8` DAN kapal masuk jarak `<= 110 px` dari Aether Gate
  lalu tekan **`E`** (`"PRESS [E] TO ENGAGE WARP JUMP"`). Animasi warp flash
  `1.2 s` → layar **VICTORY: FRONTIER ATLAS COMPLETE** menampilkan: waktu tempuh,
  total ORE/DATA, upgrade aktif, sisa Fuel/Hull, tombol `[PLAY AGAIN]`.
- **KALAH — Hull 0:** kapal meledak (24 partikel api & debris, screen shake
  `12 px`). Setelah `0.8 s`, overlay **"HULL BREACHED — SHIP LOST"** + progres
  `X/8` + tombol `[RETRY SECTOR]`.
- **KALAH — Fuel 0:** mesin mati total (tidak bisa thrust maupun scan), kapal
  meluncur oleh inersia `2.5 s`, lalu overlay **"FUEL DEPLETED — ADRIFT IN DEEP
  SPACE"** + progres `X/8` + tombol `[RETRY SECTOR]`.
  Pengecualian: Emergency Tow (§8.2) jika dekat outpost.
- **Retry:** reset run ke state awal (fuel 100, hull 100, 15 ORE, 0 DATA, ATLAS 0/8),
  spawn di Helios Anchor. Best time (waktu menang tercepat) disimpan di
  `localStorage` key `helios.bestTime` (try/catch, storage boleh mati).

---

## 10. Balancing & Simulasi Rute Optimal

### 10.1 Tabel konstanta final

| Kategori | Parameter | Nilai dasar | Setelah upgrade |
|---|---|---|---|
| Kapal | Start / Max Fuel | 100 / 100 | 150 / 150 (Cryo-Fuel Cell) |
| | Start / Max Hull | 100 / 100 | 140 / 140 (Titanium Hull) |
| | Start resource | 15 ORE, 0 DATA | — |
| | Max Speed / Akselerasi | 150 px/s / 180 px/s² | 205 / 250 (Ion Thrusters) |
| | Damping | 0.55 /s | 0.55 /s |
| Drain & damage | Fuel thrust / idle | 2.40/s / 0.25/s | 1.90/s / 0.25/s (Ion) |
| | Fuel per scan | 4.0 (1.33/s × 3.0 s) | 2.0 (1.11/s × 1.8 s) (Scanner) |
| | Damage asteroid kecil / besar | 12 / 20 HULL | 8 / 13 HULL (Titanium) |
| | Damage radiasi | 6.0 HULL/s | 3.0 HULL/s (Titanium) |
| Scan & hub | Scan radius / durasi | 150 px / 3.0 s | 220 px / 1.8 s (Scanner) |
| | Max speed saat scan | 95 px/s | 95 px/s |
| | Dock radius / Gate radius | 140 px / 110 px | — |
| | Refuel / Repair | 1 ORE = +5 FUEL atau +5 HULL | Emergency Fuel gratis → 35 |
| Ekonomi | Total reward 8 situs | 310 ORE, 600 DATA | — |
| | Total harga 4 upgrade | 160 ORE, 230 DATA | Sisa 165 ORE untuk refuel/repair |

### 10.2 Simulasi rute optimal (~6 menit 10 detik, 2× refuel)

**Leg 1 (0:00–1:40, ~100 dtk):** Start `(2000,2000)` → Sable Station → Aurelia Ring
→ Ochre Forge → kembali ke Helios Anchor. Jarak efektif ~4.200 px.
Fuel: ~24 dtk thrust (58) + 90 dtk idle (22) + 3 scan (12) = **92 FUEL**
(tiba dengan ~8–18% FUEL; pemain hemat coasting tiba ~18–25%). Hull ~88/100
(1× serempetan asteroid kecil). Resource saat Dock #1: **ATLAS 3/8, 115 ORE, 150 DATA**.
Aksi Dock #1: Refuel penuh (17 ORE) → Repair +12 HULL (3 ORE) → beli
**Cryo-Fuel Cell** (35 ORE, 45 DATA) & **Ion Thrusters** (40 ORE, 60 DATA).
Sisa: **20 ORE, 45 DATA**, FUEL 150/150, HULL 100/100.

**Leg 2 (1:40–3:45, ~125 dtk):** Helios Anchor → Vespera Vault → Kestrel Spire →
Pyre Caldera → kembali ke Helios Anchor. Jarak efektif ~6.500 px (speed 205 px/s).
Fuel: ~26 dtk thrust (49) + 115 dtk idle (29) + 3 scan (12) = **90 FUEL** →
tiba **60/150 (40% FUEL)**. Hull 76/100 (radiasi ~3.5 dtk di Spire + 1 graze).
Resource saat Dock #2: **ATLAS 6/8, 140 ORE, 285 DATA**.
Aksi Dock #2: Refuel ke 150 (19 ORE) → Repair ke 100 (5 ORE) → beli
**Deep-Field Scanner** (30 ORE, 75 DATA) & **Titanium Hull + Rad Shield**
(55 ORE, 50 DATA). Sisa: **31 ORE, 160 DATA**, FUEL 150/150, HULL 140/140.

**Leg 3 (3:45–6:10, ~145 dtk):** Helios Anchor → Nadir Drift (ATLAS 7/8,
+50 ORE, +90 DATA) → koridor timur ke `(3240, 680)` → Cygnus Rift (ATLAS 8/8,
+40 ORE, +120 DATA) → Aether Gate `(3420, 580)` → `[E] Warp Jump`.
Jarak efektif ~6.400 px. Fuel sampai dekat Aether Gate: ~108 FUEL → melintasi
gerbang dengan **42/150 (28% FUEL)**, scan Cygnus Rift (−2 FUEL) → masuk gate
dengan sisa **~18% FUEL**, **HULL 112/140**.
**Total: ~6 menit 10 detik** (pemain hati-hati ~6–7,5 menit) — tepat di target 5–8 menit.

---

## 11. Layout HUD Persis (1280×720) & Palet Warna

Font: angka/kode `'JetBrains Mono', 'Consolas', monospace`;
teks deskripsi `'Inter', 'Segoe UI', sans-serif`.
Semua ukuran dirancang tetap terbaca saat diperkecil jadi thumbnail 320×180
(angka HUD minimal **20px Bold**).

### 11.1 Top Resource & Progress Bar
- Posisi: `x: 16, y: 12, width: 1248, height: 52`, rounded `10 px`.
- Background `rgba(11, 17, 32, 0.88)`, border `1.5px solid #1E3A5F`.
- 5 modul horizontal (label `11px` uppercase `#94A3B8`, **angka `20px` Bold**):
  - **FUEL** (`x: 32, y: 18, w: 230`): bar visual `130×12 px` + angka `FUEL 68%`
    (`#38BDF8` normal, `#F59E0B` jika <35%, `#EF4444` jika <15%).
  - **HULL** (`x: 282, y: 18, w: 220`): bar visual `120×12 px` + angka `HULL 92`
    (`#34D399` normal, `#F59E0B` jika <50%, `#EF4444` jika <25%).
  - **ORE** (`x: 528, y: 18, w: 185`): ikon kristal oranye + `ORE 85` (`#FB923C`).
  - **DATA** (`x: 736, y: 18, w: 195`): ikon gelombang cyan + `DATA 150` (`#22D3EE`).
  - **ATLAS** (`x: 960, y: 18, w: 284`): badge kanan `ATLAS 3/8` (`22px` Bold
    `#FBBF24`, background pill `rgba(251, 191, 36, 0.14)`, border `#F59E0B`).

### 11.2 Waypoint Target Pill (atas tengah)
- Posisi: `x: 470, y: 72, width: 340, height: 32`, rounded `16 px`.
- Background `rgba(11, 17, 32, 0.85)`, border `1px solid #334155`.
- Teks `14px` Bold `#F8FAFC`: `TARGET: AURELIA RING  •  480m` (skala `1 px = 1 m`).
- Prioritas target otomatis: situs belum terpetakan terdekat; jika `FUEL <= 28%`
  berkedip amber menyarankan `HELIOS ANCHOR`; jika `ATLAS === 8/8` terkunci ke `AETHER GATE`;
  saat docked: `DOCKED — HELIOS ANCHOR`.

### 11.3 Edge-of-Screen Waypoint Chevron
- Jika target di luar layar: panah segitiga `22×22 px` (`#FBBF24` situs,
  `#10B981` outpost, `#A855F7` warp gate) di batas inset `44 px` dari tepi canvas
  (hindari area top bar `y < 84` dan minimap), + label jarak `14px` Bold `#F8FAFC`.

### 11.4 Popup Reward (saat/usai scan)
- **Banner HUD** (`x: 430, y: 114, width: 420, height: 74`, rounded `10 px`):
  background `rgba(15, 23, 42, 0.94)`, border `2px solid #22D3EE`.
  Baris 1 (`13px` Bold `#FBBF24`): `SITE MAPPED — AURELIA RING`.
  Baris 2 (`22px` Bold): `+65 DATA` (`#22D3EE`) dan `+30 ORE` (`#FB923C`).
  Durasi `3.2 s`, animasi fade/slide.
- **World-space floating text:** `+65 DATA  +30 ORE` (`18px` Bold) naik `45 px`
  di atas situs yang baru di-scan selama `2.2 s`.

### 11.5 Discovery Log (kiri bawah)
- Posisi: `x: 16, y: 504, width: 430, height: 164`, rounded `10 px`.
- Background `rgba(11, 17, 32, 0.88)`, border `1.5px solid #1E3A5F`.
- Header `26 px`: `DISCOVERY LOG` (`12px` Bold `#38BDF8`, tracking lebar) +
  counter kanan `X/8 ENTRIES`.
- Menampilkan **3 entri terbaru** (terbaru paling atas, aksen garis vertikal kiri
  `3px solid #FBBF24`, teks `13px` `#F8FAFC`; 2 entri lama `#94A3B8` opacity `0.78`).
  Tiap entri: `[Nama Situs]` (`13px` Bold) + kalimat log (`12.5px`, maks 2 baris wrap).
  Saat `0/8`: baris pertama `Awaiting orbital scan of frontier sites...`.

### 11.6 Kontrol Hint Bar (bawah kiri-tengah)
- Posisi: `x: 16, y: 676, width: 610, height: 28`, rounded `6 px`.
- Background `rgba(11, 17, 32, 0.78)`, font `12px` `#CBD5E1`:
  `[W/S] Thrust  [A/D / Mouse] Steer  [SPACE / Click] Scan  [E] Dock / Warp  [P] Pause`

### 11.7 Minimap Radar (kanan bawah)
- Posisi: `x: 1076, y: 516, width: 188, height: 188`, rounded `12 px`.
- Background `rgba(6, 10, 22, 0.92)`, border `2px solid #38BDF8`, grid lingkaran
  konsentris tipis `rgba(56, 189, 248, 0.16)`, label `SECTOR RADAR` kecil di kiri atas.
- Skala `4000 → 188 px`. Elemen:
  - Kapal: panah putih-cyan (`#FFFFFF` + `#38BDF8`) sesuai rotasi.
  - Helios Anchor: belah ketupat hijau emerald (`#10B981`).
  - Aether Gate: cincin ungu (`#A855F7`).
  - Situs belum di-scan: titik kuning berdenyut (`#FBBF24`, radius `4 px`).
  - Situs MAPPED: titik cyan solid + ring luar (`#22D3EE`).
  - Zona radiasi: lingkaran ungu transparan (`rgba(168, 85, 247, 0.22)`).
  - Garis titik-titik tipis dari kapal ke waypoint aktif.
- **Wajib sinkron:** jumlah titik cyan = angka ATLAS x/8 di bar atas.

### 11.8 Outpost Side Drawer (hanya saat docked)
- Posisi: `x: 836, y: 78, width: 428, height: 424`, rounded `12 px`.
- Diposisikan agar **tidak menutupi kapal & stasiun** (kamera digeser, fokus
  `x ≈ 410 px` viewport saat docked), **tidak menutupi Minimap** (`y ≥ 516`)
  maupun **Discovery Log** (`x ≤ 446`).
- Isi drawer (atas ke bawah): judul `HELIOS ANCHOR — OUTPOST`, status
  `FUEL x/150 • HULL x/140 • ORE x • DATA x`, tombol `REFUEL +25 (5 ORE) [R]`,
  `FILL TANK (1 ORE = +5 FUEL)`, `REPAIR +25 (5 ORE) [F]`, `REPAIR FULL`,
  daftar 4 upgrade dengan harga + status `[OWNED]` / `[1]`–`[4]`, tombol
  `[E] UNDOCK` di bawah. Tombol yang tidak terjangkau (resource kurang) tampil
  redup + harga merah — kecuali Emergency Fuel (§8.2).

### 11.9 Palet warna lengkap
- Latar: `#060913` (deep void) → `#0B132B` (nebula center); debu nebula
  `#162447` & `#241744`.
- Bintang paralaks: `#E2E8F0`, `#94A3B8`, `#60A5FA`.
- Kapal: hull `#F8FAFC`, kokpit/sayap `#38BDF8`, thruster `#FB923C` → `#FEF08A`.
- Outpost: struktur `#CBD5E1`, ring aman `#10B981`, pad docking `#FBBF24`.
- Warp Gate: ring `#A855F7`, inti `#22D3EE`.
- Situs: emas cincin `#F59E0B`/`#FDE68A`, vulkanik `#EF4444`/`#F97316`,
  monolit `#818CF8`/`#312E81`, komet kristal `#67E8F9`/`#ECFEFF`,
  singularity inti `#020617` + halo `#EC4899`, stasiun besi `#94A3B8`/`#F59E0B`.
- Asteroid: fill `#475569` + rim `#94A3B8`. Radiasi: fill
  `rgba(168, 85, 247, 0.16)` + border `#C084FC` + partikel `#A3E635`.
- HUD & teks: panel `rgba(11, 17, 32, 0.88)`, teks utama `#F8FAFC`, sekunder
  `#94A3B8`, Fuel `#38BDF8`, Hull `#34D399`, Ore `#FB923C`, Data `#22D3EE`,
  Atlas/warning `#FBBF24`, bahaya `#EF4444`.

---

## 12. Rencana 4 Screenshot (staging deterministik via `?shot=` + seed tetap)

Semua screenshot diambil dari **game sungguhan yang dimainkan maju** (pola
`shots.js` di architecture-brief §5.3), bukan pose statis. Viewport verify
1280×720. Nama file: `1-navigation.jpg`, `2-scan.jpg`, `3-outpost.jpg`,
`4-warp-gate.jpg`. **Shot 1 = cover** (tampil besar di contact sheet juri).

### Shot 1 — Navigasi Aktif (Hero Shot / cover)
- **Kapal & objek:** kapal di `(2460, 2120)` menghadap tenggara (+35°), lidah api
  thruster menyala + jejak partikel, menuju Aurelia Ring `(2880, 2480)`.
  Di kanan-bawah viewport: planet cincin emas Aurelia Ring (~550 px di depan kapal),
  4 asteroid es, nebula biru-ungu di latar.
- **Nilai HUD persis:** `FUEL 82%` · `HULL 100` · `ORE 40` · `DATA 45` · `ATLAS 1/8` ·
  Waypoint: `TARGET: AURELIA RING • 552m`.
- **Discovery Log (1 entri):** `[SABLE STATION] Solar arrays frozen mid-rotation; emergency log ends mid-transmission.`

### Shot 2 — Momen Orbital Scan + Popup +65 DATA / +30 ORE
- **Kapal & objek:** kapal mengorbit Aurelia Ring di `(2765, 2430)` (jarak 125 px,
  di dalam cincin scan cyan 150 px yang bersinar). Beam scanner dari moncong kapal
  ke inti planet + floating text `+65 DATA  +30 ORE` di atas planet + popup banner
  di atas-tengah layar.
- **Nilai HUD persis:** `FUEL 62%` · `HULL 94` · `ORE 70` · `DATA 110` · `ATLAS 2/8` ·
  Waypoint: `TARGET: OCHRE FORGE • 1,660m` · Popup: `SITE MAPPED — AURELIA RING | +65 DATA  +30 ORE`.
- **Discovery Log (2 entri, terbaru di atas + highlight emas):**
  1. `[AURELIA RING] Silicate rings glitter with cryo-methane; resonance pings echo deep inside.`
  2. `[SABLE STATION] Solar arrays frozen mid-rotation; emergency log ends mid-transmission.`

### Shot 3 — Docking Outpost + Progres 6/8
- **Kapal & objek:** kapal docked di pad pusat Helios Anchor `(2000, 2000)`,
  kamera digeser sehingga stasiun oktagonal hijau-emerald & kapal jelas di
  tengah-kiri layar (`x ≈ 420 px` viewport). Side Drawer terbuka di kanan
  (`x: 836..1264, y: 78..502`) menampilkan tombol REFUEL, REPAIR, dan daftar
  4 upgrade: `Ion Thrusters [OWNED]`, `Cryo-Fuel Cell [OWNED]`,
  `Deep-Field Scanner [30 ORE / 75 DATA]`, `Titanium Hull [55 ORE / 50 DATA]`.
- **Nilai HUD persis:** `FUEL 40%` · `HULL 76` · `ORE 140` · `DATA 285` · `ATLAS 6/8` ·
  Waypoint: `DOCKED — HELIOS ANCHOR`.
- **Discovery Log (3 entri terbaru):**
  1. `[PYRE CALDERA] Magma oceans fracture a thin iron crust; magnetosphere spikes violently.`
  2. `[KESTREL SPIRE] Broken dish still loops a century-old distress beacon toward the core.`
  3. `[VESPERA VAULT] Obsidian monoliths hum at 432 Hz, carving star charts into solid vacuum.`

### Shot 4 — Warp Gate Sektor Jauh (FUEL 28%, ATLAS 7/8)
- **Kapal & objek:** kapal di `(3240, 680)` meluncur ke kanan-atas, thruster menyala.
  Di depan: **Aether Gate** `(3420, 580)` berdenyut violet redup + badge world-space
  `AETHER GATE • LOCKED (7/8)`. Di kanan-atas `(3640, 380)`: **Cygnus Rift**
  (halo pink + cincin singularitas hitam + awan radiasi ungu) — gate DAN situs
  terakhir dalam satu frame. Minimap kanan-bawah: 7 titik cyan MAPPED + 1 titik
  kuning berkedip terakhir di pojok kanan atas.
- **Nilai HUD persis:** `FUEL 28%` (warna peringatan amber `#F59E0B`) · `HULL 118` ·
  `ORE 81` · `DATA 250` · `ATLAS 7/8` · Waypoint: `TARGET: CYGNUS RIFT • 500m`.
- **Discovery Log (3 entri terbaru):**
  1. `[NADIR DRIFT] A hyper-dense quartz tail vents ionized xenon across three sectors.`
  2. `[PYRE CALDERA] Magma oceans fracture a thin iron crust; magnetosphere spikes violently.`
  3. `[KESTREL SPIRE] Broken dish still loops a century-old distress beacon toward the core.`

---

## 13. Yang Dinilai Judge AI & Jebakan yang Harus Dihindari

### 13.1 Yang paling dinilai (berdasarkan brief bounty)
1. **Keterbacaan sekilas di thumbnail (pairwise):** siluet kapal, planet besar
   warna kontras, beam scan/thruster, angka HUD 20px+ Bold — genre "space
   exploration" harus terbaca dalam 0,5 detik.
2. **Mekanik ↔ visual terhubung:** screenshot membuktikan sistem hidup — kapal di
   peta (bukan menu), planet/situs terjangkau, angka resource **non-nol**
   (FUEL, HULL, ORE, DATA, ATLAS x/8), Discovery Log berisi narasi konkret,
   minimap mencerminkan progres sebenarnya.
3. **Atmosfer & kedalaman ruang:** paralaks 3 layer, nebula, cincin planet,
   partikel thruster, efek radiasi/scan — bukan kanvas hitam polos + lingkaran solid.

### 13.2 Jebakan fatal
- Modal full-screen menutupi dunia game (menu upgrade/pause di tengah layar
  sehingga kapal & planet hilang di Shot 3) — pakai Side Drawer kanan (§11.8).
- HUD kosong / angka nol — jangan ambil hero shot saat ATLAS 0/8, DATA 0, atau
  Discovery Log kosong. Hero shot minimal 1/8.
- Teks < 12px — angka resource tipis/transparan jadi piksel buram di thumbnail 320×180.
- Screenshot statis tanpa aksi — kapal diam tanpa flare thruster/partikel/cincin
  scan/waypoint terlihat seperti mockup mati.
- Tabrakan elemen UI — popup reward menimpa kapal, atau teks log keluar dari kotaknya.
- Minimap tidak sinkron dengan ATLAS x/8 (jumlah titik cyan ≠ angka ATLAS).
- Screenshot hasil edit/komposit/pinjam gambar — dilarang; semua shot harus render
  asli kode game di browser.

### 13.3 Checklist 10 poin "Screenshot Harus Lolos"
- [ ] 1. Angka HUD ≥ 20px Bold: FUEL, HULL, ORE, DATA, ATLAS x/8 terbaca tanpa zoom di thumbnail 320×180.
- [ ] 2. Kontras panel HUD ≥ 85% opacity (`rgba(11,17,32,0.88)`) + border tipis.
- [ ] 3. Kapal & thruster terlihat jelas (siluet `#F8FAFC` + `#38BDF8`, flare menyala di Shot 1 & 4).
- [ ] 4. Situs target ada di dalam frame (radius visual 55–95 px) di ke-4 shot.
- [ ] 5. Discovery Log berisi teks Inggris nyata, 1–3 baris, tanpa overflow/placeholder.
- [ ] 6. Minimap sinkron: titik cyan MAPPED + titik kuning UNMAPPED = angka ATLAS x/8.
- [ ] 7. Popup reward tidak menutupi kapal (Shot 2: banner atas-tengah, kapal + Aurelia Ring bersih di tengah layar).
- [ ] 8. Outpost UI tidak memblokir aksi (Shot 3: kapal + Helios Anchor utuh di kiri-tengah, panel upgrade di kanan).
- [ ] 9. Sinyal visual keadaan kritis (Shot 4: FUEL 28% warna amber `#F59E0B`).
- [ ] 10. Kedalaman visual konsisten: starfield 3-layer, nebula, sabuk asteroid, cincin scan/radiasi — tanpa elemen UI debug/FPS liar.

---

## 14. Catatan Implementasi untuk Builder (ringkas — detail di architecture-brief.md)

- **Modul `game/src/`:** `config.js` (semua angka §10 + palet §11.9 + data situs §3),
  `world.js` (peta 4000×4000, posisi situs/asteroid/radiasi, query spasial),
  `physics.js` (gerak kapal, tabrakan, scan, progres), `ai.js` (autopilot — dipakai
  verify DAN staging screenshot), `input.js` (KEYMAP + antrean aksi, §4),
  `render.js` (dunia + HUD §11 + layar-layar), `sound.js` (WebAudio prosedural,
  thruster/scan/pickup/alarm — tanpa file audio), `shots.js` (staging `?shot=`),
  `main.js` (boot + loop fixed-step 1/60 + state machine + hook `window.__helios`).
- **Hook wajib:** `window.__helios = { game, setAutopilot, snapshot() }` dan
  `window.__shotReady = true` setelah staging + 2× rAF (untuk verify Playwright).
- **Staging screenshot:** `?shot=navigation|scan|outpost|warpgate&seed=7` — mainkan
  game sungguhan maju sampai state §12 tercapai (autopilot + state injection
  seperlunya), lalu `__shotReady`.
- **Layar title:** judul `HELIOS DRIFT`, subjudul `FRONTIER ATLAS`, tombol
  `[LAUNCH EXPEDITION]`, kontrol singkat, best time (jika ada). Title TIDAK
  dipakai sebagai screenshot (semua shot dari gameplay).
- **Suara:** thruster (oscillator, frekuensi ∝ kecepatan), scan (ping naik),
  site mapped (3 nada naik), tabrakan (noise burst), alarm fuel rendah
  (beep saat FUEL < 15%). Semua via WebAudio, `ensure()` dari gesture pertama,
  no-op + try/catch bila AudioContext tidak ada. `M` = mute.
- **Aksesibilitas:** `<p id="status" role="status" aria-live="polite">` +
  `announce()` tiap ganti layar / situs terpetakan / menang / kalah.
- **Tidak ada:** asset eksternal, request network, cookie, service worker,
  `eval`/`new Function`, font eksternal (font sistem saja).

---

## 15. Ambigu / Keputusan yang Masih Terbuka untuk Builder

1. **Nilai HUD Shot 2–4 vs simulasi §10:** angka di §12 sudah disamakan dengan
   simulasi (lihat §9 koreksi). Saat staging, autopilot mungkin menghasilkan
   nilai FUEL/HULL yang meleset ±5 poin dari angka §12 — **boleh toleransi ±5**,
   asalkan ATLAS x/8, ORE, DATA, dan teks log persis. Jangan kejar angka FUEL
   sampai desimal.
2. **Urutan scan Leg 1 vs Shot 1:** Shot 1 mengambil state "baru selesai scan
   Sable Station" (ATLAS 1/8) — staging boleh memainkan rute Leg 1 sampai titik
   itu, atau inject state setara. Yang penting frame & nilai HUD sesuai §12.
3. **Mouse-aim vs keyboard:** dua mode steering hidup berdampingan (§4). Jika
   implementasi aim-mouse terasa bertabrakan dengan klik-kiri-scan, builder boleh
   mematikan aim-mouse saat tombol kiri ditahan (scan) — putuskan saat playtest,
   catat di README.
4. **Seed deterministik:** asteroid drift & dekorasi bintang memakai `mulberry32(seed)`,
   `?seed=N`, default acak. Staging screenshot pakai `seed=7` (konsisten dengan
   architecture-brief). Posisi 8 situs, outpost, dan gate **tetap** (bukan acak).
