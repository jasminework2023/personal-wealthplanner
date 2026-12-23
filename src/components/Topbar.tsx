import { HelpCircle, Menu, CircleCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { getAppLanguage } from "../lib/format";
import { ThemeToggle } from "./ThemeToggle";

export function Topbar({ title, onMenuClick, loginHref }: { title: string; onMenuClick: () => void; /** Set for visitors without a login: shows "Masuk" instead of the account shortcuts. */ loginHref?: string }) {
  return (
    <header className="lg:hidden sticky top-0 z-30 bg-cream/85 backdrop-blur-xl px-4 pb-2.5 pt-[max(10px,env(safe-area-inset-top))] flex items-center gap-3">
      <button
        onClick={onMenuClick}
        aria-label="Buka menu"
        data-tour="mobile-menu-button"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-forest-100/70 bg-surface text-forest-800 shadow-sm"
      >
        <Menu size={19} />
      </button>
      <div className="min-w-0 flex-1 leading-none">
        <p className="truncate text-[10.5px] font-semibold tracking-[0.02em] text-charcoal/45">wealthplanner.id</p>
        <p className="mt-1 truncate text-[24px] font-bold leading-[1.1] tracking-[-0.03em] text-forest-900">{title}</p>
      </div>
      {!loginHref && <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("wealthplanner:start-tour", { detail: { type: "main", route: "/" } }))} aria-label="Mulai panduan interaktif" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-forest-100/70 bg-surface text-forest-800 shadow-sm"><HelpCircle size={18}/></button>}
      <ThemeToggle variant="compact" />
      {loginHref ? <Link to={loginHref} className="flex h-10 shrink-0 items-center rounded-full bg-[#123524] px-4 text-[13px] font-semibold text-white">{getAppLanguage() === "id" ? "Masuk" : "Sign in"}</Link> : <button type="button" onClick={() => window.location.assign("/guidance")} aria-label="Buka panduan dan token aktivasi" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-forest-100/70 bg-surface text-forest-800 shadow-sm"><CircleCheck size={18}/></button>}
    </header>
  );
}
