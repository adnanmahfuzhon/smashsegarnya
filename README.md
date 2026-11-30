# Smash Segar!

Game tenis 3D untuk event peluncuran minuman rasa buah. Layar besar menampilkan stadion tenis, pemain memakai HP sebagai raket.

![Lawan komputer](docs/lawan-komputer.png)

## Tampilan

**Lobi:** pemain memindai QR untuk bergabung, dengan pertandingan demo berjalan di belakangnya.

![Lobi](docs/lobi.png)

**2 Pemain:** layar dibagi atas dan bawah.

![Dua pemain](docs/dua-pemain.png)

**Kontroler HP:**

| Izin sensor | Siap main | Saat main |
| --- | --- | --- |
| <img src="docs/hp-sensor.png" width="220"> | <img src="docs/hp-lobi.png" width="220"> | <img src="docs/hp-kontroler.png" width="220"> |

## Konsep

- Gaya olahraga ala konsol: kamera dari belakang pemain, lapangan lebar, karakter kecil.
- Pemain adalah maskot tetes air yang memegang raket: **P1 biru**, **P2 oranye**, **Komputer hijau**.
- Gaya visual cerah dengan garis tepi tebal, kilau, dan gelembung.
- Stadion berisi penonton tetes air yang bersorak, papan iklan "SMASH SEGAR", layar besar, botol raksasa, dan buah.

## Mode main

| Mode | Tampilan |
| --- | --- |
| Lawan Komputer | Satu layar penuh, kamera di belakang P1 |
| 2 Pemain | Layar dibagi atas (P1) dan bawah (P2), masing-masing dari belakang karakternya |
| Demo | Pertandingan komputer lawan komputer di belakang lobi |

## Animasi pertandingan

- **Intro babak:** kamera zoom ke tiap maskot, nama pemain muncul dari samping, lalu tulisan besar "VS" di tengah.
- **Replay:** setiap poin masuk, momen terakhirnya diputar ulang dalam gerak lambat dari kamera samping. Bisa dilewati dengan Spasi, Enter, atau ayun HP.
- **Podium:** pemenang melompat di podium emas nomor 1 dengan piala dan sinar di belakangnya, yang kalah berdiri di podium nomor 2 dengan muka sedih. Kertas confetti meledak dan berterbangan di seluruh stadion.

## Kontroler

- **HP (utama):** pindai QR di layar. Analog 4 arah untuk maju, mundur, kiri, dan kanan. Raket diayun dengan menggerakkan HP. Ayunan keras menghasilkan bola cepat, dan arah ayunan menentukan topspin atau slice. HP bergetar saat bola dekat dan saat raket kena bola.
- **Dash guling:** kalau bola jauh, tekan arah ke tempat bola jatuh dan maskot langsung berguling cepat sekitar 2 langkah. Setelah itu ada jeda sebentar sebelum bisa dash lagi, jadi tidak bisa dash terus dari ujung ke ujung.
- **Keyboard (cadangan):** P1 memakai WASD + Spasi, P2 memakai panah + Enter.

## Aturan

- Skor tenis: 0, 15, 30, 40, game.
- **Deuce:** kalau 40-40, pemain harus menang 2 poin beruntun (advantage, lalu game).
- Pertandingan dimenangkan oleh yang lebih dulu menang **2 game**.
- Servis bergantian setiap game.
- Poin hilang kalau bola keluar, kena net, atau memantul dua kali.
- **Power Shot:** setiap pukulan yang berhasil mengisi meter (3 titik oranye). Saat penuh muncul "POWER SHOT SIAP!" dan raket menyala, lalu pukulan berikutnya jadi bola jeruk yang melesat lebih cepat. Meter tidak hilang saat kalah poin.

## Botol bonus

Setiap pemain punya botol bonus sendiri yang diletakkan di luar garis lapangan, di sisinya masing-masing, jadi kesempatannya sama. Jalan ke botol itu kapan saja untuk mengambil skillnya. Nama skill terlihat di atas botol. Setiap kali poin bertambah, posisi botol dan skillnya diacak lagi.

| Skill | Efek |
| --- | --- |
| Raket Jumbo | Raket membesar dan jangkauan pukul lebih luas selama 15 detik |
| Sepatu Kilat | Lari jauh lebih cepat selama 12 detik |
| Power Penuh | Power Shot langsung siap |

## Teknologi

- Grafis 3D dengan Three.js, semua model dibuat dari kode.
- Server Node.js dengan WebSocket untuk menghubungkan layar besar dan HP.
