import { createFileRoute, Link, useNavigate, useHydrated } from "@tanstack/react-router";
import { useEffect, useState, useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Search, Check, X, Download, Share2, MapPin, Hash, FileCode, Clock, PenTool, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useCerti, short, type Batch } from "@/lib/certichain";
import { StatusBadge } from "@/components/StatusBadge";
import { toast } from "sonner";

const API_BASE = "http://localhost:3001";

interface DbBatch {
  id: string;
  variety: string;
  location: string;
  status: string;
  parameters: string[];
  notes: string;
  created_at?: string;
}

function mapDbBatchToUi(row: DbBatch, fallback?: Batch, sampleStatus?: Batch["status"]): Batch {
  const params = Array.isArray(row.parameters) ? row.parameters : [];
  const hasParam = (keyword: string) =>
    params.some((p) => p.toLowerCase().includes(keyword.toLowerCase()));

  const isValid = row.status === "valid" || row.status === "Terverifikasi";
  const isFake = row.status === "palsu" || row.status === "Palsu";

  const statusValue: Batch["status"] =
    fallback?.status ??
    (sampleStatus as Batch["status"]) ??
    ("pending" as Batch["status"]);

  const bentuk = params.length > 0 ? hasParam("bentuk") : (fallback?.indikator.bentuk ?? true);
  const warna = params.length > 0 ? hasParam("warna") : (fallback?.indikator.warna ?? true);
  const aroma = params.length > 0 ? hasParam("aroma") : (fallback?.indikator.aroma ?? true);
  const kadarAir = params.length > 0 ? hasParam("kadar air") : (fallback?.indikator.kadarAir ?? true);

  return {
    id: row.id,
    varietas: row.variety || fallback?.varietas || "Beras Lokal",
    status: statusValue,
    tanggalPanen: fallback?.tanggalPanen || row.created_at?.slice(0, 10) || new Date().toISOString().slice(0, 10),
    petani: fallback?.petani || "Kelompok Tani Lokal",
    kelompokTani: fallback?.kelompokTani || "Gapoktan Mitra",
    lokasi: row.location || fallback?.lokasi || "Indonesia",
    bentuk: fallback?.bentuk || (bentuk ? "Bulir utuh & seragam" : "Tidak seragam"),
    warna: fallback?.warna || (warna ? "Putih bening alami" : "Kusam / tidak merata"),
    aroma: fallback?.aroma || (aroma ? "Aroma pandan/lokal khas" : "Tidak terdeteksi aroma khas"),
    indikator: {
      bentuk,
      warna,
      aroma,
      kadarAir,
    },
    ai: fallback?.ai ?? {
      kemurnian: isValid ? 96 : isFake ? 65 : 78,
      panjang: isValid ? 94 : isFake ? 68 : 75,
      kapur: isValid ? 2 : isFake ? 24 : 12,
    },
    txHash: fallback?.txHash || "",
    kontrak: fallback?.kontrak || "CertiRiceRegistry111111111111111111111111111",
    timestamp: row.created_at || fallback?.timestamp || new Date().toISOString(),
    signer: fallback?.signer || "",
  };
}

export const Route = createFileRoute("/verifikasi")({
  validateSearch: (s: Record<string, unknown>) => ({ id: typeof s["id"] === "string" ? s["id"] : undefined }),
  head: () => ({
    meta: [
      { title: "Verifikasi Sertifikat Beras — CertiChain" },
      { name: "description", content: "Cek status keaslian, skor AI, dan bukti blockchain batch beras lokal." },
      { property: "og:title", content: "Verifikasi Sertifikat Beras — CertiChain" },
      { property: "og:description", content: "Cek keaslian batch beras lokal dengan bukti blockchain." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Verifikasi,
});

function Verifikasi() {
  const { id } = Route.useSearch();
  const { findBatch, batches } = useCerti();
  const nav = useNavigate();
  const [q, setQ] = useState(id ?? "");
  const [dbBatches, setDbBatches] = useState<DbBatch[]>([]);
  const qrRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQ(id ?? "");
  }, [id]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/batches`);
        if (!res.ok || !active) return;
        const data = await res.json();
        if (active && Array.isArray(data)) {
          setDbBatches(data);
        }
      } catch {
        // Tetap gunakan data lokal jika backend belum aktif
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const defaultStatus = batches[0]?.status;

  const mergedBatches: Batch[] = (() => {
    const map = new Map<string, Batch>();
    for (const item of batches) {
      map.set(item.id.toLowerCase(), item);
    }
    for (const row of dbBatches) {
      const existing = map.get(row.id.toLowerCase());
      map.set(row.id.toLowerCase(), mapDbBatchToUi(row, existing, defaultStatus));
    }
    return Array.from(map.values());
  })();

  const b = id
    ? mergedBatches.find((x) => x.id.toLowerCase() === id.trim().toLowerCase()) ?? findBatch(id)
    : undefined;

  const unduhQR = () => {
    const c = qrRef.current?.querySelector("canvas");
    if (!c) return;
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `certichain-${b?.id}.png`;
    a.click();
  };
  const hydrated = useHydrated();
  const url = hydrated && b ? `${window.location.origin}/verifikasi?id=${b.id}` : `https://certichain.app/verifikasi?id=${b?.id}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <form onSubmit={(e) => { e.preventDefault(); nav({ to: "/verifikasi", search: { id: q.trim() || undefined } }); }} className="flex gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari ID Batch..." />
        <Button type="submit" className="gap-2"><Search className="h-4 w-4" /> Cari</Button>
      </form>

      {!id && (
        <div className="mt-8">
          <h1 className="text-2xl font-bold">Pilih batch untuk dilihat</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pilih batch beras di bawah untuk melihat status verifikasi, mutu, dan bukti batch.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {mergedBatches.map((x) => (
              <Link key={x.id} to="/verifikasi" search={{ id: x.id }} onClick={() => setQ(x.id)} className="flex items-center justify-between rounded-xl border bg-card p-4 hover:border-primary">
                <div><p className="font-semibold">{x.varietas}</p><p className="font-mono text-xs text-muted-foreground">{x.id}</p></div>
                <StatusBadge status={x.status} />
              </Link>
            ))}
          </div>
        </div>
      )}

      {id && !b && (
        <div className="mt-16 text-center">
          <SearchX className="mx-auto h-12 w-12 text-muted-foreground" />
          <h1 className="mt-4 text-xl font-bold">Batch "{id}" tidak ditemukan</h1>
          <p className="text-muted-foreground">Periksa kembali ID Batch atau hubungi penjual.</p>
        </div>
      )}

      {b && (
        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div className={`rounded-2xl border-2 p-6 ${b.status === "valid" ? "border-success/40 bg-success/5" : b.status === "palsu" ? "border-destructive/40 bg-destructive/5" : "border-warning/50 bg-warning/10"}`}>
              <p className="font-mono text-xs text-muted-foreground">{b.id}</p>
              <h1 className="mt-1 text-2xl font-bold md:text-3xl">{b.varietas}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className={`rounded-lg px-3 py-1.5 font-display text-sm font-bold ${b.status === "valid" ? "bg-success text-success-foreground" : b.status === "palsu" ? "bg-destructive text-destructive-foreground" : "bg-warning text-warning-foreground"}`}>
                  {b.status === "valid" ? "ASLI / VALID" : b.status === "palsu" ? "INDIKASI PALSU / CAMPURAN" : "MENUNGGU PENINJAUAN"}
                </span>
                <span className="text-sm text-muted-foreground">Panen {new Date(b.tanggalPanen).toLocaleDateString("id-ID", { dateStyle: "long" })} · {b.petani}</span>
              </div>
            </div>

            <div className="rounded-2xl border bg-card p-6">
              <h2 className="font-semibold">Indikator Pengetahuan Lokal</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {([["Bentuk bulir", b.indikator.bentuk, b.bentuk], ["Warna putih transparan", b.indikator.warna, b.warna], ["Aroma khas", b.indikator.aroma, b.aroma], ["Uji kadar air", b.indikator.kadarAir, b.indikator.kadarAir ? "±14%, patah bersih" : "Lembek / tinggi"]] as const).map(([l, ok, d]) => (
                  <li key={l} className="flex items-start gap-3 rounded-xl bg-muted p-3">
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${ok ? "bg-success text-success-foreground" : "bg-destructive text-destructive-foreground"}`}>{ok ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}</span>
                    <div><p className="text-sm font-medium">{l}</p><p className="text-xs text-muted-foreground">{d}</p></div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border bg-card p-6">
              <h2 className="font-semibold">Skor Parameter AI</h2>
              <div className="mt-4 space-y-4">
                {[["Skor Kemurnian Bulir", b.ai.kemurnian], ["Konsistensi Panjang", b.ai.panjang], ["Bebas Kapur (Chalkiness)", 100 - b.ai.kapur]].map(([l, v]) => (
                  <div key={l as string}>
                    <div className="mb-1 flex justify-between text-sm"><span>{l}</span><span className="font-mono font-semibold">{v}%</span></div>
                    <Progress value={v as number} />
                  </div>
                ))}
                <p className="text-xs text-muted-foreground">Deteksi kapur: {b.ai.kapur}% bulir berkapur terdeteksi.</p>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-2xl bg-forest p-6 text-forest-foreground">
              <h2 className="font-semibold">Bukti Blockchain</h2>
              <dl className="mt-4 space-y-3 text-sm">
                {[
                  [Hash, "TxHash", b.txHash ? short(b.txHash, 10, 8) : "Belum dicatat"],
                  [FileCode, "Smart Contract", short(b.kontrak, 8, 6)],
                  [Clock, "Stempel Waktu", new Date(b.timestamp).toLocaleString("id-ID")],
                  [MapPin, "Lokasi Asal", `${b.kelompokTani}, ${b.lokasi}`],
                  [PenTool, "Tanda Tangan Validator", b.signer ? short(b.signer, 6, 6) : "-"],
                ].map(([I, l, v]) => {
                  const Icon = I as typeof Hash;
                  return (
                    <div key={l as string} className="flex gap-3">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                      <div className="min-w-0"><dt className="text-xs opacity-60">{l as string}</dt><dd className="break-all font-mono text-xs">{v as string}</dd></div>
                    </div>
                  );
                })}
              </dl>
              <span className="mt-4 inline-block rounded bg-gold/20 px-2 py-0.5 text-[10px] font-bold text-gold">Solana Devnet</span>
            </div>
            <div className="rounded-2xl border bg-card p-6 text-center">
              <h2 className="font-semibold">Kode QR Sertifikat</h2>
              <div ref={qrRef} className="mt-4 inline-block rounded-xl bg-card p-3 ring-1 ring-border">
                {hydrated && <QRCodeCanvas key={url} value={url} size={168} />}
              </div>
              <div className="mt-4 flex gap-2">
                <Button variant="outline" className="flex-1 gap-2" onClick={unduhQR}><Download className="h-4 w-4" /> Unduh</Button>
                <Button className="flex-1 gap-2" onClick={() => { navigator.clipboard.writeText(url); toast.success("Tautan bukti disalin"); }}><Share2 className="h-4 w-4" /> Bagikan</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}