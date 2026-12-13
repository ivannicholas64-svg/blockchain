import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type BatchStatus = "valid" | "palsu" | "menunggu";

export interface Batch {
  id: string;
  varietas: string;
  tanggalPanen: string;
  petani: string;
  kelompokTani: string;
  lokasi: string;
  warna: string;
  aroma: string;
  bentuk: string;
  status: BatchStatus;
  indikator: { bentuk: boolean; warna: boolean; aroma: boolean; kadarAir: boolean };
  ai: { kemurnian: number; panjang: number; kapur: number };
  txHash?: string;
  kontrak: string;
  timestamp: string;
  signer?: string;
}

export interface Inspeksi {
  id: string;
  batchId: string;
  lokasi: string;
  catatan: string;
  bentuk: boolean;
  warna: boolean;
  aroma: boolean;
  kadarAir: boolean;
  tahap: number; // 0..3
  tanggal: string;
}

export const KONTRAK = "CeRT1cHa1n9xVbK3pRqL7mZ2sWdYfH4uJ8nTgE5aQo";

const hex = "0123456789abcdef";
const b58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function randStr(n: number, chars = b58) {
  let s = "";
  for (let i = 0; i < n; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}
export const randHash = () => randStr(64, hex);
export const short = (s?: string, a = 4, b = 4) => (s ? `${s.slice(0, a)}...${s.slice(-b)}` : "-");

export function hitungStatus(b: Pick<Batch, "indikator" | "ai">): BatchStatus {
  const lokal = Object.values(b.indikator).filter(Boolean).length;
  const skor = (b.ai.kemurnian + b.ai.panjang + (100 - b.ai.kapur)) / 3;
  if (lokal >= 3 && skor >= 80) return "valid";
  if (lokal <= 2 || skor < 65) return "palsu";
  return "menunggu";
}

const SEED: Batch[] = [
  { id: "CC-PWC-2026-001", varietas: "Beras Pandan Wangi Cianjur", tanggalPanen: "2026-09-12", petani: "Ujang Supriatna", kelompokTani: "Kelompok Tani Sawah Warungkondang", lokasi: "Cianjur, Jawa Barat", warna: "Putih transparan", aroma: "Pandan kuat", bentuk: "Bulat pendek", status: "valid", indikator: { bentuk: true, warna: true, aroma: true, kadarAir: true }, ai: { kemurnian: 96, panjang: 93, kapur: 4 }, txHash: "4f9a2c7e1b8d3a6f0c5e9b2d7a4f1c8e3b6d9a2f5c8e1b4d7a0f3c6e9b2d5a8f", kontrak: KONTRAK, timestamp: "2026-09-20T08:14:00Z", signer: "7xKXq2mB9vRtLp4sN8cYwZ3jHf6dGe1aU5oTi3mNp" },
  { id: "CC-DLG-2026-014", varietas: "Beras Delanggu", tanggalPanen: "2026-08-30", petani: "Sri Wahyuni", kelompokTani: "Kelompok Tani Ngudi Makmur", lokasi: "Klaten, Jawa Tengah", warna: "Putih bening", aroma: "Wangi lembut", bentuk: "Lonjong sedang", status: "valid", indikator: { bentuk: true, warna: true, aroma: true, kadarAir: false }, ai: { kemurnian: 91, panjang: 88, kapur: 8 }, txHash: "9b1e4d7a2c5f8b1e4d7a0c3f6b9e2d5a8c1f4b7e0d3a6c9f2b5e8d1a4c7f0b3e", kontrak: KONTRAK, timestamp: "2026-09-05T10:02:00Z", signer: "5HgYt8pQ2wE9rT1yU4iO7pA3sD6fG0hJ2kL5zX8cV" },
  { id: "CC-RJL-2026-022", varietas: "Beras Rojolele Delanggu", tanggalPanen: "2026-09-18", petani: "Bambang Hartono", kelompokTani: "Kelompok Tani Sri Rejeki", lokasi: "Klaten, Jawa Tengah", warna: "Putih kusam", aroma: "Lemah / apek", bentuk: "Tidak seragam", status: "palsu", indikator: { bentuk: false, warna: false, aroma: false, kadarAir: true }, ai: { kemurnian: 58, panjang: 61, kapur: 37 }, txHash: "1c4f7b0e3d6a9c2f5b8e1d4a7c0f3b6e9d2a5c8f1b4e7d0a3c6f9b2e5d8a1c4f", kontrak: KONTRAK, timestamp: "2026-09-25T13:40:00Z", signer: "7xKXq2mB9vRtLp4sN8cYwZ3jHf6dGe1aU5oTi3mNp" },
  { id: "CC-SLK-2026-031", varietas: "Beras Solok", tanggalPanen: "2026-10-02", petani: "Rahmat Hidayat", kelompokTani: "Kelompok Tani Saiyo Sakato", lokasi: "Solok, Sumatera Barat", warna: "Putih", aroma: "Netral", bentuk: "Ramping panjang", status: "menunggu", indikator: { bentuk: true, warna: true, aroma: false, kadarAir: true }, ai: { kemurnian: 82, panjang: 79, kapur: 15 }, kontrak: KONTRAK, timestamp: "2026-10-08T09:30:00Z" },
  { id: "CC-MRS-2026-045", varietas: "Beras Merah Mentik Susu", tanggalPanen: "2026-10-10", petani: "Siti Aminah", kelompokTani: "Kelompok Tani Lestari", lokasi: "Magelang, Jawa Tengah", warna: "Putih susu", aroma: "Pandan ringan", bentuk: "Bulat", status: "valid", indikator: { bentuk: true, warna: true, aroma: true, kadarAir: true }, ai: { kemurnian: 94, panjang: 90, kapur: 6 }, txHash: "7e0d3a6c9f2b5e8d1a4c7f0b3e6d9a2c5f8b1e4d7a0c3f6b9e2d5a8c1f4b7e0d", kontrak: KONTRAK, timestamp: "2026-10-15T07:55:00Z", signer: "9PqWe3rT6yU1iO4pA7sD0fG3hJ6kL9zX2cV5bN8mQ" },
  { id: "CC-PWC-2026-052", varietas: "Beras Pandan Wangi Cianjur", tanggalPanen: "2026-10-14", petani: "Asep Saepudin", kelompokTani: "Kelompok Tani Mekar Sari", lokasi: "Cianjur, Jawa Barat", warna: "Putih pekat", aroma: "Pewangi buatan", bentuk: "Campur lonjong", status: "palsu", indikator: { bentuk: false, warna: false, aroma: false, kadarAir: false }, ai: { kemurnian: 49, panjang: 55, kapur: 42 }, txHash: "3a6c9f2b5e8d1a4c7f0b3e6d9a2c5f8b1e4d7a0c3f6b9e2d5a8c1f4b7e0d3a6c", kontrak: KONTRAK, timestamp: "2026-10-20T11:20:00Z", signer: "7xKXq2mB9vRtLp4sN8cYwZ3jHf6dGe1aU5oTi3mNp" },
];

const SEED_INSPEKSI: Inspeksi[] = [
  { id: "INS-001", batchId: "CC-SLK-2026-031", lokasi: "Solok, Sumatera Barat", catatan: "Bulir ramping, aroma kurang khas dibanding musim lalu.", bentuk: true, warna: true, aroma: false, kadarAir: true, tahap: 2, tanggal: "2026-10-08" },
  { id: "INS-002", batchId: "CC-MRS-2026-045", lokasi: "Magelang, Jawa Tengah", catatan: "Semua indikator sesuai, petani menggunakan pengeringan matahari.", bentuk: true, warna: true, aroma: true, kadarAir: true, tahap: 3, tanggal: "2026-10-15" },
];

interface Store {
  batches: Batch[];
  inspeksi: Inspeksi[];
  addBatch: (b: Batch) => void;
  updateBatch: (id: string, patch: Partial<Batch>) => void;
  addInspeksi: (i: Inspeksi) => void;
  findBatch: (id: string) => Batch | undefined;
}

const Ctx = createContext<Store | null>(null);
const KEY = "certichain-v1";

export function CertiProvider({ children }: { children: ReactNode }) {
  const [batches, setBatches] = useState<Batch[]>(SEED);
  const [inspeksi, setInspeksi] = useState<Inspeksi[]>(SEED_INSPEKSI);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.batches) setBatches(d.batches);
        if (d.inspeksi) setInspeksi(d.inspeksi);
      }
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(KEY, JSON.stringify({ batches, inspeksi }));
  }, [batches, inspeksi, loaded]);

  const store: Store = {
    batches,
    inspeksi,
    addBatch: (b) => setBatches((p) => [b, ...p]),
    updateBatch: (id, patch) => setBatches((p) => p.map((b) => (b.id === id ? { ...b, ...patch } : b))),
    addInspeksi: (i) => setInspeksi((p) => [i, ...p]),
    findBatch: (id) => batches.find((b) => b.id.toLowerCase() === id.trim().toLowerCase()),
  };
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useCerti() {
  const c = useContext(Ctx);
  if (!c) throw new Error("CertiProvider missing");
  return c;
}

export const ATURAN = [
  { judul: "Bentuk Bulir Seragam", isi: "Bulir beras asli memiliki ukuran dan bentuk seragam sesuai varietasnya; campuran terlihat dari bulir lonjong dan bulat yang tercampur." },
  { judul: "Warna Putih Transparan", isi: "Beras lokal berkualitas berwarna putih bening/transparan, bukan putih pekat seperti kapur yang menandakan pemutih atau beras patah." },
  { judul: "Aroma Khas Alami", isi: "Varietas seperti Pandan Wangi memiliki aroma pandan alami yang muncul saat digenggam; aroma tajam menyengat menandakan pewangi buatan." },
  { judul: "Uji Kadar Air Gigit", isi: "Bulir digigit: beras kering sempurna terasa keras dan patah bersih (kadar air ±14%), beras lembek menandakan pengeringan buruk." },
  { judul: "Uji Rendam Air", isi: "Rendam segenggam beras; beras asli tenggelam merata dan air tidak keruh berlebihan. Bulir mengapung atau air keruh putih menandakan campuran/pemutih." },
];
