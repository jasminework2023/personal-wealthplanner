import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Calculator, ChevronRight, Loader2 } from "lucide-react";
import logoMark from "../assets/logo-mark-white.png";
import { apiUrl } from "../lib/apiBase";
import { setStoredToken } from "../lib/useFinanceData";
import { savePendingPlan } from "../lib/financialPlans";

// Accounts come with a purchase, so "Daftar" opens the plans on the landing page.
const SIGNUP_URL = "https://wealthplanner.id/app#harga";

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
      // Calculator result the visitor asked to save before signing in.
      savePendingPlan();
      // Account without a connected Sheet yet: continue onboarding.
      navigate(body.needsSheet ? "/welcome" : next, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk.");
    } finally {
      setBusy(false);
    }
  }

  const inputClass = "w-full rounded-xl border border-charcoal/15 bg-white px-4 py-3 text-[15px] outline-none focus:border-forest-400 focus:ring-2 focus:ring-forest-100";
  const primaryButton = "inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#0B6B47] px-5 text-[14.5px] font-semibold text-white disabled:opacity-60";
  const secondaryButton = "inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border border-charcoal/15 px-5 text-[14.5px] font-semibold text-forest-800";

  return (
    <div className="relative min-h-screen bg-cream">
      <LoginBackdrop />
      <main className="relative flex min-h-screen items-center justify-center px-4 py-8">
        <div className="w-full max-w-[440px] rounded-[24px] bg-surface p-6 shadow-float sm:p-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B6B47]" aria-hidden="true"><img src={logoMark} alt="" className="h-[22px] w-[22px] object-contain" /></span>
            <span className="text-[17px] font-bold tracking-[-0.02em] text-forest-900">wealthplanner</span>
          </div>
          <h1 className="mt-5 text-[26px] font-bold leading-tight tracking-[-0.03em] text-forest-900">{step === "email" ? "Masuk ke Wealthplanner" : "Cek emailmu"}</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-charcoal/65">
            {step === "email"
              ? "Pakai email saat kamu membeli. Kami kirim kode 6 digit ke email itu, jadi tidak perlu password."
              : <>Masukkan kode yang dikirim ke <b>{email}</b>.</>}
          </p>

          {info && <div className="mt-5 rounded-xl border border-forest-100 bg-forest-50 px-3.5 py-3 text-[12.5px] text-forest-700" role="status">{info}</div>}
          {error && <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-[12.5px] text-rose-700" role="alert">{error}</div>}

          {step === "email" ? (
            <form onSubmit={requestCode} className="mt-5">
              <label className="mb-2 block text-[13.5px] font-semibold text-forest-900" htmlFor="login-email">Email</label>
              <input id="login-email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" className={inputClass} />
              <div className="mt-4 flex gap-2.5">
                <button type="submit" disabled={busy || cooldown > 0} className={primaryButton}>
                  {busy && <Loader2 size={15} className="animate-spin" />} {cooldown > 0 ? `Masuk (${cooldown})` : "Masuk"}
                </button>
                <a href={SIGNUP_URL} className={secondaryButton}>Daftar</a>
              </div>
            </form>
          ) : (
            <form onSubmit={verifyCode} className="mt-5">
              <label className="mb-2 block text-[13.5px] font-semibold text-forest-900" htmlFor="login-code">Kode masuk</label>
              <input id="login-code" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="123456" className={`${inputClass} text-center text-[22px] tracking-[0.4em]`} autoFocus />
              <button type="submit" disabled={busy || code.length < 6} className={`${primaryButton} mt-4 w-full`}>
                {busy && <Loader2 size={15} className="animate-spin" />} Masuk
              </button>
              <div className="mt-3 flex items-center justify-between text-[12.5px]">
                <button type="button" onClick={() => { setStep("email"); setCode(""); setError(""); setInfo(""); }} className="min-h-9 text-charcoal/60 underline">Ganti email</button>
                <button type="button" onClick={() => requestCode()} disabled={busy || cooldown > 0} className="min-h-9 font-medium text-forest-700 underline disabled:no-underline disabled:opacity-50">
                  {cooldown > 0 ? `Kirim ulang (${cooldown})` : "Kirim ulang kode"}
                </button>
              </div>
            </form>
          )}

          <Link to="/calculator" className="mt-5 flex items-center gap-3 rounded-2xl border border-forest-100 bg-forest-50 p-4">
            <Calculator size={20} className="shrink-0 text-forest-700" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-forest-900">Coba kalkulator gratis</span>
              <span className="mt-0.5 block text-[12.5px] text-charcoal/60">KPR, dana pensiun, zakat, dan lainnya. Tanpa login.</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-charcoal/50" aria-hidden="true" />
          </Link>

          <p className="mt-4 text-[12.5px] text-charcoal/60">
            Butuh bantuan? <a href="mailto:wealthplanner234@gmail.com" className="font-medium text-forest-700 underline">wealthplanner234@gmail.com</a>
          </p>
        </div>
      </main>
    </div>
  );
}

/** Blurred outline of the app behind the login card. Shapes only: no names or amounts. */
function LoginBackdrop() {
  const block = "rounded-[22px] border border-charcoal/10 bg-surface";
  return (
    <div aria-hidden="true" className="fixed inset-0 overflow-hidden">
      <div className="flex h-full blur-[6px]">
        <div className="hidden w-[240px] shrink-0 border-r border-charcoal/10 bg-surface p-6 lg:block">
          <div className="mb-8 h-7 w-36 rounded-lg bg-[#0B6B47]" />
          {[80, 60, 72, 66, 54, 76, 88].map((width, i) => <div key={i} className="mb-6 h-3 rounded-full bg-charcoal/20" style={{ width: `${width}%` }} />)}
        </div>
        <div className="grid flex-1 grid-cols-2 content-start gap-5 p-6 lg:grid-cols-3 lg:p-10">
          <div className="col-span-2 h-56 rounded-[26px] bg-[#1F2937]" />
          <div className={`${block} col-span-2 h-56 lg:col-span-1`} />
          {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className={`${block} h-44 p-5`}><div className="h-3 w-1/2 rounded-full bg-charcoal/20" /><div className="mt-4 h-5 w-3/4 rounded-full bg-[#0B6B47]/40" /></div>)}
        </div>
      </div>
      <div className="absolute inset-0 bg-[#0F2A20]/45" />
    </div>
  );
}
