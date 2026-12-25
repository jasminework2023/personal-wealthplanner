import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Wallet, CircleDollarSign, TrendingUp, TrendingDown, PiggyBank, Plus, Sparkles,
  ArrowLeftRight, Landmark, Calculator, Target, ShieldCheck,
  ChartNoAxesCombined, Bot, BookOpen, ChevronRight, X, Eye, EyeOff, ArrowDownLeft, ArrowUpRight,
  PieChart, CalendarDays, HelpCircle, CircleCheck, Settings, Menu, UserRound,
} from "lucide-react";
import { ThemeToggle } from "../components/ThemeToggle";
import { ResponsiveContainer, PieChart as RechartsPieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, Tooltip } from "recharts";
import { useNetWorth } from "../lib/useNetWorth";
import { Card, ChartCard } from "../components/Card";
import { TransactionBadge } from "../components/TransactionBadge";
import { AddTransactionModal } from "../components/AddTransactionModal";
import { formatRupiah, formatCompact, getAppLanguage } from "../lib/format";
import { useFinanceData } from "../lib/useFinanceData";
import { getDisplayName, greetingWord } from "../lib/settings";
import type { Transaction } from "../data/types";
import { loadFinancialPlans } from "../lib/financialPlans";
import { useWallets } from "../lib/useWallets";
import { HomeMonthlyCalendar } from "../components/HomeMonthlyCalendar";
import { HomeDesktop, useIsDesktop } from "../components/HomeDesktop";

type NwRange = "1D" | "1M" | "3M" | "YTD" | "All";
const NW_RANGES: { id: NwRange; label: string }[] = [{ id: "1D", label: "1D" }, { id: "1M", label: "1M" }, { id: "3M", label: "3M" }, { id: "YTD", label: "YTD" }, { id: "All", label: "All" }];
const CATEGORY_COLORS = ["#0E9F6E", "#9AA3B2", "#E0B04A", "#6EE7A8", "#C9CDD3"];
const PIE_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--chart-6)", "var(--chart-7)", "var(--chart-8)"];
const menus = [
  { key: "wallets", label: "Wallet", icon: Wallet, to: "/wallets" },
  { key: "transaction", label: "Transaction", icon: ArrowLeftRight, to: "/transaction" },
  { key: "budget", label: "Budget", icon: PieChart, to: "/budgeting" },
  { key: "asset", label: "Asset", icon: TrendingUp, to: "/assets" },
  { key: "debt", label: "Debt", icon: Landmark, to: "/debt" },
  { key: "calculator", label: "Calculator", icon: Calculator, to: "/calculator" },
  { key: "goals", label: "Goals", icon: Target, to: "/goals" },
  { key: "report", label: "Report", icon: Landmark, to: "/finance" },
  { key: "protection", label: "Protection", icon: ShieldCheck, to: "/protection" },
  { key: "ai", label: "AI Assistant", icon: Bot, to: "/ai-assistant" },
  { key: "community", label: "Community", icon: ChartNoAxesCombined, to: "/community" },
  { key: "settings", label: "Settings", icon: Settings, to: "/settings" },
];

export function Home() {
  const navigate = useNavigate();
  const [language, setLanguage] = useState(getAppLanguage());
  useEffect(() => { const update = () => setLanguage(getAppLanguage()); window.addEventListener("wealthplanner:language-changed", update); return () => window.removeEventListener("wealthplanner:language-changed", update); }, []);
  const id = language === "id";
  const isDesktop = useIsDesktop();
  const { error, isRealData, loading, userId, username, transactions, totalIncome, totalExpense, totalSaving, byCategory, month, assets } = useFinanceData();
  const { wallets, totalBalance, loading: walletsLoading } = useWallets();
  // Keep Home and Report > Asset Tracker on the exact same asset calculation.
  // Wallet is the source of truth for liquid assets; investment assets come from the Asset Tracker.
  const liquidAssetsFromWallets = wallets.map((wallet) => ({ name: wallet.name, value: wallet.balance }));
  // Total Aset is sourced from the dashboard response so Home and Asset Tracker
  // use exactly the same stock-inclusive total.
  const integratedTotalAssets = assets.totalAssets;
  const [extraTxs, setExtraTxs] = useState<Transaction[]>([]);
  const [assetsVisible, setAssetsVisible] = useState(true);
  const [summaryTab, setSummaryTab] = useState<"asset" | "budget">("asset");
  const [menuExpanded, setMenuExpanded] = useState(false);
  const summaryScrollRef = useRef<HTMLDivElement>(null);
  const [assetPeriod, setAssetPeriod] = useState<"1M" | "3M" | "6M" | "YTD" | "1Y">("YTD");
  const [assetHistory, setAssetHistory] = useState<{ date: string; value: number }[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"manual" | "ai">("manual");
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const displayName = getDisplayName() || username;
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();
  const monthInIndonesian = currentDate.toLocaleDateString(id ? "id-ID" : "en-US", { month: "long" });
  const monthLabel = monthInIndonesian.charAt(0).toUpperCase() + monthInIndonesian.slice(1);
  const plans = loadFinancialPlans();
  const allTxs = [...transactions, ...extraTxs];
  const parseRecentDate = (value: string) => {
    const raw = String(value || "").trim();
    let day = 0, month = 0, year = 0;
    const yearFirst = raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:$|T|\s)/);
    if (yearFirst) {
      year = Number(yearFirst[1]); month = Number(yearFirst[2]); day = Number(yearFirst[3]);
    } else {
      const parts = raw.split(/[/. -]/).filter(Boolean).map(Number);
      if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return 0;
      [day, month, year] = parts;
      if (day <= 12 && month > 12) [day, month] = [month, day];
    }
    if (year < 100) year += year < 50 ? 2000 : 1900;
    const parsed = new Date(year, month - 1, day);
    if (month < 1 || month > 12 || day < 1 || day > 31 || parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) return 0;
    return parsed.getTime();
  };
  const recent = [...allTxs].sort((a, b) => {
    const difference = parseRecentDate(b.date) - parseRecentDate(a.date);
    return difference || Number(b.sheetRow || 0) - Number(a.sheetRow || 0);
  }).slice(0, 5);
  const nextStep = id ? (totalExpense > totalIncome && totalIncome > 0
    ? "Pengeluaranmu bulan ini sudah lebih besar dari pemasukan. Cek kategori pengeluaran terbesar dan tinjau kembali anggaran."
    : assets.target > 0 && integratedTotalAssets < assets.target
      ? `Target asetmu masih ${formatRupiah(Math.max(0, assets.target - integratedTotalAssets))} lagi. Tinjau Asset Tracker dan rencana investasimu.`
      : totalSaving > 0 ? "Kamu sudah menabung bulan ini. Pertahankan konsistensi dan pastikan target finansialmu punya angka yang jelas."
      : "Mulai dengan mencatat transaksi dan menetapkan satu target finansial agar dashboard bisa menyarankan langkah berikutnya.") : (totalExpense > totalIncome && totalIncome > 0
    ? "Your expenses this month are higher than your income. Review your largest expense categories and revisit your budget."
    : assets.target > 0 && integratedTotalAssets < assets.target
      ? `You are ${formatRupiah(Math.max(0, assets.target - integratedTotalAssets))} away from your asset goal. Review your Asset Tracker and investment plan.`
      : totalSaving > 0 ? "You have saved money this month. Stay consistent and make sure your financial goals have clear targets."
      : "Start by recording transactions and setting one financial goal to get actionable guidance from your dashboard.");
  const cashFlowData = [{ name: id ? "Pemasukan" : "Income", value: totalIncome }, { name: id ? "Pengeluaran" : "Expense", value: totalExpense }, { name: id ? "Tabungan" : "Saving", value: totalSaving }];
  const spendingByCategory = byCategory("Expense")
    .filter((c) => c.realization > 0)
    .map((c) => ({ name: c.category, value: c.realization }))
    .sort((a, b) => b.value - a.value);

  const expenseChartData = (() => {
    const total = spendingByCategory.reduce((sum, item) => sum + item.value, 0);
    if (!total) return [];
    const eligible = spendingByCategory.filter((item) => item.value / total >= 0.05);
    const top = eligible.slice(0, 4);
    const topNames = new Set(top.map((item) => item.name));
    const smaller = spendingByCategory.filter((item) => !topNames.has(item.name));
    const smallerTotal = smaller.reduce((sum, item) => sum + item.value, 0);
    const result = top.map((item) => ({ name: item.name, value: item.value, percentage: (item.value / total) * 100 }));
    if (smallerTotal > 0) {
      result.push({ name: "Lainnya", value: smallerTotal, percentage: (smallerTotal / total) * 100 });
    }
    return result;
  })();

  const cashFlowBase = Math.max(totalIncome, 1);
  const incomeBudget = byCategory("Income").reduce((sum, item) => sum + Number(item.allocation || 0), 0);
  const expenseBudget = byCategory("Expense").reduce((sum, item) => sum + Number(item.allocation || 0), 0);
  const savingBudget = byCategory("Saving").reduce((sum, item) => sum + Number(item.allocation || 0), 0);
  const hasBudget = incomeBudget > 0 || expenseBudget > 0 || savingBudget > 0;
  const remainingBudget = totalIncome - totalExpense - totalSaving;

  const renderMoney = (value: number, visible: boolean, amountClassName: string, fontSize?: number) => {
    if (loading) return <span aria-label="Memuat data" className="inline-block h-[1em] w-[190px] max-w-full animate-pulse rounded-md bg-black/15 align-middle" />;
    if (!visible) return <span className={amountClassName} style={fontSize ? { fontSize: `${fontSize}px` } : undefined}>Rp ••••••</span>;
    const formatted = formatRupiah(value);
    const amount = formatted.startsWith("Rp ") ? formatted.slice(3) : formatted.replace(/^Rp\s*/, "");
    return (
      <span className={`inline-flex min-w-0 max-w-full items-baseline ${amountClassName}`} style={fontSize ? { fontSize: `${fontSize}px` } : undefined}>
        <span className="mr-[0.2em] text-[0.6em] font-medium opacity-60">Rp</span>
        <span className="min-w-0 break-words">{amount}</span>
      </span>
    );
  };
  // Total Aset card: target progress block (small grey labels, bold numbers).
  // Font sizes are inline because the global .tabular-nums rule rescales text.
  const renderAssetTargetProgress = (label: string) => {
    const pct = assets.target > 0 ? (integratedTotalAssets / assets.target) * 100 : 0;
    const numeric = { fontVariantNumeric: "tabular-nums" as const };
    return (
      <div className="home-asset-target mt-4" aria-label={id ? "Progress target aset" : "Asset goal progress"}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-medium text-white/55" style={{ fontSize: "11px" }}>{label}</span>
          <span className="font-bold leading-none text-[#9FE1CB]" style={{ fontSize: "17px", ...numeric }}>{Math.round(pct)}%</span>
        </div>
        <div className="mt-2 h-[4px] w-full overflow-hidden rounded-full bg-white/15">
          <div className="home-asset-target-fill h-full rounded-full bg-[#9FE1CB] transition-[width] duration-500" style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
        </div>
        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <span className="shrink-0 font-medium text-white/55" style={{ fontSize: "11px" }}>Target</span>
          <span className="min-w-0 truncate font-bold leading-none text-white" style={{ fontSize: "17px", letterSpacing: "-0.01em", ...numeric }}>{assetsVisible ? formatRupiah(assets.target) : "Rp ••••••"}</span>
        </div>
      </div>
    );
  };
  const today = new Date().toLocaleDateString(id ? "id-ID" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  useEffect(() => {
    if (!isRealData || !userId) {
      setAssetHistory([]);
      return;
    }
    const key = (date: Date) => `wealthplanner_asset_snapshot_user_${userId}_${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    try {
      const now = new Date();
      localStorage.setItem(key(now), String(integratedTotalAssets));
      const rows: { date: string; value: number }[] = [];
      const cursor = new Date(now.getFullYear(), now.getMonth(), 1);
      for (let i = 0; i < 13; i++) {
        const date = new Date(cursor.getFullYear(), cursor.getMonth() - i, 1);
        const value = Number(localStorage.getItem(key(date)));
        if (Number.isFinite(value) && value >= 0) {
          rows.unshift({ date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`, value });
        }
      }
      setAssetHistory(rows);
    } catch {
      setAssetHistory([]);
    }
  }, [integratedTotalAssets, isRealData, userId]);

  const assetPeriodLabels: Record<typeof assetPeriod, string> = {
    "1M": "1M", "3M": "3M", "6M": "6M", "YTD": "YTD", "1Y": "1Y",
  };
  const assetPeriodMonths = assetPeriod === "1M" ? 1 : assetPeriod === "3M" ? 3 : assetPeriod === "6M" ? 6 : assetPeriod === "YTD" ? new Date().getMonth() + 1 : 12;
  const nowMonth = new Date();
  const periodStart = assetPeriod === "YTD"
    ? new Date(nowMonth.getFullYear(), 0, 1)
    : new Date(nowMonth.getFullYear(), nowMonth.getMonth() - assetPeriodMonths + 1, 1);
  const visibleAssetHistory = assetHistory.filter((row) => {
    const [year, month] = row.date.split("-").map(Number);
    return new Date(year, month - 1, 1) >= periodStart;
  });
  const chartHistory = visibleAssetHistory;
  const hasChartHistory = chartHistory.length >= 2;
  const hasSingleChartPoint = chartHistory.length === 1;
  const chartMin = chartHistory.length ? Math.min(...chartHistory.map((p) => p.value)) : 0;
  const chartMax = chartHistory.length ? Math.max(...chartHistory.map((p) => p.value)) : 1;
  const chartRange = Math.max(chartMax - chartMin, chartMax * 0.02, 1);
  const chartPoints = chartHistory.map((point, index) => {
    const x = chartHistory.length === 1 ? 160 : 8 + (index / (chartHistory.length - 1)) * 304;
    const y = 54 - ((point.value - chartMin) / chartRange) * 48;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  const chartPeriodChange = hasChartHistory
    ? chartHistory[chartHistory.length - 1].value - chartHistory[0].value
    : null;
  const chartPeriodPercent = hasChartHistory && chartHistory[0].value > 0
    ? (chartPeriodChange! / chartHistory[0].value) * 100
    : null;
  useEffect(() => {
    const el = summaryScrollRef.current;
    if (!el) return;
    const onScroll = () => {
      const width = el.clientWidth || 1;
      const index = Math.round(el.scrollLeft / width);
      setSummaryTab(index === 1 ? "budget" : "asset");
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToSummary = (tab: "asset" | "budget") => {
    setSummaryTab(tab);
    const el = summaryScrollRef.current;
    if (!el) return;
    const index = tab === "budget" ? 1 : 0;
    el.scrollTo({ left: el.clientWidth * index, behavior: "smooth" });
  };

  const cycleAssetPeriod = (direction: number) => {
    const periods = ["1M", "3M", "6M", "YTD", "1Y"] as const;
    const index = periods.indexOf(assetPeriod);
    setAssetPeriod(periods[(index + direction + periods.length) % periods.length]);
  };

  // ---------- Net worth (sama dengan Laporan) ----------
  const nw = useNetWorth(integratedTotalAssets, isRealData && !loading);
  const [nwRange, setNwRange] = useState<NwRange>("1M");
  const nwHistory = nw.history
    .map((item) => ({ ...item, date: /^\d{4}-\d{2}$/.test(item.period) ? item.period + "-01" : item.period }))
    .filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item.date))
    .sort((a, b) => a.date.localeCompare(b.date));
  // Filter periode memakai aturan yang sama dengan Laporan > Net Worth.
  const filterRange = (range: NwRange) => {
    if (range === "All") return nwHistory;
    const start = new Date();
    if (range === "1D") start.setDate(start.getDate() - 1);
    if (range === "1M") start.setDate(start.getDate() - 30);
    if (range === "3M") start.setDate(start.getDate() - 90);
    if (range === "YTD") start.setMonth(0, 1);
    const from = new Date(start.toDateString());
    return nwHistory.filter((item) => new Date(item.date + "T00:00:00") >= from);
  };
  // Hanya tampilkan filter yang punya minimal 2 titik riwayat.
  const availableRanges = NW_RANGES.filter((r) => filterRange(r.id).length >= 2);
  const activeRange = availableRanges.some((r) => r.id === nwRange) ? nwRange : (availableRanges.find((r) => r.id === "1M") || availableRanges[availableRanges.length - 1])?.id;
  const nwChart = activeRange ? filterRange(activeRange).map((p) => ({ ...p, label: new Date(p.date + "T00:00:00").toLocaleDateString(id ? "id-ID" : "en-US", { day: "numeric", month: "short" }) })) : [];
  const nwChange = nwChart.length >= 2 ? nwChart[nwChart.length - 1].netWorth - nwChart[0].netWorth : null;
  const nwChangePct = nwChange !== null && nwChart[0].netWorth > 0 ? (nwChange / nwChart[0].netWorth) * 100 : null;
  const rangeText: Record<NwRange, string> = id
    ? { "1D": "dalam 24 jam", "1M": "dalam 1 bulan", "3M": "dalam 3 bulan", "YTD": "sejak awal tahun", "All": "sejak mulai mencatat" }
    : { "1D": "in 24 hours", "1M": "in 1 month", "3M": "in 3 months", "YTD": "year to date", "All": "since you started" };
  const nwLoading = loading || nw.loading;
  const rpCompact = (v: number) => { const c = formatCompact(v); return c.startsWith("Rp") ? c : "Rp " + c; };
  const hide = (text: string) => (assetsVisible ? text : "Rp ••••••");
  const targetPct = assets.target > 0 ? (integratedTotalAssets / assets.target) * 100 : 0;

  // ---------- Langkah berikutnya: kondisi sama dengan teks nextStep yang sudah ada ----------
  const nextAction = totalExpense > totalIncome && totalIncome > 0
    ? { label: id ? "Cek anggaran" : "Check budget", go: () => navigate("/budgeting") }
    : assets.target > 0 && integratedTotalAssets < assets.target
      ? { label: id ? "Lihat aset" : "View assets", go: () => navigate("/finance") }
      : totalSaving > 0
        ? { label: id ? "Lihat target" : "View goals", go: () => navigate("/goals") }
        : { label: id ? "Catat transaksi" : "Add transaction", go: () => setQuickAddOpen(true) };

  const daysLeft = new Date(currentYear, currentDate.getMonth() + 1, 0).getDate() - currentDate.getDate();
  const expenseUsedPct = expenseBudget > 0 ? Math.min(100, Math.max(0, (totalExpense / expenseBudget) * 100)) : 0;
  const greeting = id ? greetingWord() : (new Date().getHours() < 11 ? "Good morning" : new Date().getHours() < 18 ? "Good afternoon" : "Good evening");
  const greetingText = greeting.charAt(0) + greeting.slice(1).toLowerCase();
  const sortedWallets = [...wallets].sort((a, b) => b.balance - a.balance);
  let goalSettings: { names?: Record<string, string>; allocations?: Record<string, Record<string, number>> } = {};
  try { goalSettings = JSON.parse(localStorage.getItem("wealthplanner_goal_asset_allocations_v1") || "{}"); } catch { goalSettings = {}; }
  const goalRows = plans.slice(0, 3).map((plan) => {
    const target = plan.targetAmount ?? plan.obligationAmount ?? plan.homePrice ?? plan.loanAmount ?? 0;
    const allocated = Object.values(goalSettings.allocations?.[plan.id] || {}).reduce((sum, value) => sum + Number(value || 0), 0);
    const progress = target > 0 ? Math.min(100, Math.max(0, allocated / target * 100)) : 0;
    const targetYear = plan.targetYear || (plan.timeframe ? new Date(plan.createdAt || Date.now()).getFullYear() + Number(plan.timeframe) : 0);
    return { id: plan.id, name: goalSettings.names?.[plan.id] || plan.name, target, allocated, progress, targetYear };
  });

  const heroCard = (
    <section data-tour="home-assets-budget-desktop" className="wpm-hero flex h-full min-w-0 flex-col p-6 lg:p-9">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] text-white/70">{id ? "Kekayaan bersih" : "Net worth"}</p>
        <button type="button" onClick={() => setAssetsVisible((v) => !v)} aria-label={assetsVisible ? "Sembunyikan saldo" : "Tampilkan saldo"} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white">{assetsVisible ? <Eye size={17}/> : <EyeOff size={17}/>}</button>
      </div>
      <button type="button" onClick={() => navigate("/finance")} className="mt-2 block min-w-0 bg-transparent text-left text-white" aria-label={id ? "Buka laporan net worth" : "Open net worth report"}>
        {nwLoading ? <span className="inline-block h-[52px] w-[260px] max-w-full animate-pulse rounded-lg bg-white/10" /> : assetsVisible ? <span className="flex min-w-0 items-baseline gap-1.5 whitespace-nowrap">
          <span className="text-[22px] font-medium text-white/55 lg:text-[28px]">{nw.netWorth < 0 ? "−Rp" : "Rp"}</span>
          <span className="truncate text-[40px] font-bold leading-none tracking-[-0.04em] wpm-num lg:text-[60px]">{formatRupiah(Math.abs(nw.netWorth)).replace(/^Rp\s?/, "")}</span>
        </span> : <span className="text-[40px] font-bold leading-none tracking-[-0.04em] lg:text-[56px]">Rp ••••••</span>}
      </button>
      {!nwLoading && nw.netWorth < 0 && <p className="mt-2 text-[12px] text-rose-200">{id ? "Utang melebihi total aset" : "Liabilities exceed total assets"}</p>}
      {!nwLoading && nwChange !== null && activeRange && <p className="mt-3 text-[14px] text-white/60"><span className={`font-semibold ${nwChange >= 0 ? "text-[#3FCF95]" : "text-rose-300"}`}>{nwChange >= 0 ? "▲ " : "▼ "}{hide(formatRupiah(Math.abs(nwChange)))}{nwChangePct !== null && assetsVisible ? ` (${nwChange >= 0 ? "+" : "−"}${Math.abs(nwChangePct).toFixed(1).replace(".", ",")}%)` : ""}</span> {rangeText[activeRange]}</p>}

      <div className="mt-6 flex-1">
        {availableRanges.length > 0 ? <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12.5px] text-white/60">{id ? "Pergerakan kekayaan bersih" : "Net worth movement"}</p>
            <div className="wpm-hero-seg" role="group" aria-label={id ? "Periode grafik" : "Chart period"}>{availableRanges.map((r) => <button key={r.id} type="button" aria-pressed={activeRange === r.id} onClick={() => setNwRange(r.id)} className={activeRange === r.id ? "is-on" : ""}>{id && r.id === "All" ? "Semua" : r.label}</button>)}</div>
          </div>
          <div className="mt-3 h-[150px] lg:h-[170px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={nwChart} margin={{ top: 6, right: 2, left: 2, bottom: 0 }}>
                <defs><linearGradient id="homeNwFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3FCF95" stopOpacity={0.32}/><stop offset="100%" stopColor="#3FCF95" stopOpacity={0}/></linearGradient></defs>
                <XAxis dataKey="label" tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 10.5 }} axisLine={false} tickLine={false} minTickGap={40}/>
                <YAxis hide domain={["auto", "auto"]}/>
                <Tooltip contentStyle={{ background: "#1F2124", border: "1px solid rgba(255,255,255,0.14)", borderRadius: 12, color: "#fff", fontSize: 11 }} formatter={(value: number) => [assetsVisible ? formatRupiah(value) : "Rp ••••••", id ? "Kekayaan bersih" : "Net worth"]}/>
                <Area type="monotone" dataKey="netWorth" stroke="#3FCF95" strokeWidth={2.2} fill="url(#homeNwFill)" isAnimationActive={false} dot={false} activeDot={{ r: 4, fill: "#3FCF95", strokeWidth: 0 }}/>
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </> : <p className="rounded-2xl border border-dashed border-white/15 px-4 py-5 text-[12.5px] leading-5 text-white/55">{nwLoading ? (id ? "Memuat riwayat…" : "Loading history…") : (id ? "Grafik pergerakan muncul setelah riwayat terkumpul. Riwayat kekayaan bersih tercatat sekali sehari setiap kamu membuka menu Aset & Laporan." : "The movement chart appears once history builds up. Net worth history is recorded once a day when you open Assets & Report.")}</p>}
        {nw.error && <p className="mt-2 text-[11px] text-rose-200">{nw.error}</p>}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-white/10 pt-5 sm:flex sm:flex-wrap sm:gap-x-10">
        <button type="button" onClick={() => navigate("/assets")} className="bg-transparent text-left"><p className="text-[12.5px] text-white/60">{id ? "Total aset" : "Total assets"}</p><p className="mt-1 text-[16px] font-semibold text-white wpm-num">{nwLoading ? "…" : hide(formatRupiah(integratedTotalAssets))}</p></button>
        <button type="button" onClick={() => navigate("/debt")} className="bg-transparent text-left"><p className="text-[12.5px] text-white/60">{id ? "Total utang" : "Total debt"}</p><p className="mt-1 text-[16px] font-semibold text-white wpm-num">{nwLoading ? "…" : hide(formatRupiah(nw.totalLiabilities))}</p></button>
        {assets.target > 0 && <button type="button" onClick={() => navigate("/finance")} className="bg-transparent text-left"><p className="text-[12.5px] text-white/60">{id ? "Target aset" : "Asset goal"} {hide(rpCompact(assets.target))}</p><p className="mt-1 text-[16px] font-semibold text-white wpm-num">{targetPct.toFixed(1).replace(".", id ? "," : ".")}% {id ? "tercapai" : "reached"}</p></button>}
      </div>
    </section>
  );

  const walletCard = (
    <section className="wpm-card flex h-full flex-col p-6">
      <button type="button" onClick={() => navigate("/wallets")} className="flex items-center justify-between bg-transparent text-left"><span className="wpm-title">{id ? "Saldo wallet" : "Wallet balance"}</span><ChevronRight size={18} className="wpm-mut"/></button>
      <p className="mt-3 text-[30px] font-bold leading-none tracking-[-0.03em] wpm-ink wpm-num">{walletsLoading ? "…" : hide(formatRupiah(totalBalance))}</p>
      {sortedWallets.length ? <div className="mt-4 space-y-2">{sortedWallets.slice(0, 3).map((w) => <div key={w.id} className="flex items-center justify-between gap-3 text-[13.5px]"><span className="flex min-w-0 items-center gap-2.5 wpm-ink2"><i className="h-2 w-2 shrink-0 rounded-full" style={{ background: w.resolvedColor || "var(--wpm-acc)" }}/><span className="truncate">{w.name}</span></span><span className="shrink-0 font-medium wpm-ink wpm-num">{hide(formatRupiah(w.balance))}</span></div>)}</div> : !walletsLoading && <p className="mt-3 text-[13px] wpm-mut">{id ? "Belum ada wallet. Tambahkan rekening atau kas pertamamu." : "No wallets yet."}</p>}
      {sortedWallets.length > 3 && <p className="mt-3 border-t pt-3 text-[12.5px] wpm-line wpm-mut">+{sortedWallets.length - 3} {id ? "wallet lainnya" : "more wallets"}</p>}
    </section>
  );

  const budgetCard = (
    <section data-tour="home-budget-desktop" className="wpm-card flex h-full flex-col p-6">
      <button type="button" onClick={() => navigate("/budgeting")} className="flex items-center justify-between gap-2 bg-transparent text-left"><span className="wpm-title">{id ? `Sisa anggaran ${monthLabel}` : `Remaining budget ${monthLabel}`}</span><span className="text-[12.5px] wpm-mut">{daysLeft} {id ? "hari lagi" : "days left"}</span></button>
      <p className="mt-3 text-[30px] font-bold leading-none tracking-[-0.03em] wpm-ink wpm-num">{loading ? "…" : hide(formatRupiah(remainingBudget))}</p>
      {hasBudget && expenseBudget > 0 ? <>
        <div className="wpm-bar wpm-bar-ink mt-4"><i style={{ width: `${expenseUsedPct}%` }}/></div>
        <p className="mt-2.5 text-[12.5px] wpm-mut">{id ? "Terpakai" : "Spent"} {hide(formatRupiah(totalExpense))} {id ? "dari" : "of"} {hide(formatRupiah(expenseBudget))}</p>
      </> : <button type="button" onClick={() => navigate("/budgeting")} className="wpm-link mt-3 self-start">{id ? "Atur anggaran →" : "Set a budget →"}</button>}
      <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
        <div className="wpm-soft rounded-[14px] px-3.5 py-2.5"><p className="text-[12px] wpm-mut">{id ? "Pemasukan" : "Income"}</p><p className="mt-0.5 truncate text-[14px] font-semibold wpm-up wpm-num">{hide(formatRupiah(totalIncome))}</p></div>
        <div className="wpm-soft rounded-[14px] px-3.5 py-2.5"><p className="text-[12px] wpm-mut">{id ? "Pengeluaran" : "Expenses"}</p><p className="mt-0.5 truncate text-[14px] font-semibold wpm-ink wpm-num">{hide(formatRupiah(totalExpense))}</p></div>
      </div>
    </section>
  );

  const nextStepCard = (
    <section className="wpm-card flex h-full flex-col p-6">
      <p className="text-[13px] font-semibold wpm-acct">{id ? "Langkah berikutnya" : "Next step"}</p>
      <p className="mt-3 text-[15px] leading-relaxed wpm-ink">{nextStep}</p>
      <button type="button" onClick={nextAction.go} className="wpm-btn mt-auto w-full !mt-5">{nextAction.label}</button>
    </section>
  );

  const goalsCard = (
    <section className="wpm-card home-goals-card flex h-full flex-col p-6">
      <div className="mb-2 flex items-center justify-between"><h2 className="wpm-title">{id ? "Target" : "Goals"}</h2><button type="button" onClick={() => navigate("/goals")} className="wpm-link">{id ? "Lihat semua" : "View all"}</button></div>
      {goalRows.length ? goalRows.map((g) => <button key={g.id} type="button" onClick={() => navigate("/goals")} className="wpm-row w-full bg-transparent text-left">
        <span className="relative h-12 w-12 shrink-0 rounded-full" style={{ background: `conic-gradient(var(--wpm-acc) ${g.progress}%, var(--wpm-soft) 0)` }}><span className="absolute inset-[5px] rounded-full" style={{ background: "var(--wpm-card)" }}/></span>
        <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold wpm-ink">{g.name}</span><span className="mt-0.5 block truncate text-[12.5px] wpm-mut wpm-num">{hide(rpCompact(g.allocated))} {id ? "dari" : "of"} {hide(rpCompact(g.target))}{g.targetYear ? ` · ${g.targetYear}` : ""}</span></span>
        <span className="shrink-0 text-[18px] font-bold wpm-ink wpm-num">{Math.round(g.progress)}%</span>
      </button>) : <div className="flex flex-1 flex-col items-start justify-center py-4"><p className="text-[13.5px] wpm-mut">{id ? "Belum ada target. Hitung dulu di Kalkulator, lalu simpan jadi target." : "No goals yet. Use a calculator, then save it as a goal."}</p><button type="button" onClick={() => navigate("/calculator")} className="wpm-link mt-2">{id ? "Buka Kalkulator →" : "Open Calculator →"}</button></div>}
    </section>
  );

  const recentCard = (
    <section className="wpm-card flex h-full flex-col p-6">
      <div className="mb-2 flex items-center justify-between"><h2 className="wpm-title">{id ? "Transaksi terbaru" : "Recent transactions"}</h2><button type="button" onClick={() => navigate("/transaction")} className="wpm-link">{id ? "Semua" : "All"}</button></div>
      {recent.length ? recent.slice(0, 4).map((t, i) => <div key={t.sheetRow ?? `${t.date}-${t.description}-${i}`} className="wpm-row">
        <div className="min-w-0"><p className="truncate text-[14px] wpm-ink">{t.description || t.category}</p><p className="mt-0.5 truncate text-[12px] wpm-mut">{[t.wallet, t.category, t.date].filter(Boolean).join(" · ")}</p></div>
        <p className={`shrink-0 text-[14px] font-semibold wpm-num ${t.type === "Income" ? "wpm-up" : "wpm-ink"}`}>{t.type === "Income" ? "+" : "−"}{hide(formatRupiah(t.amount))}</p>
      </div>) : <p className="py-6 text-[13px] wpm-mut">{id ? "Belum ada transaksi. Tekan Catat transaksi untuk mulai." : "No transactions yet."}</p>}
    </section>
  );

  const categoryCard = (
    <section className="wpm-card p-6">
      <h2 className="wpm-title">{id ? "Pengeluaran per kategori" : "Expenses by category"}</h2>
      <p className="mt-1 text-[12.5px] wpm-mut">{id ? "Distribusi pengeluaran yang tercatat bulan ini" : "Recorded expenses this month"}</p>
      {expenseChartData.length ? <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
        <div className="relative h-[150px] w-[150px] shrink-0">
          <ResponsiveContainer width="100%" height="100%"><RechartsPieChart><Pie data={expenseChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={56} outerRadius={70} paddingAngle={2} stroke="none" isAnimationActive={false}>{expenseChartData.map((item, index) => <Cell key={item.name} fill={CATEGORY_COLORS[index]}/>)}</Pie></RechartsPieChart></ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="text-[11px] wpm-mut">Total</span><span className="text-[15px] font-semibold wpm-ink wpm-num">{hide(rpCompact(expenseChartData.reduce((s, x) => s + x.value, 0)))}</span></div>
        </div>
        <div className="w-full min-w-0 flex-1">{expenseChartData.map((item, index) => <div key={item.name} className="wpm-row !py-2"><span className="flex min-w-0 items-center gap-2.5 text-[13px] wpm-ink2"><i className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: CATEGORY_COLORS[index] }}/><span className="truncate">{item.name}</span></span><span className="flex shrink-0 gap-3 text-[13px] wpm-num"><span className="wpm-mut">{Math.round(item.percentage)}%</span><span className="font-medium wpm-ink">{hide(formatRupiah(item.value))}</span></span></div>)}</div>
      </div> : <p className="py-8 text-[13px] wpm-mut">{id ? "Belum ada data pengeluaran untuk ditampilkan." : "No expense data yet."}</p>}
    </section>
  );

  const cashFlowCard = (
    <section className="wpm-card p-6">
      <h2 className="wpm-title">{id ? "Arus kas" : "Cash flow"}</h2>
      <p className="mt-1 text-[12.5px] wpm-mut">{id ? "Pemasukan, pengeluaran, dan tabungan bulan ini" : "Income, expenses, and savings this month"}</p>
      <div className="mt-4 space-y-3.5">{[
        { label: id ? "Pemasukan" : "Income", value: totalIncome, color: "var(--wpm-acc)" },
        { label: id ? "Pengeluaran" : "Expenses", value: totalExpense, color: "#9AA3B2" },
        { label: id ? "Tabungan" : "Savings", value: totalSaving, color: "#378ADD" },
      ].map((item) => <div key={item.label}><div className="flex items-center justify-between gap-3 text-[13px]"><span className="wpm-mut">{item.label}</span><span className="font-medium wpm-ink wpm-num">{hide(formatRupiah(item.value))}</span></div><div className="wpm-bar mt-1.5"><i style={{ width: `${Math.min(100, Math.max(0, (item.value / cashFlowBase) * 100))}%`, background: item.color }}/></div></div>)}</div>
      <p className="wpm-chip mt-4">{id ? `Menabung ${totalIncome > 0 ? Math.round((totalSaving / totalIncome) * 100) : 0}% dari pemasukan` : `Saving ${totalIncome > 0 ? Math.round((totalSaving / totalIncome) * 100) : 0}% of income`}</p>
    </section>
  );

  // Tampilan desktop. Semua nilai sama dengan yang dipakai kartu mobile di atas.
  const desktopView = isDesktop ? (
    <HomeDesktop
      id={id} loading={loading} today={today} greeting={`${greetingText}${displayName ? `, ${displayName}` : ""}`} monthLabel={monthLabel} daysLeft={daysLeft}
      visible={assetsVisible} onToggleVisible={() => setAssetsVisible((v) => !v)} navigate={navigate} onAdd={() => setQuickAddOpen(true)}
      money={(v) => hide(formatRupiah(v))} compact={(v) => hide(rpCompact(v))}
      nwLoading={nwLoading} netWorth={nw.netWorth} nwError={nw.error} change={nwChange} changePct={nwChangePct} rangeText={activeRange ? rangeText[activeRange] : ""}
      ranges={availableRanges} activeRange={activeRange} onRange={(range) => setNwRange(range as NwRange)} nwChart={nwChart}
      totalAssets={integratedTotalAssets} totalLiabilities={nw.totalLiabilities} assetTarget={assets.target} targetPct={targetPct}
      wallets={sortedWallets} walletsLoading={walletsLoading} walletTotal={totalBalance}
      remainingBudget={remainingBudget} hasExpenseBudget={hasBudget && expenseBudget > 0} expenseBudget={expenseBudget} expenseUsedPct={expenseUsedPct}
      totalIncome={totalIncome} totalExpense={totalExpense} totalSaving={totalSaving}
      nextStep={nextStep} nextAction={nextAction} goals={goalRows} recent={recent} categories={expenseChartData}
      calendar={<HomeMonthlyCalendar transactions={allTxs} userId={userId} />}
    />
  ) : null;

  return (
    <div className="home-page wpm-page mx-auto flex w-full max-w-[1120px] flex-col gap-4 pb-4 lg:max-w-none" data-tour-loading={loading ? "true" : "false"}>
      {desktopView || <>
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 lg:hidden">
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("wealthplanner:open-menu"))} aria-label={id ? "Buka menu" : "Open menu"} className="wpm-icon-btn"><Menu size={17}/></button>
          <div className="flex items-center gap-2">
            {isRealData && !error && <span data-tour="connection-status" title="Data tersambung — token aktif" aria-label="Data tersambung — token aktif" className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#6EE7A8]/25 text-[12px] font-bold wpm-acct">✓</span>}
            <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("wealthplanner:start-tour", { detail: { type: "main", route: "/" } }))} aria-label="Mulai panduan interaktif" className="wpm-icon-btn"><HelpCircle size={16}/></button>
            <ThemeToggle variant="compact" />
            <button type="button" data-tour="mobile-bottom-profile" onClick={() => navigate("/settings")} aria-label={id ? "Profil & Pengaturan" : "Profile & Settings"} className="wpm-icon-btn"><UserRound size={16}/></button>
          </div>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="wpm-eyebrow">{today}</p>
            <h1 className="wpm-h1 mt-1">{greetingText}{displayName ? `, ${displayName}` : ""}</h1>
          </div>
          <div className="hidden shrink-0 lg:block"><button type="button" data-tour="home-add-transaction" onClick={() => setQuickAddOpen(true)} className="wpm-btn"><Plus size={17}/>{id ? "Catat transaksi" : "Add transaction"}</button></div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
        <div data-tour="home-assets-budget-mobile" className="order-1 min-w-0 lg:col-span-2">{heroCard}</div>
        <div className="order-3 min-w-0 lg:order-2"><HomeMonthlyCalendar transactions={allTxs} userId={userId} /></div>
        <div className="order-2 min-w-0 lg:order-3">{walletCard}</div>
        <div className="order-4 min-w-0">{budgetCard}</div>
        <div className="order-5 min-w-0">{nextStepCard}</div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        <div className="order-2 min-w-0 lg:order-1">{goalsCard}</div>
        <div className="order-1 min-w-0 lg:order-2">{recentCard}</div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        {categoryCard}
        {cashFlowCard}
      </div>
      </>}

      {quickAddOpen && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 p-4 sm:items-center" onClick={() => setQuickAddOpen(false)}>
        <div className="w-full max-w-sm rounded-3xl bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
          <div className="mb-4 flex items-center justify-between"><h3 className="text-[16px] font-semibold text-forest-900">Tambah Data</h3><button onClick={() => setQuickAddOpen(false)} aria-label="Tutup" className="rounded-lg p-1 text-charcoal/50"><X size={18}/></button></div>
          <button onClick={() => { setModalMode("manual"); setModalOpen(true); setQuickAddOpen(false); }} className="mb-2 flex w-full items-center gap-3 rounded-2xl border border-forest-100 p-3 text-left hover:bg-forest-50/50"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-50 text-forest-700"><Plus size={19}/></span><span><span className="block text-[13px] font-semibold text-forest-900">{id ? "Catat Transaksi" : "Record Transaction"}</span><span className="block text-[11px] text-charcoal/50">{id ? "Isi pemasukan, pengeluaran, atau tabungan" : "Enter income, expenses, or savings"}</span></span></button>
          <button onClick={() => { setModalMode("ai"); setModalOpen(true); setQuickAddOpen(false); }} className="flex w-full items-center gap-3 rounded-2xl border border-forest-100 p-3 text-left hover:bg-forest-50/50"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-50 text-forest-700"><Sparkles size={19}/></span><span><span className="block text-[13px] font-semibold text-forest-900">{id ? "Catat dengan AI" : "Track with AI"}</span><span className="block text-[11px] text-charcoal/50">Tulis transaksi atau unggah foto struk</span></span></button>
        </div>
      </div>}

      <AddTransactionModal open={modalOpen} onClose={() => setModalOpen(false)} onAdd={(t) => { if (!isRealData) setExtraTxs((prev) => [...prev, t]); }} initialMode={modalMode}/>
    </div>
  );
}