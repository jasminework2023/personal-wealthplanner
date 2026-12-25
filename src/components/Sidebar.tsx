import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { getAppLanguage } from "../lib/format";
import {
  Home,
  BarChart3,
  ArrowLeftRight,
  CalendarDays,
  PieChart,
  Calculator,
  Shield,
  Wallet,
  X,
  Sparkles,
  CircleCheck,
  Flag,
  UserRound,
  MessagesSquare,
  HelpCircle,
} from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import logoMark from "../assets/logo-mark-white.png";

type Link = { to: string; id: string; en: string; icon: any; tour?: string };

// Menu utama: 7 item. Desktop: tombol pil di bar atas. Mobile: laci menu.
const mainLinks: Link[] = [
  { to: "/", id: "Beranda", en: "Home", icon: Home },
  { to: "/wallets", id: "Wallet", en: "Wallet", icon: Wallet, tour: "menu-wallet" },
  { to: "/transaction", id: "Transaksi", en: "Transactions", icon: ArrowLeftRight, tour: "menu-transaction" },
  { to: "/budgeting", id: "Anggaran", en: "Budget", icon: PieChart, tour: "menu-budget" },
  { to: "/goals", id: "Target", en: "Goals", icon: Flag, tour: "menu-goals" },
  { to: "/calculator", id: "Kalkulator", en: "Calculator", icon: Calculator, tour: "menu-calculator" },
  { to: "/finance", id: "Aset & Laporan", en: "Assets & Report", icon: BarChart3, tour: "menu-report" },
];

// Menu sekunder: fitur yang sudah ada tetap bisa dibuka. Desktop: ikon bulat di kiri.
const moreLinks: Link[] = [
  { to: "/calendar", id: "Kalender", en: "Calendar", icon: CalendarDays },
  { to: "/protection", id: "Proteksi", en: "Protection", icon: Shield, tour: "menu-protection" },
  { to: "/ai-assistant", id: "Asisten AI", en: "AI Assistant", icon: Sparkles },
  { to: "/checkup", id: "Konsultasi", en: "Consultation", icon: MessagesSquare, tour: "menu-checkup" },
  { to: "/guidance", id: "Panduan", en: "Guide", icon: CircleCheck },
];

function NavItem({ link, id, onNavigate }: { link: Link; id: boolean; onNavigate?: () => void }) {
  const Icon = link.icon;
  return (
    <NavLink
      data-tour={link.tour}
      to={link.to}
      end={link.to === "/"}
      onClick={onNavigate}
      className={({ isActive }) => `wpm-nav-link ${isActive ? "is-active" : ""}`}
    >
      <Icon size={18} strokeWidth={1.8} />
      <span className="truncate">{id ? link.id : link.en}</span>
    </NavLink>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3 px-3 pb-6 pt-1">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0B6B47]" aria-hidden>
        <img src={logoMark} alt="" className="h-5 w-5 object-contain" />
      </div>
      <p className="wpm-brand text-[15px] font-semibold tracking-[-0.01em]">wealthplanner</p>
    </div>
  );
}

function useIsIndonesian() {
  const [language, setLanguage] = useState(getAppLanguage());
  useEffect(() => {
    const update = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", update);
    return () => window.removeEventListener("wealthplanner:language-changed", update);
  }, []);
  return language === "id";
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const id = useIsIndonesian();
  return (
    <div className="flex h-full flex-col px-4 py-6">
      <Brand />
      <div className="flex-1 overflow-y-auto">
        <nav className="flex flex-col gap-0.5" aria-label={id ? "Menu utama" : "Main menu"}>
          {mainLinks.map((l) => <NavItem key={l.to} link={l} id={id} onNavigate={onNavigate} />)}
        </nav>
        <div className="wpm-side-sep" />
        <nav className="flex flex-col gap-0.5" aria-label={id ? "Menu lainnya" : "More"}>
          {moreLinks.map((l) => <NavItem key={l.to} link={l} id={id} onNavigate={onNavigate} />)}
        </nav>
        <div className="wpm-side-sep" />
        <NavLink data-tour="sidebar-profile" to="/settings" onClick={onNavigate} className={({ isActive }) => `wpm-nav-link ${isActive ? "is-active" : ""}`}>
          <UserRound size={18} strokeWidth={1.8} />
          <span className="truncate">{id ? "Profil & Pengaturan" : "Profile & Settings"}</span>
        </NavLink>
      </div>
    </div>
  );
}

/** Bar atas desktop: logo, 7 menu utama, panduan interaktif, dan ganti tema. */
export function DesktopTopNav() {
  const id = useIsIndonesian();
  const tourLabel = id ? "Mulai panduan interaktif" : "Start interactive guide";
  return (
    <header className="hd-top">
      <div className="hd-top-in">
        <NavLink to="/" className="hd-logo" aria-label={id ? "wealthplanner, ke Beranda" : "wealthplanner, go to Home"}>
          <i aria-hidden><img src={logoMark} alt="" /></i>
          <span>wealthplanner</span>
        </NavLink>
        <nav data-tour="desktop-sidebar" className="hd-pills" aria-label={id ? "Menu utama" : "Main menu"}>
          {mainLinks.map((l) => (
            <NavLink key={l.to} data-tour={l.tour} to={l.to} end={l.to === "/"} className={({ isActive }) => `hd-pill ${isActive ? "is-active" : ""}`}>{id ? l.id : l.en}</NavLink>
          ))}
        </nav>
        <div className="hd-tools">
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("wealthplanner:start-tour", { detail: { type: "main", route: "/" } }))} aria-label={tourLabel} data-tip={tourLabel} className="hd-ib hd-tip-below"><HelpCircle size={18} strokeWidth={1.8} /></button>
          <ThemeToggle variant="compact" />
        </div>
      </div>
    </header>
  );
}

/** Ikon bulat di kiri (desktop): menu sekunder dan profil. */
export function DesktopRail() {
  const id = useIsIndonesian();
  const item = (to: string, label: string, Icon: any, tour?: string) => (
    <NavLink key={to} data-tour={tour} to={to} aria-label={label} data-tip={label} className={({ isActive }) => `hd-ib ${isActive ? "is-active" : ""}`}>
      <Icon size={18} strokeWidth={1.8} />
    </NavLink>
  );
  return (
    <aside className="hd-rail">
      <nav aria-label={id ? "Menu lainnya" : "More"}>
        {moreLinks.map((l) => item(l.to, id ? l.id : l.en, l.icon, l.tour))}
        <hr />
        {item("/settings", id ? "Profil & Pengaturan" : "Profile & Settings", UserRound, "sidebar-profile")}
      </nav>
    </aside>
  );
}

export function MobileSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="lg:hidden fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="wpm-side absolute left-0 top-0 h-full w-72 shadow-xl">
        <button onClick={onClose} aria-label="Tutup menu" className="wpm-icon-btn absolute right-3 top-5">
          <X size={18} />
        </button>
        <SidebarContent onNavigate={onClose} />
      </div>
    </div>
  );
}
