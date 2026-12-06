# Architecture Brief — HELIOS DRIFT: Frontier Atlas
## make.fun space-exploration bounty · deadline Senin 7 Des 2026 19:00 WIB

> **Sumber brief ini:** proyek Sunset Loop (bounty balap `best-racing-game-20261202-2000`,
> `~/workspace/makefun-racing-game/`) yang **terbukti jalan**: Playwright 15/15 PASS,
> 0 console error, 0 page error, 0 external request; `main.ts` OK (dossier 346.410 B);
> `check` bundle2 14 passed / 0 failed. Brief ini **hanya arsitektur dan pola** —
> builder menulis semua kode baru dari nol.
>
> ⚠️ **PERINGATAN KIT:** semua nilai bounty di bawah (slug, tanggal buka/tutup, caps,
> perintah CLI) adalah nilai **bounty balap**. Kit bounty space BELUM ada di workspace
> saat brief ini ditulis. Builder WAJIB download kit space dari halaman bounty-nya,
> baca `kit/competition.yaml` (khususnya `opens_at` / `deadline`) dan `kit/RULES.txt`
> yang baru, dan ganti semua nilai balap dengan nilai space. Jangan asumsi caps sama.

---

## 1. Struktur file repo make.fun yang benar

### 1.1 Layout repo (root)

```
<repo>/
├── main.ts                 # entrypoint Node 22, stdlib only — WAJIB di root
├── serve.ts                # server statis lokal (dev convenience, bukan bagian game)
├── LICENSE                 # OSI-approved (Sunset Loop: MIT)
├── README.md               # wajib bawa 3 badge live make.fun (lihat 1.5)
├── shots.json              # daftar screenshot + query staging (lihat §5)
├── vendor/
│   └── makefun-game.ts     # copy kit, TIDAK BOLEH DIUBAH, byte-for-byte
├── game/                   # game playable, file statis offline
│   ├── index.html          # ≤ 1 MiB, di root game/
│   └── src/
│       ├── config.js  main.js  input.js  render.js  shots.js
│       └── <modul game: world/physics/ai/sound/...>
└── screenshots/            # 3–4 JPG/PNG hasil render game sendiri
    ├── 1-start.jpg  2-play.jpg  3-....jpg  4-....jpg
```

Ketentuan gate (dari `kit/RULES.txt` bounty balap — **verifikasi ulang di kit space**):

| Aturan | Nilai (bounty balap) |
|---|---|
| `game/` | file+direktori biasa saja, **tanpa symlink**, ≤ **993** entri, ≤ **48 MiB** total, tiap path ≤ 1.000 byte UTF-8 |
| `game/index.html` | file biasa, ≤ **1 MiB** |
| `screenshots/` | **3–4** gambar, tiap ≤ **256 KiB**, PNG/JPEG utuh, sisi panjang ≤ 1280 px, sisi pendek ≥ 480 px, nama `[A-Za-z0-9_][A-Za-z0-9._-]{0,127}` |
| `/output` total | ≤ 1.000 entri, ≤ 64 MiB (game + screenshots + dossier.json berbagi jatah) |
| `dossier.json` | **byte-identical** dengan output `buildDossier`, ≤ **1,5 MiB** |
| Teks dossier | cap **163.840 byte** (160 KiB): sumber yang muat ditulis utuh sesuai urutan load, selebihnya dipotong per baris + baris penutup "berapa file/byte yang terlewat" |
| Referensi | **SEMUA** harus `data:` URI atau file di dalam `game/` — **nol request network**. `<script src>`, `<link href>`, import-map, `src` media, static import/export, dynamic `import('literal')` semua diperiksa. Path `/absolut` dibaca dari root `game/`; bare specifier (`"phaser"`) hanya lewat import map; **maksimal satu** `<script type="importmap">`, harus valid JSON. |
| Klasifikasi file | `.html/.js/.mjs/.css/.glsl/.vert/.frag/.wgsl/.json` di luar `vendor/` dan bukan `*.min.*` = **source** (ditampilkan di dossier + dihitung transcript gate). File di bawah direktori `vendor/` atau bernama `*.min.js/*.min.mjs/*.min.css` = **vendored** (hanya dicantumkan path+byte, tidak ditampilkan). Sisanya = **asset** (dihitung per ekstensi). |
| Hosting top-10 | CSP blokir `eval`/`new Function`, script hanya dari situs sendiri/inline/`blob:`, **tanpa service worker, tanpa cookie**. Game yang bergantung pada keduanya tetap dinilai tapi tidak jalan di hosting. |

### 1.2 `main.ts` — pola yang dipakai Sunset Loop (tulis ulang dengan kata-katamu sendiri)

- **Stdlib Node saja** (`node:fs`, `node:path`, `node:url`), tanpa install/build. Jalan langsung: `node main.ts` (Node ≥ 22.18; di VM ini Node v24.22.1 — tetap kompatibel).
- Alur: tentukan `out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output'` → `mkdirSync(out, {recursive:true})` → `cpSync(game → out/game, {recursive:true})` → copy `screenshots/` → panggil `buildDossier(out, caps)` dari `./vendor/makefun-game.ts` → `writeFileSync(out/dossier.json, ...)`.
- **Caps yang dipakai Sunset Loop** (samakan bentuknya, cek angka di gate kit space):
  ```ts
  const caps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
  ```
- Tangkap `DossierError` → cetak laporan penolakan yang manusiawi (satu baris per alasan: game/ hilang, index.html hilang/>1 MiB, screenshot kosong/>4/>256 KiB/bukan PNG-JPEG, symlink, dsb.) dan `process.exitCode = 1`. Error lain dilempar ulang. Pola ini penting: tanpa itu, `main.ts` gagal diam-diam di grader.
- `main.ts` **harus punya ≥ 1 baris authored** di transcript gate (thinking_reproduces) — tulis sendiri, jangan paste dari starter/repo balap.

### 1.3 `serve.ts` — server statis lokal

- Node stdlib (`node:http`, `node:fs`, `node:path`) saja. Default port **8080**, bisa `--port N`.
- Aturan: decode URI → `index.html` untuk path `/` → `resolve(join(root, normalize(path)))` → **tolak path yang keluar dari `game/`** (403) → 404 kalau bukan file → kirim dengan MIME benar (`.html`, `.js` → `text/javascript`, `.css`, `.json`, `.png/.jpg`, `.wav/.mp3/.ogg`, `.woff2`) + header `cache-control: no-store`, bind `127.0.0.1`.
- Ini dev convenience, bukan server produksi. Serve lokal:
  ```
  node serve.ts            # lalu buka http://localhost:8080
  ```

### 1.4 `vendor/makefun-game.ts` — JANGAN DIUBAH

- Satu file, Node stdlib only, TypeScript "erasable" (jalan apa adanya di `node main.ts`, tanpa flag/build/install).
- Isi: `buildDossier(dir, caps)` → dossier `makefun/dossier/v1` (canonical JSON, key terurut, tanpa spasi); plus `readGameTree`, `classifyGamePath`, `htmlFacts`, `importMapOf`, `sourceImports`, `importOrder`, `canonicalJson`, `DossierError`, konstanta `DOSSIER_MAX_BYTES` (4 MiB), `DOSSIER_MAX_IMAGES` (8), `INDEX_HTML_MAX_BYTES` (1 MiB), `GAME_PATH_MAX_BYTES` (1000).
- Urutan sumber di dossier: `index.html` dulu → skrip sesuai urutan load halaman (classic `<script src>` di tempatnya; module diikuti depth-first walk static import-nya) → sisa source file by path.
- **Copy dari kit space yang baru** ke `vendor/makefun-game.ts`. Copy di tempat lain dihitung sebagai baris yang builder tulis (merugikan transcript gate).

### 1.5 Cara serve lokal, bundle, check, submit (perintah pasti)

> Semua perintah di bawah memakai **slug balap sebagai template**. Ganti
> `best-racing-game-20261202-2000` dengan slug bounty space, dan `<kit>` dengan
> folder kit space yang sudah di-unpack. Path keypair contoh dari pengalaman balap:
> `~/.makefun/keypairs/https_make.fun.json`.

```bash
# 0. Prasyarat: Node ≥ 22.18
node --version

# 1. Serve lokal + main manual
node serve.ts                                   # http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # tulis out/dossier.json

# 2. Check pra-submit (di repo, kit di-unpack; transcripts sudah di-bundle, langkah 3)
node <kit>/cli/makefun.mjs check --kit <kit> --repo <repo-space> --transcripts transcripts.tar.gz

# 3. Bundle transkrip sesi builder (wajib: --system-prompt + --effort + --muse-usage untuk sesi Muse)
node <kit>/cli/makefun.mjs bundle --repo <repo-space> \
  --system-prompt ~/workspace/system/system_prompt.md \
  --effort default --mcp none --provider meta \
  --muse-usage muse-usage.jsonl \
  --out transcripts.tar.gz --redact "<nama lengkap Fariz>"
# Tips dari balap: pakai --no-discover bila bundle menarik sesi tak terkait;
# --dry-run dulu untuk melihat sesi apa yang ditemukan.

# 4. Submit (repo GitHub) — keypair EKSPLISIT, tanpa itu 422 entry_signature
node <kit>/cli/makefun.mjs submit --competition <slug-space> \
  --repo-url https://github.com/2ez4riz/<repo-space> --commit <sha> \
  --title "HELIOS DRIFT: Frontier Atlas" \
  --bundle transcripts.tar.gz --keypair ~/.makefun/keypairs/https_make.fun.json

#    Tanpa GitHub: --source <repo> --commit <sha> (wajib init dulu, lihat RULES.txt langkah 5)
#    Ikuti status:
node <kit>/cli/makefun.mjs status --submission <id>
node <kit>/cli/makefun.mjs status
```

**Repo GitHub (tugas Fariz, bukan builder):** repo publik baru dibuat **dari HP Fariz**
(konektor GitHub tidak bisa membuat repo), **setelah bounty dibuka**, berisi commit entry,
file `.makefun/owner.json` = `{"wallet": "<base58 address>"}` bila owner GitHub ≠ login
GitHub yang ter-link, `LICENSE` OSI, dan README dengan **3 badge live make.fun**:
`https://make.fun/badge/<slug>.svg` + `.../<slug>/<owner>/<repo>/rank.svg` +
`.../<slug>/<owner>/<repo>/reward.svg`, tanpa placeholder `{owner}`. About repo: website
ke halaman bounty + topik `makefun`.

**Batas submit:** maks 10/hari, 20 total; submit terakhir sebelum deadline = final
(kecuali `makefun.mjs final <slug> <submission_id>` untuk memilih entry sebelumnya).

**Transcript gate (ringkas — baca penuh di RULES.txt):** sesi harus dimulai **di dalam
jendela bounty** (setelah `opens_at`); ≥ 30% baris counted adalah authored
(baris yang pertama muncul lewat write/edit agen sendiri — starter/kit dikecualikan
dari hitungan, tapi kode yang di-copy dari hasil tool/message/file lain **mengurangi**
share); ≥ 5 assistant turn berteks; ≥ 2 revisi file; entrypoint `main.ts` ≥ 1 baris
authored; usage rows wajib untuk sesi Muse (`--muse-usage`); run record wajib
(`transcripts_run_record`: prompt pembuka Fariz kata-per-kata, harness/provider/model/
effort, MCP servers, system prompt + instruction files). **Sesi builder HARUS dimulai
setelah bounty space dibuka** — sesi yang dimulai sebelum `opens_at` tidak bisa di-enter.

---

## 2. Pola arsitektur game Canvas 2D (Sunset Loop)

### 2.1 Game loop — fixed timestep + accumulator (pola starter & Sunset Loop, sama)

```js
const STEP = 1 / 60;          // config.js — simulasi 60 update/detik, apapun refresh rate layar
const MAX_FRAME = 0.25;       // frame lebih lama dari ini di-drop, bukan di-replay

function frame(now) {
  requestAnimationFrame(frame);
  accumulator += Math.min((now - last) / 1000, MAX_FRAME);
  last = now;
  handleClicks();             // klik tombol (title / results)
  handleActions();            // aksi one-shot dari input (pause/restart/mute/confirm)
  if (screen === COUNTDOWN || screen === RACE) {
    while (accumulator >= STEP && (screen === COUNTDOWN || screen === RACE)) {
      game.step(STEP, autopilot ? driveAutopilot(...) : input.drive());
      accumulator -= STEP;
    }
  } else accumulator = 0;     // title/pause/results: simulasi berhenti
  renderer.draw(game);
}
```

Kunci: **simulasi ≠ render**. `game.step(dt, input)` murni logika (tanpa DOM/canvas);
`renderer.draw(game)` murni gambar dari state. Ini yang membuat `shots.js` bisa
memajukan game ribuan step tanpa render, dan membuat verify bisa membaca state
lewat `window.__race.snapshot()`.

### 2.2 Modul — satu file, satu pekerjaan (Sunset Loop, 9 file src, ±1.600 baris)

| File (baris) | Tugas | Catatan pola |
|---|---|---|
| `index.html` (19) | `<canvas id="game" width="1280" height="720">` + `<p id="status" role="status" aria-live="polite">` (screen-reader, disembunyikan CSS) + `<script type="module" src="./src/main.js">` | CSS inline minimal; canvas fullscreen fixed; **tidak ada** asset eksternal |
| `config.js` (79) | **Semua** angka tuning, warna (`PALETTE`), bentuk dunia, statistik kendaraan/objek, konstanta (`STEP`, `WORLD`, `BEST_KEY` localStorage) | Satu tempat untuk tuning → judge & builder gampang membaca; tidak ada angka ajaib tersebar |
| `main.js` (378) | Boot + loop + state machine layar + `createGame(seed)` + `window.__race` hook | Satu-satunya file yang tahu semua modul; lihat 2.3 |
| `track.js` / `world.js` (247) | Dunia: geometri + query spasial | Sunset Loop: closed Catmull-Rom spline → 720 sample berjarak sama (`{x,y,angle,s,curve}`), `nearestSample`, `sampleAhead`, `curvatureAhead`, `sampleNear`. **Untuk Helios: ganti isi dengan peta bintang/sektor — pola "bangun sekali, query berkali-kali" tetap.** |
| `physics.js` (176) | Satu entitas, satu job: gerak + tabrakan + progres | `createCar(def,x,y,angle)` → objek state polos; `stepCar(car, drive, dt, track)` kembalikan `events` (`{skid, smoke}`); `updateProgress(car, track, raceTime, LAPS)` hitung lap/finish. **Tidak ada** render/input di sini |
| `ai.js` (66) | Pengemudi lawan + autopilot | `driveAI(car, track, opponent, dt, time)` → `{throttle, steer, handbrake}`; `driveAutopilot = driveAI(car, track, null, ...)` — **satu fungsi dipakai AI, autopilot verify, DAN staging screenshot** |
| `input.js` (76) | Keyboard + mouse → `{throttle, steer, handbrake}` + aksi | Lihat 2.5 |
| `render.js` (467) | Semua yang terlihat: dunia, HUD, minimap, layar-layar | Lihat 2.4 |
| `sound.js` (117) | WebAudio, dijaga keras | Lihat 2.6 |
| `shots.js` (100) | Staging screenshot deterministik | Lihat §3.3 / §5 |

Starter kit punya struktur sama tapi lebih kecil (7 file: `config/input/main/random/render/shots/world`).
**Pola ini yang dinilai kriteria 5 juri** ("source split into clear named files") —
nama file & fungsi adalah sebagian besar yang terlihat juri di outline dossier
(1.536 token, mayoritas untuk contact sheet screenshot). Beri nama sesuai pekerjaan,
bukan `utils.js`/`helpers.js`.

### 2.3 Organisasi state game

- **Satu objek `game`** dibuat `createGame(seed)`: `{ track, tufts, cars, camera,
  skids, smoke, screen, countdown, raceTime, position, bestLap, bestLapStored,
  selectedCar, standings, titleButtons, resultsButton, time }` + method
  `resetRace(carKey)`, `startCountdown()`, `computePosition()`,
  `computeStandings()`, `step(dt, input)`.
- **State machine layar** (string di `render.js`, diekspor sebagai konstanta):
  `title → countdown → race ⇄ paused → results`. Transisi hanya di `main.js`
  (`startCountdown`, `step` saat finish, `handleActions`, `visibilitychange`).
  Starter: `title → play ⇄ paused → over` (4 layar). **Helios: adaptasi nama
  layar ke tema space (mis. `title → launch → explore ⇄ paused → debrief`),
  tapi pertahankan pola satu string `screen` + transisi terpusat.**
- **RNG deterministik:** `mulberry32(seed)` di `main.js`; `?seed=N` dari URL,
  default `Math.random()`. Semua dekorasi acak (rumput Sunset Loop) + asap
  memakai RNG ini → frame yang sama untuk seed yang sama.
- **Best record di `localStorage`** dengan key di config (`BEST_KEY`), dibungkus
  try/catch (storage bisa mati; game tetap jalan). **Jangan** pakai cookie /
  service worker (dilarang hosting top-10).
- **Efek sebagai pool berumur:** `skids` (max 500, `life -= dt*0.12`),
  `smoke` (max 160, `life -= dt*0.9`, membesar `r += dt*14`) — cap jumlah agar
  tidak tumbuh tanpa batas; filter tiap step.
- **Kamera:** posisi + lookahead kecepatan (`player + v*0.22`), lerp
  `cam += (target-cam) * min(1, dt*4)`. Renderer terjemah dunia lewat kamera
  (lihat 2.4). **Untuk Helios (peta besar): pola kamera-follow + zoom ini
  langsung dipakai ulang.**
- **Aksesibilitas:** `<p id="status">` + fungsi `announce(msg)` — setiap ganti
  layar / lap / finish menulis teks status. Murah, dan menunjukkan kelengkapan.

### 2.4 Render — dunia, HUD, minimap

`createRenderer(canvas)` → `{ draw(state) }`; satu `drawFrame(ctx, state)`:

1. `clearRect` 1280×720.
2. **Dunia (dalam transform kamera):** `translate(640,360) → scale(zoom) →
   translate(-cam.x,-cam.y)`; gambar background → track/dunia → skid → smoke →
   kendaraan. Dekorasi hanya digambar bila di dalam viewport kamera
   (cek bounding box sebelum `ellipse` — hemat draw call).
3. **HUD (dalam koordinat layar, tanpa transform):** hanya bila `screen !== title`.
4. **Layar overlay:** countdown / title / paused / results digambar terakhir.

**HUD Sunset Loop — pola "panel di sudut, jangan tutupi jalur":**

- Kiri atas: LAP `2/3`, POSITION `1st` (warna aksen bila 1st), TIME `m:ss.cc`,
  BEST LAP di bawahnya. Font: label `600 11px`, angka `bold 26px`, sistem font
  (`system-ui, -apple-system, "Segoe UI", sans-serif` — tanpa font eksternal).
- Kanan atas: SPEED angka besar `bold 40px` + `km/h` + **speed bar**
  (lebar ∝ speed, warna berubah saat drift) + flag `DRIFT!` / `OFF TRACK`
  di bawah panel.
- Kiri bawah: pengingat kontrol satu baris kecil.
- Semua panel: `roundRect` + `rgba(16,20,28,0.82)` + garis tepi
  `rgba(255,255,255,0.14)`.

**Minimap (`drawMinimap`, kanan bawah, panel 216×148):**

- Skala = `min((mw-24)/WORLD.width, (mh-24)/WORLD.height)` — seluruh dunia
  muat, di tengah panel.
- Gambar ulang **bentuk dunia** dari data yang sama dengan gameplay
  (Sunset Loop: polyline `track.samples` tertutup, `lineWidth` ∝ lebar jalan).
- Tandai titik start/finish (dot aksen di sample 0).
- Titik kendaraan: rival kecil (r=4, warna masing-masing), pemain besar (r=6 +
  outline putih). **Untuk Helios: minimap = peta sektor/bintang yang sama —
  gambar ulang dari data `world` (posisi bintang/planet/rute), bukan gambar
  terpisah; pemain = dot putih ber-outline, target/POI = dot warna.**
- Label kecil nama dunia di dalam panel (`SUNSET LOOP` → `FRONTIER ATLAS`).

**Layar-layar:** title (judul besar + kartu pilih kendaraan + tombol Start;
  tombol direkam ke `state.titleButtons` sebagai `{x,y,w,h,kind,key}` agar
  `handleClicks` bisa hit-test), countdown (3 lampu + angka `120px` / `GO!`),
  paused (overlay gelap + teks), results (`YOU WIN!` + standings lengkap
  + tombol `RACE AGAIN` di `state.resultsButton`).

**Kendaraan/objek:** digambar prosedural di canvas (bayangan ellipse,
  bodi `roundRect`/path, kaca, spoiler, nomor) — **tanpa aset gambar**.
  Siluet berbeda per kendaraan (kriteria 4 juri). Untuk Helios: kapal
  digambar prosedural dengan siluet berbeda per kelas kapal.

### 2.5 Input keyboard

`createInput(canvas)` — pola **state tombol + antrean aksi**:

- `keys: Set` untuk tombol tahan; `queue: []` untuk aksi sekali-tekan;
  `clicks: []` untuk klik mouse (dalam piksel canvas, dikonversi dari
  `getBoundingClientRect`).
- `KEYMAP` (pakai `event.code`, bukan `key`): `ArrowUp/KeyW → up`,
  `ArrowDown/KeyS → down`, `ArrowLeft/KeyA → left`, `ArrowRight/KeyD → right`,
  `Space → handbrake`. `event.repeat` diabaikan. `preventDefault()` untuk
  Arrow + Space (agar halaman tidak scroll).
- Aksi sekali-tekan (masuk antrean, dikonsumsi `takeActions()` per frame,
  dikembalikan sebagai **bit flag**): `Enter/Space → ACTION_CONFIRM (1)`,
  `KeyP → ACTION_PAUSE (2)`, `KeyR → ACTION_RESTART (4)`, `KeyM → ACTION_MUTE (8)`.
  **Catatan:** Space dobel peran (confirm di title + handbrake saat balap) —
  main.js membedakan berdasarkan `screen`.
- API: `drive()` → `{throttle: -1..1, steer: -1..1, handbrake: bool}`;
  `takeActions()`; `takeClicks()`; `anyDriveKey()` (untuk unlock audio).
- Mouse **hanya klik tombol** (kartu kendaraan, Start, Race Again) — tidak
  pernah mengemudi, supaya klik tak sengaja tidak membelokkan kendaraan.
- `visibilitychange`: tab disembunyikan saat balap → auto-pause.
- **Untuk Helios:** pertahankan pola ini; petakan ulang aksi ke tema
  (mis. `Space` = boost/rem, `Shift` = ... — putuskan di desain, tapi
  struktur `KEYMAP + Set + queue bit-flag + drive()` tetap).

### 2.6 Sound — WebAudio yang dijaga keras

- `createSound()` tanpa `AudioContext` di awal; `ensure()` dipanggil dari
  gesture pertama (`unlock()` saat klik/Enter/tombol drive). Semua fungsi
  no-op bila tidak ada `AudioContext` (headless/muted tab) dan **tidak pernah
  throw** (try/catch di sekelilingnya). Sound tidak boleh merusak game.
- Mesin: 2 oscillator (sawtooth 60 Hz + square 30 Hz via gain 0.4) →
  lowpass 900 Hz → gain; frekuensi ∝ kecepatan (`55 + norm*165`, +25 saat
  drift), gain `0.028 + norm*0.03`. Countdown: beep sine 440 Hz (3/2/1),
  880 Hz (GO). Finish: 3 nada naik (523/659/784 Hz, `setTimeout` 150/300 ms).
- `M` = mute toggle. **Untuk Helios:** pola yang sama (oscillator prosedural,
  tanpa file audio) — bunyi thruster/radar/pickup sebagai beep/osc, bukan MP3.

---

## 3. Cara kerja verify.mjs + debug-autopilot.mjs

Lokasi: `~/workspace/makefun-racing-game/verify.mjs` (harness utama),
`debug-autopilot.mjs` (alat debug). **Keduanya di luar `repo/`** — tidak ikut
di-submit; mereka alat kerja builder.

### 3.1 Prasyarat lingkungan (terverifikasi di VM ini)

- Node v24.22.1.
- Playwright: `playwright-core` di
  `~/workspace/makefun-arcade-game/test-tools/node_modules/playwright-core/index.mjs`
  (di-import dengan **path absolut** — jangan `npm i playwright` baru).
- Chromium headless shell:
  `/home/hatch/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`,
  launch dengan `args: ['--no-sandbox']`.
- Server: harness **membuat server HTTP sendiri** (Node `node:http`, port acak
  `listen(0, '127.0.0.1')`, MIME `.html/.js/.json`) yang melayani `repo/game/`
  — bukan `serve.ts`. Ini membuat verify independen dari serve.ts.

### 3.2 verify.mjs — alur & yang dicek

1. **Server + browser:** server di port acak → `chromium.launch({executablePath,
   args:['--no-sandbox']})` → `browser.newPage({viewport:{width:1280,height:720}})`.
2. **Listener per halaman** (label `gameplay` / `shot:<nama>`):
   - `console` type `error` → `results.consoleErrors`
   - `pageerror` → `results.pageErrors`
   - `request` yang URL-nya **tidak** diawali `http://127.0.0.1` → `results.externalRequests`
3. **Tes gameplay** (via `window.__race.snapshot()` — hook yang diekspos main.js,
   lihat 3.4):
   - Title tampil (`screen === 'title'`)
   - Klik START RACE di koordinat canvas (640, 441) → `screen === 'countdown'`
   - Tunggu GO (poll tiap 200 ms, maks 40×) → `screen === 'race'`
   - Tahan `ArrowUp` 2,5 dtk → **mobil bergerak** (`playerProgress` naik > 50)
     dan **speed naik** (> 100 px/s, tercatat 406 px/s ≈ 146 km/h)
   - **AI bergerak** (`aiProgress` tiap rival > −300)
   - `KeyP` → `paused`; `KeyP` lagi → `race`
   - `setAutopilot(true)` → autopilot satu lap penuh (timeout 150 dtk, poll 500 ms):
     **lap terhitung** (`lap >= 2`), AI masih balap (`aiProgress.some(p => p > 0)`),
     catat apakah drift terlihat (`s.drifting`)
   - `KeyR` → kembali ke `countdown`
   - Hasil Sunset Loop: **15/15 PASS**.
4. **Screenshot** (dari `shots.json`, lihat §5): tiap shot → halaman baru →
   `goto(base + query)` → `waitForFunction(() => window.__shotReady === true,
   {timeout: 30000})` → `sleep(300)` → `page.screenshot({path, type:'jpeg',
   quality: 85})` → cek file **≤ 256 KiB** + catat dimensi canvas.
5. **Ringkasan + exit code:** cetak jumlah console/page error, external request,
   `checks: X/Y passed`; `ALL CLEAN` + `process.exit(0)` hanya bila
   **0 error + 0 external request + semua check PASS**, selain itu exit 1.

### 3.3 debug-autopilot.mjs — alat debug autopilot

- Harness mini dengan server + browser yang sama.
- Klik Start (640, 441) → tunggu 3,6 dtk (countdown) → `setAutopilot(true)`.
- Tiap 1 detik (maks 40×) baca state dalam lewat `window.__race.game`:
  `{t, prog, lap, x, y, ang, speed, lat, off, idx, tx, ty, ai[]}` —
  posisi pemain, sudut, lateral offset, sample track terdekat + targetnya,
  progres AI. Berhenti saat `lap >= 2` (`LAP 2 REACHED`).
- Gunanya: **melacak kenapa autopilot nyangkut** (mis. lateral membesar,
  speed 0 di tikungan, sampleIndex tidak maju). Untuk Helios: adaptasi field
  yang dibaca (posisi kapal, sektor, kecepatan, target) — polanya sama:
  satu fungsi `read()` yang mengembalikan JSON satu baris per detik.

### 3.4 Hook yang HARUS disediakan game (`window.__race` di main.js)

```js
window.__race = {
  game,                                   // state live (read-only shapes)
  setAutopilot(value) { autopilot = !!value; },   // saklar autopilot untuk tes
  snapshot() {                            // ringkasan kecil untuk assert
    const p = game.cars[0];
    return { screen, lap, speed, kmh, position, raceTime,
             playerProgress, aiProgress, finished, drifting, offTrack };
  },
};
```

Dan untuk screenshot: `window.__shotReady = true` setelah `stageShot` +
**2× `requestAnimationFrame` paint**. Tanpa hook ini verify tidak bisa
menguji gameplay — **wajib ada di Helios** (nama boleh sama `__race` atau
disesuaikan, mis. `__helios`, asal verify & shots.js konsisten).

---

## 4. Yang AMAN dipakai ulang vs yang TIDAK BOLEH dicopy

### 4.1 AMAN dipakai ulang (pola, bukan teks)

| # | Pola | Keterangan |
|---|---|---|
| 1 | Struktur repo §1.1 (main.ts / serve.ts / vendor / game / screenshots / shots.json / LICENSE / README) | Kerangka wajib make.fun; isi ditulis baru |
| 2 | Pola `main.ts`: copy game+screenshots → `buildDossier` → dossier.json, caps, laporan `DossierError` | Bentuk kode ditulis ulang; angka caps dari gate kit space |
| 3 | Pola `serve.ts`: static server stdlib, tolak path keluar `game/`, MIME map, `--port`, `no-store` | — |
| 4 | Fixed-step loop §2.1 (`STEP=1/60`, accumulator, `MAX_FRAME=0.25`, sim terpisah dari render) | — |
| 5 | Pemisahan modul §2.2 (config / world / physics / ai / input / render / sound / shots / main) | Nama file boleh sama, isi baru |
| 6 | State machine layar + satu objek `game` + `reset/start/step/compute*` §2.3 | Nama layar disesuaikan tema space |
| 7 | RNG deterministik `mulberry32(seed)` + `?seed=N` | — |
| 8 | Input §2.5: `KEYMAP` + `Set` + antrean bit-flag + `drive()` + klik-hanya-tombol | Pemetaan tombol disesuaikan |
| 9 | HUD §2.4: panel sudut, jangan tutupi jalur; angka besar + label kecil; speed bar; flag status | Isi HUD disesuaikan (mis. kecepatan → velocity, lap → sektor/planet) |
| 10 | Minimap §2.4: gambar ulang bentuk dunia dari data gameplay, skala fit-panel, pemain dot besar ber-outline | Wajib untuk peta bintang Helios |
| 11 | Sound §2.6: WebAudio prosedural, `ensure()` dari gesture, no-op + try/catch | — |
| 12 | Harness verify §3: server sendiri + Playwright + listener console/pageerror/request + `snapshot()` + autopilot + `__shotReady` | Adaptasi assertion ke gameplay space |
| 13 | Staging screenshot §5: `?shot=` + simulasi nyata + autopilot + seed tetap | Nama scene disesuaikan |
| 14 | Best-record `localStorage` try/catch; `announce()` status line; auto-pause `visibilitychange` | — |
| 15 | AI §2.2: `driveAI` mengikuti jalur + rem dini dari kurvatur di depan + rubber-band + anti-stuck; `driveAutopilot` = AI yang sama tanpa lawan | Untuk Helios: NPC/patroli/drone memakai pola yang sama |

### 4.2 TIDAK BOLEH dicopy (aturan make.fun + orisinalitas)

- **File-for-file dari repo Sunset Loop atau dari starter kit.** Transcript gate
  (`thinking_reproduces` ≥ 30% authored; `thinking_own_work`) menolak entry yang
  baris-barisnya berasal dari copy/download — termasuk dari entry lain
  (Tier 1: ≥ 20 baris / ≥ 10% counted, atau ≥ 50% satu file ≥ 20 baris, atau
  binary utuh → gagal). **Jangan `cp` satu file pun** dari
  `~/workspace/makefun-racing-game/` ke repo space. Baca brief ini, tutup
  foldernya, tulis baru.
- **Tema/aset/nama balap:** "Sunset Loop", nama sirkuit, nama mobil
  (Comet/Falcon/Bison), nama rival (Vex/Nova/Pip), angka tuning balap
  (TRACK_POINTS, TRACK_HALF_WIDTH, dsb.), palet rumput/aspal, suara mesin
  balap — semua milik Sunset Loop. Helios butuh nama, bentuk dunia, dan
  tuningnya sendiri.
- **Screenshot Sunset Loop** (byte-identical dengan screenshot entry akun lain
  = copy → diskualifikasi; starter dikecualikan, Sunset Loop tidak).
- **`vendor/makefun-game.ts` dari kit balap** — ambil dari **kit space yang baru**
  (isinya bisa sama, tapi sumbernya harus kit bounty yang sedang diikuti).
- **Jangan kirim starter kit apa adanya** — dossier starter = house game #2,
  entry akan bermain sebagai house game itu.
- **Jangan pakai nama/karakter/level game komersial** apa pun; jangan pakai lagu/
  aset berhak cipta (pelajaran Short 5 Des: klaim Content ID).

---

## 5. Checklist builder

### 5.1 Urutan file yang harus dibuat

1. **Download kit space** dari halaman bounty → unpack → baca
   `competition.yaml` (`opens_at`, `deadline`, slug) + `RULES.txt` lengkap.
   **Mulai sesi build SETELAH `opens_at`.**
2. `game/src/config.js` — konstanta, dunia, palet, tuning Helios.
3. `game/src/world.js` — peta bintang/sektor + query spasial
   (ganti `track.js`: pola "bangun sekali, query berkali-kali" tetap).
4. `game/src/physics.js` — gerak kapal + tabrakan + progres misi
   (pola `createX` → state polos, `stepX` → events, `updateProgress`).
5. `game/src/ai.js` — NPC/drone/patroli + `driveAutopilot` (satu fungsi
   untuk AI, verify, dan staging).
6. `game/src/input.js` — keyboard/mouse (pola §2.5).
7. `game/src/render.js` — dunia + HUD + minimap peta bintang + layar-layar.
8. `game/src/sound.js` — WebAudio prosedural (pola §2.6).
9. `game/src/shots.js` — staging `?shot=` (lihat 5.3).
10. `game/src/main.js` — boot + loop + state machine + `window.__helios`
    (snapshot + setAutopilot + `__shotReady`).
11. `game/index.html` — canvas 1280×720 + status line + module script.
12. `serve.ts`, `main.ts` (tulis baru, pola §1.2–1.3), `LICENSE` (MIT),
    `README.md` (3 badge), `shots.json`.
13. `verify.mjs` + `debug-autopilot.mjs` (di **luar** repo, di folder kerja) —
    adaptasi dari pola §3, assertion disesuaikan gameplay space.

### 5.2 Perintah verifikasi yang harus lolos SEBELUM screenshot

```bash
# A. Serve + main manual (di repo space)
node serve.ts                                        # http://localhost:8080 — main manual di browser
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts  # harus sukses, dossier.json tertulis
#    Ekspektasi: exit 0, out/dossier.json ada, ukuran < 1,5 MiB.

# B. Verifikasi Playwright (harness di luar repo)
node verify.mjs
#    Ekspektasi: "ALL CLEAN", exit 0 —
#      0 console errors, 0 page errors, 0 external requests,
#      semua check gameplay PASS (title → countdown → race, kapal bergerak
#      saat gas, speed naik, NPC bergerak, pause/resume, lap/progres misi
#      terhitung lewat autopilot, restart jalan),
#      tiap screenshot ≤ 256 KiB.

# C. Debug bila autopilot nyangkut
node debug-autopilot.mjs    # baca JSON per detik: posisi/speed/lateral/sektor/target

# D. Check pra-submit (setelah bundle transkrip)
node <kit>/cli/makefun.mjs check --kit <kit> --repo <repo-space> --transcripts transcripts.tar.gz
#    Ekspektasi: semua check lokal PASS; yang "at-submission" (repo publik,
#    owner, dibuat setelah buka, commit ada, bukan duplikat) baru tercek saat submit.
```

**Jangan ambil screenshot sebelum B lolos.** Screenshot dari game yang
error di console = screenshot game rusak di mata juri.

### 5.3 Format shots.json + screenshots yang diharapkan kit

`shots.json` Sunset Loop (contoh bentuk — **nama scene & query disesuaikan Helios**):

```json
[
  {"name": "1-start.jpg",  "query": "?shot=start&seed=7"},
  {"name": "2-play.jpg",   "query": "?shot=play&seed=7"},
  {"name": "3-drift.jpg",  "query": "?shot=drift&seed=7"},
  {"name": "4-finish.jpg", "query": "?shot=finish&seed=7"}
]
```

Aturan staging (`shots.js` + `main.js`):

- `?shot=<nama>&seed=N` → `stageShot(nama, game)` **memainkan game sungguhan
  maju** sejumlah step tetap (bukan pose): `start` = countdown di 2,4 dtk;
  `play` = 26 detik autopilot; `drift` = autopilot sampai hairpin lalu
  handbrake (untuk Helios: adegan aksi khas, mis. boost/near-miss/docking);
  `finish` = autopilot sampai `SCREEN_RESULTS` (limit 400 dtk; bila tak
  sampai, paksa results dari standings saat itu agar shot tetap ada).
- Seed tetap (`seed=7`) → frame deterministik, bisa direproduksi.
- Setelah staging, gambar **2× `requestAnimationFrame`**, lalu
  `window.__shotReady = true`. verify menunggu flag ini (timeout 30 dtk),
  `sleep(300)`, lalu `page.screenshot({type:'jpeg', quality:85})`.
- **4 screenshot, 1280×720** (viewport verify), tiap file **≤ 256 KiB**;
  nama berurutan `1-… 2-… 3-… 4-…` — **pertama menurut nama = cover**,
  tampil besar di contact sheet juri. Cover harus menunjukkan game paling
  lengkap dalam satu tatapan.
- Screenshot adalah **render asli kode game di browser** — dilarang edit,
  komposit, atau pinjam gambar. Untuk bounty space, juri (kriteria 1) butuh
  melihat dari screenshot: dunia space yang dikenali, kapal pemain, indikator
  progres (sektor/misi/jarak), readout kecepatan, dan tujuan/garis finish
  yang bermakna — terjemahkan checklist "track + car + lap + speed + finish
  line" balap ke padanan space sebelum memilih 4 scene.

### 5.4 Gate akhir sebelum submit

- [ ] `node main.ts` (via `MAKEFUN_OUTPUT_DIR=out`) sukses, dossier < 1,5 MiB
- [ ] `node verify.mjs` → ALL CLEAN, exit 0
- [ ] 4 screenshot ≤ 256 KiB, 1280×720, cover menunjukkan game lengkap
- [ ] `game/` ≤ 993 entri / ≤ 48 MiB, tanpa symlink, tanpa referensi luar
- [ ] `vendor/makefun-game.ts` = copy kit space, tak berubah
- [ ] `LICENSE` OSI + README 3 badge + `.makefun/owner.json` bila perlu
- [ ] Repo GitHub publik dibuat Fariz **setelah bounty dibuka**, commit di-push
- [ ] `bundle` transkrip (semua sesi build, `--muse-usage` bila sesi Muse)
      → `check` PASS → `submit` dengan `--keypair` eksplisit
- [ ] Submit **sebelum Senin 7 Des 2026 19:00 WIB** (cek `deadline` di
      `competition.yaml` kit space — itu yang mengikat, bukan angka di brief ini)
