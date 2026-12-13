import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Search, QrCode, Leaf, Cpu, Users, Link2, ArrowRight, ShieldCheck, Camera, ImagePlus, Sparkles, CheckCircle2, CircleAlert, Copy, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import riceSamplePure from "@/assets/rice-sample-pure.png";
import riceSampleOplosan from "@/assets/rice-sample-oplosan.png";
import { useCerti } from "@/lib/certichain";
import { StatusBadge } from "@/components/StatusBadge";
import { TanyaAI } from "@/components/TanyaAI";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CertiChain — Platform Verifikasi Keaslian Beras Lokal" },
      { name: "description", content: "Verifikasi keaslian dan mutu beras lokal dengan pengetahuan lokal, AI, dan blockchain Solana." },
      { property: "og:title", content: "CertiChain — Verifikasi Beras Lokal" },
      { property: "og:description", content: "Cegah pemalsuan beras dengan pengetahuan lokal, AI, dan hash blockchain." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const FITUR = [
  { icon: Leaf, t: "Indikator Pengetahuan Lokal", d: "Aturan turun-temurun petani: bentuk bulir, warna, aroma, dan uji kadar air." },
  { icon: Cpu, t: "Analisis Parameter Fisik AI", d: "Skor kemurnian bulir, konsistensi panjang, dan deteksi kapur dari foto." },
  { icon: Users, t: "Pengesahan Komunitas", d: "Kelompok tani dan peneliti lapangan memvalidasi setiap batch." },
  { icon: Link2, t: "Buku Besar Hash Blockchain", d: "Setiap sertifikat dicatat di Solana Devnet dan tidak dapat diubah." },
];

const PANDUAN_LOKAL = [
  { id: "bulir", title: "Bentuk bulir", cue: "Amati beberapa butir di permukaan datar. Catat apakah bentuk dan ukuran relatif seragam, utuh, serta sesuai dengan varietas pembanding setempat." },
  { id: "warna", title: "Warna alami", cue: "Perhatikan keseragaman warna dan ada tidaknya bercak atau serbuk. Warna bisa berbeda menurut varietas dan proses giling, jadi jangan jadikan putih/cerah sebagai satu-satunya patokan." },
  { id: "aroma", title: "Aroma alami", cue: "Cium sampel dalam wadah bersih. Catat aroma khas varietas; waspadai bau apek, tengik, atau aroma asing yang tidak biasa." },
  { id: "kadar-air", title: "Kadar air dan kematangan", cue: "Jika tersedia, ukur dengan alat pengukur kadar air dan catat hasilnya. Rasa keras atau kering hanya petunjuk kasar—bukan pengganti alat ukur atau bukti keaslian." },
];

function Index() {
  const { batches, inspeksi } = useCerti();
  const [q, setQ] = useState("");
  const nav = useNavigate();
  const [count, setCount] = useState(12480);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [localGuideOpen, setLocalGuideOpen] = useState(false);
  const [checkedIndicators, setCheckedIndicators] = useState<string[]>([]);
  const [observationNotes, setObservationNotes] = useState("");
  const [communityOpen, setCommunityOpen] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [sample, setSample] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analyzed, setAnalyzed] = useState(false);
  const [sampleKind, setSampleKind] = useState<"pure" | "oplosan" | null>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const selectSample = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    setSample(file);
    setPreviewUrl(URL.createObjectURL(file));
    setAnalyzed(false);
    setSampleKind(null);
  };

  const selectPreset = (kind: "pure" | "oplosan") => {
    setSample(null);
    setPreviewUrl(kind === "pure" ? riceSamplePure : riceSampleOplosan);
    setSampleKind(kind);
    setAnalyzed(false);
  };

  const openFeature = (title: string) => {
    if (title === "Analisis Parameter Fisik AI") setScannerOpen(true);
    if (title === "Indikator Pengetahuan Lokal") setLocalGuideOpen(true);
    if (title === "Pengesahan Komunitas") setCommunityOpen(true);
    if (title === "Buku Besar Hash Blockchain") setLedgerOpen(true);
  };

  const copyHash = async (hash: string) => {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard tidak tersedia");
      await navigator.clipboard.writeText(hash);
      toast.success("Hash berhasil disalin");
    } catch {
      toast.error("Hash tidak dapat disalin dari perangkat ini");
    }
  };

  useEffect(() => {
    const t = setInterval(() => setCount((c) => c + Math.floor(Math.random() * 3)), 2500);
    return () => clearInterval(t);
  }, []);
  const valid = batches.filter((b) => b.status === "valid").length;
  const ticker = [...batches, ...batches];

  return (
    <div>
      <section className="relative overflow-hidden bg-hero text-forest-foreground">
        <div className="grid-lines absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-4 py-20 md:py-28">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-xs font-semibold text-gold">
            <ShieldCheck className="h-3.5 w-3.5" /> Solana Devnet · AI · Pengetahuan Lokal
          </span>
          <h1 className="mt-6 max-w-3xl text-4xl font-extrabold leading-tight md:text-6xl">
            CertiChain: Platform Verifikasi Keaslian dan Mutu <span className="text-primary-glow">Beras Lokal</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg opacity-80">Lindungi petani dan konsumen dari beras oplosan. Periksa asal, mutu, dan bukti blockchain dalam hitungan detik.</p>
          <form
            onSubmit={(e) => { e.preventDefault(); if (q.trim()) nav({ to: "/verifikasi", search: { id: q.trim() } }); }}
            className="mt-8 flex max-w-xl flex-col gap-2 rounded-2xl bg-card p-2 shadow-elegant sm:flex-row"
          >
            <div className="flex flex-1 items-center gap-2 px-2">
              <Search className="h-5 w-5 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Masukkan ID Batch, mis. CC-PWC-2026-001" className="border-0 text-foreground shadow-none focus-visible:ring-0" />
            </div>
            <Button type="button" variant="outline" className="gap-2 text-foreground" onClick={() => { toast("Kamera disimulasikan — membaca kode QR..."); setTimeout(() => nav({ to: "/verifikasi", search: { id: batches[0]?.id } }), 900); }}>
              <QrCode className="h-4 w-4" /> Pindai QR
            </Button>
            <Button type="submit" className="bg-gradient-primary">Verifikasi</Button>
          </form>
          <div className="mt-10 grid max-w-xl grid-cols-3 gap-4">
            {[["Total Verifikasi", count.toLocaleString("id-ID")], ["Batch Asli", valid], ["Kelompok Tani", 86]].map(([l, v]) => (
              <div key={l as string}><p className="font-display text-2xl font-bold md:text-3xl">{v}</p><p className="text-xs opacity-70">{l}</p></div>
            ))}
          </div>
        </div>
      </section>

      <div className="overflow-hidden border-b bg-forest py-3 text-forest-foreground">
        <div className="animate-ticker flex w-max gap-8">
          {ticker.map((b, i) => (
            <Link key={i} to="/verifikasi" search={{ id: b.id }} className="flex items-center gap-3 text-sm">
              <span className="font-mono text-xs opacity-70">{b.id}</span><span className="font-semibold">{b.varietas}</span><StatusBadge status={b.status} />
            </Link>
          ))}
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-4 py-20">
        <h2 className="text-3xl font-bold">Empat lapis verifikasi</h2>
        <p className="mt-2 text-muted-foreground">Gabungan kearifan petani, kecerdasan buatan, dan integritas blockchain.</p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FITUR.map(({ icon: I, t, d }) => {
            const contents = <>
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-secondary text-primary"><I /></span>
              <h3 className="mt-4 font-semibold">{t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{d}</p>
            </>;

            const actionLabel = t === "Analisis Parameter Fisik AI" ? "Buka pemindai" : t === "Indikator Pengetahuan Lokal" ? "Buka panduan" : t === "Pengesahan Komunitas" ? "Lihat pengesahan" : "Lihat buku besar";
            return (
              <Button
                key={t}
                type="button"
                variant="ghost"
                onClick={() => openFeature(t)}
                aria-haspopup="dialog"
                className="group h-auto w-full cursor-pointer flex-col items-start whitespace-normal rounded-2xl border bg-card p-6 text-left transition duration-200 hover:-translate-y-1 hover:bg-card hover:shadow-elegant active:translate-y-0 active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-primary"
              >
                {contents}
                <span className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{actionLabel} <ArrowRight className="h-3.5 w-3.5" /></span>
              </Button>
            );
          })}
        </div>

        <div className="mt-12">
          <TanyaAI />
        </div>

        <div className="mt-12 flex flex-wrap gap-3">
          <Button asChild className="gap-2"><Link to="/admin">Dashboard Admin <ArrowRight className="h-4 w-4" /></Link></Button>
          <Button asChild variant="outline"><Link to="/mahasiswa">Dashboard Mahasiswa / Petani</Link></Button>
        </div>
      </section>

      <Dialog open={scannerOpen} onOpenChange={setScannerOpen}>
        <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl"><Sparkles className="h-5 w-5 text-primary" /> Pemindai AI Beras</DialogTitle>
            <DialogDescription>Unggah foto atau ambil gambar sampel beras untuk melihat hasil pemeriksaan awal.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-6 md:grid-cols-[1.05fr_0.95fr]">
            <div className="space-y-4">
              <div className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-xl border bg-muted">
                {previewUrl ? (
                  <img src={previewUrl} alt={sample?.name ?? "Foto sampel beras"} className="h-full w-full object-contain" />
                ) : (
                  <div className="flex flex-col items-center gap-3 px-6 text-center text-muted-foreground">
                    <span className="grid h-14 w-14 place-items-center rounded-full bg-background text-primary"><ImagePlus className="h-7 w-7" /></span>
                    <div><p className="font-medium text-foreground">Belum ada foto sampel</p><p className="mt-1 text-sm">Pilih foto yang menampilkan bulir beras dengan jelas.</p></div>
                  </div>
                )}
              </div>
              {sample && <p className="truncate text-xs text-muted-foreground" title={sample.name}>{sample.name}</p>}
              <input ref={uploadRef} type="file" accept="image/*" className="sr-only" onChange={(e) => selectSample(e.target.files?.[0])} />
              <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => selectSample(e.target.files?.[0])} />
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="outline" className="h-11" onClick={() => uploadRef.current?.click()}><ImagePlus /> Pilih foto</Button>
                <Button type="button" variant="outline" className="h-11" onClick={() => cameraRef.current?.click()}><Camera /> Ambil foto</Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="secondary" size="sm" className="h-auto min-h-10 whitespace-normal px-2 py-2 text-xs" onClick={() => selectPreset("pure")}>Sampel Beras Asli</Button>
                <Button type="button" variant="secondary" size="sm" className="h-auto min-h-10 whitespace-normal px-2 py-2 text-xs" onClick={() => selectPreset("oplosan")}>Sampel Oplosan</Button>
              </div>
              <Button type="button" className="h-11 w-full gap-2" disabled={!previewUrl} onClick={() => setAnalyzed(true)}><Sparkles /> Analisis Foto</Button>
            </div>

            <div className="min-h-72 rounded-xl border bg-background p-5">
              {analyzed ? (
                <div className="space-y-5">
                  <div className="flex items-start gap-3">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${sampleKind === "oplosan" ? "bg-warning/15 text-warning" : "bg-success/10 text-success"}`}>{sampleKind === "oplosan" ? <CircleAlert className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}</span>
                    <div className="min-w-0"><p className="font-semibold">{sampleKind === "oplosan" ? "Terindikasi Oplosan" : "Beras Asli / Murni"}</p><p className="mt-1 text-sm text-muted-foreground">Tingkat keyakinan: <strong className="text-foreground">{sampleKind === "oplosan" ? "94%" : "92%"}</strong></p></div>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <div className="mb-1.5 flex justify-between gap-3 text-sm"><span>Kemurnian bulir</span><strong>{sampleKind === "oplosan" ? "38%" : "96%"}</strong></div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${sampleKind === "oplosan" ? "w-[38%] bg-warning" : "w-[96%] bg-success"}`} /></div>
                    </div>
                    <div>
                      <div className="mb-1.5 flex justify-between gap-3 text-sm"><span>Konsistensi panjang</span><strong>{sampleKind === "oplosan" ? "52%" : "91%"}</strong></div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${sampleKind === "oplosan" ? "w-[52%] bg-warning" : "w-[91%] bg-primary"}`} /></div>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t pt-4 text-sm"><span className="flex items-center gap-2"><CircleAlert className="h-4 w-4 text-muted-foreground" /> Deteksi kapur</span><strong className={sampleKind === "oplosan" ? "text-warning" : "text-success"}>{sampleKind === "oplosan" ? "Terdeteksi" : "Tidak terdeteksi"}</strong></div>
                  </div>
                  <p className="rounded-md bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">Simulasi hasil awal — fitur ini belum terhubung ke model AI dan tidak memeriksa foto secara nyata.</p>
                </div>
              ) : (
                <div className="flex h-full min-h-60 flex-col items-center justify-center text-center">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-secondary text-primary"><Cpu className="h-6 w-6" /></span>
                  <p className="mt-3 font-medium">Hasil pemeriksaan</p>
                  <p className="mt-1 max-w-xs text-sm text-muted-foreground">Pilih foto sampel, lalu tekan “Analisis Foto” untuk melihat contoh status, keyakinan, dan indikator fisik.</p>
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={localGuideOpen} onOpenChange={setLocalGuideOpen}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl"><Leaf className="h-5 w-5 text-primary" /> Indikator Pengetahuan Lokal</DialogTitle>
            <DialogDescription>Panduan observasi praktis untuk membandingkan sampel dengan ciri varietas lokal yang dikenal.</DialogDescription>
          </DialogHeader>

          <div className="rounded-md border-l-4 border-primary bg-muted px-4 py-3 text-sm leading-relaxed text-muted-foreground">
            Gunakan sebagai catatan lapangan, bukan penentu tunggal keaslian. Ciri dapat berbeda menurut varietas, panen, dan penyimpanan; bila memungkinkan, bandingkan dengan sampel rujukan dari petani setempat.
          </div>

          <div className="flex items-center justify-between gap-3 border-b pb-3 text-sm">
            <span className="font-medium">Checklist kecocokan sampel</span>
            <span className="text-muted-foreground" aria-live="polite">{checkedIndicators.length} dari {PANDUAN_LOKAL.length} dicentang</span>
          </div>

          <div className="space-y-3">
            {PANDUAN_LOKAL.map((item) => (
              <div key={item.id} className="flex items-start gap-3 rounded-lg border p-4">
                <Checkbox
                  id={`indikator-${item.id}`}
                  checked={checkedIndicators.includes(item.id)}
                  onCheckedChange={(checked) => setCheckedIndicators((current) => checked ? [...current, item.id] : current.filter((id) => id !== item.id))}
                  aria-label={`Cocok dengan sampel: ${item.title}`}
                  className="mt-0.5"
                />
                <div className="min-w-0">
                  <label htmlFor={`indikator-${item.id}`} className="cursor-pointer text-sm font-semibold">{item.title}</label>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.cue}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <label htmlFor="catatan-observasi" className="text-sm font-semibold">Catatan observasi</label>
            <Textarea
              id="catatan-observasi"
              value={observationNotes}
              onChange={(event) => setObservationNotes(event.target.value)}
              placeholder="Contoh: varietas pembanding, asal sampel, hasil ukur kadar air, warna, atau aroma yang teramati."
              className="min-h-24 resize-y"
            />
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">Checklist dan catatan ini hanya tersimpan selama halaman terbuka. Pemeriksaan kadar air yang akurat memerlukan alat ukur.</p>
        </DialogContent>
      </Dialog>

      <Dialog open={communityOpen} onOpenChange={setCommunityOpen}>
        <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl"><Users className="h-5 w-5 text-primary" /> Pengesahan Komunitas</DialogTitle>
            <DialogDescription>Daftar kelompok validator, status persetujuan, dan catatan pemeriksaan lapangan tiap batch.</DialogDescription>
          </DialogHeader>

          <div className="rounded-md border-l-4 border-primary bg-muted px-4 py-3 text-sm leading-relaxed text-muted-foreground">
            Data yang ditampilkan merupakan contoh lokal. Nama peneliti belum tersimpan per orang; catatan hanya ditampilkan jika tersedia.
          </div>

          <div className="space-y-3">
            {batches.map((batch) => {
              const inspection = inspeksi.find((entry) => entry.batchId === batch.id);
              return (
                <article key={batch.id} className="rounded-lg border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0"><p className="font-semibold">{batch.varietas}</p><p className="mt-1 font-mono text-xs text-muted-foreground">{batch.id}</p></div>
                    <StatusBadge status={batch.status} />
                  </div>
                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    <div><dt className="text-xs text-muted-foreground">Validator / kelompok tani</dt><dd className="mt-1 font-medium">{batch.kelompokTani}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Peneliti lapangan</dt><dd className="mt-1 font-medium">Tim inspeksi lapangan (contoh)</dd></div>
                  </dl>
                  <div className="mt-3 rounded-md bg-muted px-3 py-2">
                    <p className="text-xs font-semibold">Catatan verifikasi lapangan</p>
                    <p className="mt-1 text-sm text-muted-foreground">{inspection?.catatan ?? "Belum ada catatan verifikasi untuk batch ini."}</p>
                    {inspection && <p className="mt-1 text-xs text-muted-foreground">{inspection.lokasi} · {new Date(inspection.tanggal).toLocaleDateString("id-ID", { dateStyle: "long" })}</p>}
                  </div>
                  <Button asChild size="sm" variant="outline" className="mt-3 gap-2">
                    <Link to="/verifikasi" search={{ id: batch.id }}>Lihat batch di Verifikasi <ArrowRight className="h-3.5 w-3.5" /></Link>
                  </Button>
                </article>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={ledgerOpen} onOpenChange={setLedgerOpen}>
        <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl"><Link2 className="h-5 w-5 text-primary" /> Buku Besar Hash Blockchain</DialogTitle>
            <DialogDescription>Catatan hash sertifikat, waktu pencatatan, dan tautan pemeriksaan batch.</DialogDescription>
          </DialogHeader>

          <div className="rounded-md border-l-4 border-warning bg-warning/10 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
            Hash dan status berikut adalah data contoh aplikasi, bukan transaksi Solana Devnet yang dapat diverifikasi di explorer.
          </div>

          <div className="space-y-3">
            {batches.filter((batch) => batch.txHash).map((batch) => {
              const hash = batch.txHash;
              if (!hash) return null;
              return (
                <article key={batch.id} className="rounded-lg border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0"><p className="font-semibold">{batch.varietas}</p><p className="mt-1 font-mono text-xs text-muted-foreground">{batch.id}</p></div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-xs font-semibold text-success"><LockKeyhole className="h-3.5 w-3.5" /> Tidak dapat diubah · simulasi</span>
                  </div>
                  <dl className="mt-4 space-y-3 text-sm">
                    <div><dt className="text-xs text-muted-foreground">Hash sertifikat</dt><dd className="mt-1 break-all rounded bg-muted px-3 py-2 font-mono text-xs">{hash}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Waktu pencatatan</dt><dd className="mt-1">{new Date(batch.timestamp).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" })} WIB</dd></div>
                  </dl>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" className="gap-2" onClick={() => void copyHash(hash)}><Copy className="h-4 w-4" /> Salin hash</Button>
                    <Button asChild size="sm" className="gap-2"><Link to="/verifikasi" search={{ id: batch.id }}>Cek di Verifikasi <ArrowRight className="h-3.5 w-3.5" /></Link></Button>
                  </div>
                </article>
              );
            })}
            {batches.every((batch) => !batch.txHash) && <p className="py-8 text-center text-sm text-muted-foreground">Belum ada hash sertifikat pada data batch ini.</p>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}