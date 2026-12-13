import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ClipboardEdit, ListChecks, BookOpen, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { DashboardShell } from "@/components/DashboardShell";
import { useCerti, ATURAN, randStr } from "@/lib/certichain";
import { cn } from "@/lib/utils";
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

export const Route = createFileRoute("/mahasiswa")({
  head: () => ({
    meta: [
      { title: "Dashboard Mahasiswa & Inputter Lapangan — CertiChain" },
      { name: "description", content: "Ajukan batch beras baru dan kirim inspeksi lapangan untuk peninjauan." },
      { property: "og:title", content: "Dashboard Mahasiswa — CertiChain" },
      { property: "og:description", content: "Inspeksi lapangan berbasis pengetahuan lokal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Mahasiswa,
});

const TAHAP = ["Menunggu Peninjauan", "Ditinjau", "Analisis AI", "Tercatat Blockchain"];

const DUMMY_VARIETIES = [
  "Beras Pandan Wangi Cianjur",
  "Beras Delanggu",
  "Beras Rojolele Delanggu",
  "Beras Solok",
  "Beras Merah Mentik Susu",
];

function Mahasiswa() {
  const [tab, setTab] = useState("form");
  const [dbBatches, setDbBatches] = useState<DbBatch[]>([]);

  const loadBatches = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/batches`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data)) setDbBatches(data);
    } catch {
      // Tetap lanjut jika server sedang tidak aktif
    }
  };

  useEffect(() => {
    loadBatches();
  }, [tab]);

  return (
    <DashboardShell
      title="Inputter / Mahasiswa"
      active={tab}
      onChange={setTab}
      items={[
        { key: "form", label: "Ajukan Batch & Inspeksi", icon: ClipboardEdit },
        { key: "daftar", label: "Pengiriman Saya", icon: ListChecks },
        { key: "aturan", label: "Panduan Aturan", icon: BookOpen },
      ]}
    >
      {tab === "form" && (
        <FormInspeksi
          dbBatches={dbBatches}
          onDone={() => {
            loadBatches();
            setTab("daftar");
          }}
        />
      )}
      {tab === "daftar" && <Daftar dbBatches={dbBatches} />}
      {tab === "aturan" && <Aturan />}
    </DashboardShell>
  );
}

function FormInspeksi({
  dbBatches,
  onDone,
}: {
  dbBatches: DbBatch[];
  onDone: () => void;
}) {
  const { addInspeksi, batches } = useCerti();
  const [batchId, setBatchId] = useState("");
  const [variety, setVariety] = useState("Beras Pandan Wangi Cianjur");
  const [lokasi, setLokasi] = useState("");
  const [catatan, setCatatan] = useState("");
  const [c, setC] = useState({ bentuk: false, warna: false, aroma: false, kadarAir: false });
  const [submitting, setSubmitting] = useState(false);

  const paramLabels: Record<keyof typeof c, string> = {
    bentuk: "Bentuk bulir seragam",
    warna: "Warna putih transparan",
    aroma: "Aroma khas alami",
    kadarAir: "Uji kadar air (gigit) lulus",
  };

  const options = Array.from(
    new Map([
      ...batches.map((b) => [b.id, b.varietas] as const),
      ...dbBatches.map((b) => [b.id, b.variety] as const),
    ]).entries()
  );

  const fillDummyData = () => {
    const pickedVariety =
      DUMMY_VARIETIES[Math.floor(Math.random() * DUMMY_VARIETIES.length)] ??
      "Beras Pandan Wangi Cianjur";
    const code = pickedVariety.replace(/beras/i, "").trim().slice(0, 3).toUpperCase() || "BRS";
    const generatedId = `CC-${code}-2026-${randStr(3, "0123456789")}`;

    setBatchId(generatedId);
    setVariety(pickedVariety);
    setLokasi("Kec. Delanggu, Kab. Klaten");
    setCatatan(
      `[Data Dummy Uji] Sampel ${pickedVariety} hasil panen lokal siap ditinjau validator sebelum pencatatan Devnet.`
    );
    setC({ bentuk: true, warna: true, aroma: true, kadarAir: true });
    toast.info(`Data dummy batch ${generatedId} terisi`);
  };

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSubmitting(true);

        const cleanId = batchId.trim();
        const inspectionId = `INS-${randStr(3, "0123456789")}`;
        const tanggal = new Date().toISOString().slice(0, 10);
        const selectedParams = (Object.keys(c) as Array<keyof typeof c>)
          .filter((k) => c[k])
          .map((k) => paramLabels[k]);

        addInspeksi({
          id: inspectionId,
          batchId: cleanId,
          lokasi: lokasi.trim(),
          catatan,
          ...c,
          tahap: 0,
          tanggal,
        });

        const matchedBatch = dbBatches.find((b) => b.id.toLowerCase() === cleanId.toLowerCase());
        const combinedNotes = `[${inspectionId} · ${tanggal}] ${catatan}${
          matchedBatch?.notes ? ` | Sebelumnya: ${matchedBatch.notes}` : ""
        }`;

        try {
          const res = await fetch(`${API_BASE}/api/batches`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: cleanId,
              variety: variety.trim() || matchedBatch?.variety || "Beras Lokal Uji",
              location: lokasi.trim(),
              status: "Menunggu Peninjauan",
              parameters: selectedParams,
              notes: combinedNotes,
            }),
          });

          if (!res.ok) {
            toast.warning("Tersimpan di sesi lokal, namun gagal simpan ke SQLite");
          } else {
            toast.success(`Batch ${cleanId} dikirim dengan status "Menunggu Peninjauan"`);
          }
        } catch {
          toast.warning("Server API belum terhubung, tersimpan di sesi lokal");
        } finally {
          setSubmitting(false);
          onDone();
        }
      }}
      className="space-y-5 rounded-2xl border bg-card p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Pengajuan Batch & Inspeksi Lapangan</h1>
          <p className="text-xs text-muted-foreground">
            Batch baru masuk dengan status <strong className="text-foreground">Menunggu Peninjauan</strong> (tanpa
            transaksi blockchain saat input awal).
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={fillDummyData} className="gap-1.5">
          <Sparkles className="h-4 w-4" /> Isi Data Dummy Uji
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label>ID Batch</Label>
          <Input
            required
            list="batch-list"
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
            placeholder="CC-PWC-2026-001"
          />
          <datalist id="batch-list">
            {options.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </datalist>
        </div>
        <div className="space-y-1.5">
          <Label>Varietas Beras</Label>
          <Input
            required
            value={variety}
            onChange={(e) => setVariety(e.target.value)}
            placeholder="Beras Pandan Wangi Cianjur"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Lokasi Sawah</Label>
          <Input required value={lokasi} onChange={(e) => setLokasi(e.target.value)} placeholder="Desa, Kabupaten" />
        </div>
      </div>

      <div>
        <Label>Parameter Pengetahuan Lokal yang terpenuhi</Label>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {(
            [
              ["bentuk", "Bentuk bulir seragam"],
              ["warna", "Warna putih transparan"],
              ["aroma", "Aroma khas alami"],
              ["kadarAir", "Uji kadar air (gigit) lulus"],
            ] as const
          ).map(([k, l]) => (
            <label key={k} className="flex items-center gap-2 rounded-lg border p-3 text-sm">
              <Checkbox checked={c[k]} onCheckedChange={(v) => setC({ ...c, [k]: !!v })} /> {l}
            </label>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Catatan Penelitian / Data Dummy</Label>
        <Textarea
          required
          rows={4}
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          placeholder="Temuan lapangan, wawancara petani, kondisi pengeringan..."
        />
      </div>

      <Button type="submit" disabled={submitting} className="bg-gradient-primary">
        {submitting ? "Mengirim..." : "Kirim Batch (Menunggu Peninjauan)"}
      </Button>
    </form>
  );
}

function Daftar({ dbBatches }: { dbBatches: DbBatch[] }) {
  const { inspeksi, batches } = useCerti();

  const resolveVerificationState = (batchId: string, fallbackTahap: number, rawStatus?: string) => {
    const normalizedId = batchId.trim().toLowerCase();
    const matchedDb = dbBatches.find((b) => b.id.trim().toLowerCase() === normalizedId);
    const matchedBatch = batches.find((b) => b.id.trim().toLowerCase() === normalizedId);

    const statusText = (matchedDb?.status ?? rawStatus ?? "").toLowerCase();
    const isVerified =
      matchedBatch?.status === "valid" ||
      Boolean(matchedBatch?.txHash) ||
      statusText === "valid" ||
      statusText === "terverifikasi" ||
      statusText === "verified";

    if (isVerified) {
      return {
        statusLabel: "Terverifikasi",
        tahap: TAHAP.length - 1,
      };
    }

    return {
      statusLabel: matchedDb?.status || rawStatus || "Menunggu Peninjauan",
      tahap: fallbackTahap,
    };
  };

  const items =
    inspeksi.length > 0
      ? inspeksi.map((i) => {
          const resolved = resolveVerificationState(i.batchId, i.tahap);
          return {
            key: i.id,
            title: i.batchId,
            subtitle: `${i.id} · ${i.lokasi} · ${i.tanggal} · Status: ${resolved.statusLabel}`,
            notes: i.catatan,
            tahap: resolved.tahap,
          };
        })
      : dbBatches.map((b) => {
          const resolved = resolveVerificationState(b.id, 1, b.status);
          return {
            key: b.id,
            title: `${b.id} — ${b.variety}`,
            subtitle: `${b.location} · Status: ${resolved.statusLabel}`,
            notes: b.notes || "Tercatat di database SQLite.",
            tahap: resolved.tahap,
          };
        });

  return (
    <>
      <h1 className="text-2xl font-bold">Pengiriman Saya</h1>
      <div className="space-y-4">
        {items.map((i) => (
          <div key={i.key} className="rounded-2xl border bg-card p-5">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <p className="font-semibold">{i.title}</p>
                <p className="text-xs text-muted-foreground">{i.subtitle}</p>
              </div>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{i.notes}</p>
            <ol className="mt-5 flex items-center">
              {TAHAP.map((t, idx) => (
                <li key={t} className="flex flex-1 items-center last:flex-none">
                  <div className="flex flex-col items-center gap-1">
                    <span
                      className={cn(
                        "grid h-7 w-7 place-items-center rounded-full text-xs font-bold",
                        idx <= i.tahap ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                      )}
                    >
                      {idx < i.tahap ? <Check className="h-4 w-4" /> : idx + 1}
                    </span>
                    <span className="hidden text-[11px] sm:block">{t}</span>
                  </div>
                  {idx < TAHAP.length - 1 && (
                    <span className={cn("mx-1 h-0.5 flex-1", idx < i.tahap ? "bg-primary" : "bg-muted")} />
                  )}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </>
  );
}

function Aturan() {
  return (
    <>
      <h1 className="text-2xl font-bold">Panduan Aturan Verifikasi Beras</h1>
      <div className="grid gap-4 md:grid-cols-2">
        {ATURAN.map((a, i) => (
          <div key={a.judul} className="rounded-2xl border bg-card p-5">
            <span className="font-display text-3xl font-extrabold text-gold">0{i + 1}</span>
            <h3 className="mt-1 font-semibold">{a.judul}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{a.isi}</p>
          </div>
        ))}
      </div>
    </>
  );
}