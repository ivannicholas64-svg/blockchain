import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database(path.join(__dirname, 'certichain.db'));

// Buat tabel batches jika belum ada
db.exec(`
  CREATE TABLE IF NOT EXISTS batches (
    id TEXT PRIMARY KEY,
    variety TEXT NOT NULL,
    location TEXT NOT NULL,
    status TEXT DEFAULT 'Menunggu Peninjauan',
    parameters TEXT DEFAULT '[]',
    notes TEXT DEFAULT '',
    wallet_address TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Isi data awal (seed) jika tabel masih kosong
const count = db.prepare('SELECT COUNT(*) as total FROM batches').get().total;
if (count === 0) {
  const insert = db.prepare(`
    INSERT INTO batches (id, variety, location, status, parameters, notes)
    VALUES (@id, @variety, @location, @status, @parameters, @notes)
  `);

  const seedData = [
    {
      id: 'CC-PWC-2026-001',
      variety: 'Beras Pandan Wangi Cianjur',
      location: 'Cianjur, Jawa Barat',
      status: 'Terverifikasi',
      parameters: JSON.stringify(['Bentuk bulir seragam', 'Warna putih transparan', 'Aroma khas alami', 'Uji kadar air (gigit) lulus']),
      notes: 'Sampel lulus pengecekan varietas dan parameter fisik lokal.'
    },
    {
      id: 'CC-DLG-2026-014',
      variety: 'Beras Delanggu',
      location: 'Delanggu, Klaten',
      status: 'Terverifikasi',
      parameters: JSON.stringify(['Bentuk bulir seragam', 'Warna putih transparan', 'Aroma khas alami', 'Uji kadar air (gigit) lulus']),
      notes: 'Bulir bening seragam, kadar air sesuai standar panen Delanggu.'
    },
    {
      id: 'CC-RJL-2026-022',
      variety: 'Beras Rojolele Delanggu',
      location: 'Delanggu, Klaten',
      status: 'Terindikasi Palsu',
      parameters: JSON.stringify(['Aroma khas alami']),
      notes: 'Ditemukan ketidaksesuaian ukuran bulir dan proporsi butir kapur tinggi.'
    },
    {
      id: 'CC-SLK-2026-031',
      variety: 'Beras Solok',
      location: 'Solok, Sumatera Barat',
      status: 'Menunggu Peninjauan',
      parameters: JSON.stringify(['Bentuk bulir seragam', 'Warna putih transparan']),
      notes: 'Data inspeksi awal masuk, menunggu peninjauan lanjutan.'
    },
    {
      id: 'CC-MRS-2026-045',
      variety: 'Beras Merah Mentik Susu',
      location: 'Magelang, Jawa Tengah',
      status: 'Terverifikasi',
      parameters: JSON.stringify(['Bentuk bulir seragam', 'Warna putih transparan', 'Aroma khas alami', 'Uji kadar air (gigit) lulus']),
      notes: 'Seluruh indikator lokal terpenuhi.'
    },
    {
      id: 'CC-PWC-2026-052',
      variety: 'Beras Pandan Wangi Cianjur',
      location: 'Cianjur, Jawa Barat',
      status: 'Terindikasi Palsu',
      parameters: JSON.stringify([]),
      notes: 'Aroma dan bentuk bulir tidak sesuai karakteristik Pandan Wangi asli.'
    }
  ];

  const insertMany = db.transaction((items) => {
    for (const item of items) insert.run(item);
  });
  insertMany(seedData);
}

export default db;