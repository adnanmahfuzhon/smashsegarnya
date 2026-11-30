# Smash Segar!

Game tenis 3D untuk event peluncuran minuman rasa buah. Layar besar menampilkan stadion tenis, pemain memakai HP sebagai raket.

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

## Kontroler

- **HP (utama):** pindai QR di layar. Analog 4 arah untuk maju, mundur, kiri, dan kanan. Raket diayun dengan menggerakkan HP. Ayunan keras menghasilkan bola cepat, dan arah ayunan menentukan topspin atau slice. HP bergetar saat bola dekat dan saat raket kena bola.
- **Keyboard (cadangan):** P1 memakai WASD + Spasi, P2 memakai panah + Enter.

## Aturan

- Skor tenis: 0, 15, 30, 40, game.
- **Deuce:** kalau 40-40, pemain harus menang 2 poin beruntun (advantage, lalu game).
- Pertandingan dimenangkan oleh yang lebih dulu menang **2 game**.
- Servis bergantian setiap game.
- Poin hilang kalau bola keluar, kena net, atau memantul dua kali.
- **Power Shot:** setelah 3 pukulan beruntun, pukulan berikutnya jadi bola jeruk yang melesat lebih cepat.

## Teknologi

- Grafis 3D dengan Three.js, semua model dibuat dari kode.
- Server Node.js dengan WebSocket untuk menghubungkan layar besar dan HP.
