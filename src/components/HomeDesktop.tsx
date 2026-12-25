import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowDownLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, Banknote, Eye, EyeOff,
  Landmark, LineChart, Plus, Wallet as WalletIcon,
} from "lucide-react";
import type { Transaction } from "../data/types";
import type { Wallet } from "../lib/useWallets";
import { formatRupiah } from "../lib/format";

/* ============================================================
   Beranda versi desktop (>= 1024px): HANYA tampilan.
   Semua angka dihitung di pages/Home.tsx lalu dikirim lewat props,
   jadi tidak ada rumus keuangan di file ini.
   ============================================================ */

const DESKTOP_QUERY = "(min-width: 1024px)";

export function useIsDesktop() {
  const [desktop, setDesktop] = useState(() => window.matchMedia(DESKTOP_QUERY).matches);
  useEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY);
    const update = () => setDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return desktop;
}

export type NetWorthChartPoint = { date: string; label: string; netWorth: number };

/** Rupiah dua warna: tiga digit terakhir memakai abu. Angkanya tetap utuh. */
function Money({ value, visible, loading, className = "" }: { value: number; visible: boolean; loading?: boolean; className?: string }) {
  if (loading) return <p className={`hd-money ${className}`}><span className="hd-skel" aria-label="Memuat data" /></p>;
  if (!visible) return <p className={`hd-money ${className}`}><small>Rp </small><span className="hd-hidden">••••••</span></p>;
  const text = formatRupiah(Math.abs(value)).replace(/^Rp\s?/, "");
  const parts = text.match(/^(.*)([.,]\d{3})$/);
  return (
    <p className={`hd-money ${className}`}>
      <small>{value < 0 ? "−Rp " : "Rp "}</small>
      {parts ? <>{parts[1]}<s>{parts[2]}</s></> : text}
    </p>
  );
}

/** Pengukur berbentuk garis-garis tipis. */
function Ticks({ percent, count, tall = false, over = false }: { percent: number; count: number; tall?: boolean; over?: boolean }) {
  const safe = Math.min(100, Math.max(0, percent));
  const filled = safe > 0 ? Math.max(1, Math.round((safe / 100) * count)) : 0;
  return <span className={`hd-ticks ${tall ? "is-tall" : ""} ${over ? "is-over" : ""}`} aria-hidden>{Array.from({ length: count }, (_, i) => <i key={i} className={i < filled ? "is-on" : ""} />)}</span>;
}

const CHART = { width: 820, height: 226, top: 66 };
const MAX_BARS = 160;

/** Satu batang per titik riwayat kekayaan bersih. Titik yang sangat rapat ditampilkan berselang. */
function NetWorthBars({ data, range, money, id }: { data: NetWorthChartPoint[]; range: string; money: (value: number) => string; id: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  useEffect(() => setHover(null), [range, data.length]);

  const step = Math.ceil(data.length / MAX_BARS);
  const points = step > 1 ? data.filter((_, i) => i === 0 || (data.length - 1 - i) % step === 0) : data;
  const values = points.map((p) => p.netWorth);
  const high = Math.max(...values);
  const low = Math.min(...values);
  // Skala mengikuti rentang data (sama seperti grafik sebelumnya), bukan mulai dari nol.
  const span = high - low || Math.abs(high) || 1;
  const base = low - span * 0.32;
  const slot = CHART.width / points.length;
  const bar = Math.min(8, Math.max(1.8, slot * 0.42));
  const x = (i: number) => slot * (i + 0.5);
  const y = (value: number) => CHART.top + (CHART.height - CHART.top) * (1 - (value - base) / (high - base || 1));

  const weekly = range === "1D" || range === "1M";
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - 6);
  const now = new Date();
  const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const isRecent = (p: NetWorthChartPoint) => (weekly ? new Date(p.date + "T00:00:00") >= weekStart : p.date.startsWith(monthPrefix));
  const anyRecent = points.some(isRecent);

  const active = Math.min(hover ?? points.length - 1, points.length - 1);
  const point = points[active];
  const pick = (clientX: number) => {
    const box = plot.current?.getBoundingClientRect();
    if (!box) return;
    setHover(Math.max(0, Math.min(points.length - 1, Math.floor(((clientX - box.left) / box.width) * points.length))));
  };
  const labels = [...new Set([0, 0.25, 0.5, 0.75, 1].map((t) => Math.round((points.length - 1) * t)))];
  const fullDate = new Date(point.date + "T00:00:00").toLocaleDateString(id ? "id-ID" : "en-US", { day: "numeric", month: "short", year: "numeric" });

  return (
    <>
      <div className="hd-key">{anyRecent && <><i />{weekly ? (id ? "7 hari terakhir" : "Last 7 days") : (id ? "Bulan ini" : "This month")}</>}</div>
      <div
        ref={plot}
        className="hd-plot"
        tabIndex={0}
        role="group"
        aria-label={`${id ? "Grafik pergerakan kekayaan bersih" : "Net worth movement chart"}. ${fullDate}: ${money(point.netWorth)}`}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerLeave={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          setHover(Math.max(0, Math.min(points.length - 1, active + (e.key === "ArrowLeft" ? -1 : 1))));
        }}
      >
        <svg viewBox={`0 0 ${CHART.width} ${CHART.height}`} width="100%" aria-hidden>
          {points.map((p, i) => {
            const width = i === active ? Math.max(bar, 4) : bar;
            return <rect key={p.date + i} x={x(i) - width / 2} y={y(p.netWorth)} width={width} height={CHART.height - y(p.netWorth)} rx={width / 2} className={i === active ? "is-active" : isRecent(p) ? "is-recent" : ""} />;
          })}
          <circle cx={x(active)} cy={y(point.netWorth)} r={5} />
        </svg>
        <div className="hd-tip" style={{ left: `${Math.min(90, Math.max(10, (x(active) / CHART.width) * 100))}%`, top: `calc(${(y(point.netWorth) / CHART.height) * 100}% - 14px)` }}><b>{money(point.netWorth)}</b>{fullDate}</div>
      </div>
      <div className="hd-axis" aria-hidden>{labels.map((i) => <span key={i}>{points[i].label}</span>)}</div>
    </>
  );
}

const SLICE_COLORS = ["var(--hd-neon)", "var(--hd-ink)", "var(--hd-bar3)", "var(--hd-bar2)", "var(--hd-bar)"];

function HalfDonut({ data, compact, full }: { data: { name: string; value: number; percentage: number }[]; compact: (value: number) => string; full: (value: number) => string }) {
  const [active, setActive] = useState<number | null>(null);
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const at = (t: number, r: number) => `${(135 - r * Math.cos(Math.PI * t)).toFixed(2)},${(132 - r * Math.sin(Math.PI * t)).toFixed(2)}`;
  let cursor = 0;
  const arcs = data.map((item) => {
    const start = cursor;
    cursor += item.value / total;
    // Potongan sangat kecil digambar tanpa ujung bulat supaya tidak menutupi tetangganya.
    const small = cursor - start < 0.07;
    const gap = small ? 0.004 : 0.028;
    return { d: `M${at(start + gap, 112)}A112 112 0 0 1 ${at(Math.max(start + gap + 0.004, cursor - gap), 112)}`, small };
  });
  const shown = active === null ? null : data[active];
  return (
    <div className="hd-half">
      <div className="hd-arc">
        <svg viewBox="0 0 270 142" width="100%" aria-hidden>
          {arcs.map((arc, i) => <path key={data[i].name} d={arc.d} fill="none" stroke={SLICE_COLORS[i]} strokeWidth={active === i ? 23 : 17} strokeLinecap={arc.small ? "butt" : "round"} opacity={active === null || active === i ? 1 : 0.35} onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)} />)}
          {Array.from({ length: 45 }, (_, i) => <path key={i} d={`M${at(i / 44, 88)}L${at(i / 44, 80)}`} stroke="var(--hd-bar)" strokeWidth={1.6} strokeLinecap="round" />)}
        </svg>
        <div className="hd-arc-mid"><span>{shown ? shown.name : "Total"}</span><b>{compact(shown ? shown.value : total)}</b></div>
      </div>
      <ul className="hd-legend">
        {data.map((item, i) => <li key={item.name} className={active === i ? "is-on" : ""} onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}><i style={{ background: SLICE_COLORS[i] }} /><span>{item.name}</span><em>{Math.round(item.percentage)}%</em><b>{full(item.value)}</b></li>)}
      </ul>
    </div>
  );
}

/** Angka sumbu yang bulat: 1, 2, 3, 5, atau 6 kali pangkat sepuluh. */
function niceStep(max: number) {
  const raw = max / 3;
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  return ([1, 2, 3, 5, 6, 10].find((n) => n * power >= raw) || 10) * power;
}

function CashFlowColumns({ items, full, compact }: { items: { label: string; value: number }[]; full: (value: number) => string; compact: (value: number) => string }) {
  const [active, setActive] = useState<number | null>(null);
  const width = 600, bottom = 206, top = 30;
  const max = Math.max(...items.map((item) => item.value), 0);
  const step = max > 0 ? niceStep(max) : 0;
  const ceiling = step ? Math.ceil(max / step) * step : 1;
  const lines = step ? Array.from({ length: Math.round(ceiling / step) + 1 }, (_, i) => i * step) : [0];
  const y = (value: number) => bottom - ((bottom - top) * Math.max(0, value)) / ceiling;
  const colors = ["var(--hd-neon)", "var(--hd-ink)", "var(--hd-bar2)"];
  return (
    <svg className="hd-columns" viewBox={`0 0 ${width} 238`} width="100%" role="img" aria-label={items.map((item) => `${item.label} ${full(item.value)}`).join(", ")}>
      <defs>{colors.map((color, i) => <pattern key={i} id={`hdHatch${i}`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill={color} /><rect width="3" height="9" fill={i === 1 ? "var(--hd-card)" : "var(--hd-ink)"} opacity=".13" /></pattern>)}</defs>
      {lines.map((value) => <g key={value}><path d={`M72 ${y(value)}H${width}`} stroke="var(--hd-line)" /><text x="0" y={y(value) + 4}>{value ? compact(value) : 0}</text></g>)}
      {items.map((item, i) => {
        const x = 98 + i * 170, height = bottom - y(item.value);
        return (
          <g key={item.label} opacity={active === null || active === i ? 1 : 0.4} onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}>
            <rect x={x - 26} y="0" width="170" height="238" fill="transparent" />
            <rect x={x} y={y(item.value)} width="118" height={height} rx={Math.min(14, height / 2)} fill={`url(#hdHatch${i})`} />
            <text className="hd-col-value" x={x + 59} y={y(item.value) - 9} textAnchor="middle">{full(item.value)}</text>
            <text x={x + 59} y={bottom + 24} textAnchor="middle">{item.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

const walletIcons = { bank: Landmark, cash: Banknote, investment: LineChart, other: WalletIcon };

function Go({ onClick, label }: { onClick: () => void; label: string }) {
  return <button type="button" onClick={onClick} aria-label={label} className="hd-go"><ArrowUpRight size={18} strokeWidth={1.7} /></button>;
}

export interface HomeDesktopProps {
  id: boolean;
  loading: boolean;
  today: string;
  greeting: string;
  monthLabel: string;
  daysLeft: number;
  visible: boolean;
  onToggleVisible: () => void;
  navigate: (to: string) => void;
  onAdd: () => void;
  /** Format rupiah yang ikut menyembunyikan saldo. */
  money: (value: number) => string;
  compact: (value: number) => string;
  nwLoading: boolean;
  netWorth: number;
  nwError: string;
  change: number | null;
  changePct: number | null;
  rangeText: string;
  ranges: { id: string; label: string }[];
  activeRange?: string;
  onRange: (range: string) => void;
  nwChart: NetWorthChartPoint[];
  totalAssets: number;
  totalLiabilities: number;
  assetTarget: number;
  targetPct: number;
  wallets: Wallet[];
  walletsLoading: boolean;
  walletTotal: number;
  remainingBudget: number;
  hasExpenseBudget: boolean;
  expenseBudget: number;
  expenseUsedPct: number;
  totalIncome: number;
  totalExpense: number;
  totalSaving: number;
  nextStep: string;
  nextAction: { label: string; go: () => void };
  goals: { id: string; name: string; target: number; allocated: number; progress: number; targetYear: number }[];
  recent: Transaction[];
  categories: { name: string; value: number; percentage: number }[];
  /** Kalender yang sama dengan versi mobile, lengkap dengan pengingat. */
  calendar: ReactNode;
}

export function HomeDesktop(p: HomeDesktopProps) {
  const { id, visible, money, compact, navigate } = p;
  const savingRate = p.totalIncome > 0 ? Math.round((p.totalSaving / p.totalIncome) * 100) : 0;
  const pctText = p.changePct !== null ? `${p.changePct >= 0 ? "+" : "−"}${Math.abs(p.changePct).toFixed(1).replace(".", id ? "," : ".")}%` : "";

  const hero = (
    <section data-tour="home-assets-budget-desktop" className="hd-card hd-hero">
      <div className="hd-head">
        <h2>{id ? "Kekayaan bersih" : "Net worth"}</h2>
        <button type="button" onClick={p.onToggleVisible} aria-label={visible ? (id ? "Sembunyikan saldo" : "Hide balance") : (id ? "Tampilkan saldo" : "Show balance")} className="hd-go">{visible ? <Eye size={18} strokeWidth={1.7} /> : <EyeOff size={18} strokeWidth={1.7} />}</button>
      </div>
      <button type="button" onClick={() => navigate("/finance")} aria-label={id ? "Buka laporan net worth" : "Open net worth report"} className="hd-hero-value"><Money value={p.netWorth} visible={visible} loading={p.nwLoading} /></button>
      {!p.nwLoading && p.netWorth < 0 && <p className="hd-warn">{id ? "Utang melebihi total aset" : "Liabilities exceed total assets"}</p>}
      {!p.nwLoading && p.change !== null && <p className="hd-change">{pctText && visible && <span className={`hd-tag ${p.change < 0 ? "is-down" : ""}`}>{pctText}</span>}<span><b className={p.change < 0 ? "is-down" : ""}>{p.change < 0 ? "▼ " : "▲ "}{money(Math.abs(p.change))}</b> {p.rangeText}</span></p>}
      {p.nwChart.length >= 2 && p.activeRange ? <div className="hd-chart">
        <div className="hd-seg" role="group" aria-label={id ? "Periode grafik" : "Chart period"}>{p.ranges.map((r) => <button key={r.id} type="button" aria-pressed={p.activeRange === r.id} onClick={() => p.onRange(r.id)} className={p.activeRange === r.id ? "is-on" : ""}>{id && r.id === "All" ? "Semua" : r.label}</button>)}</div>
        <NetWorthBars data={p.nwChart} range={p.activeRange} money={money} id={id} />
      </div> : <p className="hd-empty">{p.nwLoading ? (id ? "Memuat riwayat…" : "Loading history…") : (id ? "Grafik pergerakan muncul setelah riwayat terkumpul. Riwayat kekayaan bersih tercatat sekali sehari setiap kamu membuka menu Aset & Laporan." : "The movement chart appears once history builds up. Net worth history is recorded once a day when you open Assets & Report.")}</p>}
      {p.nwError && <p className="hd-warn">{p.nwError}</p>}
      <div className="hd-sum">
        <button type="button" onClick={() => navigate("/assets")}><span>{id ? "Total aset" : "Total assets"}</span><b>{p.nwLoading ? "…" : money(p.totalAssets)}</b></button>
        <button type="button" onClick={() => navigate("/debt")}><span>{id ? "Total utang" : "Total debt"}</span><b>{p.nwLoading ? "…" : money(p.totalLiabilities)}</b></button>
        {p.assetTarget > 0 && <button type="button" onClick={() => navigate("/finance")}><span>{id ? "Target aset" : "Asset goal"} {compact(p.assetTarget)}</span><b>{p.targetPct.toFixed(1).replace(".", id ? "," : ".")}% {id ? "tercapai" : "reached"}</b></button>}
      </div>
    </section>
  );

  const wallet = (
    <section className="hd-card">
      <div className="hd-head"><h2>{id ? "Saldo wallet" : "Wallet balance"}</h2><Go onClick={() => navigate("/wallets")} label={id ? "Buka Wallet" : "Open Wallet"} /></div>
      <Money value={p.walletTotal} visible={visible} loading={p.walletsLoading} />
      {p.wallets.length ? <div className="hd-rows">
        {p.wallets.slice(0, 3).map((w) => { const Icon = walletIcons[w.type] || WalletIcon; return <div key={w.id} className="hd-row"><span className="hd-ic" style={w.resolvedColor ? { background: `color-mix(in srgb, ${w.resolvedColor} 26%, var(--hd-card))` } : undefined}><Icon size={18} strokeWidth={1.7} /></span><div className="hd-row-text"><b>{w.name}</b></div><b className="hd-amount">{money(w.balance)}</b></div>; })}
        {p.wallets.length > 3 && <p className="hd-note">+{p.wallets.length - 3} {id ? "wallet lainnya" : "more wallets"}</p>}
      </div> : !p.walletsLoading && <p className="hd-note">{id ? "Belum ada wallet. Tambahkan rekening atau kas pertamamu." : "No wallets yet."}</p>}
    </section>
  );

  const budget = (
    <section data-tour="home-budget-desktop" className="hd-card">
      <div className="hd-head"><h2>{id ? `Sisa anggaran ${p.monthLabel}` : `Remaining budget ${p.monthLabel}`}</h2><Go onClick={() => navigate("/budgeting")} label={id ? "Buka Anggaran" : "Open Budget"} /></div>
      <Money value={p.remainingBudget} visible={visible} loading={p.loading} />
      {p.hasExpenseBudget ? <><Ticks percent={p.expenseUsedPct} count={46} tall over={p.totalExpense > p.expenseBudget} /><p className="hd-note">{id ? "Terpakai" : "Spent"} {money(p.totalExpense)} {id ? "dari" : "of"} {money(p.expenseBudget)}, {p.daysLeft} {id ? "hari lagi" : "days left"}</p></>
        : <><p className="hd-note">{p.daysLeft} {id ? "hari lagi" : "days left"}</p><button type="button" onClick={() => navigate("/budgeting")} className="hd-link">{id ? "Atur anggaran →" : "Set a budget →"}</button></>}
      <div className="hd-duo hd-push"><div>{id ? "Pemasukan" : "Income"}<b>{money(p.totalIncome)}</b></div><div>{id ? "Pengeluaran" : "Expenses"}<b>{money(p.totalExpense)}</b></div></div>
    </section>
  );

  const next = (
    <section className="hd-card hd-next">
      <h2>{id ? "Langkah berikutnya" : "Next step"}</h2>
      <p>{p.nextStep}</p>
      {p.assetTarget > 0 && <svg viewBox="0 0 340 74" width="100%" aria-hidden className="hd-push">{Array.from({ length: 52 }, (_, i) => { const h = 10 + 58 * Math.pow(i / 51, 1.7); return <rect key={i} x={i * 6.55} y={74 - h} width="2.6" height={h} rx="1.3" className={((i + 0.5) / 52) * 100 <= p.targetPct ? "is-on" : ""} />; })}</svg>}
      <button type="button" onClick={p.nextAction.go} className={`hd-btn is-neon ${p.assetTarget > 0 ? "" : "hd-push"}`}>{p.nextAction.label}<ArrowRight size={18} strokeWidth={1.8} /></button>
    </section>
  );

  const goals = (
    <section className="hd-card home-goals-card">
      <div className="hd-head"><h2>{id ? "Target" : "Goals"}</h2><Go onClick={() => navigate("/goals")} label={id ? "Lihat semua target" : "View all goals"} /></div>
      {p.goals.length ? p.goals.map((g) => <button key={g.id} type="button" onClick={() => navigate("/goals")} className="hd-goal">
        <span className="hd-goal-top"><span><b>{g.name}</b><span>{compact(g.allocated)} {id ? "dari" : "of"} {compact(g.target)}{g.targetYear ? ` · ${g.targetYear}` : ""}</span></span><strong>{Math.round(g.progress)}%</strong></span>
        <Ticks percent={g.progress} count={70} />
      </button>) : <div className="hd-blank"><p>{id ? "Belum ada target. Hitung dulu di Kalkulator, lalu simpan jadi target." : "No goals yet. Use a calculator, then save it as a goal."}</p><button type="button" onClick={() => navigate("/calculator")} className="hd-link">{id ? "Buka Kalkulator →" : "Open Calculator →"}</button></div>}
    </section>
  );

  const recent = (
    <section className="hd-card">
      <div className="hd-head"><h2>{id ? "Transaksi terbaru" : "Recent transactions"}</h2><Go onClick={() => navigate("/transaction")} label={id ? "Semua transaksi" : "All transactions"} /></div>
      {p.recent.length ? <div className="hd-rows hd-rows-fill">{p.recent.slice(0, 4).map((t, i) => {
        const income = t.type === "Income";
        const Icon = income ? ArrowDownLeft : t.type === "Expense" ? ArrowUpRight : ArrowLeftRight;
        return <div key={t.sheetRow ?? `${t.date}-${t.description}-${i}`} className="hd-row"><span className={`hd-ic ${income ? "is-neon" : ""}`}><Icon size={18} strokeWidth={1.7} /></span><div className="hd-row-text"><b>{t.description || t.category}</b><span>{[t.wallet, t.category, t.date].filter(Boolean).join(" · ")}</span></div><b className={`hd-amount ${income ? "is-up" : ""}`}>{income ? "+" : "−"}{money(t.amount)}</b></div>;
      })}</div> : <div className="hd-blank"><p>{id ? "Belum ada transaksi. Tekan Catat transaksi untuk mulai." : "No transactions yet."}</p></div>}
    </section>
  );

  const category = (
    <section className="hd-card">
      <div className="hd-head"><div><h2>{id ? "Pengeluaran per kategori" : "Expenses by category"}</h2><p>{id ? "Distribusi pengeluaran yang tercatat bulan ini" : "Recorded expenses this month"}</p></div></div>
      {p.categories.length ? <HalfDonut data={p.categories} compact={compact} full={money} /> : <div className="hd-blank"><p>{id ? "Belum ada data pengeluaran untuk ditampilkan." : "No expense data yet."}</p></div>}
    </section>
  );

  const cashFlow = (
    <section className="hd-card">
      <div className="hd-head"><div><h2>{id ? "Arus kas" : "Cash flow"}</h2><p>{id ? "Pemasukan, pengeluaran, dan tabungan bulan ini" : "Income, expenses, and savings this month"}</p></div><span className="hd-tag">{id ? `Menabung ${savingRate}% dari pemasukan` : `Saving ${savingRate}% of income`}</span></div>
      <CashFlowColumns full={money} compact={compact} items={[
        { label: id ? "Pemasukan" : "Income", value: p.totalIncome },
        { label: id ? "Pengeluaran" : "Expenses", value: p.totalExpense },
        { label: id ? "Tabungan" : "Savings", value: p.totalSaving },
      ]} />
    </section>
  );

  return (
    <>
      <header className="hd-title">
        <div><p>{p.today}</p><h1>{p.greeting}</h1></div>
        <button type="button" data-tour="home-add-transaction" onClick={p.onAdd} className="hd-btn"><Plus size={18} />{id ? "Catat transaksi" : "Add transaction"}</button>
      </header>
      <div className="hd-grid is-3"><div className="is-wide">{hero}</div><div>{p.calendar}</div><div>{wallet}</div><div>{budget}</div><div>{next}</div></div>
      <div className="hd-grid is-2"><div>{goals}</div><div>{recent}</div></div>
      <div className="hd-grid is-2"><div>{category}</div><div>{cashFlow}</div></div>
    </>
  );
}
