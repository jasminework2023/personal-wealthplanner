import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Wallet as WalletIcon, Palette, Check, AlertCircle, ArrowDownLeft, ArrowUpRight, ArrowLeftRight, History, Plus, Info, Landmark, Banknote, TrendingUp, Smartphone } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useWallets, type Wallet } from "../lib/useWallets";
import { resolveWalletColor, walletGradient } from "../lib/walletColors";
import { formatRupiah } from "../lib/format";
import { getStoredToken, useFinanceData } from "../lib/useFinanceData";
import { apiUrl } from "../lib/apiBase";
import type { Transaction } from "../data/types";

const presets = ["#0B4D38","#1A5FD0","#003D79","#4C3494","#0B7A52","#B02A3F","#4B5563","#7C3AED"];
const moneyText = (n: number) => `${n < 0 ? "−" : "+"}${formatRupiah(Math.abs(n))}`;
const FULL_WALLET_CARD_HEIGHT = 204;
const WALLET_CARD_GAP = 12;
const COMPACT_WALLET_CARD_STEP = 82;
function appLanguage(): "id" | "en" {
  try {
    const stored = localStorage.getItem("wealthplanner_language") || localStorage.getItem("app_language") || localStorage.getItem("language");
    if (stored) return stored.toLowerCase().startsWith("en") ? "en" : "id";
  } catch {}
  return document.documentElement.lang.toLowerCase().startsWith("en") ? "en" : "id";
}
function textColorForBackground(hex: string): string {
  const safe = /^#[0-9a-f]{6}$/i.test(hex) ? hex : "#123524";
  const rgb = [1, 3, 5].map((i) => parseInt(safe.slice(i, i + 2), 16) / 255)
    .map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  const whiteContrast = 1.05 / (luminance + 0.05);
  const darkContrast = (luminance + 0.05) / 0.05;
  return darkContrast >= 4.5 && darkContrast > whiteContrast ? "#0F1A14" : "#FFFFFF";
}
function walletCardColor(wallet: Wallet): string {
  if (wallet.colorMode === "custom") return wallet.resolvedColor || resolveWalletColor(wallet.name);
  const name = wallet.name.trim().toLowerCase();
  const brandColors: Array<[string, string]> = [
    ["bca", "#1A5FD0"], ["mandiri", "#003D79"], ["bni", "#F15A22"], ["bri", "#00529C"],
    ["cimb", "#B02A3F"], ["gopay", "#00AA13"], ["ovo", "#4C3494"], ["dana", "#118EEA"],
    ["shopeepay", "#EE4D2D"], ["jago", "#FFB800"], ["linkaja", "#E82529"],
    ["stockbit", "#24382E"], ["cash in hand", "#0B7A52"], ["cash", "#0B7A52"],
    ["tunai", "#0B7A52"], ["lainnya", "#4B5563"], ["other", "#4B5563"],
  ];
  return brandColors.find(([key]) => name.includes(key))?.[1] || wallet.resolvedColor || resolveWalletColor(wallet.name);
}
function walletTypeLabel(type: Wallet["type"], isId: boolean): string {
  if (type === "cash") return isId ? "TUNAI" : "CASH";
  if (type === "investment") return isId ? "INVESTMENT ACCOUNT" : "INVESTMENT ACCOUNT";
  if (type === "bank") return "BANK";
  return "E-WALLET";
}
function walletGroup(wallet: Wallet): "bank" | "investment" | "credit" | "other" {
  const name = wallet.name.trim().toLowerCase();
  if (/credit|kartu|card|paylater|pinjaman|loan/.test(name)) return "credit";
  if (wallet.type === "investment") return "investment";
  if (wallet.type === "bank" || wallet.type === "cash") return "bank";
  return "other";
}
function txDate(value: string) {
  const raw = String(value || "");
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2])-1, Number(iso[3])).getTime();
  const p = raw.split(/[/. -]/).filter(Boolean).map(Number);
  if (p.length !== 3 || p.some((n) => !Number.isFinite(n))) return 0;
  let [d,m,y] = p;
  if (y < 100) y += y < 50 ? 2000 : 1900;
  if (d <= 12 && m > 12) [d,m] = [m,d];
  return new Date(y,m-1,d).getTime();
}
function dateLabel(value: string) {
  const t = txDate(value);
  return t ? new Date(t).toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"}) : value || "—";
}
export function WalletsPage({ embedded = false }: { embedded?: boolean }) {
  const navigate = useNavigate();
  const { wallets, unassigned, totalBalance, loading, error, refresh } = useWallets();
  const finance = useFinanceData(undefined, true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [walletStackSpacing, setWalletStackSpacing] = useState(0);
  const walletTouchStartY = useRef<number | null>(null);
  const [isId, setIsId] = useState(() => appLanguage() === "id");
  const [editing, setEditing] = useState<Wallet | null>(null);
  const [mode, setMode] = useState<"auto"|"custom">("auto");
  const [color, setColor] = useState("#0B4D38");
  const [opening, setOpening] = useState("0");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferFrom, setTransferFrom] = useState("");
  const [transferTo, setTransferTo] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferNote, setTransferNote] = useState("Transfer antar-wallet");
  const [transferSaving, setTransferSaving] = useState(false);
  useEffect(() => {
    const syncLanguage = () => setIsId(appLanguage() === "id");
    window.addEventListener("wealthplanner:language-changed", syncLanguage);
    return () => window.removeEventListener("wealthplanner:language-changed", syncLanguage);
  }, []);
  useEffect(() => { if(editing){setMode(editing.colorMode);setColor(editing.color || editing.resolvedColor);setOpening(String(editing.openingBalance));} },[editing]);
  const selected = wallets.find((wallet) => wallet.id === selectedId) || null;
  const history = useMemo(() => {
    if (!selected) return [];
    const name = selected.name.trim().toLowerCase();
    return finance.transactions.filter((tx) =>
      String(tx.wallet || "").trim().toLowerCase() === name ||
      String(tx.toWallet || "").trim().toLowerCase() === name
    ).sort((a,b) => txDate(b.date)-txDate(a.date) || Number(b.sheetRow||0)-Number(a.sheetRow||0));
  }, [finance.transactions, selected]);
  function signedAmount(tx: Transaction, walletName = selected?.name || "") {
    const name = walletName.trim().toLowerCase();
    const from = String(tx.wallet || "").trim().toLowerCase() === name;
    if (tx.type === "Income") return tx.amount;
    if (tx.type === "Expense") return -tx.amount;
    if (tx.type === "Transfer" || tx.type === "Saving") {
      const to = String(tx.toWallet || "").trim().toLowerCase() === name;
      if (from && to) return 0;
      return to ? tx.amount : -tx.amount;
    }
    return tx.amount;
  }
  async function submitTransfer() {
    const amount = Number(transferAmount.replace(/[^0-9]/g, ""));
    if (!transferFrom || !transferTo || transferFrom === transferTo || !Number.isFinite(amount) || amount <= 0) { setNotice("Pilih wallet asal, wallet tujuan yang berbeda, dan nominal transfer yang valid."); return; }
    const token = getStoredToken();
    if (!token) { setNotice("Sesi tidak ditemukan. Buka dashboard melalui link akun."); return; }
    setTransferSaving(true); setNotice("");
    const now = new Date();
    const transaction: Transaction = { date: now.toLocaleDateString("id-ID"), month: now.toLocaleString("en-US", { month: "long" }), year: now.getFullYear(), type: "Transfer", category: "Transfer", description: transferNote.trim() || "Transfer antar-wallet", amount, wallet: transferFrom, toWallet: transferTo };
    try {
      const response = await fetch(apiUrl("/add-transaction"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, transaction }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Gagal menyimpan transfer");
      window.dispatchEvent(new CustomEvent("wealthplanner:transaction-added", { detail: transaction }));
      setTransferOpen(false); setTransferAmount(""); setTransferNote("Transfer antar-wallet");
      await refresh(true); setNotice("Transfer berhasil dicatat.");
    } catch (e) { setNotice(e instanceof Error ? e.message : "Gagal menyimpan transfer."); }
    finally { setTransferSaving(false); }
  }
  async function save() {
    if(!editing) return;
    const token=getStoredToken(); if(!token){setNotice("Sesi tidak ditemukan. Buka dashboard melalui link akun.");return;}
    const n=Number(opening); if(!Number.isFinite(n)){setNotice("Saldo awal harus berupa angka.");return;}
    setSaving(true);setNotice("");
    try {
      const response=await fetch(apiUrl("/wallets"),{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,id:editing.id,color_mode:mode,color:mode==="custom"?color:null,opening_balance:n})});
      const result=await response.json().catch(()=>({}));
      if(!response.ok) throw new Error(result.error||"Gagal menyimpan pengaturan wallet");
      setEditing(null); await refresh(true); setNotice("Pengaturan wallet tersimpan.");
    } catch(e){setNotice(e instanceof Error?e.message:"Gagal menyimpan pengaturan.");}
    finally{setSaving(false);}
  }
  const currentMonthIdx = new Date().getMonth();
  const currentYearNum = new Date().getFullYear();
  const currentMonthName = new Date().toLocaleString("en-US", { month: "long" }).toLowerCase();
  const inCurrentMonth = (tx: Transaction) => {
    const date = txDate(tx.date);
    if (date) {
      const d = new Date(date);
      return d.getMonth() === currentMonthIdx && d.getFullYear() === currentYearNum;
    }
    return String(tx.month || "").toLowerCase() === currentMonthName && Number(tx.year || currentYearNum) === currentYearNum;
  };
  // Masuk/keluar bulan ini per wallet: aturan sama dengan kartu wallet sebelumnya.
  const walletMonthFlow = (wallet: Wallet) => {
    const normalizedName = wallet.name.trim().toLowerCase();
    const walletTransactions = finance.transactions.filter((tx) =>
      (String(tx.wallet || "").trim().toLowerCase() === normalizedName ||
        String(tx.toWallet || "").trim().toLowerCase() === normalizedName) && inCurrentMonth(tx));
    const moneyIn = walletTransactions.filter((tx) => tx.type === "Income" || (tx.type === "Transfer" && String(tx.toWallet || "").trim().toLowerCase() === normalizedName)).reduce((sum, tx) => sum + tx.amount, 0);
    const moneyOut = walletTransactions.filter((tx) => tx.type === "Expense" || (tx.type === "Transfer" && String(tx.wallet || "").trim().toLowerCase() === normalizedName)).reduce((sum, tx) => sum + tx.amount, 0);
    return { moneyIn, moneyOut };
  };
  const [activityFilter, setActivityFilter] = useState<string>("all");
  const activityWallet = wallets.find((w) => w.id === activityFilter) || null;
  const activity = useMemo(() => {
    const name = activityWallet?.name.trim().toLowerCase();
    return finance.transactions
      .filter((tx) => !name || String(tx.wallet || "").trim().toLowerCase() === name || String(tx.toWallet || "").trim().toLowerCase() === name)
      .sort((a, b) => txDate(b.date) - txDate(a.date) || Number(b.sheetRow || 0) - Number(a.sheetRow || 0))
      .slice(0, 6);
  }, [finance.transactions, activityWallet]);
  // Tanda +/− mengikuti signedAmount yang sudah ada (per wallet). Untuk "Semua":
  // pemasukan +, pengeluaran −, transfer/tabungan antar-wallet tanpa tanda.
  const activityAmount = (tx: Transaction) => {
    if (activityWallet) return signedAmount(tx, activityWallet.name);
    if (tx.type === "Income") return tx.amount;
    if (tx.type === "Expense") return -tx.amount;
    return 0;
  };
  const positiveTotal = wallets.reduce((sum, w) => sum + Math.max(0, w.balance), 0);
  const typeIcon = (wallet: Wallet) => wallet.type === "bank" ? Landmark : wallet.type === "cash" ? Banknote : wallet.type === "investment" ? TrendingUp : Smartphone;
  const typeName = (wallet: Wallet) => walletGroup(wallet) === "credit" ? (isId ? "Kredit" : "Credit") : wallet.type === "bank" ? "Bank" : wallet.type === "cash" ? (isId ? "Tunai" : "Cash") : wallet.type === "investment" ? (isId ? "Investasi" : "Investment") : "E-wallet";

  return <div className={`${embedded ? "wallets-page wpm-page w-full space-y-4" : "wallets-page wpm-page mx-auto w-full max-w-[1120px] space-y-4 pb-[calc(120px+env(safe-area-inset-bottom))] lg:space-y-5 lg:pb-6"}`}>
    {!embedded && <header className="flex items-end justify-end gap-3 lg:justify-between">
      <div className="hidden min-w-0 lg:block"><h1 className="wpm-h1">Wallet</h1><p className="wpm-sub">{isId ? "Uang yang siap kamu pakai hari ini." : "Money you can use today."}</p></div>
      <div className="flex shrink-0 items-center gap-2">
        <button data-tour="wallet-transfer" type="button" onClick={() => { setSelectedId(null); setTransferFrom(""); setTransferTo(""); setTransferOpen(true); }} className="wpm-btn-ghost !min-h-10 !px-4"><ArrowLeftRight size={16}/>Transfer</button>
        <button data-tour="wallet-add" type="button" onClick={() => navigate("/settings")} className="wpm-btn !min-h-10 !px-4"><Plus size={16}/><span className="hidden sm:inline">{isId ? "Tambah wallet" : "Add wallet"}</span></button>
      </div>
    </header>}
    {!selected && <section data-tour="wallet-summary" className="wpm-hero p-6 lg:p-9">
      <div className="flex items-center gap-1.5"><p className="text-[14px] text-white/70">{isId ? "Total saldo wallet" : "Total wallet balance"}</p><span title="Saldo dihitung dari saldo awal, pemasukan, pengeluaran, dan perpindahan antar-wallet." aria-label="Informasi perhitungan saldo" className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-white/40 text-[10px] font-bold leading-none text-white/60">i</span></div>
      <p className="mt-2 flex items-baseline gap-1.5 whitespace-nowrap"><span className="text-[22px] font-medium text-white/55 lg:text-[28px]">Rp</span><span className="truncate text-[40px] font-bold leading-none tracking-[-0.04em] wpm-num lg:text-[60px]">{loading && wallets.length === 0 ? "…" : formatRupiah(totalBalance).replace(/^Rp\s?/, "")}</span></p>
      <p className="mt-3 text-[13px] text-white/55">{wallets.length} {isId ? "wallet aktif" : "active wallets"}</p>
    </section>}
    {selected && <button type="button" onClick={() => setSelectedId(null)} className="wpm-btn-ghost !min-h-9 !px-3.5 text-[13px]"><ArrowLeft size={15}/>{isId ? "Semua wallet" : "All wallets"}</button>}
    {selected && <section className="overflow-hidden rounded-[22px] text-white" style={{background:walletGradient(selected.resolvedColor || resolveWalletColor(selected.name))}}><div className="p-5 sm:p-6"><div className="flex items-start justify-between"><div><p className="text-xs uppercase tracking-wider text-white/75">{selected.type === "investment" ? (isId ? "INVESTMENT ACCOUNT" : "INVESTMENT ACCOUNT") : walletTypeLabel(selected.type, isId)}</p><h2 className="mt-1 text-xl font-semibold">{selected.name}</h2></div><WalletIcon size={25}/></div><p className="mt-4 text-sm text-white/75">Saldo saat ini</p><p className="mt-1 text-3xl font-bold tracking-[-0.03em]">{formatRupiah(selected.balance)}</p><div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/20 pt-4"><div><p className="text-xs text-white/75">Saldo awal</p><p className="mt-1 font-semibold">{formatRupiah(selected.openingBalance)}</p></div><div><p className="text-xs text-white/75">Transaksi tercatat</p><p className="mt-1 font-semibold">{selected.txCount}</p></div></div><button onClick={()=>setEditing(selected)} className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2.5 text-sm font-semibold hover:bg-white/25"><Palette size={15}/> Atur wallet</button></div></section>}
    {error && <div className="flex gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-700"><AlertCircle size={18}/>{error}</div>}
    {notice && <p className="wpm-mint rounded-xl p-3 text-sm">{notice}</p>}
    {loading && wallets.length===0 && <p className="py-8 text-center wpm-mut">Memuat wallet…</p>}
    {!selected && !loading && !error && wallets.length===0 && <div className="wpm-card-dash p-6 text-center"><WalletIcon className="mx-auto mb-2 wpm-mut"/><p className="font-semibold wpm-ink">Belum ada wallet aktif</p><p className="mt-1 text-sm wpm-mut">Tambahkan rekening atau dompet di Pengaturan. Wallet akan tersinkron otomatis.</p><button className="wpm-btn mt-4 !min-h-10" onClick={()=>navigate("/settings")}>Buka Pengaturan</button></div>}
    {!selected && wallets.length > 0 && <section data-tour="wallet-list" className="space-y-4 lg:space-y-5">
      <h2 data-tour="wallet-list-heading" className="sr-only">Wallet · {wallets.length}</h2>
      <div className="hidden lg:block"><div className="grid grid-cols-4 gap-5">
        {wallets.map((wallet) => { const Icon = typeIcon(wallet); const flow = walletMonthFlow(wallet); return <button key={wallet.id} type="button" onClick={() => { setSelectedId(wallet.id); setNotice(""); }} aria-label={`${isId ? "Buka detail" : "Open details for"} ${wallet.name}`} className="wpm-card flex min-w-0 flex-col p-6 text-left transition hover:-translate-y-0.5">
          <span className="flex items-center justify-between"><span className="wpm-icon-tile" style={{ color: walletCardColor(wallet) }}><Icon size={18}/></span><span className="text-[12.5px] wpm-mut">{typeName(wallet)}</span></span>
          <span className="mt-4 truncate text-[16px] font-semibold wpm-ink">{wallet.name}</span>
          <span className="mt-1 truncate text-[26px] font-bold tracking-[-0.03em] wpm-ink wpm-num">{formatRupiah(wallet.balance)}</span>
          <span className="mt-3 text-[12px] wpm-mut wpm-num">{isId ? "Masuk" : "In"} {formatRupiah(flow.moneyIn)} · {isId ? "Keluar" : "Out"} {formatRupiah(flow.moneyOut)}</span>
          <span className="mt-1 text-[12px] wpm-mut">{wallet.txCount} {isId ? "transaksi" : "transactions"}</span>
        </button>; })}
        <button type="button" onClick={() => navigate("/settings")} className="wpm-card-dash flex min-h-[180px] flex-col items-center justify-center gap-3 p-6"><span className="wpm-icon-btn !h-11 !w-11"><Plus size={18}/></span><span className="text-[14px] font-semibold">{isId ? "Tambah wallet" : "Add wallet"}</span></button>
      </div></div>
      <div className="lg:hidden"><div className="wpm-card px-5 py-1">
        {wallets.map((wallet) => { const Icon = typeIcon(wallet); return <button key={wallet.id} type="button" onClick={() => { setSelectedId(wallet.id); setNotice(""); }} className="wpm-row w-full bg-transparent text-left !py-3.5">
          <span className="flex min-w-0 items-center gap-3"><span className="wpm-icon-tile" style={{ color: walletCardColor(wallet) }}><Icon size={18}/></span><span className="min-w-0"><span className="block truncate text-[15px] font-semibold wpm-ink">{wallet.name}</span><span className="block text-[12px] wpm-mut">{typeName(wallet)} · {wallet.txCount} {isId ? "transaksi" : "transactions"}</span></span></span>
          <span className="shrink-0 text-[15px] font-semibold wpm-ink wpm-num">{formatRupiah(wallet.balance)}</span>
        </button>; })}
      </div></div>

      <section className="wpm-card p-5 lg:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="wpm-title">{isId ? "Aktivitas wallet" : "Wallet activity"}</h2>
          <div className="wpm-seg max-w-full overflow-x-auto" role="group" aria-label={isId ? "Filter wallet" : "Wallet filter"}><button type="button" className={activityFilter === "all" ? "is-on" : ""} onClick={() => setActivityFilter("all")}>{isId ? "Semua" : "All"}</button>{wallets.slice(0, 5).map((w) => <button key={w.id} type="button" className={`whitespace-nowrap ${activityFilter === w.id ? "is-on" : ""}`} onClick={() => setActivityFilter(w.id)}>{w.name}</button>)}</div>
        </div>
        <div className="mt-2">{finance.loading && !activity.length ? <p className="py-6 text-sm wpm-mut">Memuat aktivitas…</p> : activity.length ? activity.map((tx, i) => { const amount = activityAmount(tx); const moved = tx.type === "Transfer" || tx.type === "Saving"; return <div key={`${tx.sheetRow || "tx"}-${tx.date}-${i}`} className="wpm-row">
          <div className="min-w-0"><p className="truncate text-[14px] wpm-ink">{tx.description || tx.category}</p><p className="mt-0.5 truncate text-[12px] wpm-mut">{moved ? `${tx.wallet || "—"} → ${tx.toWallet || "—"}` : (tx.wallet || "—")} · {dateLabel(tx.date)}</p></div>
          <p className={`shrink-0 text-[14px] font-semibold wpm-num ${amount > 0 ? "wpm-up" : "wpm-ink"}`}>{amount === 0 ? formatRupiah(tx.amount) : moneyText(amount)}</p>
        </div>; }) : <p className="py-6 text-sm wpm-mut">{isId ? "Belum ada aktivitas." : "No activity yet."}</p>}</div>
      </section>

      {positiveTotal > 0 && <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        <section className="wpm-card p-5 lg:p-6"><h2 className="wpm-title">{isId ? "Pembagian saldo" : "Balance split"}</h2>
          <div className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full wpm-soft">{wallets.filter((w) => w.balance > 0).map((w) => <i key={w.id} className="h-full" style={{ width: `${(w.balance / positiveTotal) * 100}%`, background: walletCardColor(w) }}/>)}</div>
          <p className="mt-3 text-[12.5px] wpm-mut">{wallets.filter((w) => w.balance > 0).map((w) => `${w.name} ${Math.round((w.balance / positiveTotal) * 100)}%`).join(" · ")}</p>
        </section>
        <section className="wpm-mint flex items-start gap-3 rounded-[22px] p-5 text-[13.5px] leading-relaxed lg:p-6"><Info size={17} className="mt-0.5 shrink-0"/><p>{isId ? <>Saldo wallet otomatis masuk ke <b>Total aset</b> dan <b>Kekayaan bersih</b>, tidak dihitung dua kali.</> : <>Wallet balances are included in <b>Total assets</b> and <b>Net worth</b> once, never twice.</>}</p></section>
      </div>}
    </section>}
    {selected && <section className="wpm-card overflow-hidden"><div className="flex items-center gap-2 border-b wpm-line p-5"><History size={18} className="wpm-acct"/><div><h2 className="wpm-title">Riwayat transaksi</h2><p className="text-xs wpm-mut">{history.length} transaksi terkait wallet ini</p></div></div>{finance.loading ? <p className="p-4 text-center text-sm text-slate-500">Memuat riwayat…</p> : history.length===0 ? <div className="p-8 text-center"><ReceiptIcon/><p className="mt-2 font-medium text-slate-800">Belum ada riwayat transaksi</p><p className="mt-1 text-sm text-slate-500">Transaksi baru yang memilih wallet ini akan muncul di sini.</p><button onClick={()=>navigate("/transaction")} className="mt-4 rounded-full bg-[#123524] px-4 py-2 text-sm text-white">Buka transaksi</button></div> : <div className="divide-y divide-slate-100">{history.map((tx,i)=>{const amount=signedAmount(tx);const Icon=tx.type==="Income"?ArrowDownLeft:tx.type==="Expense"?ArrowUpRight:ArrowLeftRight;return <div key={`${tx.sheetRow||"tx"}-${tx.date}-${i}`} className="flex items-center gap-3 p-4"><div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${amount<0?"bg-rose-50 text-rose-600":amount>0?"bg-emerald-50 text-emerald-700":"bg-slate-100 text-slate-500"}`}><Icon size={18}/></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-900">{tx.description || tx.category}</p><p className="mt-0.5 text-xs text-slate-500">{tx.category} · {dateLabel(tx.date)}{tx.type==="Transfer"||tx.type==="Saving"?` · ${tx.wallet || "—"} → ${tx.toWallet || "—"}`:""}</p></div><p className={`shrink-0 text-right text-sm font-semibold tabular-nums ${amount<0?"text-rose-600":amount>0?"text-emerald-700":"text-slate-500"}`}>{moneyText(amount)}</p></div>})}</div>}</section>}
    {!selected && unassigned.count>0 && <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p className="font-semibold">Transaksi lama belum terhubung ke wallet</p><p className="mt-1">{unassigned.count} transaksi tanpa wallet. Selisih bersih pemasukan dan pengeluaran: {formatRupiah(unassigned.net)}. Transaksi tersebut tidak dimasukkan ke total saldo wallet.</p></div>}
    {transferOpen && <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-3 sm:items-center"><section className="w-full max-w-md rounded-3xl bg-white p-4 shadow-xl"><div className="flex items-center justify-between"><div><p className="text-sm text-slate-500">Dompet</p><h2 className="text-lg font-semibold text-slate-900">Transfer antar-wallet</h2></div><button onClick={()=>setTransferOpen(false)} className="rounded-full px-3 py-1 text-slate-500">Tutup</button></div><label className="mt-5 block text-sm font-medium">Dari wallet<select value={transferFrom} onChange={e=>setTransferFrom(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3">{wallets.map(w=><option key={w.id} value={w.name}>{w.name} · {formatRupiah(w.balance)}</option>)}</select></label><label className="mt-3 block text-sm font-medium">Ke wallet<select value={transferTo} onChange={e=>setTransferTo(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3">{wallets.map(w=><option key={w.id} value={w.name}>{w.name}</option>)}</select></label><label className="mt-3 block text-sm font-medium">Nominal (Rp)<input value={transferAmount} onChange={e=>setTransferAmount(e.target.value)} inputMode="numeric" placeholder="Contoh: 500000" className="mt-1 w-full rounded-xl border border-slate-200 p-3"/></label><label className="mt-3 block text-sm font-medium">Catatan<input value={transferNote} onChange={e=>setTransferNote(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 p-3"/></label><p className="mt-3 text-xs text-slate-500">Transfer dicatat sebagai perpindahan saldo, bukan pemasukan atau pengeluaran.</p><button onClick={()=>void submitTransfer()} disabled={transferSaving} className="mt-5 w-full rounded-full bg-[#123524] p-3 font-semibold text-white disabled:opacity-60">{transferSaving?"Menyimpan…":"Konfirmasi transfer"}</button></section></div>}
    {editing && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center"><section className="w-full max-w-md rounded-3xl bg-white p-4 shadow-xl"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Atur {editing.name}</h2><button onClick={()=>setEditing(null)} className="rounded-full px-3 py-1 text-slate-500">Tutup</button></div><label className="mt-5 block text-sm font-medium">Saldo awal (Rp)<input value={opening} onChange={e=>setOpening(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-xl border p-3"/></label><div className="mt-4 flex gap-2"><button onClick={()=>setMode("auto")} className={`flex-1 rounded-xl border p-3 text-sm ${mode==="auto"?"border-[#0B6B47] bg-emerald-50":""}`}>Warna otomatis</button><button onClick={()=>setMode("custom")} className={`flex-1 rounded-xl border p-3 text-sm ${mode==="custom"?"border-[#0B6B47] bg-emerald-50":""}`}>Warna custom</button></div>{mode==="custom" && <div className="mt-3 grid grid-cols-8 gap-2">{presets.map(c=><button key={c} onClick={()=>setColor(c)} className="flex aspect-square items-center justify-center rounded-full border-2" style={{background:c,borderColor:color===c?"#111827":"transparent"}} aria-label={c}>{color===c&&<Check size={15} color="white"/>}</button>)}</div>}<button onClick={()=>void save()} disabled={saving} className="mt-5 w-full rounded-full bg-[#123524] p-3 font-medium text-white disabled:opacity-60">{saving?"Menyimpan…":"Simpan perubahan"}</button></section></div>}
  </div>;
}
function ReceiptIcon() { return <History className="mx-auto text-slate-300" size={28}/>; }
