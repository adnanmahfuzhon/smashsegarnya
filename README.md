# Sport Segar!

Kumpulan game olahraga untuk event peluncuran minuman rasa buah. Layar besar menampilkan game, pemain memakai HP sebagai stik. Saat ini ada dua olahraga:

- **Tenis: Smash Segar!** (detail di bawah, tidak berubah)
- **Bowling: Strike Segar!** (baru)

## Home Sport Segar

Layar pertama berisi pilihan olahraga, dengan tampilan yang sama seperti home Smash Segar: logo miring, menu gelap di kiri, tombol MAIN kuning, status P1/P2, QR di kiri bawah, serta tombol Musik dan Layar penuh.

1. **Pilih olahraga:** kartu Tenis, Bowling (label BARU!), dan Segera. Latar di kanan ikut berganti: lorong bowling 3D yang sedang main sendiri, atau lapangan tenis.
2. **Pilih arena:** setelah MAIN, menu berganti ke langkah 2 dengan tombol "← Ganti olahraga". Tenis: Stadion, Pantai, Tengah Kota. Bowling: Arena Segar, Pantai, Atap Kota. Latar langsung menampilkan arena yang dipilih.
3. **Main:** **MAIN** untuk lawan komputer, **DUA PEMAIN** untuk berdua di layar ini, **ONLINE** untuk lawan teman dari tempat lain (CARI LAWAN, BUAT ROOM, atau GABUNG dengan kode 4 huruf). Berlaku untuk tenis dan bowling.

Tenis langsung mulai dari home ini tanpa menu Smash Segar. HP yang sudah tersambung tetap di room yang sama dan otomatis berubah jadi raket, tanpa scan ulang. Pertandingan dimulai begitu HP siap (atau tekan MULAI). Setelah selesai, atau tekan Esc, layar dan HP kembali ke home Sport Segar.

Pilihan bisa dengan mouse, layar sentuh, keyboard (← → Enter, Esc kembali), atau dari HP P1. Pilihan terakhir diingat.

![Home Sport Segar](docs/sport-home.png)

![Pilih lapangan](docs/sport-pilih-lapangan.png)

## Strike Segar! (bowling)

- Lorong bowling 3D dengan gaya yang sama seperti tenis: garis tepi tebal, warna cerah, deretan lorong tetangga, rel pengembali bola di antara lorong, dinding bernomor di ujung lorong.
- **Pin = botol air**, **bola = buah** (P1 jeruk, P2 stroberi, komputer apel). Semua bola sama kuatnya, beda tampilan saja.
- **5 frame** dengan aturan skor bowling asli (strike, spare, bonus lemparan di frame terakhir). **15 detik** per lemparan.
- Kamera di belakang bola, ikut bola setelah dilempar, lalu berhenti di depan pin.
- Panggilan komik: **STRIKE!** (dengan cutscene), **SPARE!**, **SPLIT!**, **GOT!**, dan **SEGAR TIGA KALI!** untuk 3 strike berturut-turut.
- **Botol Rasa:** pin merah muda di tengah. Kalau jatuh, pemain dapat skill untuk lemparan berikutnya: **Bola Jumbo** (bola membesar), **Jalur Pemandu** (garis bidik sampai pin, bola sedikit dibantu), atau **Ombak Segar** (ombak ikut menjatuhkan pin yang tersisa).
- Hasil akhir di podium dengan tombol **Main lagi** dan **Ganti olahraga**.

![Membidik](docs/bowling-bidik.png)

![Strike](docs/bowling-strike.png)

### Cara melempar

| Cara | Kontrol |
| --- | --- |
| Layar sentuh / mouse di layar besar (tanpa HP) | Seret bola ke kiri atau kanan untuk posisi, lalu tekan bola dan usap ke atas ke arah pin. Makin cepat usapan, makin kencang. Usapan melengkung membuat bola melengkung. |
| HP, mode Usap | Sama seperti di atas, tapi di layar HP. |
| HP, mode Ayun | Tahan tombol TAHAN, ayunkan HP seperti melempar bola, lalu lepas. Kecepatan ayunan = tenaga. |
| Keyboard | ← → posisi, A / D arah, tahan Spasi untuk tenaga lalu lepas (Q / E untuk melengkung), S skill. |

### HP

Scan QR di home sekali untuk semua olahraga (bowling). HP P1 menjadi remote untuk memilih olahraga dan arena. Saat giliran, HP bergetar dan menampilkan area usap atau tombol ayun. Pemain yang menunggu bisa mengirim emote (Suka, Haha, Panas!, Segar!) yang terbang naik di layar besar. Saat tenis dipilih, HP otomatis berubah jadi raket, lalu kembali jadi remote setelah tenis selesai.

![HP](docs/hp-sport.png)

## Alamat

| Halaman | Server Node | GitHub Pages |
| --- | --- | --- |
| Home Sport Segar + bowling | `/` | `index.html` |
| HP untuk home dan bowling | `/remote` | `remote.html` |
| Tenis Smash Segar | `/host.html` atau `/tenis` | `tenis.html` |
| HP raket tenis | `/play` | `play.html` |

---

# Smash Segar! (tenis)

Game tenis 3D untuk event peluncuran minuman rasa buah. Layar besar menampilkan stadion tenis, pemain memakai HP sebagai raket.

![Lawan komputer](docs/lawan-komputer.png)

## Tampilan

**Lobi:** logo besar dan menu di sisi kiri (MAIN, Dua Pemain, Online, Cara Main), pilihan lapangan berupa tiga gambar mini (Stadion, Pantai, Tengah Kota) yang tinggal diklik, status Pemain 1 dan 2, serta QR untuk HP yang kecil di pojok kiri bawah. Pertandingan demo 3D tetap terlihat jelas di sisi kanan.

![Lobi](docs/lobi.png)

**2 Pemain:** layar dibagi kiri (P1) dan kanan (P2).

![Dua pemain](docs/dua-pemain.png)

**Kontroler HP:**

| Izin sensor | Siap main | Saat main |
| --- | --- | --- |
| <img src="docs/hp-sensor.png" width="220"> | <img src="docs/hp-lobi.png" width="220"> | <img src="docs/hp-kontroler.png" width="220"> |

## Konsep

- Gaya olahraga ala konsol: kamera dari belakang pemain, lapangan lebar, karakter kecil.
- Pemain adalah maskot tetes air yang memegang raket: **P1 biru**, **P2 oranye**, **Komputer hijau**.
- Gaya visual cerah dengan garis tepi tebal, kilau, dan gelembung.
- Tiga pilihan lapangan di lobi, dipilih lewat gambar mini tiap lapangan (atau tekan **T**):
  - **Stadion:** tribun penonton tetes air yang bersorak, atap, pepohonan.
  - **Pantai:** lapangan pasir bergaris biru, laut dengan ombak dan perahu layar, pohon kelapa, payung pantai, menara penjaga pantai, tribun kayu.
  - **Tengah Kota:** lapangan merah dengan pagar kawat, gedung-gedung warna-warni, lampu jalan, billboard, mobil yang lalu lalang, tribun besi.
- Di semua lapangan ada papan iklan "SMASH SEGAR", layar besar, botol raksasa, dan buah. Pilihan lapangan diingat untuk pertandingan berikutnya.

## Mode main

| Mode | Tampilan |
| --- | --- |
| Lawan Komputer | Satu layar penuh, kamera di belakang P1 |
| 2 Pemain | Layar dibagi kiri (P1) dan kanan (P2), masing-masing dari belakang karakternya |
| Online | Dua orang dari tempat berbeda, masing-masing layar penuh dari belakang karakternya sendiri |
| Demo | Pertandingan komputer lawan komputer di belakang lobi |

## Main online

Dua orang di tempat berbeda bisa bertanding lewat internet.

1. Pemain pertama klik **ONLINE**. Menu berganti ke layar Main Online berisi tiga pilihan yang langsung terlihat: **CARI LAWAN**, **BUAT ROOM** dan **GABUNG ROOM TEMAN**, plus tombol **Kembali** ke menu utama (atau Esc). Pilih lapangan di bawahnya, lalu **BUAT ROOM**. Muncul kode room 4 huruf dan tombol **Batalkan** untuk menutup room.
2. Pemain kedua klik **ONLINE**, ketik kode itu di kotak GABUNG ROOM TEMAN, lalu **GABUNG**. Kalau kode salah atau koneksi putus, layar kembali ke dua pilihan tadi dengan pesannya. Pertandingan langsung mulai setelah tersambung.
3. Pembuat room menjadi **P1 (biru)**, yang bergabung menjadi **P2 (oranye)**. Di tiap tempat, layar penuh menampilkan pertandingan dari belakang karakter sendiri. Papan skor menandai baris **KAMU** dan **LAWAN**.

**Cari lawan acak:** klik **CARI LAWAN** untuk dipasangkan dengan pemain lain yang juga sedang menekan CARI LAWAN, tanpa perlu kode. Game bergantian mencoba masuk ke antrian pemain yang sedang menunggu, lalu ikut menunggu beberapa detik kalau belum ada, sampai dua pemain bertemu. Biasanya butuh beberapa detik sampai setengah menit. Kalau dalam 90 detik belum ada yang mencari, muncul pesan untuk mencoba lagi. **Batalkan** menghentikan pencarian kapan saja. Siapa yang jadi P1 dan lapangan mana yang dipakai ditentukan otomatis: lapangan mengikuti pilihan pemain yang kebagian jadi P1. Tidak perlu server tambahan, antriannya memakai beberapa slot tetap di PeerJS, jadi kalau banyak orang mencari bersamaan bisa ada yang perlu menunggu sedikit lebih lama.

**Jalur koneksi:** kalau game dibuka dari server sendiri (Node), semua data online lewat server itu (WebSocket), jadi tetap jalan di jaringan seluler atau Wi-Fi kantor yang memblokir koneksi langsung. Kedua pemain harus membuka alamat server yang sama. Versi GitHub Pages tidak punya server, jadi memakai koneksi langsung lewat PeerJS yang bisa gagal di sebagian jaringan seluler. Aturan ini berlaku untuk tenis dan bowling.

Cara main di tiap tempat bebas:

- **Laptop/TV + HP sebagai raket:** buka game di laptop atau TV, lalu pindai QR di pojok kiri bawah dengan HP (mode Kontroler atau Sensor), atau pakai keyboard.
- **HP saja:** buka alamat game langsung di browser HP. Layar HP menampilkan pertandingan, dengan analog di kiri dan tombol AYUN di kanan.

| Buat room di laptop | Main online dari HP saja |
| --- | --- |
| <img src="docs/online-lobi.png" width="420"> | <img src="docs/online-hp.png" width="420"> |

Pertandingan dihitung di perangkat pembuat room. Posisi bola, pemain, skor, botol bonus, suara, dan balon komik dikirim ke lawan sekitar 20 kali per detik lewat koneksi langsung antar browser (WebRTC). Intro, jurus pamungkas, replay, dan podium tampil di kedua tempat. Lewati dan "main lagi" bisa ditekan dari kedua sisi. Kalau koneksi putus, kedua layar kembali ke lobi.

## Animasi pertandingan

- **Intro babak:** kamera zoom ke tiap maskot, nama pemain muncul dari samping, lalu tulisan besar "VS" di tengah.
- **Jurus pamungkas:** poin penentu yang memenangkan sebuah game memicu cutscene gaya komik sebelum replay: close-up maskot pemenang dengan aura energi dan nama jurus (misalnya "SMASH KILAT JERUK!"), lalu panel komik terbelah dengan ledakan onomatopoeia ("DUAARR!!", "BYUURR!!") di antara pemenang dan muka kaget yang kalah, ditutup tulisan besar "GAME …!". Garis kecepatan dan titik halftone mengikuti warna pemenang. Bisa dilewati.
- **Replay:** setiap poin masuk, momen terakhirnya diputar ulang dalam gerak lambat dari kamera samping. Bisa dilewati dengan Spasi, Enter, atau ayun HP.
- **Podium:** pemenang melompat di podium emas nomor 1 dengan piala dan sinar di belakangnya, yang kalah berdiri di podium nomor 2 dengan muka sedih. Kertas confetti meledak dan berterbangan di seluruh stadion.

## Kontroler

- **HP (utama):** pindai satu QR di layar (atau buka alamat /play dan ketik kodenya). HP pertama yang masuk otomatis jadi **P1 biru**, HP kedua jadi **P2 oranye**, dan label PEMAIN 1/2 tampil di HP. Satu layar menampung maksimal dua HP. HP ketiga mendapat pesan bahwa layar sudah penuh, jadi untuk pertandingan lain buka game di layar lain. Setelah itu pilih cara main:
  - **Kontroler:** HP dipegang miring seperti stik game, baik saat HP jadi raket untuk layar besar maupun saat main langsung di HP. Saat memilih Kontroler, HP masuk layar penuh dan terkunci landscape (Android), sedangkan di iPhone muncul ajakan memutar HP. Separuh kiri layar untuk lari (analog mengambang: titik pertama jari menyentuh jadi pusat analog), separuh kanan untuk memukul (AYUN). Ketuk layar untuk melewati intro dan replay. Di layar juara ada tombol Main lagi dan Ke menu.
  - **Tombol SKILL di HP:** ada di samping AYUN dan menyala dengan warna skill saat botol bonusmu tersedia. Ketuk untuk langsung mengambil skill itu tanpa jalan ke botolnya. Botol bonus diambil dengan jalan ke botolnya.
  - **Dash di HP:** dorong analog cepat ke ujung, atau ketuk analog dua kali lalu tahan ke arah tujuan.
  - **Arah pukulan di HP:** tekan di mana saja di layar kanan lalu sentil ke arah bola mau dikirim, seperti menyentil bola ke lapangan lawan. Ke atas berarti lurus, serong kanan atau kiri mengirim bola ke kanan atau kiri, dan ke bawah berarti bola melambung. Lepas tanpa seret, bola ke tengah. Lama tekan menentukan kekuatan. Arah analog tidak memengaruhi arah bola.
  - **Sensor:** karakter lari sendiri mengejar bola, pemain cukup mengayun HP seperti raket. Arah bola mengikuti arah ayunan: ayun dari kiri ke kanan bola ke kanan, dari kanan ke kiri bola ke kiri (dikalibrasi sekali di awal: 3 ayunan biasa, lalu masing-masing 4 kali kiri ke kanan, kanan ke kiri, bawah ke atas, dan atas ke bawah; tiap ayunan direkam dengan menahan tombol merah TAHAN & AYUN, jadi gerakan lain tidak ikut tersimpan; layar menampilkan animasi cara memegang HP dan arah ayunan; arah yang masih mirip arah lain diminta diulang). Ayun dari bawah ke atas untuk **lob**, dari atas ke bawah untuk **smash** (bola tajam dan cepat, makin kencang kalau bola dipukul dari tinggi). Putar pergelangan untuk topspin atau backspin. Satu tombol besar **SKILL** langsung mengambil skill dari botol bonus.
  - HP bergetar saat raket kena bola.
  - **Emote:** tombol bulat 😀 di pojok kiri atas (HP sebagai kontroler maupun main langsung di HP). Tahan lalu seret ke salah satu dari 6 emote (😜 Ledek, 🔥 Semangat, 😂 Ngakak, 😱 Kaget, 👏 Tepuk, 😎 Keren), atau ketuk tombol lalu ketuk emotenya. Emote muncul sebagai balon kecil di atas karakter, juga di mode online. Jeda minimal 1,2 detik antar emote.
  - **Kontroler terputus:** kalau HP yang sedang main keluar dari web atau putus sinyal, game otomatis dijeda dengan pilihan **Tunggu** atau **Keluar ke menu**, di layar besar dan di HP lawan. Begitu HP tersambung lagi, game lanjut sendiri.
- **Dash guling:** kalau bola jauh, tekan arah ke tempat bola jatuh dan maskot langsung berguling cepat sekitar 2 langkah. Setelah itu ada jeda sebentar sebelum bisa dash lagi, jadi tidak bisa dash terus dari ujung ke ujung.
- **Keyboard (cadangan):** P1 memakai WASD + Spasi, P2 memakai panah + Enter.

## Aturan

- Skor tenis: 0, 15, 30, 40, game.
- **Deuce:** kalau 40-40, pemain harus menang 2 poin beruntun (advantage, lalu game).
- Pertandingan dimenangkan oleh yang lebih dulu menang **2 game**.
- Servis bergantian setiap game.
- Poin hilang kalau bola keluar (**OUT!**), kena net (**NET!**), tidak sampai ke seberang, atau memantul dua kali. Bola yang terbang jauh memantul di dinding tribun.
- **Kekuatan pukulan:** ayunan pelan menghasilkan bola pelan dan pendek, yang terlalu pelan nyangkut di net. Ayunan kencang menghasilkan bola cepat, tapi yang terlalu kencang bisa out. Lob yang terlalu pelan tidak sampai. Di mode Sensor, kekuatan diukur dari kecepatan putar HP dibanding ayunan biasa saat kalibrasi langkah 1: ayunan biasa masuk lapangan, baru ayunan lebih dari dua kali lebih kencang yang berisiko out. Di mode Kontroler dan keyboard, tombol pukul ditahan lalu dilepas: tahan sebentar = pelan, tahan lama = kencang. Komputer juga sesekali salah pukul.
- **Power Shot:** setiap pukulan yang berhasil mengisi meter (3 titik oranye). Saat penuh muncul "POWER SHOT SIAP!" dan raket menyala, lalu pukulan berikutnya jadi bola jeruk yang melesat lebih cepat. Meter tidak hilang saat kalah poin.

## Botol bonus

Setiap pemain punya botol bonus sendiri yang diletakkan di luar garis lapangan, di sisinya masing-masing, jadi kesempatannya sama. Jalan ke botol itu kapan saja untuk mengambil skillnya. Nama skill terlihat di atas botol. Saat skill aktif atau Power Shot siap, keterangannya muncul sebagai balon komik di atas kepala pemain. Setiap kali poin bertambah, posisi botol dan skillnya diacak lagi.

| Skill | Efek |
| --- | --- |
| Raket Jumbo | Raket membesar dan jangkauan pukul lebih luas selama 15 detik |
| Sepatu Kilat | Lari jauh lebih cepat selama 12 detik |
| Power Penuh | Power Shot langsung siap |

## Teknologi

- Grafis 3D dengan Three.js, semua model dibuat dari kode.
- Server Node.js dengan WebSocket untuk menghubungkan layar besar dan HP.
- Versi tanpa server di folder `docs/` (GitHub Pages): layar besar dan HP tersambung langsung lewat WebRTC (PeerJS).

## Musik dan suara

- Halaman depan: **"Retro Game"** oleh the_mountain (Pixabay, ID 593063).
- Lapangan Pantai: **"Tropic Dash"** oleh BonfireLightMusic (Pixabay, ID 357222).
- Lapangan Stadion dan Tengah Kota untuk sementara memakai dua lagu di atas, sampai lagu khususnya ditambahkan.
- Bowling, lorong Arena Segar: **"Upbeat Groove"** oleh The_Mountain (Pixabay, ID 618239).
- Bowling, lorong Pantai: **"Tropical Cocktail"** oleh The_Mountain (Pixabay, ID 159121).
- Bowling, lorong Atap Kota: **"Funky Groove"** oleh Kulakovka (Pixabay, ID 291463).
- Dayung, lintasan Kebun Buah: **"Summer Vibes"** oleh The_Mountain (Pixabay, ID 640138).
- Dayung, lintasan Pantai Tropis: **"Tropical House"** oleh The_Mountain (Pixabay, ID 593082).
- Dayung, lintasan Kanal Kota: **"City Pop"** oleh SolvikMusic (Pixabay, ID 627077).
- Musik berpindah halus (crossfade) antara lobi, tiap lapangan, dan podium. Tombol **🔊 Musik** di kanan atas untuk menyalakan atau mematikan musik.
- Cutscene jurus pamungkas punya jingle retro sendiri dalam tiga bagian: suara mengisi tenaga saat close-up, ledakan saat panel komik, dan fanfare saat "GAME …!". Musik latar otomatis mengecil selama cutscene.
- Efek suara: file di folder efek suara dipakai kalau ada (pukulan, pantulan, poin, panggilan OUT/NET, power shot, dash, kemenangan); kalau belum ada, game memakai bunyi bawaan.

Pembacaan sensor HP terinspirasi dari pendekatan proyek open-source [PhoneGyro](https://github.com/MrHoustonOff/PhoneGyro) dan [gyro-aim](https://github.com/maximgladkov/gyro-aim) (keduanya lisensi MIT): arah ayunan dibaca relatif terhadap gravitasi sehingga cara memegang HP tidak terlalu berpengaruh, label sumbu gyro di iPhone dikoreksi otomatis, dan bias gyro dipelajari saat HP diam.

Semua musik dari Pixabay memakai Pixabay Content License (boleh dipakai gratis, termasuk komersial, tanpa wajib mencantumkan kredit; kredit tetap dicantumkan di sini).
