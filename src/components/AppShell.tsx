import { useEffect, useState, type MouseEvent } from "react";
import { getAppLanguage } from "../lib/format";
import { AddTransactionModal } from "./AddTransactionModal";
import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { getStoredToken } from "../lib/useFinanceData";
import { setPendingPlan } from "../lib/financialPlans";
import { GuestPrompt, type GuestPromptRequest } from "./GuestPrompt";
import { DesktopSidebar, MobileSidebar } from "./Sidebar";
import { GuidedTour } from "./GuidedTour";
import { Topbar } from "./Topbar";
import { DateHeader } from "./DateHeader";
import { ThemeToggle } from "./ThemeToggle";
import { Home, Wallet, Calculator, Flag, Plus, Sparkles, X, HelpCircle, CircleCheck } from "lucide-react";

/** Passed to pages through <Outlet>. */
export type ShellContext = { isGuest: boolean; askLogin: (request: GuestPromptRequest) => void };

// Pages anyone can use without signing in. Everything else needs an account;
// the API checks the token itself, so this list only decides what is shown.
const isPublicPath = (path: string) => path === "/calculator" || path.startsWith("/calculator/");

const titles: Record<string, string> = { "/wallets": "Wallet",
  "/assets": "Assets",
  "/": "Home",
  "/finance": "Net Worth Report",
  "/transactions": "Community",
  "/transaction": "Transaction",
  "/budgeting": "Budgeting & Realization",
  "/calculator": "Financial Calculator",
  "/protection": "Proteksi Finansial",
  "/settings": "Profile & Settings",
  "/ai-assistant": "AI Assistant",
  "/goals": "Goals",
  "/guidance": "Guidance",
  "/checkup": "Checkup",
  "/calendar": "Financial Calendar",
};

export function AppShell() {
  const [language, setLanguage] = useState(getAppLanguage());
  useEffect(() => { const updateLanguage = () => setLanguage(getAppLanguage()); window.addEventListener("wealthplanner:language-changed", updateLanguage); return () => window.removeEventListener("wealthplanner:language-changed", updateLanguage); }, []);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [transactionModalOpen, setTransactionModalOpen] = useState(false);
  const [transactionMode, setTransactionMode] = useState<"manual" | "ai">("manual");
  const navLabels = language === "id" ? { home: "Beranda", goals: "Target", close: "Tutup", quickAdd: "Tulis transaksi atau unggah foto struk" } : { home: "Home", goals: "Goals", close: "Close", quickAdd: "Enter a transaction or upload a receipt photo" };
  const [guestPrompt, setGuestPrompt] = useState<GuestPromptRequest | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const titleId: Record<string, string> = { "/wallets": "Wallet", "/assets": "Aset", "/": "Home", "/finance": "Net Worth Report", "/transactions": "Komunitas", "/transaction": "Transaksi", "/budgeting": "Anggaran Bulanan", "/calculator": "Kalkulator", "/protection": "Proteksi Finansial", "/settings": "Profil & Pengaturan", "/goals": "Target", "/ai-assistant": "Asisten AI", "/guidance": "Panduan", "/checkup": "Checkup", "/calendar": "Kalender Keuangan" };
  // Tab bar mobile: 4 tab + tombol catat di tengah (mengikuti mockup).
  const tabs = [
    { to: "/", label: navLabels.home, Icon: Home },
    { to: "/wallets", label: "Wallet", Icon: Wallet },
    { to: "/calculator", label: language === "id" ? "Kalkulator" : "Calculator", Icon: Calculator },
    { to: "/goals", label: navLabels.goals, Icon: Flag },
  ];
  const openPage = (to: string) => {
    if (!getStoredToken() && !isPublicPath(to)) setGuestPrompt({ reason: "feature", next: to });
    else navigate(to);
  };
  // Visitors: links to account pages (menu, links inside a calculator) open the
  // sign-in prompt, so the numbers they typed are not lost to a page change.
  const guardGuestLinks = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    const href = (event.target as Element).closest?.("a")?.getAttribute("href") || "";
    const path = href.split(/[?#]/)[0];
    if (!path.startsWith("/") || path === "/login" || isPublicPath(path)) return;
    event.preventDefault();
    setGuestPrompt({ reason: "feature", next: href });
  };
  const renderTab = ({ to, label, Icon }: { to: string; label: string; Icon: any }) => {
    const active = to === "/" ? location.pathname === "/" : location.pathname.startsWith(to);
    return <button key={to} onClick={() => openPage(to)} aria-current={active ? "page" : undefined} className={`wpm-tab ${active ? "is-active" : ""}`}><Icon size={22} strokeWidth={active ? 2.1 : 1.8}/><span>{label}</span></button>;
  };
  useEffect(() => { const open = () => setMobileOpen(true); window.addEventListener("wealthplanner:open-menu", open); return () => window.removeEventListener("wealthplanner:open-menu", open); }, []);
  const title = language === "en" ? (location.pathname.startsWith("/calculator/") ? "Financial Calculator" : (titles[location.pathname] ?? "Wealthplanner")) : (location.pathname.startsWith("/calculator/") ? "Kalkulator" : (titleId[location.pathname] ?? "Wealthplanner"));

  // Not signed in (no email-login session and no old access link): go to Masuk.
  // The calculators are free and stay open for visitors.
  const isGuest = !getStoredToken();
  if (isGuest && !isPublicPath(location.pathname)) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  const loginHref = `/login?next=${encodeURIComponent(location.pathname)}`;

  return (
    <div className="min-h-screen flex bg-cream wpm-shell" onClickCapture={isGuest ? guardGuestLinks : undefined}>
      <DesktopSidebar />
      <MobileSidebar open={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex-1 min-w-0">
        {location.pathname !== "/" && <Topbar title={title} onMenuClick={() => setMobileOpen(true)} loginHref={isGuest ? loginHref : undefined} />}
        <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-6 pt-2 pb-32 lg:py-5">
          <div className="hidden lg:flex items-center justify-end gap-3 mb-2">
            {location.pathname !== "/" && <DateHeader />}
            {!isGuest && <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("wealthplanner:start-tour", { detail: { type: "main", route: "/" } }))} aria-label="Mulai panduan interaktif" className="flex h-9 w-9 items-center justify-center rounded-full border border-forest-100 bg-surface text-forest-800 shadow-sm"><HelpCircle size={17}/></button>}
            <ThemeToggle variant="compact" />
            {isGuest ? <Link to={loginHref} className="flex h-9 items-center rounded-full bg-[#123524] px-5 text-[13px] font-semibold text-white">{language === "id" ? "Masuk" : "Sign in"}</Link> : <button type="button" onClick={() => navigate("/guidance")} aria-label="Buka panduan dan token aktivasi" className="flex h-9 w-9 items-center justify-center rounded-full border border-forest-100 bg-surface text-forest-800 shadow-sm"><CircleCheck size={17}/></button>}
          </div>
          <Outlet context={{ isGuest, askLogin: setGuestPrompt } satisfies ShellContext} />
        </main>
        {!isGuest && <GuidedTour />}
        <nav data-tour="mobile-bottom-nav" aria-label={language === "id" ? "Navigasi utama" : "Main navigation"} className="wpm-tabbar fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)] lg:hidden">
          <div className="mx-auto grid max-w-md grid-cols-5 items-start px-2 pt-1.5 pb-1">
            {tabs.slice(0, 2).map(renderTab)}
            <div className="flex justify-center"><button data-tour="home-fab" onClick={() => isGuest ? setGuestPrompt({ reason: "feature", next: "/transaction" }) : setQuickAddOpen(true)} aria-label={language === "id" ? "Catat transaksi" : "Add transaction"} className="wpm-fab"><Plus size={26} strokeWidth={2.4}/></button></div>
            {tabs.slice(2).map(renderTab)}
          </div>
        </nav>
        {quickAddOpen && <div className="fixed inset-0 z-[60] flex items-end justify-center p-3 sm:items-center">
          <div className="wp-backdrop absolute inset-0 bg-[#0F2A20]/45 backdrop-blur-[2px]" onClick={() => setQuickAddOpen(false)} />
          <div className="wp-sheet relative w-full max-w-sm rounded-2xl bg-white p-4 pb-[max(20px,env(safe-area-inset-bottom))] shadow-float" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-charcoal/15" />
            <div className="mb-4 flex items-center justify-between"><h3 className="text-[17px] font-bold tracking-[-0.02em] text-forest-900">{language === "id" ? "Tambah Transaksi" : "Add Transaction"}</h3><button onClick={() => setQuickAddOpen(false)} aria-label={navLabels.close} className="flex h-9 w-9 items-center justify-center rounded-full bg-charcoal/[0.06] text-charcoal/60"><X size={18}/></button></div>
            <button onClick={() => { setTransactionMode("manual"); setTransactionModalOpen(true); setQuickAddOpen(false); }} className="mb-2 flex w-full items-center gap-3 rounded-[14px] bg-accent/20 p-3 text-left"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-ink"><Plus size={21} strokeWidth={2.4}/></span><span><span className="block text-[14px] font-bold text-forest-900">{language === "id" ? "Tambah Transaksi Manual" : "Add Transaction Manually"}</span><span className="mt-0.5 block text-[12px] text-charcoal/55">{language === "id" ? "Isi pemasukan, pengeluaran, atau tabungan" : "Enter income, expenses, or savings"}</span></span></button>
            <button onClick={() => { setTransactionMode("ai"); setTransactionModalOpen(true); setQuickAddOpen(false); }} className="flex w-full items-center gap-3 rounded-[14px] bg-[#123524] p-3 text-left text-white"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/12 text-[#6EE7A8]"><Sparkles size={20}/></span><span><span className="block text-[14px] font-bold">{language === "id" ? "Catat dengan AI" : "Track with AI"}</span><span className="mt-0.5 block text-[12px] text-white/65">{navLabels.quickAdd}</span></span></button>
          </div>
        </div>}
        <GuestPrompt request={guestPrompt} onClose={() => { setGuestPrompt(null); setPendingPlan(null); }} />
        {!isGuest && <AddTransactionModal open={transactionModalOpen} onClose={() => setTransactionModalOpen(false)} onAdd={() => {}} initialMode={transactionMode}/>}
      </div>
    </div>
  );
}
