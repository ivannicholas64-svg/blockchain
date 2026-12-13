import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

export type UserRole = "inputter" | "admin";

interface PhantomProvider {
  isPhantom?: boolean;
  publicKey?: { toString(): string };
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey: { toString(): string } }>;
  disconnect: () => Promise<void>;
  signMessage?: (message: Uint8Array, encoding?: string) => Promise<{ signature: Uint8Array }>;
  signTransaction?: (transaction: unknown) => Promise<unknown>;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  off?: (event: string, handler: (...args: unknown[]) => void) => void;
}

interface AuthContextValue {
  walletAddress: string | null;
  role: UserRole;
  isDemoMode: boolean;
  isConnecting: boolean;
  error: string | null;
  connectWallet: (forcePicker?: boolean) => Promise<void>;
  switchAccount: () => Promise<void>;
  disconnectWallet: () => Promise<void>;
  setDemoRole: (nextRole: UserRole) => void;
  signDevnetApproval: (batchId: string) => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const API_BASE = "http://localhost:3001";
const ROLE_STORAGE_KEY = "certichain_active_role";

function getPhantomProvider(): PhantomProvider | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    phantom?: { solana?: PhantomProvider };
    solana?: PhantomProvider;
  };
  const provider = w.phantom?.solana ?? w.solana;
  return provider?.isPhantom ? provider : null;
}

export function CertiChainAuthProvider({ children }: { children: React.ReactNode }) {
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole>("inputter");
  const [isDemoMode, setIsDemoMode] = useState<boolean>(true);
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(ROLE_STORAGE_KEY, "inputter");
    } catch {
      // Abaikan jika storage tidak tersedia
    }
  }, []);

  const applyRole = useCallback((nextRole: UserRole) => {
    setRole(nextRole);
    try {
      window.localStorage.setItem(ROLE_STORAGE_KEY, nextRole);
    } catch {
      // Abaikan jika storage tidak tersedia
    }
  }, []);

  const resolveRoleFromBackend = useCallback(
    async (address: string | null, preferredRole: UserRole = "inputter") => {
      try {
        const res = await fetch(`${API_BASE}/api/auth/role`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ walletAddress: address, preferredRole }),
        });
        if (!res.ok) {
          applyRole(preferredRole);
          return;
        }
        const data = await res.json();
        const resolved: UserRole =
          preferredRole === "inputter" && data.role === "admin"
            ? "inputter"
            : data.role === "admin"
              ? "admin"
              : "inputter";
        applyRole(resolved);
        if (typeof data.isDemoMode === "boolean") {
          setIsDemoMode(data.isDemoMode);
        }
      } catch {
        applyRole(preferredRole);
      }
    },
    [applyRole]
  );

  const connectWallet = useCallback(
    async (forcePicker = false) => {
      setError(null);
      const provider = getPhantomProvider();
      if (!provider) {
        setError("Ekstensi Phantom tidak terdeteksi. Install Phantom atau gunakan Role Switcher mode demo.");
        return;
      }

      setIsConnecting(true);
      try {
        if (forcePicker && provider.publicKey) {
          await provider.disconnect().catch(() => {});
        }
        const resp = await provider.connect({ onlyIfTrusted: false });
        const addr = resp.publicKey.toString();
        setWalletAddress(addr);
        await resolveRoleFromBackend(addr, "inputter");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal menghubungkan wallet Phantom.");
      } finally {
        setIsConnecting(false);
      }
    },
    [resolveRoleFromBackend]
  );

  const switchAccount = useCallback(async () => {
    await connectWallet(true);
  }, [connectWallet]);

  const disconnectWallet = useCallback(async () => {
    setError(null);
    const provider = getPhantomProvider();
    if (provider) {
      await provider.disconnect().catch(() => {});
    }
    setWalletAddress(null);
    await resolveRoleFromBackend(null, "inputter");
  }, [resolveRoleFromBackend]);

  const setDemoRole = useCallback(
    async (nextRole: UserRole) => {
      setError(null);
      await resolveRoleFromBackend(walletAddress, nextRole);
    },
    [walletAddress, resolveRoleFromBackend]
  );

  const signDevnetApproval = useCallback(
    async (batchId: string): Promise<string> => {
      if (role !== "admin") {
        throw new Error("Hanya peran admin yang dapat menyetujui dan mencatat ke Solana Devnet.");
      }
      const provider = getPhantomProvider();
      if (!provider) {
        throw new Error("Wallet Phantom diperlukan untuk menandatangani persetujuan di Solana Devnet.");
      }

      const activeAddress = provider.publicKey?.toString() ?? walletAddress;
      if (!activeAddress) {
        const connected = await provider.connect({ onlyIfTrusted: false });
        setWalletAddress(connected.publicKey.toString());
      }

      const payloadText = `CertiChain Solana Devnet Approval | Batch: ${batchId} | Signer: ${
        provider.publicKey?.toString() ?? walletAddress
      } | Timestamp: ${Date.now()}`;

      if (provider.signMessage) {
        const encoded = new TextEncoder().encode(payloadText);
        const signed = await provider.signMessage(encoded, "utf8");
        return Array.from(signed.signature.slice(0, 16))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      }

      return `devnet_sig_${batchId}_${Date.now()}`;
    },
    [role, walletAddress]
  );

  useEffect(() => {
    const provider = getPhantomProvider();
    if (!provider?.on) return;

    const handleAccountChanged = (...args: unknown[]) => {
      const nextPubkey = args[0] as { toString?: () => string } | null;
      const nextAddr = nextPubkey?.toString ? nextPubkey.toString() : null;
      setWalletAddress(nextAddr);
      resolveRoleFromBackend(nextAddr, "inputter");
    };

    provider.on("accountChanged", handleAccountChanged);
    return () => {
      provider.off?.("accountChanged", handleAccountChanged);
    };
  }, [resolveRoleFromBackend]);

  return (
    <AuthContext.Provider
      value={{
        walletAddress,
        role,
        isDemoMode,
        isConnecting,
        error,
        connectWallet,
        switchAccount,
        disconnectWallet,
        setDemoRole,
        signDevnetApproval,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useCertiChainAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useCertiChainAuth harus digunakan di dalam CertiChainAuthProvider");
  }
  return ctx;
}