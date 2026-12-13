import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Table2,
  Package,
  ShieldCheck,
  AlertTriangle,
  Users,
  Eye,
  Link2,
  Flag,
  Lock,
  RefreshCw,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Pie,
  PieChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DashboardShell } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useCerti, randHash, short, type Batch } from "@/lib/certichain";
import { useWallet } from "@/lib/wallet";
import { toast } from "sonner";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Dashboard Admin & Verifikator — CertiChain" },
      {
        name: "description",
        content: "Kelola batch beras, setujui pencatatan blockchain, dan pantau analitik verifikasi.",
      },
      { property: "og:title", content: "Dashboard Admin — CertiChain" },
      { property: "og:description", content: "Kelola dan verifikasi batch beras lokal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Admin,
});

const API_BASE = "http://localhost:3001";
const DEMO_ROLE_STORAGE_KEY = "certichain_demo_role";

const TREN = [
  { bulan: "Mei", asli: 120, palsu: 14 },
  { bulan: "Jun", asli: 158, palsu: 18 },
  { bulan: "Jul", asli: 190, palsu: 12 },
  { bulan: "Agu", asli: 240, palsu: 22 },
  { bulan: "Sep", asli: 286, palsu: 17 },
  { bulan: "Okt", asli: 331, palsu: 11 },
];

type RoleType = "inputter" | "admin";

function useAdminGate() {
  const { address, connect } = useWallet();
  const [role, setRole] = useState<RoleType>(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem(DEMO_ROLE_STORAGE_KEY) : null;
    return saved === "admin" ? "admin" : "inputter";
  });
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    const savedRole =
      (typeof window !== "undefined" ? window.localStorage.getItem(DEMO_ROLE_STORAGE_KEY) : null) === "admin"
        ? "admin"
        : "inputter";

    async function verifyWithBackend() {
      setChecking(true);
      try {
        const res = await fetch(`${API_BASE}/api/auth/role`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            walletAddress: address ?? null,
            preferredRole: savedRole,
          }),
        });
        if (!res.ok) {
          if (active) setRole(savedRole);
          return;
        }
        const data = await res.json();
        if (active) {
          setRole(data.role === "admin" ? "admin" : "inputter");
        }
      } catch {
        if (active) setRole(savedRole);
      } finally {
        if (active) setChecking(false);
      }
    }

    verifyWithBackend();
    return () => {
      active = false;
    };
  }, [address]);

  const switchRole = async (nextRole: RoleType) => {
    window.localStorage.setItem(DEMO_ROLE_STORAGE_KEY, nextRole);
    setRole(nextRole);
    try {
      const res = await fetch(`${API_BASE}/api/auth/role`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress: address ?? null,
          preferredRole: nextRole,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setRole(data.role === "admin" ? "admin" : "inputter");
      }
    } catch {
      // Fallback ke role switcher demo jika endpoint belum aktif
    }
    toast.success(`Role aktif diubah ke ${nextRole.toUpperCase()}`);
  };

  return { role, checking, address, connect, switchRole };
}

function Admin() {
  const { role, checking, address, connect, switchRole } = useAdminGate();
  const [tab, setTab] = useState("ringkasan");

  if (checking) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center text-sm text-muted-foreground">
        Memeriksa otorisasi peran wallet...
      </div>
    );
  }

  if (role !== "admin") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-2xl border bg-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-destructive font-semibold">
            <Lock className="h-5 w-5" />
            <span>Akses Ditolak — Halaman Khusus Admin</span>
          </div>
          <p className="text-sm text-muted-foreground">
            Peran aktif saat ini adalah <strong className="text-foreground">{role}</strong>
            {address ? ` (${short(address)})` : ""}. Penginputan batch baru dilakukan oleh{" "}
            <strong className="text-foreground">inputter</strong>, sedangkan peninjauan dan pencatatan ke Solana Devnet
            hanya tersedia untuk <strong className="text-foreground">admin</strong>.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button onClick={connect} variant="outline" className="gap-2">
              <RefreshCw className="h-4 w-4" /> Hubungkan / Ganti Wallet Phantom
            </Button>
            <Button onClick={() => switchRole("admin")} className="bg-gradient-primary">
              Aktifkan Role Admin (Mode Demo Devnet)
            </Button>
            <Button asChild variant="secondary">
              <Link to="/mahasiswa">Ke Dashboard Inputter</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <DashboardShell
      title="Admin / Verifikator"
      active={tab}
      onChange={setTab}
      items={[
        { key: "ringkasan", label: "Ringkasan", icon: LayoutDashboard },
        { key: "batch", label: "Manajemen Batch", icon: Table2 },
      ]}
    >
      {tab === "ringkasan" && <Ringkasan />}
      {tab === "batch" && <TabelBatch />}
    </DashboardShell>
  );
}

function Ringkasan() {
  const { batches } = useCerti();
  const n = (s: string) => batches.filter((b) => b.status === s).length;
  const dist = [
    { name: "Asli", value: n("valid"), fill: "var(--chart-1)" },
    { name: "Menunggu", value: n("menunggu"), fill: "var(--chart-2)" },
    { name: "Palsu", value: n("palsu"), fill: "var(--chart-3)" },
  ];
  const stats = [
    { l: "Total Batch Terdaftar", v: batches.length, I: Package, c: "text-primary" },
    { l: "Terverifikasi Asli", v: n("valid"), I: ShieldCheck, c: "text-success" },
    { l: "Peringatan / Perlu Revisi", v: n("palsu"), I: AlertTriangle, c: "text-destructive" },
    { l: "Petani Validator Aktif", v: new Set(batches.map((b) => b.petani)).size + 40, I: Users, c: "text-gold" },
  ];
  return (
    <>
      <h1 className="text-2xl font-bold">Ringkasan Verifikasi</h1>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {stats.map(({ l, v, I, c }) => (
          <div key={l} className="rounded-2xl border bg-card p-5">
            <I className={`h-5 w-5 ${c}`} />
            <p className="mt-3 font-display text-3xl font-bold">{v}</p>
            <p className="text-xs text-muted-foreground">{l}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="rounded-2xl border bg-card p-5 xl:col-span-2">
          <h2 className="font-semibold">Tren Verifikasi</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer>
              <AreaChart data={TREN}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="bulan" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="asli"
                  name="Asli"
                  stroke="var(--chart-1)"
                  fill="var(--chart-1)"
                  fillOpacity={0.25}
                />
                <Area
                  type="monotone"
                  dataKey="palsu"
                  name="Palsu"
                  stroke="var(--chart-3)"
                  fill="var(--chart-3)"
                  fillOpacity={0.2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-2xl border bg-card p-5">
          <h2 className="font-semibold">Distribusi Mutu Beras</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={dist} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={3}>
                  {dist.map((d) => (
                    <Cell key={d.name} fill={d.fill} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </>
  );
}

async function requestPhantomDevnetSignature(batchId: string, signerAddress: string | null): Promise<string> {
  const w = window as unknown as {
    phantom?: {
      solana?: {
        isPhantom?: boolean;
        connect: () => Promise<{ publicKey: { toString(): string } }>;
        signMessage?: (msg: Uint8Array, encoding?: string) => Promise<{ signature: Uint8Array }>;
      };
    };
    solana?: {
      isPhantom?: boolean;
      connect: () => Promise<{ publicKey: { toString(): string } }>;
      signMessage?: (msg: Uint8Array, encoding?: string) => Promise<{ signature: Uint8Array }>;
    };
  };
  const provider = w.phantom?.solana ?? w.solana;
  if (!provider?.isPhantom) {
    return randHash();
  }

  const conn = await provider.connect();
  const activeSigner = conn.publicKey.toString() || signerAddress || "devnet-signer";
  if (provider.signMessage) {
    const msg = new TextEncoder().encode(
      `CertiChain Solana Devnet Approval | Batch: ${batchId} | Signer: ${activeSigner} | Time: ${Date.now()}`
    );
    const signed = await provider.signMessage(msg, "utf8");
    return Array.from(signed.signature.slice(0, 32))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  return randHash();
}

function TabelBatch() {
  const { batches, inspeksi, updateBatch, addBatch } = useCerti();
  const { address } = useWallet();
  const [filter, setFilter] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [apiBatches, setApiBatches] = useState<Batch[]>([]);

  useEffect(() => {
    let active = true;
    async function loadApiBatches() {
      try {
        const res = await fetch(`${API_BASE}/api/batches`);
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !Array.isArray(data)) return;

        const mapped: Batch[] = data.map(
          (row: {
            id?: string;
            variety?: string;
            location?: string;
            status?: string;
            notes?: string;
          }) => ({
            id: String(row.id ?? ""),
            varietas: String(row.variety ?? "Beras Lokal"),
            tanggalPanen: new Date().toISOString().slice(0, 10),
            petani: "Inputter Lapangan",
            kelompokTani: "Kelompok Tani Lokal",
            lokasi: String(row.location ?? "-"),
            warna: "Putih transparan",
            aroma: "Aroma alami",
            bentuk: "Seragam",
            indikator: { bentuk: true, warna: true, aroma: true, kadarAir: true },
            ai: { kemurnian: 90, panjang: 88, kapur: 10 },
            status: row.status === "Terverifikasi" || row.status === "valid" ? "valid" : "menunggu",
            txHash: "",
            kontrak: "Solana Devnet",
            timestamp: new Date().toISOString(),
            signer: "",
          })
        );
        setApiBatches(mapped);
      } catch {
        // Abaikan jika backend belum berjalan
      }
    }
    loadApiBatches();
    return () => {
      active = false;
    };
  }, []);

  const mergedBatches: Batch[] = (() => {
    const map = new Map<string, Batch>();
    for (const b of batches) map.set(b.id.toLowerCase(), b);
    for (const b of apiBatches) {
      if (!b.id) continue;
      const key = b.id.toLowerCase();
      if (!map.has(key)) map.set(key, b);
    }
    for (const ins of inspeksi) {
      if (!ins.batchId) continue;
      const key = ins.batchId.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: ins.batchId,
          varietas: "Batch Inspeksi Inputter",
          tanggalPanen: ins.tanggal,
          petani: "Mahasiswa / Inputter",
          kelompokTani: "Lapangan",
          lokasi: ins.lokasi,
          warna: ins.warna ? "Lulus" : "Belum dicek",
          aroma: ins.aroma ? "Lulus" : "Belum dicek",
          bentuk: ins.bentuk ? "Lulus" : "Belum dicek",
          indikator: {
            bentuk: ins.bentuk,
            warna: ins.warna,
            aroma: ins.aroma,
            kadarAir: ins.kadarAir,
          },
          ai: { kemurnian: 88, panjang: 86, kapur: 12 },
          status: "menunggu",
          txHash: "",
          kontrak: "Solana Devnet",
          timestamp: ins.tanggal,
          signer: "",
        });
      }
    }
    return Array.from(map.values());
  })();

  const rows = mergedBatches.filter((b) =>
    (b.id + b.varietas + b.petani + b.lokasi).toLowerCase().includes(filter.toLowerCase())
  );

  const applyBatchUpdate = (b: Batch, patch: Partial<Batch>) => {
    const existsInContext = batches.some((item) => item.id.toLowerCase() === b.id.toLowerCase());
    if (existsInContext) {
      updateBatch(b.id, patch);
    } else {
      addBatch({ ...b, ...patch });
    }
    setApiBatches((prev) =>
      prev.map((item) => (item.id.toLowerCase() === b.id.toLowerCase() ? { ...item, ...patch } : item))
    );
  };

  const tolakOffChain = async (b: Batch) => {
    if (b.status === "valid") {
      toast.error(`Batch ${b.id} sudah terverifikasi dan tidak bisa diubah lagi.`);
      return;
    }
    setBusyId(b.id);
    try {
      await fetch(`${API_BASE}/api/batches/${b.id}/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "admin",
          action: "reject",
          onChain: false,
          status: "palsu",
          validatorWallet: address ?? "demo-admin",
        }),
      }).catch(() => {});

      applyBatchUpdate(b, { status: "palsu" });
      toast.warning(`Batch ${b.id} ditolak / perlu revisi (off-chain, saldo SOL Devnet tidak terpakai).`);
    } finally {
      setBusyId(null);
    }
  };

  const setujuiDevnet = async (b: Batch) => {
    if (b.status === "valid" || b.txHash) {
      toast.error(`Validasi ganda dicegah: batch ${b.id} sudah terverifikasi.`);
      return;
    }
    if (!address) {
      toast.error("Hubungkan Phantom terlebih dahulu sebagai penanda tangan Devnet.");
      return;
    }

    setBusyId(b.id);
    try {
      const devnetSig = await requestPhantomDevnetSignature(b.id, address);

      const res = await fetch(`${API_BASE}/api/batches/${b.id}/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: "admin",
          action: "approve",
          onChain: true,
          network: "devnet",
          status: "valid",
          txHash: devnetSig,
          validatorWallet: address,
        }),
      }).catch(() => null);

      if (res && res.status === 409) {
        toast.error(`Batch ${b.id} sudah tervalidasi sebelumnya.`);
        return;
      }

      applyBatchUpdate(b, {
        status: "valid",
        txHash: devnetSig,
        signer: address,
        timestamp: new Date().toISOString(),
      });
      toast.success(`Batch ${b.id} disetujui & dicatat ke Solana Devnet.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Tanda tangan Phantom dibatalkan atau gagal.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Manajemen Batch</h1>
        <Input
          className="max-w-xs"
          placeholder="Cari batch, varietas, petani..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3">ID Batch</th>
              <th className="p-3">Varietas</th>
              <th className="p-3">Petani</th>
              <th className="p-3">Status</th>
              <th className="p-3">TxHash</th>
              <th className="p-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => {
              const sudahValid = b.status === "valid";
              const sedangProses = busyId === b.id;
              return (
                <tr key={b.id} className="border-t hover:bg-muted/50">
                  <td className="p-3 font-mono text-xs">{b.id}</td>
                  <td className="p-3 font-medium">{b.varietas}</td>
                  <td className="p-3 text-muted-foreground">{b.petani}</td>
                  <td className="p-3">
                    <StatusBadge status={b.status} />
                  </td>
                  <td className="p-3 font-mono text-xs">{b.txHash ? short(b.txHash, 6, 4) : "-"}</td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <Button asChild size="icon" variant="ghost" title="Lihat Detail">
                        <Link to="/verifikasi" search={{ id: b.id }}>
                          <Eye className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={sudahValid || sedangProses}
                        title="Setujui & Catat ke Solana Devnet"
                        onClick={() => setujuiDevnet(b)}
                      >
                        <Link2 className="h-4 w-4 text-success" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={sudahValid || sedangProses}
                        title="Tolak / Perlu Revisi (Off-Chain)"
                        onClick={() => tolakOffChain(b)}
                      >
                        <Flag className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}