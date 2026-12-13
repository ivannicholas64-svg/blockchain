import { useEffect, useRef, useState } from "react";
import { MessageCircle, ShieldCheck, X, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputFooter, PromptInputSubmit, PromptInputTextarea, type PromptInputMessage } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { cn } from "@/lib/utils";

type Msg = { id: string; role: "user" | "assistant"; content: string };
type Status = "ready" | "submitted" | "streaming" | "error";

const QUICK = ["Cara cek keaslian beras?", "Apa fungsi Phantom Wallet di sini?", "Ciri beras terverifikasi asli?"];

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [status, setStatus] = useState<Status>("ready");
  const [input, setInput] = useState("");
  const counter = useRef(0);
  const wrap = useRef<HTMLDivElement>(null);
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    if (open && !busy) wrap.current?.querySelector("textarea")?.focus();
  }, [open, busy]);

  async function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    const user: Msg = { id: `m${++counter.current}`, role: "user", content: t };
    const history = [...messages, user];
    const aid = `m${++counter.current}`;
    setMessages(history);
    setInput("");
    setStatus("submitted");
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-40).map(({ role, content }) => ({ role, content })) }),
      });
      if (!res.ok || !res.body) throw new Error(await res.text().catch(() => ""));
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      setMessages((m) => [...m, { id: aid, role: "assistant", content: "" }]);
      setStatus("streaming");
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setMessages((m) => m.map((x) => (x.id === aid ? { ...x, content: acc } : x)));
      }
      setStatus("ready");
    } catch (e) {
      const msg = e instanceof Error && e.message ? e.message : "Asisten sedang tidak tersedia. Coba lagi nanti.";
      setMessages((m) => [...m.filter((x) => x.id !== aid), { id: aid, role: "assistant", content: `⚠️ ${msg}` }]);
      setStatus("error");
    }
  }

  return (
    <>
      {open && (
        <div
          ref={wrap}
          role="dialog"
          aria-label="Asisten CertiChain"
          className="fixed bottom-24 right-4 z-50 flex h-[min(600px,calc(100dvh-8rem))] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border bg-card shadow-elegant sm:right-6"
        >
          <div className="flex items-center gap-3 bg-gradient-primary px-4 py-3 text-primary-foreground">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-foreground/20"><ShieldCheck className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-sm font-bold">Asisten CertiChain</p>
              <p className="truncate text-xs opacity-90">Verifikasi beras lokal · AI</p>
            </div>
            {messages.length > 0 && (
              <Button size="icon" variant="ghost" className="h-8 w-8 text-primary-foreground hover:bg-primary-foreground/20 hover:text-primary-foreground" aria-label="Percakapan baru" disabled={busy} onClick={() => { setMessages([]); setStatus("ready"); }}>
                <RotateCcw className="h-4 w-4" />
              </Button>
            )}
            <Button size="icon" variant="ghost" className="h-8 w-8 text-primary-foreground hover:bg-primary-foreground/20 hover:text-primary-foreground" aria-label="Tutup chat" onClick={() => setOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          <Conversation className="min-h-0 flex-1 bg-background">
            <ConversationContent className="gap-4 p-4">
              {messages.length === 0 && (
                <div className="space-y-3">
                  <p className="text-sm text-foreground">Halo! Saya asisten virtual CertiChain. Tanyakan cara cek keaslian beras, arti status verifikasi, atau fungsi Phantom Wallet.</p>
                  <div className="flex flex-col gap-2">
                    {QUICK.map((q) => (
                      <button key={q} type="button" onClick={() => send(q)} className="rounded-xl border border-primary/30 bg-secondary px-3 py-2 text-left text-sm font-medium text-secondary-foreground transition hover:border-primary hover:bg-primary hover:text-primary-foreground">
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m) => (
                <Message key={m.id} from={m.role}>
                  <MessageContent className={cn(m.role === "user" && "group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground")}>
                    {m.role === "assistant" ? <MessageResponse>{m.content}</MessageResponse> : m.content}
                  </MessageContent>
                </Message>
              ))}
              {status === "submitted" && <Shimmer className="text-sm">Sedang menyiapkan jawaban...</Shimmer>}
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>

          <div className="border-t bg-card p-3">
            <PromptInput onSubmit={(msg: PromptInputMessage) => send(msg.text)}>
              <PromptInputTextarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Tulis pertanyaan Anda..." className="min-h-12" />
              <PromptInputFooter className="justify-end">
                <PromptInputSubmit {...(busy ? { status } : {})} disabled={busy || !input.trim()} />
              </PromptInputFooter>
            </PromptInput>
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Tutup asisten CertiChain" : "Buka asisten CertiChain"}
        className="fixed bottom-6 right-4 z-50 grid h-14 w-14 cursor-pointer place-items-center rounded-full bg-gradient-primary text-primary-foreground shadow-elegant ring-4 ring-primary-foreground transition hover:scale-105 active:scale-95 sm:right-6"
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>
    </>
  );
}
