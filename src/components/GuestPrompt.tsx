import { useNavigate } from "react-router-dom";
import { getAppLanguage } from "../lib/format";
import { Modal } from "./Modal";

/** Why a visitor without a login is asked to sign in. */
export type GuestPromptRequest = { reason: "save" | "feature"; next: string; keepsResult?: boolean };

/** Shown to calculator visitors who press "Simpan Hasil" or open another feature. */
export function GuestPrompt({ request, onClose }: { request: GuestPromptRequest | null; onClose: () => void }) {
  const navigate = useNavigate();
  const isId = getAppLanguage() === "id";
  if (!request) return null;

  const saving = request.reason === "save";
  const title = saving
    ? (isId ? "Masuk untuk menyimpan" : "Sign in to save")
    : (isId ? "Masuk untuk membuka fitur ini" : "Sign in to open this feature");
  const body = saving
    ? (request.keepsResult
        ? (isId ? "Hitungannya gratis. Untuk menyimpannya sebagai rencana, masuk dulu. Hasil ini otomatis tersimpan setelah kamu masuk." : "Calculating is free. Sign in to keep this as a plan. This result is saved automatically once you sign in.")
        : (isId ? "Hitungannya gratis. Untuk menyimpan hasil, masuk dulu ke akunmu." : "Calculating is free. Sign in to your account to save results."))
    : (isId ? "Kalkulator bisa dipakai gratis. Beranda, transaksi, wallet, anggaran, dan fitur lain tersedia untuk pemilik akun Wealthplanner." : "The calculators are free. Home, transactions, wallets, budgets, and other features are for Wealthplanner account holders.");

  return (
    <Modal open onClose={onClose} title={title}>
      <p className="text-[14px] leading-relaxed text-charcoal/70">{body}</p>
      <button type="button" onClick={() => navigate(`/login?next=${encodeURIComponent(request.next)}`)} className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#123524] px-5 text-[14px] font-semibold text-white">
        {isId ? "Masuk" : "Sign in"}
      </button>
      <a href="https://wealthplanner.id/app#harga" className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-charcoal/15 px-5 text-[14px] font-semibold text-forest-800">
        {isId ? "Belum punya akun? Lihat paket" : "No account yet? See plans"}
      </a>
    </Modal>
  );
}
