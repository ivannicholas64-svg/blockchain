import { createContext, useContext, useState, type ReactNode } from "react";
import { toast } from "sonner";

interface PhantomProvider {
  isPhantom?: boolean;
  connect: () => Promise<{ publicKey: { toString(): string } }>;
  disconnect: () => Promise<void>;
}

interface WalletCtx {
  address: string | null;
  connecting: boolean;
  notInstalled: boolean;
  setNotInstalled: (v: boolean) => void;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
}

const Ctx = createContext<WalletCtx | null>(null);

function getProvider(): PhantomProvider | undefined {
  if (typeof window === "undefined") return;
  const w = window as unknown as { phantom?: { solana?: PhantomProvider }; solana?: PhantomProvider };
  const p = w.phantom?.solana ?? w.solana;
  return p?.isPhantom ? p : undefined;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [notInstalled, setNotInstalled] = useState(false);

  const connect = async () => {
    const p = getProvider();
    if (!p) return setNotInstalled(true);
    setConnecting(true);
    try {
      const res = await p.connect();
      setAddress(res.publicKey.toString());
      toast.success("Phantom terhubung ke Solana Devnet");
    } catch {
      toast.error("Koneksi dibatalkan");
    } finally {
      setConnecting(false);
    }
  };
  const disconnect = async () => {
    try {
      await getProvider()?.disconnect();
    } catch {}
    setAddress(null);
    toast("Dompet diputuskan");
  };

  return (
    <Ctx.Provider value={{ address, connecting, notInstalled, setNotInstalled, connect, disconnect }}>
      {children}
    </Ctx.Provider>
  );
}

export function useWallet() {
  const c = useContext(Ctx);
  if (!c) throw new Error("WalletProvider missing");
  return c;
}
