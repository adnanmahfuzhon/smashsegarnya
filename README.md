# Smash Segar!

Game tenis 3D untuk event. Layar besar (laptop, TV, atau proyektor) menampilkan pertandingan. Pemain memindai QR dan memakai HP sebagai kontroler: analog 4 arah untuk bergerak, dan HP diayun seperti raket untuk memukul. Kalau tidak ada HP yang tersambung, game tetap bisa dimainkan dengan keyboard.

- Mode **Lawan Komputer**: layar penuh, kamera dari belakang Pemain 1.
- Mode **2 Pemain**: layar dibagi atas (P1) dan bawah (P2).
- Skor tenis asli: 0, 15, 30, 40, game. Kalau 40-40 masuk **deuce**, pemain harus unggul 2 poin (advantage lalu game). Pertandingan dimenangkan oleh yang lebih dulu menang **2 game**. Servis ganti setiap game.
- **Power Shot**: setelah 3 pukulan beruntun, pukulan berikutnya jadi bola jeruk yang lebih cepat.

## Yang dibutuhkan

- Node.js 18 atau lebih baru.
- **HTTPS** di alamat publik. Ini wajib supaya sensor gerak HP bisa dipakai (iPhone dan Android sama-sama memblokir sensor di alamat `http://` biasa). Tanpa HTTPS, game tetap jalan, tapi HP hanya bisa memakai tombol AYUN di layar.
- Internet di venue yang stabil (HP dan layar besar sama-sama tersambung ke server).

Three.js sudah ikut di dalam paket (`public/vendor/three.min.js`), jadi tidak bergantung pada CDN. Font memakai Google Fonts. Kalau tidak bisa dimuat, otomatis memakai font cadangan.

## Coba di komputer sendiri

```
npm install
npm start
```

Buka `http://localhost:3000` di layar besar. Untuk mencoba dengan HP di WiFi yang sama, buka layar besar lewat alamat IP laptop (misalnya `http://192.168.1.20:3000`), bukan `localhost`, karena QR memakai alamat yang sedang dibuka. Di mode ini HP hanya bisa memakai tombol AYUN karena belum HTTPS.

## Pasang di server sendiri (VPS)

Contoh untuk Ubuntu dengan domain `game.contoh.com` yang sudah diarahkan ke IP server.

1. Salin folder ini ke server, misalnya ke `/opt/smash-segar`, lalu:
   ```
   cd /opt/smash-segar
   npm install --omit=dev
   ```
2. Jalankan terus-menerus dengan PM2 (otomatis hidup lagi kalau server restart):
   ```
   sudo npm install -g pm2
   PORT=3000 pm2 start server.js --name smash-segar
   pm2 save
   pm2 startup
   ```
3. Pasang Nginx sebagai pintu HTTPS. Buat file `/etc/nginx/sites-available/smash-segar`:
   ```
   server {
       server_name game.contoh.com;
       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection "upgrade";
           proxy_set_header Host $host;
           proxy_read_timeout 3600s;
       }
   }
   ```
   Baris `Upgrade` dan `Connection` wajib ada. Tanpa itu, WebSocket kontroler HP tidak bisa tersambung.
   ```
   sudo ln -s /etc/nginx/sites-available/smash-segar /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   ```
4. Pasang sertifikat HTTPS gratis:
   ```
   sudo apt install certbot python3-certbot-nginx
   sudo certbot --nginx -d game.contoh.com
   ```
5. Buka `https://game.contoh.com` di layar besar. Cek `https://game.contoh.com/health`, harus menampilkan `ok`.

Kalau server memakai cPanel atau panel lain yang punya fitur "Setup Node.js App", pilih `server.js` sebagai file awal, aktifkan HTTPS dari panel, dan pastikan WebSocket diizinkan. Layanan seperti Render, Railway, atau Fly.io juga bisa dipakai (build: `npm install`, start: `npm start`, HTTPS otomatis).

## Cara main di acara

1. Layar besar membuka halaman utama, tekan **F** untuk layar penuh. Di belakang lobi berjalan pertandingan demo.
2. Pemain 1 memindai QR biru, isi nama, tekan **Gabung**.
3. Di HP: tekan **Aktifkan sensor gerak** (iPhone akan meminta izin, pilih Izinkan), lalu ayunkan HP 3 kali untuk kalibrasi. Kalau sensor tidak jalan, pilih **Main pakai tombol saja**.
4. Pemain 1 bisa langsung menekan **Lawan Komputer** di HP. Kalau Pemain 2 memindai QR oranye dan selesai kalibrasi, mode 2 pemain mulai otomatis dalam 3 detik.
5. Saat main: analog untuk maju, mundur, kiri, dan kanan, lalu ayunkan HP saat bola dekat (lingkaran hijau menyala di sekitar karakter). Tombol AYUN di HP selalu ada sebagai cadangan. HP Android bergetar saat bola masuk jangkauan dan saat raket kena bola. iPhone tidak mendukung getar dari browser.
6. Setelah pertandingan selesai, HP menampilkan hasil, dan layar kembali ke lobi dalam 10 detik untuk pemain berikutnya.

Kalau kamera susah memindai QR, buka `alamat/play` di HP dan ketik kode 4 huruf yang ada di lobi.

## Main tanpa HP (keyboard)

Keyboard selalu aktif, bahkan saat HP tersambung.

| Tombol | Fungsi |
| --- | --- |
| **1** (di lobi) | Lawan komputer dengan keyboard |
| **2** (di lobi) | Dua pemain dengan keyboard |
| **W A S D** + **Spasi** | Pemain 1 bergerak dan mengayun |
| **Panah** + **Enter** | Pemain 2 bergerak dan mengayun (di mode lawan komputer, panah juga menggerakkan P1) |
| **Esc** | Kembali ke lobi |
| **F** | Layar penuh |
| **Spasi** saat hasil | Main lagi (mode keyboard) |

Tahan arah saat memukul untuk membidik. Arah maju menghasilkan bola pendek, arah mundur menghasilkan bola dalam.

## Mengubah pengaturan

- Jumlah game untuk menang: `GAMES_TO_WIN` di awal skrip `public/host.html`.
- Jangkauan pukul, gravitasi, dan ukuran lapangan: konstanta `REACH`, `G`, `CW`, `CL` di baris yang sama.
- Kepekaan ayunan HP: blok `CFG` di awal skrip `public/play.html`. `minRot` dan `minAcc` adalah batas paling rendah setelah kalibrasi. Ubah `flipSpin` ke `true` kalau topspin dan slice terasa terbalik.
- Kekuatan ayunan HP memengaruhi kecepatan bola. Arah ayunan (dari bawah ke atas atau sebaliknya) dibaca sebagai topspin atau slice. Ini masih perkiraan dan sebaiknya dicoba langsung dengan HP di venue.

## Struktur

- `server.js`: server file statis, pembuat QR (`/qr.svg`), cek kesehatan (`/health`), dan ruang WebSocket (1 layar + 2 HP, sambung ulang otomatis).
- `public/host.html`: layar besar (lobi QR, game 3D Three.js, skor tenis, mode komputer dan split screen).
- `public/play.html`: kontroler HP (izin sensor, kalibrasi, analog, ayunan, getar, skor).
- `public/vendor/three.min.js`: Three.js r149 (lisensi MIT, lihat `three-LICENSE.txt`).
