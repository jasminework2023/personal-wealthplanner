import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowDownLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, Banknote, Car, Clapperboard, Eye, EyeOff,
  GraduationCap, HeartPulse, House, Landmark, LineChart, Plus, ReceiptText, ShoppingBasket, Utensils,
  Wallet as WalletIcon, type LucideIcon,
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

const CHART = { width: 820, height: 236, top: 74 };
const MAX_POINTS = 160;
const TARGET_BARS = 124;

/**
 * Grafik kekayaan bersih berupa garis-garis tipis dan rapat.
 * Jika titik riwayat sedikit, garis di antara dua tanggal mengikuti garis lurus
 * di antara keduanya (sama seperti grafik garis). Angka yang tampil selalu angka
 * asli dari riwayat.
 */
function NetWorthBars({ data, range, money, id }: { data: NetWorthChartPoint[]; range: string; money: (value: number) => string; id: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  useEffect(() => setHover(null), [range, data.length]);

  const step = Math.ceil(data.length / MAX_POINTS);
  const points = step > 1 ? data.filter((_, i) => i === 0 || (data.length - 1 - i) % step === 0) : data;
  const last = points.length - 1;
  const values = points.map((p) => p.netWorth);
  const high = Math.max(...values);
  const low = Math.min(...values);
  // Skala mengikuti rentang data (sama seperti grafik sebelumnya), bukan mulai dari nol.
  const span = high - low || Math.abs(high) || 1;
  const base = low - span * 0.45;
  const x = (i: number) => 3 + ((CHART.width - 6) * i) / last;
  const y = (value: number) => CHART.top + (CHART.height - CHART.top) * (1 - (value - base) / (high - base || 1));

  // Tiga zona warna: terbaru (hijau), periode sebelumnya (abu tua), sisanya (abu muda).
  const weekly = range === "1D" || range === "1M";
  const boundary = (periodsBack: number) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    if (weekly) d.setDate(d.getDate() - 7 * periodsBack + 1);
    else d.setMonth(d.getMonth() - periodsBack + 1, 1);
    return d;
  };
  const recentStart = boundary(1), previousStart = boundary(2);
  const zone = (p: NetWorthChartPoint) => {
    const d = new Date(p.date + "T00:00:00");
    return d >= recentStart ? "is-recent" : d >= previousStart ? "is-previous" : "is-older";
  };
  const zones: string[] = points.map(zone);

  const perGap = Math.max(1, Math.round(TARGET_BARS / last));
  const bars = Array.from({ length: last * perGap + 1 }, (_, k) => {
    const i = Math.floor(k / perGap), t = (k % perGap) / perGap;
    const value = t ? values[i] + (values[i + 1] - values[i]) * t : values[i];
    return { x: x(i + t), y: y(value), zone: zones[t ? i + 1 : i] };
  });

  const active = Math.min(hover ?? last, last);
  const point = points[active];
  const pick = (clientX: number) => {
    const box = plot.current?.getBoundingClientRect();
    if (!box) return;
    setHover(Math.max(0, Math.min(last, Math.round(((clientX - box.left) / box.width) * last))));
  };
  const labels = [...new Set([0, 1, 2, 3, 4, 5, 6].map((n) => Math.round((last * n) / 6)))];
  const fullDate = new Date(point.date + "T00:00:00").toLocaleDateString(id ? "id-ID" : "en-US", { day: "numeric", month: "short", year: "numeric" });
  const keys = [
    { zone: "is-recent", text: weekly ? (id ? "7 hari terakhir" : "Last 7 days") : (id ? "Bulan ini" : "This month") },
    { zone: "is-previous", text: weekly ? (id ? "7 hari sebelumnya" : "Previous 7 days") : (id ? "Bulan lalu" : "Last month") },
    { zone: "is-older", text: id ? "Lebih lama" : "Older" },
  ].filter((k) => zones.includes(k.zone));

  return (
    <>
      <div className="hd-key">{keys.map((k) => <span key={k.zone}><i className={k.zone} />{k.text}</span>)}</div>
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
          setHover(Math.max(0, Math.min(last, active + (e.key === "ArrowLeft" ? -1 : 1))));
        }}
      >
        <svg viewBox={`0 0 ${CHART.width} ${CHART.height}`} width="100%" aria-hidden>
          {bars.map((b, k) => <rect key={k} x={b.x - 1.4} y={b.y} width={2.8} height={CHART.height - b.y} rx={1.4} className={b.zone} />)}
          <rect className="is-active" x={x(active) - 1.4} y={y(point.netWorth) - 14} width={2.8} height={CHART.height - y(point.netWorth) + 14} rx={1.4} />
        </svg>
        <div className="hd-tip" style={{ left: `${Math.min(91, Math.max(9, (x(active) / CHART.width) * 100))}%`, top: `calc(${((y(point.netWorth) - 14) / CHART.height) * 100}% + 2px)` }}><b>{money(point.netWorth)}</b>{fullDate}</div>
      </div>
      <div className="hd-axis" aria-hidden>{labels.map((i) => <span key={i} className={zones[i]}>{points[i].label}</span>)}</div>
    </>
  );
}

/* Dipakai di kartu gelap, jadi warnanya sama di mode terang dan gelap. */
const SLICE_COLORS = ["#74FB8F", "#FFFFFF", "#B9C3CF", "#868E9B", "#565D6A"];

function HalfDonut({ data, compact, full }: { data: { name: string; value: number; percentage: number }[]; compact: (value: number) => string; full: (value: number) => string }) {
  const [active, setActive] = useState<number | null>(null);
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const at = (t: number, r: number) => `${(135 - r * Math.cos(Math.PI * t)).toFixed(2)},${(132 - r * Math.sin(Math.PI * t)).toFixed(2)}`;
  let cursor = 0;
  const arcs = data.map((item) => {
    const start = cursor;
    cursor += item.value / total;
    const gap = data.length > 1 ? 0.006 : 0;
    return `M${at(start + gap, 122)}A122 122 0 0 1 ${at(Math.max(start + gap + 0.004, cursor - gap), 122)}`;
  });
  const shown = active === null ? null : data[active];
  return (
    <div className="hd-half">
      <div className="hd-arc">
        <svg viewBox="0 0 270 142" width="100%" aria-hidden>
          {arcs.map((arc, i) => <path key={data[i].name} d={arc} fill="none" stroke={SLICE_COLORS[i]} strokeWidth={active === i ? 10 : 6} opacity={active === null || active === i ? 1 : 0.4} onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)} />)}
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
  const colors = ["var(--hd-neon)", "var(--hd-ink)", "var(--hd-z1)"];
  return (
    <svg className="hd-columns" viewBox={`0 0 ${width} 238`} width="100%" role="img" aria-label={items.map((item) => `${item.label} ${full(item.value)}`).join(", ")}>
      <defs>{colors.map((color, i) => <linearGradient key={i} id={`hdFade${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity={i === 1 ? 0.42 : 0.85} /><stop offset="1" stopColor={color} stopOpacity="0.04" /></linearGradient>)}</defs>
      {lines.map((value) => <g key={value}><path d={`M72 ${y(value)}H${width}`} stroke="var(--hd-line)" /><text x="0" y={y(value) + 4}>{value ? compact(value) : 0}</text></g>)}
      {items.map((item, i) => {
        const x = 84 + i * 173, middle = x + 79, top = y(item.value), label = full(item.value);
        const pill = label.length * 8.1 + 24;
        return (
          <g key={item.label} opacity={active === null || active === i ? 1 : 0.4} onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}>
            <rect x={x - 7} y="0" width="173" height="238" fill="transparent" />
            <rect x={x} y={top} width="158" height={bottom - top} fill={`url(#hdFade${i})`} />
            <rect x={x} y={top - 2.5} width="158" height="5" fill={colors[i]} />
            <rect x={middle - pill / 2} y={top - 14} width={pill} height="28" rx="14" fill={colors[i]} />
            <text className={`hd-col-value is-${i}`} x={middle} y={top + 5} textAnchor="middle">{label}</text>
            <circle cx={middle - item.label.length * 3.6 - 9} cy={bottom + 22} r="4" fill={colors[i]} />
            <text x={middle + 3} y={bottom + 27} textAnchor="middle">{item.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

const walletIcons = { bank: Landmark, cash: Banknote, investment: LineChart, other: WalletIcon };
const walletKinds = { bank: ["Rekening bank", "Bank account"], cash: ["Uang tunai", "Cash"], investment: ["Investasi", "Investment"], other: ["Wallet lain", "Other wallet"] };

/** Ikon hiasan dari nama kategori; kategori lain memakai panah biasa. */
const categoryIcons: [RegExp, LucideIcon][] = [
  [/makan|food|kopi|resto|groc/i, Utensils], [/transport|bensin|travel|mobil|motor/i, Car], [/belanja|shop/i, ShoppingBasket],
  [/hiburan|entertain|film/i, Clapperboard], [/tagihan|bill|listrik|internet|pulsa/i, ReceiptText], [/rumah|sewa|kpr|home|rent|hous/i, House],
  [/sehat|health|medis|obat/i, HeartPulse], [/didik|sekolah|educat|kursus/i, GraduationCap],
];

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
    <section data-tour="home-assets-budget-desktop" className="hd-hero">
      <div className="hd-lead">
        <h2>{id ? "Kekayaan bersih" : "Net worth"}
          <button type="button" onClick={p.onToggleVisible} aria-label={visible ? (id ? "Sembunyikan saldo" : "Hide balance") : (id ? "Tampilkan saldo" : "Show balance")} className="hd-eye">{visible ? <Eye size={19} strokeWidth={1.6} /> : <EyeOff size={19} strokeWidth={1.6} />}</button>
        </h2>
        <button type="button" onClick={() => navigate("/finance")} aria-label={id ? "Buka laporan net worth" : "Open net worth report"} className="hd-hero-value"><Money value={p.netWorth} visible={visible} loading={p.nwLoading} /></button>
        {!p.nwLoading && p.netWorth < 0 && <p className="hd-warn">{id ? "Utang melebihi total aset" : "Liabilities exceed total assets"}</p>}
      </div>
      <div className="hd-sum">
        <button type="button" onClick={() => navigate("/assets")}><b>{p.nwLoading ? "…" : money(p.totalAssets)}</b><span>{id ? "Total aset" : "Total assets"}</span></button>
        <button type="button" onClick={() => navigate("/debt")}><b>{p.nwLoading ? "…" : money(p.totalLiabilities)}</b><span>{id ? "Total utang" : "Total debt"}</span></button>
        {p.assetTarget > 0 && <button type="button" onClick={() => navigate("/finance")}><b>{p.targetPct.toFixed(1).replace(".", id ? "," : ".")}% {id ? "tercapai" : "reached"}</b><span>{id ? "Target aset" : "Asset goal"} {compact(p.assetTarget)}</span></button>}
      </div>
      <div className="hd-card hd-move">
        <div className="hd-head">
          <div>
            <h2>{id ? "Pergerakan kekayaan bersih" : "Net worth movement"}</h2>
            {!p.nwLoading && p.change !== null && <p className="hd-change">{pctText && visible && <span className={`hd-tag ${p.change < 0 ? "is-down" : ""}`}>{pctText}</span>}<span><b className={p.change < 0 ? "is-down" : ""}>{p.change < 0 ? "▼ " : "▲ "}{money(Math.abs(p.change))}</b> {p.rangeText}</span></p>}
          </div>
          {p.nwChart.length >= 2 && p.activeRange && <div className="hd-seg" role="group" aria-label={id ? "Periode grafik" : "Chart period"}>{p.ranges.map((r) => <button key={r.id} type="button" aria-pressed={p.activeRange === r.id} onClick={() => p.onRange(r.id)} className={p.activeRange === r.id ? "is-on" : ""}>{id && r.id === "All" ? "Semua" : r.label}</button>)}</div>}
        </div>
        {p.nwChart.length >= 2 && p.activeRange
          ? <div className="hd-chart"><NetWorthBars data={p.nwChart} range={p.activeRange} money={money} id={id} /></div>
          : <p className="hd-empty">{p.nwLoading ? (id ? "Memuat riwayat…" : "Loading history…") : (id ? "Grafik pergerakan muncul setelah riwayat terkumpul. Riwayat kekayaan bersih tercatat sekali sehari setiap kamu membuka menu Aset & Laporan." : "The movement chart appears once history builds up. Net worth history is recorded once a day when you open Assets & Report.")}</p>}
        {p.nwError && <p className="hd-warn">{p.nwError}</p>}
      </div>
    </section>
  );

  const wallet = (
    <section className="hd-card">
      <div className="hd-head"><h2>{id ? "Saldo wallet" : "Wallet balance"}</h2><Go onClick={() => navigate("/wallets")} label={id ? "Buka Wallet" : "Open Wallet"} /></div>
      <Money value={p.walletTotal} visible={visible} loading={p.walletsLoading} />
      {p.wallets.length ? <div className="hd-rows">
        {p.wallets.slice(0, 3).map((w) => { const Icon = walletIcons[w.type] || WalletIcon; return <div key={w.id} className="hd-row"><span className="hd-ic" style={w.resolvedColor ? { background: `color-mix(in srgb, ${w.resolvedColor} 26%, var(--hd-card))` } : undefined}><Icon size={18} strokeWidth={1.7} /></span><div className="hd-row-text"><b>{w.name}</b><span>{(walletKinds[w.type] || walletKinds.other)[id ? 0 : 1]}</span></div><b className="hd-amount">{money(w.balance)}</b></div>; })}
        {p.wallets.length > 3 && <p className="hd-note">+{p.wallets.length - 3} {id ? "wallet lainnya" : "more wallets"}</p>}
      </div> : !p.walletsLoading && <p className="hd-note">{id ? "Belum ada wallet. Tambahkan rekening atau kas pertamamu." : "No wallets yet."}</p>}
    </section>
  );

  const budget = (
    <section data-tour="home-budget-desktop" className="hd-card">
      <div className="hd-head"><h2>{id ? `Sisa anggaran ${p.monthLabel}` : `Remaining budget ${p.monthLabel}`}</h2><Go onClick={() => navigate("/budgeting")} label={id ? "Buka Anggaran" : "Open Budget"} /></div>
      <Money value={p.remainingBudget} visible={visible} loading={p.loading} />
      {p.hasExpenseBudget ? <><Ticks percent={p.expenseUsedPct} count={58} tall over={p.totalExpense > p.expenseBudget} /><p className="hd-note">{id ? "Terpakai" : "Spent"} {money(p.totalExpense)} {id ? "dari" : "of"} {money(p.expenseBudget)}, {p.daysLeft} {id ? "hari lagi" : "days left"}</p></>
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
        const Icon = income ? ArrowDownLeft : t.type === "Expense" ? categoryIcons.find(([pattern]) => pattern.test(t.category || ""))?.[1] ?? ArrowUpRight : ArrowLeftRight;
        return <div key={t.sheetRow ?? `${t.date}-${t.description}-${i}`} className="hd-row"><span className={`hd-ic ${income ? "is-neon" : ""}`}><Icon size={18} strokeWidth={1.7} /></span><div className="hd-row-text"><b>{t.description || t.category}</b><span>{[t.wallet, t.category, t.date].filter(Boolean).join(" · ")}</span></div><b className={`hd-amount ${income ? "is-up" : ""}`}>{income ? "+" : "−"}{money(t.amount)}</b></div>;
      })}</div> : <div className="hd-blank"><p>{id ? "Belum ada transaksi. Tekan Catat transaksi untuk mulai." : "No transactions yet."}</p></div>}
    </section>
  );

  const category = (
    <section className="hd-card is-dark">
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
