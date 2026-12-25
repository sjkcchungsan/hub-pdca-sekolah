# Rekod PDCA Sekolah PWA

Sistem berasingan untuk SJK(C) Chung San. Semua halaman menggunakan susun atur responsif dan boleh diisi melalui telefon atau komputer. Struktur aplikasi memisahkan tiga peranan:

- **Peserta** menggunakan pautan `?role=peserta` dan hanya melihat borang penilaian. Ibu bapa tidak perlu akaun Google, tidak perlu memilih kategori atau jenis aktiviti, dan hanya menjawab tiga soalan ringkas serta cadangan pilihan.
- **Penganjur** menggunakan pautan `?role=penganjur` untuk merekod satu kitaran Plan–Do–Check–Act.
- **Pentadbir / Pemantau** menggunakan pautan `?role=pentadbir` untuk merekod pemantauan, menyemak tindakan dan melihat analisis agregat.

Contoh pautan selepas diterbitkan: `https://DOMAIN-ANDA/?role=peserta`.

## Aliran penggunaan

1. Penganjur log masuk dan membuka **Tetapkan aktiviti**.
2. Penganjur mengisi ID aktiviti, nama dan tarikh, kemudian menekan **Terbitkan aktiviti untuk dinilai**.
3. Nama aktiviti muncul dalam senarai pada borang peserta. Ibu bapa memilih nama aktiviti itu dan menjawab tiga soalan skala 1–5. Akaun Google tidak diperlukan.
4. Penganjur melengkapkan rekod PDCA menggunakan aktiviti berdaftar yang sama.
5. Pentadbir memantau, menyemak tindakan susulan dan melihat analisis.

## Seni bina

PWA statik boleh diterbitkan melalui GitHub Pages atau hosting HTTPS lain. Google Apps Script menjadi API dan Google Sheet menjadi stor rekod. Kunci akses dalaman tidak diletakkan dalam fail PWA. Apps Script menyimpan kod penganjur dan pentadbir di Script Properties serta mengeluarkan token sesi sementara.

Peserta hanya boleh menghantar penilaian. Akses senarai rekod dalaman dan Dashboard memerlukan token pelayan untuk peranan yang sesuai. Google Sheet tidak perlu dikongsi kepada peserta.

## Persediaan Apps Script

1. Buat **projek Apps Script baharu yang berasingan** daripada sistem Catatan Perhimpunan Mingguan.
2. Salin kandungan `Code.gs` ke projek itu.
3. Jalankan `setupSystem()` sekali dan benarkan Apps Script membuat Google Sheet rekod. URL Sheet akan muncul dalam Execution log.
4. Dalam **Project Settings → Script properties**, tambah:
   - `ORGANIZER_PIN` dengan kod akses unik untuk penganjur.
   - `ADMIN_PIN` dengan kod akses berlainan untuk pentadbir.
5. Jangan guna kod yang sama untuk dua peranan. Kod contoh atau PIN tidak disimpan di repository.
6. Deploy sebagai Web App, **Execute as: Me**. Untuk membolehkan ibu bapa tanpa akaun Google menghantar borang, akses Web App perlu `Anyone`. Ini membolehkan sesiapa yang mengetahui pautan API menghantar penilaian. Fungsi dalaman masih disekat di pelayan dengan PIN, tetapi endpoint peserta terbuka kepada spam.
7. Salin URL deployment yang berakhir dengan `/exec` ke `config.js` pada `apiUrl`.
8. Terbitkan folder ini ke HTTPS. Buka pautan peserta dan cuba hantar penilaian. Seterusnya log masuk sebagai penganjur dan pentadbir menggunakan PIN yang ditetapkan.

## PWA dan sambungan terputus

Service worker menyimpan fail antara muka untuk buka semula apabila luar talian. Penghantaran yang gagal kerana tiada rangkaian disimpan dalam IndexedDB peranti dan dicuba semula apabila sambungan kembali. Data barisan luar talian hanya berada pada peranti itu sehingga berjaya dihantar. Jangan padam data pelayar sebelum barisan selesai disegerakkan.

## Had prototaip ini

- PWA memerlukan URL Apps Script sebenar dan PIN peranan sebelum fungsi perkongsian data boleh digunakan.
- Endpoint penilaian peserta terbuka kepada penghantaran umum. Sebelum pelancaran awam, pertimbangkan kawalan spam atau sekatan akaun sekolah jika sesuai.
- Dashboard awal merumuskan skor peserta dan bilangan tindakan terbuka. Paparan trend mengikut Panitia, masa dan kategori boleh ditambah selepas bentuk data sebenar disahkan.
- Penganjur menetapkan nama aktiviti terlebih dahulu. Peserta memilih daripada aktiviti yang telah didaftarkan, dan server menolak ID yang tidak berdaftar.
- Borang mengekalkan satu ID Aktiviti untuk memaut respons peserta, PDCA penganjur dan pemantauan pentadbir.
