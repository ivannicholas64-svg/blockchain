import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Bot, MessageCircle, Send, Trash2, User, X } from "lucide-react";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  isError?: boolean | undefined;
}

interface TanyaResponse {
  jawaban?: string;
  error?: string;
}

interface QuickTemplate {
  id: string;
  label: string;
  prompt: string;
}

const QUICK_TEMPLATES: QuickTemplate[] = [
  {
    id: "cara-verifikasi",
    label: "Cara verifikasi",
    prompt:
      "Bagaimana cara verifikasi batch beras lokal di CertiChain dan apa saja tahapan pemeriksaannya?",
  },
  {
    id: "ciri-fisik",
    label: "Ciri fisik beras",
    prompt:
      "Apa saja ciri fisik beras lokal yang perlu diperhatikan (bentuk bulir, butir patah, warna/butir kapur, dan kebersihan)?",
  },
  {
    id: "batas-ai",
    label: "Batas hasil AI",
    prompt:
      "Apa perbedaan hasil observasi indikatif dari Tanya AI dengan uji laboratorium atau keputusan pengesahan resmi?",
  },
];

const INITIAL_MESSAGE: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Halo! Saya asisten Tanya AI CertiChain. Pilih template pertanyaan di bawah atau ketik pertanyaan seputar verifikasi dan ciri fisik beras lokal. Jawaban bersifat indikatif dan bukan keputusan pengesahan resmi atau uji lab.",
};

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function FormattedAssistantText({ text }: { text: string }) {
  const lines = text.split("\n");
  const elements: ReactNode[] = [];
  let bulletItems: string[] = [];

  function flushBullets(keyPrefix: string) {
    if (bulletItems.length === 0) return;
    elements.push(
      <ul key={keyPrefix} className="my-1.5 list-disc space-y-1 pl-4">
        {bulletItems.map((item, i) => (
          <li key={`${keyPrefix}-${i}`}>{renderInlineBold(item)}</li>
        ))}
      </ul>
    );
    bulletItems = [];
  }

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    const bulletMatch = line.match(/^(?:\*|-)\s+(.*)$/);

    if (bulletMatch) {
      bulletItems.push(bulletMatch[1] ?? "");
    } else {
      flushBullets(`bullets-${index}`);
      if (line.length === 0) {
        elements.push(<div key={`gap-${index}`} className="h-1.5" />);
      } else {
        elements.push(
          <p key={`p-${index}`} className="leading-relaxed">
            {renderInlineBold(rawLine)}
          </p>
        );
      }
    }
  });

  flushBullets("bullets-end");

  return <div className="space-y-1">{elements}</div>;
}

export function TanyaAI() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, open]);

  function handleSelectTemplate(tpl: QuickTemplate) {
    if (loading) return;
    setInput(tpl.prompt.slice(0, 500));
  }

  async function sendMessage() {
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    if (trimmed.length > 500) {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-err`,
          role: "assistant",
          content: "Pertanyaan maksimal 500 karakter.",
          isError: true,
        },
      ]);
      return;
    }

    const userMsg: ChatMessage = {
      id: `${Date.now()}-user`,
      role: "user",
      content: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/tanya", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          pertanyaan: trimmed,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as TanyaResponse;

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-err`,
            role: "assistant",
            content: data.error || "Terjadi kesalahan saat menghubungi server AI.",
            isError: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-ai`,
          role: "assistant",
          content: data.jawaban || "Tidak ada jawaban yang diterima.",
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-net`,
          role: "assistant",
          content:
            "Gagal terhubung ke server AI. Pastikan npm run server sedang berjalan di port 3001.",
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void sendMessage();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  }

  function handleClear() {
    setMessages([INITIAL_MESSAGE]);
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open && (
        <div
          role="dialog"
          aria-label="Chatbot Tanya AI"
          className="flex h-[34rem] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl sm:w-[25rem]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-secondary text-primary">
                <Bot className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Tanya AI</h2>
                <p className="text-[11px] text-muted-foreground">
                  Indikasi beras lokal · Bukan keputusan resmi
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleClear}
                disabled={loading || messages.length <= 1}
                title="Bersihkan obrolan"
                className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup chatbot"
                className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2 ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {!isUser && (
                    <span
                      className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${
                        msg.isError
                          ? "bg-destructive/15 text-destructive"
                          : "bg-secondary text-primary"
                      }`}
                    >
                      <Bot className="h-4 w-4" />
                    </span>
                  )}

                  <div
                    className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] ${
                      isUser
                        ? "bg-primary text-primary-foreground"
                        : msg.isError
                          ? "border border-destructive/40 bg-destructive/10 text-destructive"
                          : "border border-border bg-muted/50 text-foreground"
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-line leading-relaxed">{msg.content}</p>
                    ) : (
                      <FormattedAssistantText text={msg.content} />
                    )}
                  </div>

                  {isUser && (
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-muted text-foreground">
                      <User className="h-4 w-4" />
                    </span>
                  )}
                </div>
              );
            })}

            {loading && (
              <div className="flex items-start justify-start gap-2">
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-secondary text-primary">
                  <Bot className="h-4 w-4" />
                </span>
                <div className="rounded-2xl border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                  Mengetik jawaban...
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          <div className="border-t border-border bg-muted/20 px-3 py-2">
            <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5">
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl)}
                  disabled={loading}
                  className="shrink-0 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="border-t border-border p-3">
            <div className="flex items-end gap-2">
              <textarea
                rows={1}
                maxLength={500}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Tanya seputar mutu beras..."
                disabled={loading}
                className="max-h-24 min-h-9 flex-1 resize-y rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 sm:text-sm"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Kirim pesan"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
              <span>Enter kirim · Shift+Enter baris baru</span>
              <span>{input.length}/500</span>
            </div>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? "Tutup Tanya AI" : "Buka Tanya AI"}
        className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-medium text-primary-foreground shadow-lg transition hover:scale-105 hover:opacity-95 active:scale-95"
      >
        {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
        <span>Tanya AI</span>
      </button>
    </div>
  );
}

export default TanyaAI;