import { Link } from "@tanstack/react-router";
import { Wallet, LogOut, ShieldCheck, Menu, Copy, RefreshCw, UserCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useWallet } from "@/lib/wallet";
import { short } from "@/lib/certichain";
import { toast } from "sonner";

export type CertiChainRole = "inputter" | "admin";

const API_BASE = "http://localhost:3001";
const DEMO_ROLE_STORAGE_KEY = "certichain_demo_role";

const BASE_NAV = [
  { to: "/", label: "Beranda", adminOnly: false },
  { to: "/verifikasi", label: "Verifikasi", adminOnly: false },
  { to: "/admin", label: "Dashboard Admin", adminOnly: true },
  { to: "/mahasiswa", label: "Dashboard Mahasiswa", adminOnly: false },
] as const;

export function useActiveRole(address: string | null) {
  const [role, setRole] = useState<CertiChainRole>(() => {
    const saved = typeof window !== "undefined" ? window.localStorage.getItem(DEMO_ROLE_STORAGE_KEY) : null;
    return saved === "admin" ? "admin" : "inputter";
  });

  useEffect(() => {
    let cancelled = false;
    const savedDemoRole =
      (typeof window !== "undefined" ? window.localStorage.getItem(DEMO_ROLE_STORAGE_KEY) : null) === "admin"
        ? "admin"
        : "inputter";

    async function syncRole() {
      try {
        const res = await fetch(`${API_BASE}/api/auth/role`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            walletAddress: address,
            preferredRole: savedDemoRole,
          }),
        });
        if (!res.ok) {
          if (!cancelled) setRole(savedDemoRole);
          return;
        }
        const data = await res.json();
        if (!cancelled) {
          setRole(data.role === "admin" ? "admin" : "inputter");
        }
      } catch {
        if (!cancelled) setRole(savedDemoRole);
      }
    }

    syncRole();
    return () => {
      cancelled = true;
    };
  }, [address]);

  const selectDemoRole = async (nextRole: CertiChainRole) => {
    window.localStorage.setItem(DEMO_ROLE_STORAGE_KEY, nextRole);
    setRole(nextRole);
    try {
      const res = await fetch(`${API_BASE}/api/auth/role`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          walletAddress: address,
          preferredRole: nextRole,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setRole(data.role === "admin" ? "admin" : "inputter");
      }
    } catch {
      // Tetap gunakan pilihan mode demo jika endpoint belum aktif
    }
    toast.success(`Role aktif: ${nextRole === "admin" ? "Admin (Validator)" : "Inputter (Mahasiswa)"}`);
  };

  return { role, selectDemoRole };
}

export function WalletButton() {
  const w = useWallet();
  const { role, selectDemoRole } = useActiveRole(w.address ?? null);

  const handleSwitchAccount = async () => {
    try {
      await w.disconnect();
      await w.connect();
      toast.info("Pilih atau konfirmasi akun di popup ekstensi Phantom");
    } catch {
      toast.error("Gagal mengganti akun wallet");
    }
  };

  return (
    <>
      {w.address ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="gap-2">
              <span className="h-2 w-2 rounded-full bg-success" />
              <span className="font-mono text-xs">{short(w.address)}</span>
              <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary">
                {role}
              </span>
              <span className="hidden rounded bg-gold/20 px-1.5 py-0.5 text-[10px] font-bold text-accent-foreground sm:inline">
                Solana Devnet
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-mono text-xs">{short(w.address, 8, 8)}</DropdownMenuLabel>
            <DropdownMenuItem
              onClick={() => {
                navigator.clipboard.writeText(w.address!);
                toast.success("Alamat disalin");
              }}
            >
              <Copy className="mr-2 h-4 w-4" /> Salin Alamat
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleSwitchAccount}>
              <RefreshCw className="mr-2 h-4 w-4" /> Ganti Akun Phantom
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-[11px] text-muted-foreground">
              Mode Demo / Devnet Role
            </DropdownMenuLabel>
            <DropdownMenuItem onClick={() => selectDemoRole("inputter")}>
              <UserCheck className="mr-2 h-4 w-4" /> Switch ke Inputter {role === "inputter" ? "(Aktif)" : ""}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => selectDemoRole("admin")}>
              <ShieldCheck className="mr-2 h-4 w-4" /> Switch ke Admin {role === "admin" ? "(Aktif)" : ""}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={w.disconnect} className="text-destructive">
              <LogOut className="mr-2 h-4 w-4" /> Putuskan Koneksi
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <div className="flex items-center gap-1.5">
          <Button onClick={w.connect} disabled={w.connecting} className="gap-2 bg-gradient-primary shadow-elegant">
            <Wallet className="h-4 w-4" /> {w.connecting ? "Menghubungkan..." : "Hubungkan Phantom"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="text-xs">
                Role: <span className="ml-1 font-semibold uppercase">{role}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel className="text-xs">Role Switcher (Demo Devnet)</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => selectDemoRole("inputter")}>
                Inputter (Penginput Batch)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => selectDemoRole("admin")}>
                Admin (Validator Batch)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
      <Dialog open={w.notInstalled} onOpenChange={w.setNotInstalled}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ekstensi Phantom belum terpasang</DialogTitle>
            <DialogDescription>
              Pasang ekstensi Phantom Wallet di browser Anda, lalu atur jaringan ke Solana Devnet. CertiChain tidak
              pernah meminta seed phrase atau private key.
            </DialogDescription>
          </DialogHeader>
          <Button asChild>
            <a href="https://phantom.app/download" target="_blank" rel="noreferrer">
              Unduh Phantom
            </a>
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const w = useWallet();
  const { role } = useActiveRole(w.address ?? null);

  const navItems = useMemo(() => {
    return BASE_NAV.filter((item) => (!item.adminOnly ? true : role === "admin"));
  }, [role]);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
        <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-primary text-primary-foreground">
            <ShieldCheck className="h-5 w-5" />
          </span>
          CertiChain
        </Link>
        <nav className="ml-6 hidden gap-1 md:flex">
          {navItems.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
              activeProps={{ className: "text-primary bg-secondary" }}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <WalletButton />
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
            <Menu />
          </Button>
        </div>
      </div>
      {open && (
        <nav className="flex flex-col border-t px-4 py-2 md:hidden">
          {navItems.map((n) => (
            <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="py-2 text-sm font-medium">
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}