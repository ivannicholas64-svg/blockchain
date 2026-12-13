import { createFileRoute } from "@tanstack/react-router";
import { streamResponse, GatewayError } from "@lovable.dev/ai-gateway";
import { z } from "zod";

const SYSTEM_PROMPT = `Kamu adalah asisten virtual resmi CertiChain: Platform Verifikasi Keaslian dan Mutu Beras Lokal. Selalu jawab dalam Bahasa Indonesia yang ramah, jelas, dan ringkas.

Yang kamu jelaskan:
- Cara cek keaslian beras: masukkan ID Batch (contoh format CC-PWC-2026-001) di kolom pencarian Beranda atau halaman Verifikasi, atau pindai QR Code pada kemasan yang membuka halaman Verifikasi batch tersebut.
- Arti status verifikasi: "Asli/Terverifikasi" berarti batch lolos indikator pengetahuan lokal petani, skor analisis fisik AI tinggi, disahkan komunitas, dan hash sertifikatnya tercatat; "Menunggu" berarti batch masih dalam peninjauan/inspeksi lapangan atau belum dicatat; "Terindikasi Palsu" berarti indikator lokal atau skor AI tidak memenuhi standar sehingga berpotensi oplosan — sarankan konsumen berhati-hati dan melapor ke penjual/otoritas.
- Ciri beras lokal asli menurut petani: bentuk bulir seragam, warna putih alami/transparan tanpa kilap berlebihan, aroma khas alami (bukan wangi buatan), dan kadar air/kematangan yang pas.
- Phantom Wallet: dompet kripto untuk jaringan Solana (Devnet di aplikasi ini). Admin/validator memakainya untuk menandatangani pencatatan dan persetujuan batch ke blockchain. Konsumen tidak perlu wallet untuk mengecek beras. Tegaskan: CertiChain tidak pernah meminta seed phrase atau private key.

Batasan: jangan mengarang data batch tertentu; arahkan pengguna ke halaman Verifikasi untuk data nyata. Jika pertanyaan di luar topik CertiChain/beras, arahkan kembali dengan sopan.`;

const Body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
    .min(1)
    .max(40),
});

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Permintaan tidak valid", { status: 400 });
        try {
          const stream = await streamResponse({
            model: "openai/gpt-6.1-sol",
            instructions: SYSTEM_PROMPT,
            input: parsed.data.messages.map((m) => ({ role: m.role, content: m.content })),
          });
          const enc = new TextEncoder();
          const body = new ReadableStream<Uint8Array>({
            async start(controller) {
              try {
                for await (const ev of stream) {
                  if (ev.type === "response.output_text.delta") controller.enqueue(enc.encode(ev.delta));
                }
              } catch (e) {
                console.error("chat stream error", e);
                controller.enqueue(enc.encode("\n\n_Maaf, jawaban terputus. Silakan coba lagi._"));
              }
              controller.close();
            },
          });
          return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
        } catch (e) {
          console.error("chat error", e);
          const msg =
            e instanceof GatewayError && e.httpStatus === 429
              ? "Terlalu banyak permintaan, coba lagi sebentar lagi."
              : e instanceof GatewayError && e.httpStatus === 402
                ? "Kredit AI habis. Silakan hubungi pengelola aplikasi."
                : "Asisten sedang tidak tersedia. Coba lagi nanti.";
          return new Response(msg, { status: 502 });
        }
      },
    },
  },
});
