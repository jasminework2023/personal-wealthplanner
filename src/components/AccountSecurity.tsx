import { useState } from "react";
import { Loader2, LogOut, ShieldCheck } from "lucide-react";
import { Card } from "./Card";
import { apiUrl } from "../lib/apiBase";
import { clearStoredToken, getStoredToken } from "../lib/useFinanceData";

/** Settings card: sign out of this device, or of every device. */
export function AccountSecurityCard() {
  const [busy, setBusy] = useState<"" | "one" | "all">("");
  const [error, setError] = useState("");
  const token = getStoredToken() || "";
  const usingEmailLogin = token.startsWith("s_");

  async function logout(all: boolean) {
    if (all && !window.confirm("Keluar dari semua perangkat? Link akses lama dari email juga akan berhenti berlaku. Setelah ini kamu masuk dengan kode email.")) return;
    setError("");
    setBusy(all ? "all" : "one");
    try {
      const res = await fetch(apiUrl("/auth-logout"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, all }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Gagal keluar.");
      }
      clearStoredToken();
      window.location.replace("/login");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal keluar.");
      setBusy("");
    }
  }

  const btn = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-semibold disabled:opacity-50";
  return (
    <Card className="max-w-2xl">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#CFEFDD] text-[#0B6B47]"><ShieldCheck size={19} /></span>
        <h3 className="text-[15px] font-semibold text-forest-900">Keamanan akun</h3>
      </div>
      <p className="mb-4 text-[12.5px] leading-5 text-charcoal/60">
        {usingEmailLogin
          ? "Kamu masuk dengan kode email. Sesi di perangkat ini berlaku 60 hari."
          : "Kamu masuk lewat link akses lama. Untuk keamanan, gunakan Masuk dengan email pembelian di perangkat lain."}
      </p>
      {error && <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-700">{error}</div>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="button" onClick={() => logout(false)} disabled={busy !== ""} className={`${btn} border border-charcoal/15 bg-white text-charcoal/80`}>
          {busy === "one" ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />} Keluar dari perangkat ini
        </button>
        <button type="button" onClick={() => logout(true)} disabled={busy !== ""} className={`${btn} border border-rose-200 bg-rose-50 text-rose-700`}>
          {busy === "all" ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />} Keluar dari semua perangkat
        </button>
      </div>
    </Card>
  );
}
