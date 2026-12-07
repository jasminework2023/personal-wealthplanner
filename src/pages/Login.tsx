import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, Mail, ShieldCheck } from "lucide-react";
import { apiUrl } from "../lib/apiBase";
import { setStoredToken } from "../lib/useFinanceData";

// Only allow in-app paths as the post-login destination.
function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

export function Login() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const expired = params.get("expired") === "1";

  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState(expired ? "Sesi kamu sudah berakhir. Silakan masuk lagi." : "");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  async function requestCode(e?: FormEvent) {
    e?.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const res = await fetch(apiUrl("/auth-request-code"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (body.retryAfter) setCooldown(Number(body.retryAfter));
        throw new Error(body.error || "Gagal mengirim kode.");
      }
      setInfo(body.message || "Kode masuk sudah dikirim ke emailmu.");
      setStep("code");
      setCooldown(60);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim kode.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch(apiUrl("/auth-verify-code"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.token) throw new Error(body.error || "Kode salah.");
      setStoredToken(body.token);
      // Account without a connected Sheet yet: continue onboarding.
      navigate(body.needsSheet ? "/welcome" : next, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk.");
    } finally {
      setBusy(false);
    }
  }

  const inputClass = "w-full rounded-xl border border-charcoal/15 bg-white px-3.5 py-3 text-[15px] outline-none focus:border-forest-400 focus:ring-2 focus:ring-forest-100";
  const buttonClass = "inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#123524] px-5 py-3 text-[14px] font-semibold text-white hover:bg-forest-800 disabled:opacity-50";

  return (
    <div className="min-h-screen bg-cream px-4 py-12">
      <div className="mx-auto max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#123524] text-white">
            {step === "email" ? <Mail size={26} /> : <ShieldCheck size={26} />}
          </div>
          <h1 className="text-[22px] font-semibold text-forest-900">Masuk ke Wealthplanner</h1>
          <p className="mt-1 text-[13.5px] text-charcoal/60">
            {step === "email"
              ? "Masukkan email yang kamu pakai saat membeli. Kami kirim kode 6 digit ke email itu."
              : <>Masukkan kode yang dikirim ke <b>{email}</b>.</>}
          </p>
        </div>

        <div className="rounded-2xl border border-forest-100 bg-surface p-5 shadow-sm">
          {info && <div className="mb-4 rounded-xl border border-forest-100 bg-forest-50 px-3.5 py-3 text-[12.5px] text-forest-700">{info}</div>}
          {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[12.5px] text-rose-700" role="alert">{error}</div>}

          {step === "email" ? (
            <form onSubmit={requestCode} className="flex flex-col gap-3">
              <label className="text-[13px] font-medium text-charcoal/75" htmlFor="login-email">Email pembelian</label>
              <input id="login-email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" className={inputClass} autoFocus />
              <button type="submit" disabled={busy || !email.trim() || cooldown > 0} className={buttonClass}>
                {busy && <Loader2 size={15} className="animate-spin" />} {cooldown > 0 ? `Kirim kode (${cooldown})` : "Kirim kode"}
              </button>
            </form>
          ) : (
            <form onSubmit={verifyCode} className="flex flex-col gap-3">
              <label className="text-[13px] font-medium text-charcoal/75" htmlFor="login-code">Kode masuk</label>
              <input id="login-code" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="123456" className={`${inputClass} text-center text-[22px] tracking-[0.4em]`} autoFocus />
              <button type="submit" disabled={busy || code.length < 6} className={buttonClass}>
                {busy && <Loader2 size={15} className="animate-spin" />} Masuk
              </button>
              <div className="flex items-center justify-between text-[12.5px]">
                <button type="button" onClick={() => { setStep("email"); setCode(""); setError(""); setInfo(""); }} className="text-charcoal/60 underline">Ganti email</button>
                <button type="button" onClick={() => requestCode()} disabled={busy || cooldown > 0} className="font-medium text-forest-700 underline disabled:no-underline disabled:opacity-50">
                  {cooldown > 0 ? `Kirim ulang (${cooldown})` : "Kirim ulang kode"}
                </button>
              </div>
            </form>
          )}
        </div>

        <p className="mt-5 text-center text-[12.5px] text-charcoal/55">
          Belum punya akses? <a href="https://wealthplanner.id/app" className="font-medium text-forest-700 underline">Lihat paket Wealthplanner</a>
          <br />Butuh bantuan? <a href="mailto:wealthplanner234@gmail.com" className="font-medium text-forest-700 underline">wealthplanner234@gmail.com</a>
        </p>
      </div>
    </div>
  );
}
