import React from "react";
import { useCertiChainAuth } from "../hooks/useCertiChainAuth";

export function AdminRouteGuard({ children }: { children: React.ReactNode }) {
  const { role, walletAddress, setDemoRole, connectWallet } = useCertiChainAuth();

  if (role !== "admin") {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950">
        <h2 className="text-lg font-semibold">Akses Khusus Admin / Validator</h2>
        <p className="mt-2 text-sm">
          Peran aktif saat ini adalah <strong>{role}</strong>
          {walletAddress ? ` (${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)})` : ""}. Halaman
          manajemen dan validasi batch hanya tersedia untuk <strong>admin</strong>.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => connectWallet(true)}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
          >
            Hubungkan / Ganti Wallet Phantom
          </button>
          <button
            type="button"
            onClick={() => setDemoRole("admin")}
            className="rounded-lg border border-amber-400 bg-white px-4 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100"
          >
            Aktifkan Role Admin (Mode Demo Devnet)
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}