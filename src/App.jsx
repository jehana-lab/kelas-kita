import React, { useState, useEffect } from 'react';
import { db } from './firebase';
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  deleteDoc,
  doc,
  updateDoc,
} from 'firebase/firestore';

const DAFTAR_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MAPEL_BY_JENJANG = {
  TK: [
    'Berhitung',
    'Mengenal Angka',
    'Mengenal Abjad',
    'Membaca',
    'Motorik Halus',
    'Seni',
    'Sosial Emosional',
  ],
  SD: [
    'Matematika',
    'Bahasa Indonesia',
    'Bahasa Inggris',
    'Bahasa Arab',
    'Bahasa Jawa',
    'Pancasila',
    'IPAS',
    'Seni Rupa',
    'PJOK',
    'Kemuhammadiyahan',
    'SKI',
    'Fiqih',
    'Aqidah Akhlak',
    'PAI',
  ],
};

// --- Helper Global: Format Nomor & Buka WhatsApp Otomatis ---
const kirimPesanWhatsApp = (nomorWa, teksPesan) => {
  if (!nomorWa) {
    alert('Nomor WhatsApp wali murid belum terdaftar di Data Murid!');
    return;
  }
  let nomorFormat = nomorWa.replace(/\D/g, '');
  if (nomorFormat.startsWith('0')) {
    nomorFormat = '62' + nomorFormat.slice(1);
  }
  window.open(
    `https://wa.me/${nomorFormat}?text=${encodeURIComponent(teksPesan)}`,
    '_blank'
  );
};

// Helper membuat objek isian kosong untuk semua mapel sesuai jenjang
const buatStateIsianMapel = (jenjang) => {
  const obj = {};
  MAPEL_BY_JENJANG[jenjang].forEach((mapel) => {
    obj[mapel] = { nilai: '', catatan: '' };
  });
  return obj;
};

// --- Komponen Layar Login ---
function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (username === 'admin' && password === 'admin123') {
      onLogin({ username: 'Admin Utama', role: 'Admin' });
    } else if (username === 'tutor' && password === 'tutor123') {
      onLogin({ username: 'Tutor A', role: 'Tutor' });
    } else {
      alert('Username atau password salah!');
    }
  };

  return (
    <div style={styles.loginContainer}>
      <h2 style={{ marginBottom: '5px' }}>Login Kelas.kita</h2>
      <p style={{ color: '#666', fontSize: '14px', marginBottom: '20px' }}>
        Sistem Manajemen Bimbingan Belajar
      </p>
      <form onSubmit={handleSubmit} style={styles.form}>
        <input
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          style={styles.input}
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={styles.input}
        />
        <button type="submit" style={styles.button}>
          Masuk
        </button>
      </form>
      <div
        style={{
          marginTop: '15px',
          fontSize: '13px',
          color: '#555',
          textAlign: 'center',
          backgroundColor: '#f8f9fa',
          padding: '10px',
          borderRadius: '6px',
        }}
      >
        <b>Akun Uji Coba:</b>
        <br />
        Admin: <code>admin</code> / <code>admin123</code>
        <br />
        Tutor: <code>tutor</code> / <code>tutor123</code>
      </div>
    </div>
  );
}

// --- Komponen Halaman Utama (Dashboard) ---
function Dashboard({ user, onLogout }) {
  const [activeMenu, setActiveMenu] = useState('Home');
  const [loading, setLoading] = useState(false);

  // 1. State Data Murid
  const [daftarMurid, setDaftarMurid] = useState([]);
  const [namaMurid, setNamaMurid] = useState('');
  const [nomorWa, setNomorWa] = useState('');
  const [kelas, setKelas] = useState('');

  // 2. State Kehadiran & Kepulangan
  const [daftarAbsensi, setDaftarAbsensi] = useState([]);
  const [muridIdAbsen, setMuridIdAbsen] = useState('');
  const [statusAbsen, setStatusAbsen] = useState('Hadir (Datang)');
  const [penjemput, setPenjemput] = useState('');
  const [autoKirimWaAbsen, setAutoKirimWaAbsen] = useState(true);

  // 3. State Perkembangan Belajar (Rapor Terpadu Semua Mapel)
  const [daftarPerkembangan, setDaftarPerkembangan] = useState([]);
  const [muridIdPerkembangan, setMuridIdPerkembangan] = useState('');
  const [jenjangTerpilih, setJenjangTerpilih] = useState('TK');
  const [isianMapel, setIsianMapel] = useState(() => buatStateIsianMapel('TK'));
  const [evaluasiUmum, setEvaluasiUmum] = useState('');
  const [autoKirimWaPerkembangan, setAutoKirimWaPerkembangan] = useState(true);

  // 4. State Keuangan, Invoice & Tracker Kebutuhan
  const [daftarKeuangan, setDaftarKeuangan] = useState([]);
  const [muridTerpilihSpp, setMuridTerpilihSpp] = useState('');
  const [keteranganPengeluaran, setKeteranganPengeluaran] = useState('');
  const [bulanPengeluaran, setBulanPengeluaran] = useState('Januari');
  const [nominal, setNominal] = useState('');
  const [bulanSpp, setBulanSpp] = useState('Januari');
  const [statusBayar, setStatusBayar] = useState('Belum Lunas');
  const [autoKirimWaInvoice, setAutoKirimWaInvoice] = useState(true);

  // 5. State Tracker Jadwal & Pengganti Tutor
  const [daftarJadwal, setDaftarJadwal] = useState([]);
  const [hariJadwal, setHariJadwal] = useState('Senin');
  const [jamJadwal, setJamJadwal] = useState('15:30 - 17:00');
  const [kelasJadwal, setKelasJadwal] = useState('');
  const [tutorUtama, setTutorUtama] = useState('Tutor A');
  const [tutorPengganti, setTutorPengganti] = useState('Tutor B');

  // --- Mengambil Semua Data Secara Real-Time dari Firestore ---
  useEffect(() => {
    const unsubMurid = onSnapshot(
      query(collection(db, 'murid'), orderBy('dibuatPada', 'desc')),
      (snap) => {
        setDaftarMurid(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    );

    const unsubAbsen = onSnapshot(
      query(collection(db, 'absensi'), orderBy('dibuatPada', 'desc')),
      (snap) => {
        setDaftarAbsensi(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    );

    const unsubPerkembangan = onSnapshot(
      query(collection(db, 'perkembangan'), orderBy('dibuatPada', 'desc')),
      (snap) => {
        setDaftarPerkembangan(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        );
      }
    );

    const unsubJadwal = onSnapshot(
      query(collection(db, 'jadwal_tutor'), orderBy('dibuatPada', 'desc')),
      (snap) => {
        setDaftarJadwal(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    );

    let unsubKeuangan = () => {};
    if (user.role === 'Admin') {
      unsubKeuangan = onSnapshot(
        query(collection(db, 'keuangan'), orderBy('dibuatPada', 'desc')),
        (snap) => {
          setDaftarKeuangan(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        }
      );
    }

    return () => {
      unsubMurid();
      unsubAbsen();
      unsubPerkembangan();
      unsubJadwal();
      unsubKeuangan();
    };
  }, [user.role]);

  // --- Format Template Pesan WhatsApp ---
  const formatPesanAbsensi = (data) => {
    if (data.status === 'Hadir (Datang)') {
      return `Assalamu'alaikum Wali Murid *${data.namaMurid}*.\n\nMenginformasikan bahwa ananda *${data.namaMurid}* telah *HADIR (Tiba)* di Kelas.kita.\n📅 Tanggal: ${data.tanggal}\n⏰ Pukul: ${data.waktu} WIB\n👩‍🏫 Pencatat: ${data.olehTutor}\n\nTerima kasih,\n*Kelas.kita*`;
    } else if (data.status === 'Pulang (Dijemput)') {
      return `Assalamu'alaikum Wali Murid *${
        data.namaMurid
      }*.\n\nMenginformasikan bahwa sesi belajar telah selesai dan ananda *${
        data.namaMurid
      }* telah *PULANG*.\n📅 Tanggal: ${data.tanggal}\n⏰ Pukul: ${
        data.waktu
      } WIB\n🚗 Keterangan/Penjemput: ${
        data.penjemput || 'Wali Murid'
      }\n\nHati-hati di jalan,\n*Kelas.kita*`;
    } else {
      return `Assalamu'alaikum Wali Murid *${data.namaMurid}*.\n\nKonfirmasi catatan kehadiran ananda *${data.namaMurid}* pada ${data.tanggal}: *${data.status}*.\n\nTerima kasih,\n*Kelas.kita*`;
    }
  };

  const formatPesanPerkembangan = (data) => {
    // Mendukung format baru (daftarPoin array) maupun riwayat lama (mapel tunggal)
    if (Array.isArray(data.daftarPoin) && data.daftarPoin.length > 0) {
      const rincianTeks = data.daftarPoin
        .map(
          (item, idx) =>
            `${idx + 1}. *${item.mapel}*: ${item.nilai}${
              item.catatan ? ` _(${item.catatan})_` : ''
            }`
        )
        .join('\n');

      return `Assalamu'alaikum Wali Murid *${
        data.namaMurid
      }*.\n\nBerikut laporan perkembangan belajar keseluruhan ananda di *Kelas.kita*:\n📅 Tanggal: ${
        data.tanggal
      }\n🎓 Jenjang: ${
        data.jenjang
      }\n\n*Rincian Capaian Indikator / Mapel:*\n${rincianTeks}\n\n📝 *Catatan Evaluasi Tutor:*\n_"${
        data.evaluasiUmum || 'Ananda mengikuti pembelajaran dengan baik.'
      }"_\n\n👩‍🏫 Tutor: ${data.olehTutor}\nTerima kasih atas kerja samanya!`;
    }

    return `Assalamu'alaikum Wali Murid *${
      data.namaMurid
    }*.\n\nBerikut laporan perkembangan belajar ananda di *Kelas.kita*:\n📅 Tanggal: ${
      data.tanggal
    }\n🎓 Jenjang: ${data.jenjang || '-'}\n📘 Mata Pelajaran: *${
      data.mapel
    }*\n⭐ Nilai / Predikat: *${data.nilai}*\n📝 Catatan Tutor: _"${
      data.catatan
    }"_\n\n👩‍🏫 Tutor: ${data.olehTutor}\nTerima kasih atas kerja samanya!`;
  };

  const formatPesanInvoice = (item) => {
    return item.status === 'Lunas'
      ? `Assalamu'alaikum Wali Murid *${
          item.namaMurid
        }*.\n\nTerima kasih, pembayaran *SPP Bulan ${
          item.bulan
        }* sebesar *Rp ${item.nominal.toLocaleString(
          'id-ID'
        )}* telah kami terima (*LUNAS*).\n\nSalam hangat,\n*Admin Kelas.kita*`
      : `Assalamu'alaikum Wali Murid *${
          item.namaMurid
        }*.\n\nMenginformasikan tagihan *SPP Bulan ${
          item.bulan
        }* sebesar *Rp ${item.nominal.toLocaleString(
          'id-ID'
        )}*.\nMohon konfirmasi apabila sudah melakukan pembayaran.\n\nTerima kasih,\n*Admin Kelas.kita*`;
  };

  // --- Fungsi Aksi: Simpan Murid ---
  const handleTambahMurid = async (e) => {
    e.preventDefault();
    if (!namaMurid || !nomorWa || !kelas)
      return alert('Lengkapi semua kolom murid!');
    setLoading(true);
    await addDoc(collection(db, 'murid'), {
      nama: namaMurid,
      nomorWa,
      kelas,
      dibuatPada: new Date(),
    });
    setNamaMurid('');
    setNomorWa('');
    setKelas('');
    setLoading(false);
  };

  // --- Fungsi Aksi: Simpan Kehadiran & Kepulangan + Auto WA ---
  const handleTambahAbsensi = async (e) => {
    e.preventDefault();
    if (!muridIdAbsen) return alert('Pilih nama murid terlebih dahulu!');
    const muridObj = daftarMurid.find((m) => m.id === muridIdAbsen);
    const sekarang = new Date();
    const waktuStr = sekarang.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const tanggalStr = sekarang.toLocaleDateString('id-ID');

    const dataBaru = {
      namaMurid: muridObj.nama,
      nomorWa: muridObj.nomorWa,
      kelas: muridObj.kelas,
      status: statusAbsen,
      penjemput: statusAbsen === 'Pulang (Dijemput)' ? penjemput : '-',
      waktu: waktuStr,
      tanggal: tanggalStr,
      olehTutor: user.username,
      dibuatPada: sekarang,
    };

    setLoading(true);
    await addDoc(collection(db, 'absensi'), dataBaru);
    setPenjemput('');
    setLoading(false);

    if (autoKirimWaAbsen) {
      kirimPesanWhatsApp(muridObj.nomorWa, formatPesanAbsensi(dataBaru));
    }
  };

  // --- Fungsi Aksi: Input Perkembangan Belajar Terpadu (Semua Poin Sekaligus) ---
  const handleGantiJenjang = (jenjangBaru) => {
    setJenjangTerpilih(jenjangBaru);
    setIsianMapel(buatStateIsianMapel(jenjangBaru));
  };

  const handleUbahIsianMapel = (mapel, field, value) => {
    setIsianMapel((prev) => ({
      ...prev,
      [mapel]: {
        ...prev[mapel],
        [field]: value,
      },
    }));
  };

  const handleTambahPerkembangan = async (e) => {
    e.preventDefault();
    if (!muridIdPerkembangan) return alert('Pilih nama siswa terlebih dahulu!');

    const daftarMapelAktif = MAPEL_BY_JENJANG[jenjangTerpilih];
    const mapelKosong = daftarMapelAktif.filter(
      (m) => !isianMapel[m]?.nilai?.trim()
    );

    if (mapelKosong.length > 0) {
      return alert(
        `Harap isi nilai/capaian untuk semua indikator ${jenjangTerpilih}.\nBelum diisi: ${mapelKosong.join(
          ', '
        )}`
      );
    }

    const muridObj = daftarMurid.find((m) => m.id === muridIdPerkembangan);
    const tanggalStr = new Date().toLocaleDateString('id-ID');

    const daftarPoin = daftarMapelAktif.map((mapel) => ({
      mapel,
      nilai: isianMapel[mapel].nilai.trim(),
      catatan: isianMapel[mapel].catatan.trim(),
    }));

    const dataBaru = {
      namaMurid: muridObj.nama,
      nomorWa: muridObj.nomorWa,
      jenjang: jenjangTerpilih,
      daftarPoin,
      evaluasiUmum: evaluasiUmum.trim(),
      olehTutor: user.username,
      tanggal: tanggalStr,
      dibuatPada: new Date(),
    };

    setLoading(true);
    await addDoc(collection(db, 'perkembangan'), dataBaru);
    setIsianMapel(buatStateIsianMapel(jenjangTerpilih));
    setEvaluasiUmum('');
    setLoading(false);

    if (autoKirimWaPerkembangan) {
      kirimPesanWhatsApp(muridObj.nomorWa, formatPesanPerkembangan(dataBaru));
    }
  };

  // --- Fungsi Aksi: Simpan SPP & Auto WA ---
  const handleTambahSpp = async (e) => {
    e.preventDefault();
    if (!muridTerpilihSpp || !nominal)
      return alert('Pilih murid dan isi nominal!');
    const muridObj = daftarMurid.find((m) => m.id === muridTerpilihSpp);

    const dataBaru = {
      tipe: 'Pemasukan',
      namaMurid: muridObj.nama,
      nomorWa: muridObj.nomorWa,
      bulan: bulanSpp,
      status: statusBayar,
      keterangan: `SPP ${bulanSpp} (${statusBayar}) - ${muridObj.nama}`,
      nominal: Number(nominal),
      dibuatPada: new Date(),
    };

    setLoading(true);
    await addDoc(collection(db, 'keuangan'), dataBaru);
    setNominal('');
    setLoading(false);

    if (autoKirimWaInvoice) {
      kirimPesanWhatsApp(muridObj.nomorWa, formatPesanInvoice(dataBaru));
    }
  };

  const toggleStatusBayarSpp = async (item) => {
    const statusBaru = item.status === 'Lunas' ? 'Belum Lunas' : 'Lunas';
    await updateDoc(doc(db, 'keuangan', item.id), {
      status: statusBaru,
      keterangan: `SPP ${item.bulan} (${statusBaru}) - ${item.namaMurid}`,
    });
  };

  // --- Fungsi Aksi: Simpan Pengeluaran Tracker Kebutuhan ---
  const handleTambahOperasional = async (e) => {
    e.preventDefault();
    if (!keteranganPengeluaran || !nominal)
      return alert('Isi keperluan dan nominal!');
    setLoading(true);
    await addDoc(collection(db, 'keuangan'), {
      tipe: 'Pengeluaran',
      bulan: bulanPengeluaran,
      keterangan: keteranganPengeluaran,
      nominal: Number(nominal),
      dibuatPada: new Date(),
    });
    setKeteranganPengeluaran('');
    setNominal('');
    setLoading(false);
  };

  // --- Fungsi Aksi: Tracker Jadwal & Pengganti Tutor ---
  const handleTambahJadwal = async (e) => {
    e.preventDefault();
    if (!kelasJadwal || !tutorUtama || !tutorPengganti)
      return alert('Lengkapi data jadwal!');
    setLoading(true);
    await addDoc(collection(db, 'jadwal_tutor'), {
      hari: hariJadwal,
      jam: jamJadwal,
      kelas: kelasJadwal,
      tutorUtama,
      tutorPengganti,
      isBerhalangan: false,
      dibuatPada: new Date(),
    });
    setKelasJadwal('');
    setLoading(false);
  };

  const toggleStatusTutor = async (jadwal) => {
    await updateDoc(doc(db, 'jadwal_tutor', jadwal.id), {
      isBerhalangan: !jadwal.isBerhalangan,
    });
  };

  const handleHapus = async (koleksi, id) => {
    if (window.confirm('Yakin ingin menghapus data ini?')) {
      await deleteDoc(doc(db, koleksi, id));
    }
  };

  // --- Perhitungan Keuangan & Grafik ---
  const totalPemasukan = daftarKeuangan
    .filter((i) => i.tipe === 'Pemasukan' && i.status === 'Lunas')
    .reduce((acc, i) => acc + i.nominal, 0);

  const totalPiutangSpp = daftarKeuangan
    .filter((i) => i.tipe === 'Pemasukan' && i.status === 'Belum Lunas')
    .reduce((acc, i) => acc + i.nominal, 0);

  const totalPengeluaran = daftarKeuangan
    .filter((i) => i.tipe === 'Pengeluaran')
    .reduce((acc, i) => acc + i.nominal, 0);

  const labaBersih = totalPemasukan - totalPengeluaran;
  const isUntung = labaBersih >= 0;

  const dataBulanan = DAFTAR_BULAN.map((bulan) => {
    const masuk = daftarKeuangan
      .filter(
        (i) =>
          i.tipe === 'Pemasukan' &&
          i.status === 'Lunas' &&
          (i.bulan || 'Januari') === bulan
      )
      .reduce((sum, i) => sum + i.nominal, 0);
    const keluar = daftarKeuangan
      .filter(
        (i) => i.tipe === 'Pengeluaran' && (i.bulan || 'Januari') === bulan
      )
      .reduce((sum, i) => sum + i.nominal, 0);
    return {
      bulan,
      singkatan: bulan.slice(0, 3),
      masuk,
      keluar,
      bersih: masuk - keluar,
    };
  });

  const maxNominalGrafik = Math.max(
    ...dataBulanan.map((d) => Math.max(d.masuk, d.keluar)),
    100000
  );

  const buatSaranOtomatis = () => {
    const saran = [];
    if (totalPemasukan === 0 && totalPengeluaran === 0) {
      saran.push(
        'Mulai catat tagihan SPP lunas di menu Invoice dan pengeluaran di Tracker Kebutuhan agar grafik mulai memetakan arus kas.'
      );
      return saran;
    }
    if (labaBersih < 0) {
      saran.push(
        `⚠️ Peringatan Rugi: Pengeluaran melebihi pemasukan sebesar Rp ${Math.abs(
          labaBersih
        ).toLocaleString(
          'id-ID'
        )}. Tunda pembelian perlengkapan non-mendesak di Tracker Kebutuhan.`
      );
    } else if (totalPemasukan > 0 && totalPengeluaran / totalPemasukan > 0.6) {
      saran.push(
        `📊 Rasio Pengeluaran Tinggi (${Math.round(
          (totalPengeluaran / totalPemasukan) * 100
        )}% dari pemasukan). Usahakan menekan biaya operasional di bawah 50% agar margin keuntungan lebih sehat.`
      );
    } else {
      saran.push(
        '✅ Margin Keuntungan Sehat: Pertahankan efisiensi biaya operasional saat ini dan sisihkan sebagian laba bersih untuk dana cadangan bimbingan.'
      );
    }

    if (totalPiutangSpp > 0) {
      saran.push(
        `📲 Potensi Peningkatan Kurva: Terdapat tagihan SPP "Belum Lunas" senilai Rp ${totalPiutangSpp.toLocaleString(
          'id-ID'
        )}. Segera kirim pengingat via WhatsApp di menu Invoice untuk menaikkan kurva pemasukan bulan ini.`
      );
    }

    const bulanAktif = dataBulanan.filter((d) => d.masuk > 0 || d.keluar > 0);
    if (bulanAktif.length >= 2) {
      const bulanLalu = bulanAktif[bulanAktif.length - 2];
      const bulanIni = bulanAktif[bulanAktif.length - 1];
      if (bulanIni.bersih < bulanLalu.bersih) {
        saran.push(
          `📉 Tren Kurva Menurun: Laba bersih bulan ${bulanIni.bulan} lebih rendah dibanding ${bulanLalu.bulan}. Pertimbangkan membuka program kelas tambahan untuk menstabilkan kurva.`
        );
      } else if (bulanIni.bersih > bulanLalu.bersih) {
        saran.push(
          `📈 Tren Kurva Meningkat: Laba bersih naik dari ${bulanLalu.bulan} ke ${bulanIni.bulan}. Pertahankan kualitas laporan perkembangan siswa agar retensi murid tetap tinggi.`
        );
      }
    }
    return saran;
  };

  // Pengaturan Menu Berdasarkan Role
  const menuItems = [
    { id: 'Home', label: 'Beranda', roles: ['Admin', 'Tutor'] },
    { id: 'TrackerPendapatan', label: 'Tracker Pendapatan', roles: ['Admin'] },
    { id: 'Classes', label: 'Data Murid & Kelas', roles: ['Admin', 'Tutor'] },
    {
      id: 'Absensi',
      label: 'Kehadiran & Kepulangan',
      roles: ['Admin', 'Tutor'],
    },
    {
      id: 'Perkembangan',
      label: 'Perkembangan Belajar',
      roles: ['Admin', 'Tutor'],
    },
    {
      id: 'TrackerTutor',
      label: 'Tracker & Jadwal Tutor',
      roles: ['Admin', 'Tutor'],
    },
    { id: 'Invoice', label: 'Invoice & WA Tagihan', roles: ['Admin'] },
    { id: 'Operasional', label: 'Tracker Kebutuhan', roles: ['Admin'] },
  ];

  const allowedMenus = menuItems.filter((m) => m.roles.includes(user.role));

  return (
    <div style={styles.dashboardContainer}>
      {/* Sidebar Navigasi */}
      <nav style={styles.sidebar}>
        <h3 style={styles.sidebarTitle}>Kelas.kita</h3>
        <p style={styles.userInfo}>
          Halo, <b>{user.username}</b>
          <br />
          <span style={styles.badgeRole}>{user.role}</span>
        </p>

        <ul style={styles.menuList}>
          {allowedMenus.map((menu) => (
            <li
              key={menu.id}
              style={{
                ...styles.menuItem,
                backgroundColor:
                  activeMenu === menu.id ? '#28a745' : 'transparent',
                color: activeMenu === menu.id ? '#fff' : '#333',
                fontWeight: activeMenu === menu.id ? 'bold' : 'normal',
              }}
              onClick={() => setActiveMenu(menu.id)}
            >
              {menu.label}
            </li>
          ))}
        </ul>

        <button onClick={onLogout} style={styles.logoutButton}>
          Keluar
        </button>
      </nav>

      {/* Konten Utama */}
      <main style={styles.mainContent}>
        <h2 style={{ marginTop: 0 }}>
          {allowedMenus.find((m) => m.id === activeMenu)?.label}
        </h2>

        {/* 1. BERANDA */}
        {activeMenu === 'Home' && (
          <div>
            <div style={styles.contentCard}>
              <p>
                Selamat datang di dashboard <b>kelas.kita</b>.
              </p>
              <p>
                Total Murid Aktif: <b>{daftarMurid.length} siswa</b> | Absensi
                Tercatat: <b>{daftarAbsensi.length}</b> | Rapor Perkembangan:{' '}
                <b>{daftarPerkembangan.length}</b>
              </p>
            </div>

            {user.role === 'Admin' && (
              <div
                style={{
                  ...styles.contentCard,
                  backgroundColor: '#eef6ff',
                  borderColor: '#b8daff',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  <div>
                    <h4 style={{ margin: '0 0 8px 0' }}>
                      Ringkasan Cepat Keuangan
                    </h4>
                    <p style={{ margin: '4px 0', color: 'green' }}>
                      Pemasukan SPP Lunas:{' '}
                      <b>Rp {totalPemasukan.toLocaleString('id-ID')}</b>
                    </p>
                    <p style={{ margin: '4px 0', color: 'red' }}>
                      Pengeluaran Kebutuhan:{' '}
                      <b>Rp {totalPengeluaran.toLocaleString('id-ID')}</b>
                    </p>
                    <p style={{ margin: '8px 0 0 0', fontWeight: 'bold' }}>
                      Status:{' '}
                      <span style={{ color: isUntung ? 'green' : 'red' }}>
                        {isUntung ? 'UNTUNG' : 'RUGI'} Rp{' '}
                        {Math.abs(labaBersih).toLocaleString('id-ID')}
                      </span>
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveMenu('TrackerPendapatan')}
                    style={styles.button}
                  >
                    📊 Buka Grafik Tracker Pendapatan →
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. TRACKER PENDAPATAN (ADMIN) */}
        {activeMenu === 'TrackerPendapatan' && user.role === 'Admin' && (
          <div>
            <div style={styles.gridStats}>
              <div
                style={{ ...styles.statBox, borderLeft: '4px solid #28a745' }}
              >
                <small style={{ color: '#666' }}>Pendapatan SPP (Lunas)</small>
                <h3 style={{ margin: '5px 0 0 0', color: '#28a745' }}>
                  Rp {totalPemasukan.toLocaleString('id-ID')}
                </h3>
                <small style={{ color: '#888', fontSize: '11px' }}>
                  Piutang belum lunas: Rp{' '}
                  {totalPiutangSpp.toLocaleString('id-ID')}
                </small>
              </div>
              <div
                style={{ ...styles.statBox, borderLeft: '4px solid #dc3545' }}
              >
                <small style={{ color: '#666' }}>
                  Pengeluaran (Tracker Kebutuhan)
                </small>
                <h3 style={{ margin: '5px 0 0 0', color: '#dc3545' }}>
                  Rp {totalPengeluaran.toLocaleString('id-ID')}
                </h3>
                <small style={{ color: '#888', fontSize: '11px' }}>
                  Total biaya operasional tercatat
                </small>
              </div>
              <div
                style={{
                  ...styles.statBox,
                  borderLeft: isUntung
                    ? '4px solid #007bff'
                    : '4px solid #ff9800',
                  backgroundColor: isUntung ? '#f0f8ff' : '#fff8e1',
                }}
              >
                <small style={{ color: '#555', fontWeight: 'bold' }}>
                  STATUS: {isUntung ? '🟢 UNTUNG' : '🔴 RUGI'}
                </small>
                <h3
                  style={{
                    margin: '5px 0 0 0',
                    color: isUntung ? '#0056b3' : '#d84315',
                  }}
                >
                  {isUntung ? '+' : '-'} Rp{' '}
                  {Math.abs(labaBersih).toLocaleString('id-ID')}
                </h3>
              </div>
            </div>

            <div style={styles.contentCard}>
              <h4 style={{ margin: '0 0 15px 0' }}>
                Diagram Batang & Kurva Arus Kas Bulanan
              </h4>
              <div style={{ overflowX: 'auto' }}>
                <svg
                  viewBox="0 0 720 260"
                  style={{
                    width: '100%',
                    minWidth: '600px',
                    height: '260px',
                    backgroundColor: '#fff',
                    border: '1px solid #eee',
                    borderRadius: '6px',
                  }}
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                    const y = 210 - ratio * 170;
                    return (
                      <g key={idx}>
                        <line
                          x1="55"
                          y1={y}
                          x2="700"
                          y2={y}
                          stroke="#f0f0f0"
                          strokeWidth="1"
                        />
                        <text
                          x="50"
                          y={y + 4}
                          fontSize="10"
                          fill="#888"
                          textAnchor="end"
                        >
                          {Math.round((maxNominalGrafik * ratio) / 1000)}k
                        </text>
                      </g>
                    );
                  })}
                  {dataBulanan.map((d, i) => {
                    const xCenter = 82 + i * 53;
                    const tinggiMasuk = (d.masuk / maxNominalGrafik) * 170;
                    const tinggiKeluar = (d.keluar / maxNominalGrafik) * 170;
                    return (
                      <g key={d.bulan}>
                        <rect
                          x={xCenter - 14}
                          y={210 - tinggiMasuk}
                          width="12"
                          height={Math.max(tinggiMasuk, 2)}
                          fill="#28a745"
                          rx="2"
                        />
                        <rect
                          x={xCenter + 2}
                          y={210 - tinggiKeluar}
                          width="12"
                          height={Math.max(tinggiKeluar, 2)}
                          fill="#dc3545"
                          rx="2"
                        />
                        <text
                          x={xCenter}
                          y="232"
                          fontSize="11"
                          fill="#444"
                          textAnchor="middle"
                          fontWeight="bold"
                        >
                          {d.singkatan}
                        </text>
                      </g>
                    );
                  })}
                  <polyline
                    fill="none"
                    stroke="#007bff"
                    strokeWidth="2.5"
                    points={dataBulanan
                      .map(
                        (d, i) =>
                          `${82 + i * 53},${
                            210 -
                            (Math.max(d.bersih, 0) / maxNominalGrafik) * 170
                          }`
                      )
                      .join(' ')}
                  />
                  {dataBulanan.map((d, i) => (
                    <circle
                      key={i}
                      cx={82 + i * 53}
                      cy={
                        210 - (Math.max(d.bersih, 0) / maxNominalGrafik) * 170
                      }
                      r="4"
                      fill="#007bff"
                      stroke="#fff"
                      strokeWidth="1.5"
                    />
                  ))}
                </svg>
              </div>
            </div>

            <div
              style={{
                ...styles.contentCard,
                backgroundColor: '#f4fbf7',
                borderColor: '#b7ebc6',
              }}
            >
              <h4 style={{ margin: '0 0 10px 0', color: '#155724' }}>
                💡 Saran Otomatis Stabilisasi & Peningkatan Pendapatan
              </h4>
              <ul
                style={{
                  margin: 0,
                  paddingLeft: '20px',
                  lineHeight: '1.6',
                  fontSize: '14px',
                }}
              >
                {buatSaranOtomatis().map((teks, idx) => (
                  <li key={idx} style={{ marginBottom: '6px' }}>
                    {teks}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* 3. DATA MURID */}
        {activeMenu === 'Classes' && (
          <div>
            {user.role === 'Admin' && (
              <div style={styles.contentCard}>
                <h4 style={{ marginTop: 0 }}>Tambah Murid Baru</h4>
                <form onSubmit={handleTambahMurid} style={styles.formInline}>
                  <input
                    type="text"
                    placeholder="Nama Lengkap Ananda"
                    value={namaMurid}
                    onChange={(e) => setNamaMurid(e.target.value)}
                    style={styles.input}
                  />
                  <input
                    type="text"
                    placeholder="No. WA Wali (contoh: 08123456789)"
                    value={nomorWa}
                    onChange={(e) => setNomorWa(e.target.value)}
                    style={styles.input}
                  />
                  <input
                    type="text"
                    placeholder="Kelas / Jenjang (misal: TK B atau Kelas 4 SD)"
                    value={kelas}
                    onChange={(e) => setKelas(e.target.value)}
                    style={styles.input}
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    style={styles.button}
                  >
                    Simpan Murid
                  </button>
                </form>
              </div>
            )}

            <div style={styles.contentCard}>
              <h4 style={{ marginTop: 0 }}>Daftar Murid Terdaftar</h4>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.trHead}>
                    <th style={styles.th}>Nama Ananda</th>
                    <th style={styles.th}>Kelas</th>
                    <th style={styles.th}>No. WhatsApp Wali</th>
                    {user.role === 'Admin' && <th style={styles.th}>Aksi</th>}
                  </tr>
                </thead>
                <tbody>
                  {daftarMurid.map((m) => (
                    <tr key={m.id} style={styles.trBody}>
                      <td style={styles.td}>{m.nama}</td>
                      <td style={styles.td}>{m.kelas}</td>
                      <td style={styles.td}>{m.nomorWa}</td>
                      {user.role === 'Admin' && (
                        <td style={styles.td}>
                          <button
                            onClick={() => handleHapus('murid', m.id)}
                            style={styles.deleteBtn}
                          >
                            Hapus
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. KEHADIRAN & KEPULANGAN + AUTO WHATSAPP WALI MURID */}
        {activeMenu === 'Absensi' && (
          <div>
            <div style={styles.contentCard}>
              <h4 style={{ marginTop: 0 }}>
                Catat Kehadiran & Kepulangan Siswa
              </h4>
              <form onSubmit={handleTambahAbsensi} style={styles.formInline}>
                <select
                  value={muridIdAbsen}
                  onChange={(e) => setMuridIdAbsen(e.target.value)}
                  style={styles.input}
                >
                  <option value="">-- Pilih Nama Murid --</option>
                  {daftarMurid.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nama} ({m.kelas}) - WA: {m.nomorWa}
                    </option>
                  ))}
                </select>

                <select
                  value={statusAbsen}
                  onChange={(e) => setStatusAbsen(e.target.value)}
                  style={styles.input}
                >
                  <option value="Hadir (Datang)">
                    🟢 Hadir (Tiba di Kelas)
                  </option>
                  <option value="Pulang (Dijemput)">
                    🔵 Pulang (Selesai Belajar / Dijemput)
                  </option>
                  <option value="Izin / Sakit">🟡 Izin / Sakit</option>
                </select>

                {statusAbsen === 'Pulang (Dijemput)' && (
                  <input
                    type="text"
                    placeholder="Dijemput oleh siapa? (misal: Ayah / Ibu / Ojek)"
                    value={penjemput}
                    onChange={(e) => setPenjemput(e.target.value)}
                    style={styles.input}
                  />
                )}

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '13px',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={autoKirimWaAbsen}
                    onChange={(e) => setAutoKirimWaAbsen(e.target.checked)}
                  />
                  📲 Otomatis buka WhatsApp wali murid setelah simpan
                </label>

                <button type="submit" disabled={loading} style={styles.button}>
                  {autoKirimWaAbsen
                    ? 'Simpan & Kirim Notifikasi WA'
                    : 'Simpan Absensi'}
                </button>
              </form>
            </div>

            <div style={styles.contentCard}>
              <h4 style={{ marginTop: 0 }}>
                Riwayat Kehadiran & Kepulangan Hari Ini
              </h4>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.trHead}>
                    <th style={styles.th}>Waktu</th>
                    <th style={styles.th}>Nama Murid</th>
                    <th style={styles.th}>Status</th>
                    <th style={styles.th}>Keterangan</th>
                    <th style={styles.th}>Kirim Ulang WA</th>
                  </tr>
                </thead>
                <tbody>
                  {daftarAbsensi.map((a) => (
                    <tr key={a.id} style={styles.trBody}>
                      <td style={styles.td}>
                        <b>{a.waktu}</b>
                        <br />
                        <small>{a.tanggal}</small>
                      </td>
                      <td style={styles.td}>
                        <b>{a.namaMurid}</b>
                        <br />
                        <small>{a.kelas}</small>
                      </td>
                      <td style={styles.td}>
                        <span
                          style={{
                            padding: '3px 8px',
                            borderRadius: '4px',
                            fontSize: '12px',
                            fontWeight: 'bold',
                            backgroundColor: a.status.includes('Hadir')
                              ? '#d4edda'
                              : a.status.includes('Pulang')
                              ? '#cce5ff'
                              : '#fff3cd',
                            color: a.status.includes('Hadir')
                              ? '#155724'
                              : a.status.includes('Pulang')
                              ? '#004085'
                              : '#856404',
                          }}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td style={styles.td}>
                        {a.penjemput !== '-'
                          ? `Penjemput: ${a.penjemput}`
                          : `Dicatat: ${a.olehTutor}`}
                      </td>
                      <td style={styles.td}>
                        <button
                          onClick={() =>
                            kirimPesanWhatsApp(a.nomorWa, formatPesanAbsensi(a))
                          }
                          style={styles.waBtn}
                        >
                          📲 Kirim WA
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 5. PERKEMBANGAN BELAJAR (SEMUA POIN INDIKATOR / MAPEL SEKALIGUS) */}
        {activeMenu === 'Perkembangan' && (
          <div>
            <div style={styles.contentCard}>
              <h4 style={{ marginTop: 0 }}>
                Input Rapor Perkembangan Keseluruhan Siswa
              </h4>
              <form
                onSubmit={handleTambahPerkembangan}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '15px',
                  maxWidth: '680px',
                }}
              >
                {/* Langkah 1: Pilih Nama Siswa */}
                <div>
                  <label style={styles.labelForm}>1. Pilih Nama Siswa</label>
                  <select
                    value={muridIdPerkembangan}
                    onChange={(e) => setMuridIdPerkembangan(e.target.value)}
                    style={{ ...styles.input, width: '100%' }}
                  >
                    <option value="">-- Pilih Nama Murid --</option>
                    {daftarMurid.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nama} ({m.kelas}) - WA: {m.nomorWa}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Langkah 2: Pilih Jenjang (Otomatis menyesuaikan poin indikator di bawahnya) */}
                <div>
                  <label style={styles.labelForm}>
                    2. Pilih Jenjang Pendidikan
                  </label>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={() => handleGantiJenjang('TK')}
                      style={{
                        flex: 1,
                        padding: '12px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '14px',
                        border:
                          jenjangTerpilih === 'TK'
                            ? '2px solid #28a745'
                            : '1px solid #ccc',
                        backgroundColor:
                          jenjangTerpilih === 'TK' ? '#d4edda' : '#fff',
                        fontWeight:
                          jenjangTerpilih === 'TK' ? 'bold' : 'normal',
                      }}
                    >
                      🧸 Jenjang TK (7 Aspek Indikator)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGantiJenjang('SD')}
                      style={{
                        flex: 1,
                        padding: '12px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '14px',
                        border:
                          jenjangTerpilih === 'SD'
                            ? '2px solid #007bff'
                            : '1px solid #ccc',
                        backgroundColor:
                          jenjangTerpilih === 'SD' ? '#cce5ff' : '#fff',
                        fontWeight:
                          jenjangTerpilih === 'SD' ? 'bold' : 'normal',
                      }}
                    >
                      📚 Jenjang SD / MI (14 Mata Pelajaran)
                    </button>
                  </div>
                </div>

                {/* Langkah 3: Seluruh Poin Indikator / Mapel Muncul Otomatis untuk Diisi Semua */}
                <div
                  style={{
                    backgroundColor: '#fff',
                    padding: '15px',
                    borderRadius: '8px',
                    border: '1px solid #ddd',
                  }}
                >
                  <h4
                    style={{
                      margin: '0 0 10px 0',
                      color: jenjangTerpilih === 'TK' ? '#155724' : '#004085',
                    }}
                  >
                    3. Isian Poin Indikator Jenjang {jenjangTerpilih} (Wajib
                    Diisi Semua)
                  </h4>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    {MAPEL_BY_JENJANG[jenjangTerpilih].map((mapel, index) => (
                      <div
                        key={mapel}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1.2fr 1fr 1.5fr',
                          gap: '8px',
                          alignItems: 'center',
                          paddingBottom: '8px',
                          borderBottom: '1px solid #f0f0f0',
                        }}
                      >
                        <span style={{ fontSize: '13px', fontWeight: 'bold' }}>
                          {index + 1}. {mapel}
                        </span>
                        <input
                          type="text"
                          placeholder={
                            jenjangTerpilih === 'TK'
                              ? 'Capaian (misal: BSB / Baik)'
                              : 'Nilai (misal: 90 / A)'
                          }
                          value={isianMapel[mapel]?.nilai || ''}
                          onChange={(e) =>
                            handleUbahIsianMapel(mapel, 'nilai', e.target.value)
                          }
                          style={{
                            ...styles.input,
                            padding: '8px',
                            fontSize: '13px',
                          }}
                        />
                        <input
                          type="text"
                          placeholder="Catatan singkat (opsional)"
                          value={isianMapel[mapel]?.catatan || ''}
                          onChange={(e) =>
                            handleUbahIsianMapel(
                              mapel,
                              'catatan',
                              e.target.value
                            )
                          }
                          style={{
                            ...styles.input,
                            padding: '8px',
                            fontSize: '13px',
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Langkah 4: Catatan Evaluasi Keseluruhan */}
                <div>
                  <label style={styles.labelForm}>
                    4. Catatan Evaluasi Umum & Sikap Belajar
                  </label>
                  <textarea
                    placeholder="Tuliskan kesimpulan perkembangan ananda secara keseluruhan..."
                    value={evaluasiUmum}
                    onChange={(e) => setEvaluasiUmum(e.target.value)}
                    style={{
                      ...styles.input,
                      width: '100%',
                      minHeight: '65px',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '13px',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={autoKirimWaPerkembangan}
                    onChange={(e) =>
                      setAutoKirimWaPerkembangan(e.target.checked)
                    }
                  />
                  📲 Otomatis kirim seluruh poin rapor ke WhatsApp wali murid
                  setelah simpan
                </label>

                <button type="submit" disabled={loading} style={styles.button}>
                  {autoKirimWaPerkembangan
                    ? 'Simpan & Kirim Rapor Lengkap WA'
                    : 'Simpan Rapor Lengkap'}
                </button>
              </form>
            </div>

            <div style={styles.contentCard}>
              <h4 style={{ marginTop: 0 }}>
                Riwayat Rapor Perkembangan Keseluruhan
              </h4>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.trHead}>
                    <th style={styles.th}>Tanggal & Siswa</th>
                    <th style={styles.th}>Rincian Poin Indikator / Mapel</th>
                    <th style={styles.th}>Evaluasi & Aksi WA</th>
                  </tr>
                </thead>
                <tbody>
                  {daftarPerkembangan.map((p) => (
                    <tr key={p.id} style={styles.trBody}>
                      <td style={styles.td}>
                        <b>{p.namaMurid}</b>
                        <br />
                        <small>{p.tanggal}</small>
                        <br />
                        {p.jenjang && (
                          <span
                            style={{
                              display: 'inline-block',
                              marginTop: '4px',
                              backgroundColor:
                                p.jenjang === 'TK' ? '#d4edda' : '#e3f2fd',
                              color: p.jenjang === 'TK' ? '#155724' : '#0d47a1',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: 'bold',
                            }}
                          >
                            Jenjang {p.jenjang}
                          </span>
                        )}
                      </td>
                      <td style={styles.td}>
                        {Array.isArray(p.daftarPoin) ? (
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '5px',
                            }}
                          >
                            {p.daftarPoin.map((item, idx) => (
                              <span
                                key={idx}
                                style={{
                                  backgroundColor: '#f1f3f5',
                                  padding: '3px 7px',
                                  borderRadius: '4px',
                                  fontSize: '12px',
                                }}
                              >
                                <b>{item.mapel}:</b> {item.nilai}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span>
                            <b>{p.mapel}:</b> {p.nilai}
                          </span>
                        )}
                      </td>
                      <td style={styles.td}>
                        <div style={{ fontSize: '12px', marginBottom: '6px' }}>
                          {p.evaluasiUmum || p.catatan || '-'} <br />
                          <small style={{ color: '#666' }}>
                            Oleh: {p.olehTutor}
                          </small>
                        </div>
                        <button
                          onClick={() =>
                            kirimPesanWhatsApp(
                              p.nomorWa,
                              formatPesanPerkembangan(p)
                            )
                          }
                          style={styles.waBtn}
                        >
                          📲 Kirim Rapor WA
                        </button>{' '}
                        {user.role === 'Admin' && (
                          <button
                            onClick={() => handleHapus('perkembangan', p.id)}
                            style={styles.deleteBtn}
                          >
                            Hapus
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 6. TRACKER TUTOR & PENGGANTI OTOMATIS */}
        {activeMenu === 'TrackerTutor' && (
          <div>
            {user.role === 'Admin' && (
              <div style={styles.contentCard}>
                <h4 style={{ marginTop: 0 }}>
                  Atur Jadwal & Tutor Cadangan (Admin)
                </h4>
                <form onSubmit={handleTambahJadwal} style={styles.formInline}>
                  <select
                    value={hariJadwal}
                    onChange={(e) => setHariJadwal(e.target.value)}
                    style={styles.input}
                  >
                    {[
                      'Senin',
                      'Selasa',
                      'Rabu',
                      'Kamis',
                      'Jumat',
                      'Sabtu',
                      'Ahad',
                    ].map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Jam (misal: 15:30 - 17:00)"
                    value={jamJadwal}
                    onChange={(e) => setJamJadwal(e.target.value)}
                    style={styles.input}
                  />
                  <input
                    type="text"
                    placeholder="Nama Kelas / Kelompok"
                    value={kelasJadwal}
                    onChange={(e) => setKelasJadwal(e.target.value)}
                    style={styles.input}
                  />
                  <input
                    type="text"
                    placeholder="Nama Tutor Utama"
                    value={tutorUtama}
                    onChange={(e) => setTutorUtama(e.target.value)}
                    style={styles.input}
                  />
                  <input
                    type="text"
                    placeholder="Nama Tutor Pengganti (Otomatis)"
                    value={tutorPengganti}
                    onChange={(e) => setTutorPengganti(e.target.value)}
                    style={styles.input}
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    style={styles.button}
                  >
                    Tambah Jadwal
                  </button>
                </form>
              </div>
            )}

            <div style={styles.contentCard}>
              <h4 style={{ marginTop: 0 }}>
                Status Kehadiran & Pengalihan Tutor Otomatis
              </h4>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.trHead}>
                    <th style={styles.th}>Hari & Jam</th>
                    <th style={styles.th}>Kelas</th>
                    <th style={styles.th}>Tutor Utama</th>
                    <th style={styles.th}>Tutor Bertugas Saat Ini</th>
                    <th style={styles.th}>Kontrol Status</th>
                  </tr>
                </thead>
                <tbody>
                  {daftarJadwal.map((j) => (
                    <tr key={j.id} style={styles.trBody}>
                      <td style={styles.td}>
                        <b>{j.hari}</b>
                        <br />
                        <small>{j.jam}</small>
                      </td>
                      <td style={styles.td}>{j.kelas}</td>
                      <td style={styles.td}>
                        {j.tutorUtama} <br />
                        <span
                          style={{
                            fontSize: '11px',
                            color: j.isBerhalangan ? 'red' : 'green',
                            fontWeight: 'bold',
                          }}
                        >
                          {j.isBerhalangan
                            ? '● Berhalangan Hadir'
                            : '● Hadir Normal'}
                        </span>
                      </td>
                      <td style={styles.td}>
                        {j.isBerhalangan ? (
                          <span
                            style={{
                              backgroundColor: '#fff3cd',
                              color: '#856404',
                              padding: '4px 8px',
                              borderRadius: '4px',
                              fontWeight: 'bold',
                              fontSize: '13px',
                            }}
                          >
                            🔄 Dialihkan ke: {j.tutorPengganti}
                          </span>
                        ) : (
                          <span
                            style={{ color: '#28a745', fontWeight: 'bold' }}
                          >
                            ✅ {j.tutorUtama}
                          </span>
                        )}
                      </td>
                      <td style={styles.td}>
                        <button
                          onClick={() => toggleStatusTutor(j)}
                          style={{
                            padding: '6px 10px',
                            fontSize: '12px',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontWeight: 'bold',
                            backgroundColor: j.isBerhalangan
                              ? '#28a745'
                              : '#ffc107',
                            color: j.isBerhalangan ? '#fff' : '#000',
                          }}
                        >
                          {j.isBerhalangan
                            ? 'Kembalikan ke Utama'
                            : 'Tandai Berhalangan'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. INVOICE & KIRIM TAGIHAN WHATSAPP (KHUSUS ADMIN) */}
        {activeMenu === 'Invoice' && user.role === 'Admin' && (
          <div>
            <div style={styles.contentCard}>
              <h4 style={{ marginTop: 0 }}>
                Buat Tagihan / Catat Pembayaran SPP
              </h4>
              <form onSubmit={handleTambahSpp} style={styles.formInline}>
                <select
                  value={muridTerpilihSpp}
                  onChange={(e) => setMuridTerpilihSpp(e.target.value)}
                  style={styles.input}
                >
                  <option value="">-- Pilih Murid --</option>
                  {daftarMurid.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nama} - {m.nomorWa}
                    </option>
                  ))}
                </select>
                <select
                  value={bulanSpp}
                  onChange={(e) => setBulanSpp(e.target.value)}
                  style={styles.input}
                >
                  {DAFTAR_BULAN.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <select
                  value={statusBayar}
                  onChange={(e) => setStatusBayar(e.target.value)}
                  style={styles.input}
                >
                  <option value="Belum Lunas">Belum Lunas (Tagihan)</option>
                  <option value="Lunas">Lunas (Struk Bukti Bayar)</option>
                </select>
                <input
                  type="number"
                  placeholder="Nominal Rp (misal: 250000)"
                  value={nominal}
                  onChange={(e) => setNominal(e.target.value)}
                  style={styles.input}
                />

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '13px',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={autoKirimWaInvoice}
                    onChange={(e) => setAutoKirimWaInvoice(e.target.checked)}
                  />
                  📲 Otomatis buka WhatsApp wali murid untuk kirim invoice
                  setelah simpan
                </label>

                <button type="submit" disabled={loading} style={styles.button}>
                  {autoKirimWaInvoice
                    ? 'Simpan & Kirim Invoice WA'
                    : 'Simpan Invoice'}
                </button>
              </form>
            </div>

            <div style={styles.contentCard}>
              <h4 style={{ marginTop: 0 }}>Daftar Tagihan & Pembayaran SPP</h4>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.trHead}>
                    <th style={styles.th}>Murid & Bulan</th>
                    <th style={styles.th}>Nominal</th>
                    <th style={styles.th}>Status (Klik untuk Ubah)</th>
                    <th style={styles.th}>Kirim WA & Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {daftarKeuangan
                    .filter((k) => k.tipe === 'Pemasukan')
                    .map((item) => (
                      <tr key={item.id} style={styles.trBody}>
                        <td style={styles.td}>
                          <b>{item.namaMurid}</b>
                          <br />
                          <small>Bulan: {item.bulan}</small>
                        </td>
                        <td style={styles.td}>
                          Rp {item.nominal.toLocaleString('id-ID')}
                        </td>
                        <td style={styles.td}>
                          <button
                            onClick={() => toggleStatusBayarSpp(item)}
                            style={{
                              padding: '4px 10px',
                              borderRadius: '4px',
                              fontSize: '12px',
                              fontWeight: 'bold',
                              border: 'none',
                              cursor: 'pointer',
                              backgroundColor:
                                item.status === 'Lunas' ? '#d4edda' : '#f8d7da',
                              color:
                                item.status === 'Lunas' ? '#155724' : '#721c24',
                            }}
                          >
                            {item.status} ↻
                          </button>
                        </td>
                        <td style={styles.td}>
                          <button
                            onClick={() =>
                              kirimPesanWhatsApp(
                                item.nomorWa,
                                formatPesanInvoice(item)
                              )
                            }
                            style={styles.waBtn}
                          >
                            📲 Kirim WA
                          </button>{' '}
                          <button
                            onClick={() => handleHapus('keuangan', item.id)}
                            style={styles.deleteBtn}
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 8. TRACKER KEBUTUHAN / OPERASIONAL (KHUSUS ADMIN) */}
        {activeMenu === 'Operasional' && user.role === 'Admin' && (
          <div>
            <div style={styles.contentCard}>
              <h4 style={{ marginTop: 0 }}>
                Catat Pengeluaran Tracker Kebutuhan (Operasional)
              </h4>
              <form
                onSubmit={handleTambahOperasional}
                style={styles.formInline}
              >
                <select
                  value={bulanPengeluaran}
                  onChange={(e) => setBulanPengeluaran(e.target.value)}
                  style={styles.input}
                >
                  {DAFTAR_BULAN.map((b) => (
                    <option key={b} value={b}>
                      Bulan: {b}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Keperluan (misal: Beli Spidol & Print Modul)"
                  value={keteranganPengeluaran}
                  onChange={(e) => setKeteranganPengeluaran(e.target.value)}
                  style={styles.input}
                />
                <input
                  type="number"
                  placeholder="Nominal Rp"
                  value={nominal}
                  onChange={(e) => setNominal(e.target.value)}
                  style={styles.input}
                />
                <button
                  type="submit"
                  disabled={loading}
                  style={{ ...styles.button, backgroundColor: '#dc3545' }}
                >
                  Simpan Pengeluaran
                </button>
              </form>
            </div>

            <div style={styles.contentCard}>
              <h4 style={{ marginTop: 0 }}>Riwayat Pengeluaran Kebutuhan</h4>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.trHead}>
                    <th style={styles.th}>Bulan</th>
                    <th style={styles.th}>Keperluan</th>
                    <th style={styles.th}>Nominal</th>
                    <th style={styles.th}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {daftarKeuangan
                    .filter((k) => k.tipe === 'Pengeluaran')
                    .map((item) => (
                      <tr key={item.id} style={styles.trBody}>
                        <td style={styles.td}>
                          <b>{item.bulan || 'Januari'}</b>
                        </td>
                        <td style={styles.td}>{item.keterangan}</td>
                        <td
                          style={{
                            ...styles.td,
                            color: 'red',
                            fontWeight: 'bold',
                          }}
                        >
                          Rp {item.nominal.toLocaleString('id-ID')}
                        </td>
                        <td style={styles.td}>
                          <button
                            onClick={() => handleHapus('keuangan', item.id)}
                            style={styles.deleteBtn}
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// --- Komponen Utama ---
export default function App() {
  const [loggedInUser, setLoggedInUser] = useState(null);
  return (
    <div>
      {!loggedInUser ? (
        <LoginScreen onLogin={setLoggedInUser} />
      ) : (
        <Dashboard user={loggedInUser} onLogout={() => setLoggedInUser(null)} />
      )}
    </div>
  );
}

// --- CSS Styles ---
const styles = {
  loginContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100vh',
    fontFamily: 'sans-serif',
    backgroundColor: '#f4f6f9',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    width: '300px',
    gap: '10px',
    backgroundColor: '#fff',
    padding: '25px',
    borderRadius: '8px',
    boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
  },
  formInline: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    maxWidth: '450px',
  },
  labelForm: {
    display: 'block',
    fontSize: '13px',
    fontWeight: 'bold',
    marginBottom: '5px',
    color: '#333',
  },
  input: {
    padding: '10px',
    fontSize: '14px',
    borderRadius: '4px',
    border: '1px solid #ccc',
    fontFamily: 'sans-serif',
  },
  button: {
    padding: '10px',
    fontSize: '14px',
    backgroundColor: '#28a745',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: 'bold',
  },
  waBtn: {
    padding: '5px 10px',
    fontSize: '12px',
    backgroundColor: '#25D366',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontWeight: 'bold',
  },
  deleteBtn: {
    padding: '5px 8px',
    fontSize: '12px',
    backgroundColor: '#dc3545',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  dashboardContainer: {
    display: 'flex',
    minHeight: '100vh',
    fontFamily: 'sans-serif',
  },
  sidebar: {
    width: '230px',
    backgroundColor: '#f8f9fa',
    padding: '20px',
    borderRight: '1px solid #ddd',
    display: 'flex',
    flexDirection: 'column',
  },
  sidebarTitle: { margin: '0 0 5px 0', color: '#28a745' },
  userInfo: {
    fontSize: '13px',
    color: '#555',
    marginBottom: '20px',
    paddingBottom: '15px',
    borderBottom: '1px solid #ddd',
  },
  badgeRole: {
    display: 'inline-block',
    marginTop: '4px',
    padding: '2px 8px',
    backgroundColor: '#e2e8f0',
    borderRadius: '12px',
    fontSize: '11px',
    fontWeight: 'bold',
  },
  menuList: { listStyleType: 'none', padding: 0, margin: 0, flexGrow: 1 },
  menuItem: {
    padding: '10px 12px',
    margin: '4px 0',
    cursor: 'pointer',
    borderRadius: '6px',
    fontSize: '14px',
  },
  logoutButton: {
    padding: '10px',
    backgroundColor: '#dc3545',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    marginTop: 'auto',
    fontWeight: 'bold',
  },
  mainContent: {
    flexGrow: 1,
    padding: '25px',
    backgroundColor: '#fff',
    overflowX: 'auto',
  },
  contentCard: {
    padding: '20px',
    border: '1px solid #e0e0e0',
    borderRadius: '8px',
    backgroundColor: '#fafafa',
    marginTop: '15px',
  },
  gridStats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
    gap: '15px',
    marginTop: '10px',
  },
  statBox: {
    padding: '16px',
    backgroundColor: '#fff',
    border: '1px solid #e0e0e0',
    borderRadius: '8px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    marginTop: '10px',
    backgroundColor: '#fff',
  },
  trHead: { backgroundColor: '#eee', textAlign: 'left' },
  trBody: { borderBottom: '1px solid #ddd' },
  th: { padding: '10px', borderBottom: '2px solid #ccc', fontSize: '13px' },
  td: { padding: '10px', fontSize: '13px', verticalAlign: 'middle' },
};

