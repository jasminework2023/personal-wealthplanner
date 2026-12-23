/* Real calculator engine ported from wealthplanner.id public calculator. */
// @ts-nocheck
import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Plus, Activity, TrendingUp, Shield, Home, GraduationCap, Clock, CreditCard, CircleArrowUp, Scale, ChevronRight, Info, Trash2 } from "lucide-react";
import { getStoredToken, useFinanceData } from "../lib/useFinanceData";
import { loadFinancialPlans } from "../lib/financialPlans";
import { getAppLanguage } from "../lib/format";
import { tieredSchedule, normalizeTiers, MAX_KPR_TIERS } from "../lib/kprTiered";

export const CALCULATOR_META = [
  { id: "checkup", title: "Financial Check-Up", desc: "Cek kesehatan cashflow, utang, dana darurat, dan likuiditas.", titleEn: "Financial Check-Up", descEn: "Check the health of your cash flow, debt, emergency fund, and liquidity." },
  { id: "rumah", title: "KPR", desc: "Simulasikan KPR konvensional atau syariah dengan skenario cicilan.", titleEn: "Mortgage", descEn: "Simulate conventional or Sharia-compliant mortgages and compare monthly payments." },
  { id: "edu", title: "Dana Pendidikan", desc: "Hitung kebutuhan biaya pendidikan sampai anak lulus.", titleEn: "Education Fund", descEn: "Calculate education costs until your child graduates." },
  { id: "pension", title: "Dana Pensiun", desc: "Proyeksikan kebutuhan pensiun dan tabungan bulanan.", titleEn: "Retirement Fund", descEn: "Project your retirement needs and monthly savings." },
  { id: "warisan", title: "Perencanaan Warisan", desc: "Simulasikan pembagian aset berdasarkan input ahli waris.", titleEn: "Inheritance Planning", descEn: "Simulate how assets are divided based on your heirs." },
  { id: "haji", title: "Haji & Umroh", desc: "Rencanakan target biaya dan budget pelunasan.", titleEn: "Hajj & Umrah", descEn: "Plan your target cost and payoff budget." },
  { id: "zakat", title: "Zakat dan Wakaf", desc: "Simulasikan zakat penghasilan, zakat maal, dan wakaf.", titleEn: "Zakat & Waqf", descEn: "Simulate income zakat, wealth zakat (zakat maal), and waqf." },
  { id: "invest", title: "Investasi", desc: "Hitung kebutuhan investasi rutin untuk mencapai target.", titleEn: "Investing", descEn: "Calculate the regular investment needed to reach your target." },
  { id: "insurance", title: "Kebutuhan Asuransi", desc: "Estimasi kebutuhan uang pertanggungan berdasarkan income.", titleEn: "Insurance Needs", descEn: "Estimate the coverage amount you need based on income." },
  { id: "debt-payoff", title: "Pelunasan Utang", desc: "Hitung strategi pelunasan utang dan tambahan pembayaran bulanan.", titleEn: "Debt Payoff", descEn: "Calculate a debt payoff strategy and the extra monthly payment needed." }
];

const COLORS = ["#7C9CFF", "#C6F24E", "#FFB800", "#E5A4FF", "#5EE5B0", "#FF9A6B"];

const HUB_SECTIONS = [
  { key: "tools", title: { id: "TOOLS", en: "TOOLS" }, items: [
    { id: "checkup", icon: Activity, text: { id: { title: "Financial Checkup", desc: "Cek cashflow, utang, dana darurat, dan likuiditas" }, en: { title: "Financial Checkup", desc: "Check cash flow, debt, emergency fund, and liquidity" } } },
    { id: "invest", icon: TrendingUp, text: { id: { title: "Investasi", desc: "Setoran rutin untuk capai target" }, en: { title: "Investing", desc: "Regular contributions to reach your goal" } } },
    { id: "insurance", icon: Shield, text: { id: { title: "Asuransi", desc: "Uang pertanggungan ideal dari income" }, en: { title: "Insurance", desc: "Ideal coverage amount based on income" } } },
    { id: "debt-payoff", icon: CreditCard, text: { id: { title: "Pelunasan Utang", desc: "Strategi melunasi utang lebih cepat" }, en: { title: "Debt Payoff", desc: "Strategy to pay off debt faster" } } },
  ] },
  { key: "life-plans", title: { id: "RENCANA HIDUP", en: "LIFE PLANS" }, items: [
    { id: "rumah", icon: Home, text: { id: { title: "Rumah", desc: "KPR atau sewa, konvensional maupun syariah" }, en: { title: "Home", desc: "Mortgage or rent, conventional or Sharia-compliant" } } },
    { id: "edu", icon: GraduationCap, text: { id: { title: "Dana Pendidikan", desc: "Biaya sampai anak lulus" }, en: { title: "Education Fund", desc: "Costs until your child graduates" } } },
    { id: "pension", icon: Clock, text: { id: { title: "Dana Pensiun", desc: "Kebutuhan pensiun & tabungan bulanan" }, en: { title: "Retirement Fund", desc: "Retirement needs & monthly savings" } } },
    { id: "haji", icon: CreditCard, text: { id: { title: "Haji", desc: "Target biaya & budget pelunasan" }, en: { title: "Hajj", desc: "Target cost & payoff budget" } } },
    { id: "zakat", icon: CircleArrowUp, text: { id: { title: "Zakat dan Wakaf", desc: "Zakat maal, penghasilan, dan wakaf" }, en: { title: "Zakat & Waqf", desc: "Zakat on wealth, income, and waqf" } } },
    { id: "warisan", icon: Scale, text: { id: { title: "Warisan", desc: "Pembagian aset ke ahli waris" }, en: { title: "Inheritance", desc: "Dividing assets among heirs" } } },
  ] },
] as const;


function formatIDR(n) {
  return Number(n || 0).toLocaleString("id-ID");
}
function formatThousands(n) {
  return Number(n || 0).toLocaleString("id-ID");
}
function Button({ children, variant="primary", size, onClick, icon, iconRight, style }) {
  return <button type="button" onClick={onClick} style={{
    display:"inline-flex", alignItems:"center", justifyContent:"center", gap:7,
    minHeight: size==="sm" ? 46 : 46, flex: size==="sm" ? "1 1 0" : undefined,
    borderRadius:14,
    border:variant==="outline" || variant==="secondary" ? "1px solid var(--calc-border)" : "1px solid transparent",
    padding:"0 15px", fontSize:13, fontWeight:800, cursor:"pointer",
    background:variant==="primary" ? "var(--calc-primary)" : "var(--calc-card)",
    color:variant==="primary" ? "var(--calc-primary-ink)" : "var(--calc-text)",
    ...style
  }}>{icon}{children}{iconRight}</button>;
}
function Tag({ children, variant="default" }) {
  return <span style={{display:"inline-flex",alignItems:"center",borderRadius:999,padding:"5px 9px",minHeight:28,fontSize:10,fontWeight:700,letterSpacing:".04em",background:"var(--calc-surface)",color:"var(--calc-text)",border:"1px solid var(--calc-border)"}}>{children}</span>;
}
function Section({ children, style }) { return <section style={style}><div style={{maxWidth:1200,margin:"0 auto"}}>{children}</div></section>; }
function NumberInput({ label, value, onChange, prefix, suffix, min=0, step=1, hint, help }) {
  const [raw,setRaw]=React.useState(null);
  const display=raw!==null?raw:formatThousands(value);
  const inputId = `calc-input-${String(label).toLowerCase().replace(/[^a-z0-9]+/g,"-")}`;
  return <div className="wp-calc-field">
    {help?<div className="wp-calc-label-row"><label htmlFor={inputId} className="wp-calc-label">{label}</label><HelpTip text={help} label={label}/></div>:<label htmlFor={inputId} className="wp-calc-label">{label}</label>}
    <div style={{display:"flex",alignItems:"stretch"}}>
      {prefix&&<div className="wp-calc-affix" style={{borderRight:0,borderRadius:"14px 0 0 14px"}}>{prefix}</div>}
      <input id={inputId} inputMode="numeric" value={display} onChange={e=>{const d=e.target.value.replace(/[^0-9]/g,"");setRaw(d);if(d!=="")onChange(Number(d));}} onBlur={()=>{const n=raw===""||raw===null?min:Number(raw);onChange(Math.max(min,n));setRaw(null)}} style={{width:"100%",border:"1px solid rgb(var(--c-border))",borderRadius:prefix?(suffix?0:"0 14px 14px 0"):(suffix?"14px 0 0 14px":14),padding:"12px 13px",outline:"none",fontSize:13,boxSizing:"border-box",background:"rgb(var(--c-surface))",color:"rgb(var(--c-charcoal))",fontVariantNumeric:"tabular-nums"}}/>
      {suffix&&<div className="wp-calc-affix" style={{borderLeft:0,borderRadius:"0 14px 14px 0"}}>{suffix}</div>}
    </div>
    {hint&&<div style={{fontSize:11,color:"rgb(var(--c-muted))",marginTop:5}}>{hint}</div>}
  </div>;
}
function Slider({ label,value,onChange,min,max,step=1,format,help }) {
  const sliderId = `calc-slider-${String(label).toLowerCase().replace(/[^a-z0-9]+/g,"-")}`;
  return <div className="wp-calc-field">
    <div className="wp-calc-slider-head">{help?<span className="wp-calc-label-row"><label htmlFor={sliderId}>{label}</label><HelpTip text={help} label={label}/></span>:<label htmlFor={sliderId}>{label}</label>}<span>{format?format(value):value}</span></div>
    <input id={sliderId} aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))} className="wp-calc-range"/>
  </div>;
}
function ResultTile({ label,value,sub }) {
  return <div className="wp-calc-result-tile wp-calc-legacy-result">
    <div className="wp-calc-result-label">{label}</div>
    <div className="wp-calc-result-value">{value}</div>
    {sub&&<div className="wp-calc-result-sub">{sub}</div>}
  </div>;
}
function ScoreRow({ label, value, status, target }) {
  const color = status === "good" ? "#2e9e6b" : status === "ok" ? "#e0a100" : "#d64545";
  return <div className="card card-tight row-between" style={{background:"rgb(var(--c-surface))",border:"1px solid rgb(var(--c-border))",borderRadius:14,padding:"12px 14px",alignItems:"center"}}>
    <div><div style={{fontSize:14,fontWeight:600,color:"rgb(var(--c-charcoal))"}}>{label}</div><div className="muted mono" style={{fontSize:11,marginTop:2}}>target {target}</div></div>
    <div style={{display:"flex",alignItems:"center",gap:12}}><span className="mono" style={{fontWeight:600,color:"rgb(var(--c-charcoal))"}}>{value}</span><span style={{width:10,height:10,borderRadius:999,background:color,display:"inline-block"}}/></div>
  </div>;
}
// Tanda "?" berisi penjelasan istilah. Klik/tap untuk membuka (bisa di HP), Esc atau klik lagi untuk menutup.
function HelpTip({ text, label }) {
  const [pos, setPos] = React.useState(null);
  const id = React.useId();
  React.useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => { window.removeEventListener("scroll", close, true); window.removeEventListener("resize", close); };
  }, [pos]);
  const toggle = (e) => {
    e.preventDefault();
    if (pos) { setPos(null); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const width = Math.min(260, window.innerWidth - 24);
    setPos({ top: r.bottom + 6, left: Math.max(12, Math.min(r.left - 10, window.innerWidth - width - 12)), width });
  };
  // Posisi fixed supaya tidak terpotong kartu yang overflow:hidden.
  return <span className="wp-calc-tip-wrap">
    <button type="button" className="wp-calc-tip" aria-label={"Penjelasan: " + (label || "")} aria-expanded={!!pos} aria-controls={id} onClick={toggle} onKeyDown={(e)=>{if(e.key==="Escape")setPos(null);}} onBlur={()=>setPos(null)}>?</button>
    {pos&&<span id={id} role="tooltip" className="wp-calc-tip-pop" style={{ top: pos.top, left: pos.left, width: pos.width }}>{text}</span>}
  </span>;
}
// Kelompok form bernomor (langkah 1, 2, 3 ...) seperti di mockup kalkulator.
function FormStep({ n, title, desc, help, aside, children }) {
  return <section className="wp-calc-step">
    <div className="wp-calc-step-head"><span className="wp-calc-step-n">{n}</span><div className="min-w-0" style={{ flex: 1 }}><h4>{title}{help&&<HelpTip text={help} label={title}/>}</h4>{desc&&<p>{desc}</p>}</div>{aside&&<div style={{ flex: "none" }}>{aside}</div>}</div>
    <div className="wp-calc-step-body">{children}</div>
  </section>;
}
// Tombol cepat untuk mengisi angka (mis. DP 10/20/30%, tambahan +500 rb).
function QuickChips({ items, active }) {
  return <div className="wp-calc-chips">{items.map((item)=><button key={item.label} type="button" className={"wp-calc-chip"+(active!==undefined&&active===item.value?" on":"")} onClick={item.onClick}>{item.label}</button>)}</div>;
}
// Bulan & tahun sekitar N bulan dari sekarang, untuk "perkiraan lunas/tercapai".
function monthFromNow(months, isId) {
  if (!Number.isFinite(months) || months < 0) return "";
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + Math.round(months));
  return d.toLocaleDateString(isId ? "id-ID" : "en-US", { month: "long", year: "numeric" });
}
function Card({children,style}) { return <div className="wp-calc-card" style={{background:"var(--calc-card)",border:"1px solid var(--calc-border)",borderRadius:20,padding:"18px",overflow:"hidden",boxShadow:"none",backgroundClip:"padding-box",...style}}>{children}</div>; }

function CalculatorBody({ id, onSaveResult, onNavigate }) {
  switch (id) {
    case "checkup": return <CheckupCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "rumah": return <RumahCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "edu": return <EduCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "pension": return <PensionCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "warisan": return <WarisanCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "haji": return <HajiCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "zakat": return <ZakatCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "invest": return <InvestCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "insurance": return <InsuranceCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "debt-payoff": return <DebtPayoffCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    default: return <CheckupCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
  }
}

// ============================================================
// 1. FINANCIAL CHECKUP
// ============================================================
function CheckupCalc({ onSaveResult, onNavigate }) {
  const { totalIncome, totalExpense, assets, isRealData, month } = useFinanceData();
  const [language, setLanguage] = React.useState(getAppLanguage());
  // Mulai kosong: customer menambahkan pinjamannya sendiri. Dulu ada contoh
  // KPR Rp5,5 jt + kendaraan Rp1,5 jt yang ikut dihitung ke skor.
  const [loans, setLoans] = React.useState([]);
  const [readiness, setReadiness] = React.useState(65);
  const [protectionScore, setProtectionScore] = React.useState(0);
  const [hasProtectionScore, setHasProtectionScore] = React.useState(false);
  const [showGradeInfo, setShowGradeInfo] = React.useState(false);
  const isId = language === "id";
  const finite = (v) => Number.isFinite(Number(v)) ? Number(v) : 0;
  const money = (v) => new Intl.NumberFormat(isId ? "id-ID" : "en-US", { maximumFractionDigits: 0 }).format(finite(v));
  const decimal = (v) => new Intl.NumberFormat(isId ? "id-ID" : "en-US", { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(finite(v));
  const percent = (v) => decimal(v) + "%";

  React.useEffect(() => {
    const updateLanguage = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", updateLanguage);
    return () => window.removeEventListener("wealthplanner:language-changed", updateLanguage);
  }, []);
  React.useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem("wp-calc-insurance") || "null");
      const valid = stored && Number.isFinite(Number(stored.protectionScore));
      setProtectionScore(valid ? Math.min(20, Math.max(0, Number(stored.protectionScore))) : 0);
      setHasProtectionScore(!!valid);
    } catch { setProtectionScore(0); setHasProtectionScore(false); }
  }, []);

  // Angka akun (sumber asli) + nilai simulasi "bagaimana kalau" yang bisa diubah customer.
  // Simulasi hanya ada di halaman ini; data di akun/Sheet tidak berubah.
  const accountIncome = Math.max(0, finite(isRealData ? totalIncome : 0));
  const accountExpenses = Math.max(0, finite(isRealData ? totalExpense : 0));
  const accountCash = isRealData ? (assets?.liquidAssets || []).reduce((s, x) => s + Math.max(0, finite(x?.value)), 0) : 0;
  const [simIncome, setSimIncome] = React.useState(null);
  const [simExpenses, setSimExpenses] = React.useState(null);
  const [simCash, setSimCash] = React.useState(null);
  const income = Math.max(0, finite(simIncome ?? accountIncome));
  const expenses = Math.max(0, finite(simExpenses ?? accountExpenses));
  const cash = Math.max(0, finite(simCash ?? accountCash));
  // Tanpa login tidak ada data akun: angka diisi manual, jadi bukan "simulasi".
  const isGuest = !getStoredToken();
  const isSimulation = !isGuest && (income !== accountIncome || expenses !== accountExpenses || cash !== accountCash);
  const resetSimulation = () => { setSimIncome(null); setSimExpenses(null); setSimCash(null); };
  // Tanpa pemasukan/pengeluaran, skor tidak bermakna: tampilkan keadaan kosong.
  const hasBaseline = income > 0 || expenses > 0;
  const investments = isRealData ? (assets?.investmentAssets || []).reduce((s, x) => s + Math.max(0, finite(x?.value)), 0) : 0;
  const safeLoans = loans.map((l) => ({ ...l, payment: Math.max(0, finite(l.payment)), years: Math.min(50, Math.max(0, finite(l.years))), principal: Math.max(0, finite(l.principal)) }));
  const totalPayments = safeLoans.reduce((s, l) => s + l.payment, 0);
  const debtOutstanding = safeLoans.reduce((s, l) => s + l.principal, 0);
  // Rumus skor (tidak diubah), dibungkus agar bisa dihitung untuk angka akun dan angka simulasi.
  const scoreFor = (income, expenses, cash) => {
    const dsr = income > 0 ? totalPayments / income * 100 : totalPayments > 0 ? 100 : 0;
    const emergencyMonths = expenses > 0 ? cash / expenses : 0;
    const savingRate = income > 0 ? Math.max(0, (income - expenses) / income * 100) : 0;
    const emergencyPoints = Math.round(Math.min(1, emergencyMonths / 6) * 20);
    const dsrPoints = Math.round(dsr <= 20 ? 20 : dsr <= 30 ? 20 - (dsr - 20) * .6 : dsr <= 40 ? 14 - (dsr - 30) * .6 : dsr < 50 ? 8 - (dsr - 40) * .8 : 0);
    const savingPoints = Math.round(Math.min(1, savingRate / 25) * 20);
    const insurancePoints = Math.round(protectionScore);
    const readinessPoints = Math.round(Math.min(100, Math.max(0, finite(readiness))) / 100 * 20);
    const score = [emergencyPoints, dsrPoints, savingPoints, insurancePoints, readinessPoints].reduce((s, v) => s + Math.min(20, Math.max(0, finite(v))), 0);
    return { dsr, emergencyMonths, savingRate, emergencyPoints, dsrPoints, savingPoints, insurancePoints, readinessPoints, score };
  };
  const { dsr, emergencyMonths, savingRate, emergencyPoints, dsrPoints, savingPoints, insurancePoints, readinessPoints, score } = scoreFor(income, expenses, cash);
  const accountScore = (accountIncome > 0 || accountExpenses > 0) ? scoreFor(accountIncome, accountExpenses, accountCash).score : null;
  const grade = score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : score >= 40 ? "D" : "E";
  const gradeName = (isId ? { A: "Sangat Sehat", B: "Baik", C: "Sehat", D: "Waspada", E: "Kritis" } : { A: "Excellent", B: "Good", C: "Healthy", D: "Needs attention", E: "Critical" })[grade];
  const nextThreshold = score < 70 ? 70 : score < 85 ? 85 : null;
  const pointsToNext = nextThreshold === null ? 0 : nextThreshold - score;
  const dsrStatus = dsr <= 30 ? (isId ? "Sehat" : "Healthy") : dsr <= 40 ? (isId ? "Waspada" : "Caution") : (isId ? "Tinggi" : "High");

  React.useEffect(() => {
    try { window.localStorage.setItem("wp-calc-checkup", JSON.stringify({ debtOutstanding })); } catch { /* storage unavailable */ }
  }, [debtOutstanding]);

  const updateLoan = (id, key, value) => setLoans((prev) => prev.map((l) => l.id === id ? { ...l, [key]: value } : l));
  const addLoan = () => setLoans((prev) => prev.length >= 10 ? prev : [...prev, { id: "loan-" + Date.now() + "-" + prev.length, name: "", payment: 0, years: 0, principal: 0 }]);
  const inputStyle = { width: "100%", minWidth: 0, boxSizing: "border-box", padding: "10px", border: "1px solid rgb(var(--c-border))", borderRadius: 10, background: "rgb(var(--c-surface))", color: "rgb(var(--c-charcoal))", fontSize: 13 };
  const labelStyle = { display: "block", fontSize: 11, fontWeight: 600, color: "rgb(var(--c-muted))", marginBottom: 5 };
  const chipStyle = { border: "1px solid rgb(var(--c-border))", background: "rgb(var(--c-surface))", color: "rgb(var(--c-charcoal))", borderRadius: 999, padding: "5px 10px", fontSize: 12, fontWeight: 600, cursor: "pointer" };
  const rows = [
    { key: "emergency", label: isId ? "Dana darurat" : "Emergency fund", value: decimal(emergencyMonths) + (isId ? " bulan" : " months"), points: emergencyPoints, hint: isId ? "Target 6 bulan pengeluaran" : "Target: 6 months of expenses" },
    { key: "dsr", label: isId ? "Rasio cicilan (DSR)" : "Debt service ratio (DSR)", value: percent(dsr), points: dsrPoints, hint: isId ? "Idealnya maksimal 30% penghasilan" : "Ideally no more than 30% of income" },
    { key: "saving", label: isId ? "Tingkat menabung" : "Savings rate", value: percent(savingRate), points: savingPoints, hint: isId ? "Target 25% atau lebih" : "Target: 25% or higher" },
    { key: "insurance", label: isId ? "Proteksi asuransi" : "Insurance protection", value: insurancePoints + "/20", points: insurancePoints, hint: hasProtectionScore ? (isId ? "Berdasarkan skor proteksi tersimpan" : "Based on saved protection score") : (isId ? "Belum dihitung di kalkulator Proteksi" : "Not yet calculated in Protection calculator") },
    { key: "readiness", label: isId ? "Kesiapan finansial" : "Financial readiness", value: Math.round(readiness) + "%", points: readinessPoints, hint: isId ? "Penilaian kesiapan finansialmu" : "Your self-assessed financial readiness" },
  ];

  // Saran langkah berikutnya: 2 komponen dengan poin terendah (di bawah 20), angka dari target yang sama dengan rincian skor.
  const checkupNext = !hasBaseline ? [] : (() => {
    const tips = [];
    rows.map((row) => row).sort((a, b) => a.points - b.points).slice(0, 2).forEach((row) => {
      if (row.points >= 20) return;
      if (row.key === "emergency") tips.push(isId ? <>Tambah dana darurat <b>Rp {money(Math.max(0, 6 * expenses - cash))}</b> lagi supaya cukup untuk 6 bulan pengeluaran.</> : <>Add <b>Rp {money(Math.max(0, 6 * expenses - cash))}</b> to your emergency fund to cover 6 months of expenses.</>);
      if (row.key === "dsr") tips.push(isId ? <>Jaga total cicilan di bawah <b>Rp {money(income * .3)}/bulan</b> (30% penghasilan). Sekarang Rp {money(totalPayments)}.</> : <>Keep total installments under <b>Rp {money(income * .3)}/month</b> (30% of income). Now Rp {money(totalPayments)}.</>);
      if (row.key === "saving") tips.push(isId ? <>Supaya bisa menabung 25%, jaga pengeluaran maksimal <b>Rp {money(income * .75)}/bulan</b>. Sekarang Rp {money(expenses)}.</> : <>To save 25%, keep spending at most <b>Rp {money(income * .75)}/month</b>. Now Rp {money(expenses)}.</>);
      if (row.key === "insurance") tips.push(hasProtectionScore ? (isId ? "Cek kekurangan uang pertanggungan di kalkulator Asuransi." : "Check your coverage gap in the Insurance calculator.") : (isId ? "Hitung skor proteksimu di kalkulator Asuransi; hasilnya otomatis masuk ke skor ini." : "Calculate your protection score in the Insurance calculator; it feeds into this score automatically."));
      if (row.key === "readiness") tips.push(isId ? "Buat target dengan nominal dan tanggal di menu Target untuk menaikkan kesiapan." : "Create goals with an amount and date in Goals to raise your readiness.");
    });
    if (!tips.length) tips.push(isId ? "Semua komponen sudah penuh. Pertahankan dan cek ulang tiap bulan." : "Every component is full. Keep it up and check again each month.");
    return tips;
  })();

  return <CalcLayout nextSteps={checkupNext} inputs={<div style={{ display: "grid", gap: 16 }}>
    <FormStep n={1} title={isGuest ? (isId ? "Pemasukan, pengeluaran, dan kas" : "Income, expenses, and cash") : (isId ? "Data dari akunmu" : "Your account data")} aside={isGuest ? null : <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 9px", borderRadius: 999, background: isSimulation ? "rgb(var(--c-cream))" : "rgb(var(--c-forest-50))", color: isSimulation ? "rgb(var(--c-charcoal))" : "rgb(var(--c-accent-text))", border: "1px solid rgb(var(--c-border))" }}>{isSimulation ? (isId ? "Mode simulasi" : "Simulation") : (isRealData ? (isId ? "Dari akun · " : "From account · ") + month : (isId ? "Akun belum tersambung" : "Account not connected"))}</span>}>
      <div style={{ fontSize: 11.5, color: "rgb(var(--c-muted))", lineHeight: 1.55 }}>{isGuest ? (isId ? "Isi angka rata-rata per bulan. Perkiraan juga boleh." : "Enter your monthly averages. Estimates are fine.") : isId ? "Terisi otomatis dari Dashboard. Ubah angkanya untuk simulasi \u201cbagaimana kalau\u201d; data asli di akunmu tidak ikut berubah." : "Filled in from your Dashboard. Change the numbers for a \u201cwhat if\u201d simulation; your account data stays unchanged."}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
        <div>
          <NumberInput label={isId ? "Pemasukan per bulan" : "Monthly income"} prefix="Rp" value={income} onChange={(v) => setSimIncome(v)} />
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>{[10, 20].map((pct) => <button key={pct} type="button" onClick={() => setSimIncome(Math.round(income * (1 + pct / 100)))} style={chipStyle}>{isId ? "Naik " : "Up "}{pct}%</button>)}</div>
        </div>
        <div>
          <NumberInput label={isId ? "Pengeluaran per bulan" : "Monthly expenses"} prefix="Rp" value={expenses} onChange={(v) => setSimExpenses(v)} />
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>{[10, 20].map((pct) => <button key={pct} type="button" onClick={() => setSimExpenses(Math.round(expenses * (1 - pct / 100)))} style={chipStyle}>{isId ? "Hemat " : "Cut "}{pct}%</button>)}</div>
        </div>
      </div>
      <NumberInput label={isId ? "Kas & tabungan (wallet likuid)" : "Cash & savings (liquid wallets)"} prefix="Rp" value={cash} onChange={(v) => setSimCash(v)} />
      {isSimulation && <button type="button" onClick={resetSimulation} style={{ width: "100%", padding: 11, borderRadius: 11, border: "1px dashed rgb(var(--c-border))", background: "transparent", color: "rgb(var(--c-accent-text))", fontWeight: 700, cursor: "pointer" }}>↺ {isId ? "Kembalikan ke data akun" : "Reset to account data"}</button>}
    </FormStep>
    <FormStep n={2} title={isId ? "Cicilan dan utang" : "Loans and debt"} desc={isId ? "Masukkan semua cicilan yang rutin kamu bayar: KPR, kendaraan, paylater, kartu kredit. (" + loans.length + "/10)" : "Add every installment you pay regularly: mortgage, vehicle, paylater, credit card. (" + loans.length + "/10)"}>
      <div>
      {safeLoans.map((loan, index) => <div key={loan.id} style={{ padding: "12px 0", borderBottom: "1px dashed rgb(var(--c-border))" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>
          <input aria-label={isId ? "Nama pinjaman " + (index + 1) : "Loan name " + (index + 1)} value={loan.name} onChange={(e) => updateLoan(loan.id, "name", e.target.value)} placeholder={isId ? "Nama pinjaman" : "Loan name"} style={inputStyle}/>
          <button type="button" onClick={() => setLoans((prev) => prev.filter((l) => l.id !== loan.id))} aria-label={isId ? "Hapus pinjaman" : "Remove loan"} style={{ border: "1px solid rgb(var(--c-border))", background: "rgb(var(--c-surface))", color: "rgb(var(--c-muted))", borderRadius: 9, padding: "9px 10px", cursor: "pointer", whiteSpace: "nowrap", fontSize: 11 }}>{isId ? "Hapus" : "Remove"}</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 9 }}>
          <div><label style={labelStyle}>{isId ? "Cicilan/bulan" : "Monthly payment"}</label><NumberInput label="" prefix="Rp" value={loan.payment} onChange={(v) => updateLoan(loan.id, "payment", v)} step={100000}/></div>
          <div><label style={labelStyle}>{isId ? "Sisa tenor" : "Remaining term"}</label><NumberInput label="" value={loan.years} onChange={(v) => updateLoan(loan.id, "years", Math.min(50, Math.max(0, v)))} suffix={isId ? "th" : "yrs"} step={1}/></div>
          <div style={{ gridColumn: "1 / -1" }}><label style={labelStyle}>{isId ? "Sisa pokok utang" : "Outstanding principal"}</label><NumberInput label="" prefix="Rp" value={loan.principal} onChange={(v) => updateLoan(loan.id, "principal", v)} step={5000000}/></div>
        </div>
      </div>)}
      <button type="button" onClick={addLoan} disabled={loans.length >= 10} style={{ marginTop: 12, width: "100%", padding: 11, borderRadius: 11, border: "1px dashed rgb(var(--c-border))", background: "transparent", color: "rgb(var(--c-accent-text))", fontWeight: 700, cursor: loans.length >= 10 ? "not-allowed" : "pointer", opacity: loans.length >= 10 ? .5 : 1 }}>+ {isId ? "Tambah pinjaman" : "Add loan"}</button>
      <div style={{ marginTop: 14, padding: 14, borderRadius: 14, background: "rgb(var(--c-forest-50))", border: "1px solid rgb(var(--c-forest-100))" }}>
        <div style={{ fontSize: 11, color: "rgb(var(--c-muted))" }}>{isId ? "Total cicilan per bulan" : "Total monthly payments"}</div><div style={{ fontSize: 22, fontWeight: 800, color: "rgb(var(--c-charcoal))", marginTop: 4 }}>Rp {money(totalPayments)}</div>
        <div className="row-between" style={{ marginTop: 10, gap: 8, fontSize: 12 }}><span className="wp-calc-label-row">DSR · {percent(dsr)}<HelpTip label="DSR" text={isId ? "DSR (debt service ratio) = total cicilan per bulan dibagi penghasilan per bulan. Kalkulator ini memberi nilai penuh bila DSR 20% atau kurang, dan menandai di atas 30% sebagai batas yang perlu diwaspadai." : "DSR (debt service ratio) = total monthly installments divided by monthly income. This calculator gives full points at 20% or less and flags anything above 30% as a level to watch."}/></span><strong style={{ color: "rgb(var(--c-accent-text))" }}>{dsrStatus}</strong></div>
        <div style={{ height: 8, background: "rgb(var(--c-border))", borderRadius: 99, position: "relative", marginTop: 9 }}><div style={{ height: "100%", width: Math.min(100, Math.max(0, dsr)) + "%", background: dsr <= 30 ? "rgb(var(--c-accent))" : dsr <= 40 ? "rgb(var(--c-muted))" : "rgb(var(--c-down))", borderRadius: 99 }}/><div aria-hidden="true" style={{ position: "absolute", left: "30%", top: -3, height: 14, borderLeft: "2px solid rgb(var(--c-charcoal))" }}/></div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "rgb(var(--c-muted))", marginTop: 5 }}><span>0%</span><span>30%</span><span>100%</span></div>
      </div>
      </div>
    </FormStep>
    <FormStep n={3} title={isId ? "Kesiapan finansial" : "Financial readiness"} desc={isId ? "Hal yang tidak terlihat di transaksi." : "Something your transactions don't show."}>
    <div>
      <div className="row-between" style={{ marginBottom: 8 }}><span className="wp-calc-label-row"><label htmlFor="checkup-readiness" style={{ fontWeight: 700, fontSize: 13 }}>{isId ? "Seberapa siap kamu mencapai tujuan finansial?" : "How ready are you to reach your financial goals?"}</label><HelpTip label={isId ? "Kesiapan finansial" : "Financial readiness"} text={isId ? "Penilaian pribadimu. 0% = belum punya rencana sama sekali, 100% = semua tujuan sudah punya dana dan jadwal." : "Your own assessment. 0% = no plan at all, 100% = every goal already has funding and a schedule."}/></span><strong style={{ color: "rgb(var(--c-accent-text))" }}>{Math.round(readiness)}%</strong></div>
      <input id="checkup-readiness" aria-label={isId ? "Kesiapan finansial" : "Financial readiness"} type="range" min="0" max="100" step="5" value={readiness} onChange={(e) => setReadiness(Number(e.target.value))} style={{ width: "100%", accentColor: "rgb(var(--c-accent))" }}/>
      <div style={{ fontSize: 11, color: "rgb(var(--c-muted))", lineHeight: 1.5 }}>{isId ? "Geser sesuai penilaianmu terhadap kesiapan mencapai tujuan finansial." : "Adjust based on how ready you feel to reach your financial goals."}</div>
    </div>
    </FormStep>
  </div>} results={<div style={{ display: "grid", gap: 16, minWidth: 0 }}>
    {!hasBaseline ? <div style={{ background: "rgb(var(--c-forest-50))", border: "1px solid rgb(var(--c-forest-100))", borderRadius: 24, padding: 20, textAlign: "center" }}>
      <div style={{ fontSize: 11, letterSpacing: ".08em", fontWeight: 700, color: "rgb(var(--c-muted))" }}>{isId ? "SKOR KEUANGANMU" : "YOUR FINANCIAL SCORE"}</div>
      <div style={{ marginTop: 8, fontSize: 18, fontWeight: 800, color: "rgb(var(--c-charcoal))" }}>{isId ? "Belum ada data" : "No data yet"}</div>
      <p style={{ margin: "8px auto 14px", maxWidth: 420, fontSize: 12, lineHeight: 1.6, color: "rgb(var(--c-muted))" }}>{isGuest ? (isId ? "Isi pemasukan, pengeluaran, dan kas di bagian Input untuk melihat skormu. Tambahkan cicilan jika ada." : "Fill in your income, expenses, and cash in the Input section to see your score. Add any loans you have.") : isId ? "Skor dihitung dari pemasukan, pengeluaran, dan saldo kas bulan ini. Catat transaksi pertamamu, lalu tambahkan cicilan di sebelah kiri jika ada." : "The score uses this month's income, expenses, and cash balance. Record your first transaction, then add any loans on the left."}</p>
      {!isGuest && <Link to="/transaction" style={{ display: "inline-block", padding: "10px 16px", borderRadius: 12, background: "rgb(var(--c-forest-800))", color: "#fff", fontWeight: 700, fontSize: 13, textDecoration: "none" }}>{isId ? "Catat transaksi" : "Record a transaction"} →</Link>}
    </div> : <>
    <div style={{ background: "rgb(var(--c-forest-50))", border: "1px solid rgb(var(--c-forest-100))", borderRadius: 24, padding: 20, overflow: "hidden" }}>
      <div className="row-between" style={{ alignItems: "flex-start", gap: 10 }}><div><div style={{ fontSize: 11, letterSpacing: ".08em", fontWeight: 700, color: "rgb(var(--c-muted))" }}>{isId ? "SKOR KEUANGANMU" : "YOUR FINANCIAL SCORE"}</div><div style={{ marginTop: 6, fontSize: 15, fontWeight: 700, color: "rgb(var(--c-charcoal))" }}>{gradeName}</div></div><div style={{ display: "flex", alignItems: "center", gap: 8 }}><div style={{ fontSize: 48, lineHeight: 1, fontWeight: 800, color: "rgb(var(--c-accent-text))" }}>{grade}</div><button type="button" aria-expanded={showGradeInfo} aria-label={isId ? "Penjelasan nilai" : "Grade explanation"} onClick={() => setShowGradeInfo((v) => !v)} style={{ width: 25, height: 25, borderRadius: "50%", border: "1px solid rgb(var(--c-border))", background: "rgb(var(--c-surface))", color: "rgb(var(--c-charcoal))", cursor: "pointer" }}>!</button></div></div>
      {showGradeInfo && <p style={{ fontSize: 12, lineHeight: 1.6, color: "rgb(var(--c-muted))", margin: "10px 0 0" }}>{isId ? "A: sangat sehat (85–100); B: baik (70–84); C: sehat (55–69); D: perlu perhatian (40–54); E: kritis (di bawah 40)." : "A: excellent (85–100); B: good (70–84); C: healthy (55–69); D: needs attention (40–54); E: critical (below 40)."}</p>}
      <div style={{ display: "flex", justifyContent: "center", margin: "16px auto 8px" }}><svg width="170" height="170" viewBox="0 0 170 170" role="img" aria-label={isId ? "Skor " + score + " dari 100" : "Score " + score + " out of 100"}><circle cx="85" cy="85" r="72" fill="none" stroke="rgb(var(--c-border))" strokeWidth="14"/><circle cx="85" cy="85" r="72" fill="none" stroke="rgb(var(--c-accent))" strokeWidth="14" strokeLinecap="round" strokeDasharray={(score / 100 * 452.4) + " 452.4"} transform="rotate(-90 85 85)"/><text x="85" y="82" textAnchor="middle" fontSize="38" fontWeight="800" fill="rgb(var(--c-accent-text))">{score}</text><text x="85" y="106" textAnchor="middle" fontSize="13" fill="rgb(var(--c-muted))">/100</text></svg></div>
      <div style={{ textAlign: "center", fontSize: 12, color: "rgb(var(--c-muted))" }}>{nextThreshold === null ? (isId ? "Grade tertinggi — pertahankan!" : "Top grade — keep it up!") : (isId ? "Butuh " + pointsToNext + " poin lagi untuk grade " + (nextThreshold === 70 ? "B" : "A") + "." : pointsToNext + " more points to grade " + (nextThreshold === 70 ? "B" : "A") + ".")}</div>
    </div>
    <div style={{ border: "1px solid rgb(var(--c-border))", borderRadius: 18, padding: 16 }}><h4 style={{ margin: "0 0 14px", color: "rgb(var(--c-charcoal))" }}>{isId ? "Rincian skor" : "Score breakdown"}</h4><div style={{ display: "grid", gap: 15 }}>{rows.map((row) => <div key={row.key}><div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}><span style={{ fontSize: 12, fontWeight: 700, color: "rgb(var(--c-charcoal))" }}>{row.label}</span><span style={{ fontSize: 12, fontWeight: 800, color: "rgb(var(--c-accent-text))", whiteSpace: "nowrap" }}>{row.value} · {row.points}/20</span></div><div style={{ height: 7, borderRadius: 99, background: "rgb(var(--c-border))", marginTop: 7, overflow: "hidden" }}><div style={{ height: "100%", width: (row.points / 20 * 100) + "%", background: row.points / 20 >= .8 ? "rgb(var(--c-accent))" : row.points / 20 >= .5 ? "rgb(var(--c-muted))" : "rgb(var(--c-down))", borderRadius: 99 }}/></div><div style={{ marginTop: 4, fontSize: 10, color: "rgb(var(--c-muted))" }}>{row.hint}</div></div>)}</div></div>
    </>}
    <div style={{ padding: 15, borderRadius: 14, background: "rgb(var(--c-cream))", border: "1px solid rgb(var(--c-border))", fontSize: 12, lineHeight: 1.6, color: "rgb(var(--c-charcoal))" }}><strong>{isId ? "Tahukah kamu?" : "Did you know?"}</strong><div style={{ marginTop: 5 }}>{isId ? "Kesehatan finansial bukan hanya soal besarnya penghasilan, tetapi juga kemampuan mengelola cicilan, menyiapkan dana darurat, dan menjaga proteksi." : "Financial health is not just about income; it also depends on managing debt, building an emergency fund, and maintaining protection."}</div></div>
    <a href="https://www.wealthplanner.id/konsultasiasuransi" target="_blank" rel="noopener noreferrer" style={{ display: "block", textAlign: "center", padding: "14px 16px", borderRadius: 14, background: "rgb(var(--c-forest-800))", color: "#fff", fontWeight: 700, textDecoration: "none" }}>{isId ? "Diskusikan rencana keuanganmu" : "Discuss your financial plan"} →</a>
  </div>} onSave={() => onSaveResult({ id: "checkup", title: isId ? "Pemeriksaan Kesehatan Keuangan" : "Financial Check-Up", value: !hasBaseline ? (isId ? "Belum ada data" : "No data yet") : (isId ? "Skor " + score + "/100 · " + grade : "Score " + score + "/100 · " + grade) + (isSimulation ? (isId ? " (simulasi)" : " (simulation)") : ""), plan: { type: "cashflow", targetAmount: 0, monthlyAmount: income, preparedAssets: cash + investments, timeframe: 1 } })} onNavigate={onNavigate} primaryResults={hasBaseline?[{label:isId?"SKOR KESEHATAN KEUANGAN":"FINANCIAL HEALTH SCORE",value:score+"/100",sub:"Grade "+grade+" · "+gradeName+(isSimulation&&accountScore!==null?(isId?" · simulasi (skor asli "+accountScore+")":" · simulation (actual score "+accountScore+")"):"")},{label:isId?"DANA DARURAT":"EMERGENCY FUND",value:decimal(emergencyMonths)+(isId?" bulan":" months"),sub:isId?"Cakupan pengeluaran bulanan":"Monthly expense coverage"}]:[{label:isId?"SKOR KESEHATAN KEUANGAN":"FINANCIAL HEALTH SCORE",value:"—",sub:isId?"Belum ada data bulan ini":"No data this month yet"}]}
      calcId="checkup" relatedId="checkup"/>;
}

// ============================================================
// 2. PELUNASAN UTANG
// ============================================================
function DebtPayoffCalc({ onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => {
    const update = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", update);
    return () => window.removeEventListener("wealthplanner:language-changed", update);
  }, []);
  const isId = language === "id";

  const [outstanding, setOutstanding] = React.useState(800000000);
  const [monthlyPayment, setMonthlyPayment] = React.useState(5503098);
  const [interestRate, setInterestRate] = React.useState(8);
  const [extraPayment, setExtraPayment] = React.useState(0);

  const finite = (v) => Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0;
  const principal = finite(outstanding);
  const payment = finite(monthlyPayment);
  const annualRate = finite(interestRate);
  const extra = finite(extraPayment);
  const monthlyRate = annualRate / 100 / 12;
  const totalMonthly = payment + extra;

  const payoffMonths = React.useMemo(() => {
    if (principal <= 0) return 0;
    if (totalMonthly <= 0) return Infinity;
    if (monthlyRate === 0) return Math.ceil(principal / totalMonthly);
    if (totalMonthly <= principal * monthlyRate) return Infinity;
    const months = -Math.log(1 - (principal * monthlyRate) / totalMonthly) / Math.log(1 + monthlyRate);
    return Math.ceil(months);
  }, [principal, totalMonthly, monthlyRate]);

  const interestTotal = payoffMonths === Infinity
    ? Infinity
    : Math.max(0, payoffMonths * totalMonthly - principal);

  const baseMonths = React.useMemo(() => {
    if (principal <= 0) return 0;
    if (payment <= 0) return Infinity;
    if (monthlyRate === 0) return Math.ceil(principal / payment);
    if (payment <= principal * monthlyRate) return Infinity;
    return Math.ceil(-Math.log(1 - (principal * monthlyRate) / payment) / Math.log(1 + monthlyRate));
  }, [principal, payment, monthlyRate]);

  const savedMonths = Number.isFinite(baseMonths) && Number.isFinite(payoffMonths)
    ? Math.max(0, baseMonths - payoffMonths)
    : 0;

  const money = (v) => Number.isFinite(v) ? formatIDR(Math.round(v)) : (isId ? "Tidak lunas" : "Not paid off");
  const duration = (months) => {
    if (!Number.isFinite(months)) return isId ? "Tidak lunas dengan pembayaran ini" : "Not paid off at this payment";
    const years = Math.floor(months / 12);
    const rem = months % 12;
    return years > 0 ? `${years} ${isId ? "thn" : "yr"} ${rem} ${isId ? "bln" : "mo"}` : `${rem} ${isId ? "bln" : "mo"}`;
  };

  return (
    <CalcLayout
      inputs={
        <>
          <FormStep n={1} title={isId ? "Utangmu sekarang" : "Your debt today"} desc={isId ? "Lihat angka ini di tagihan atau aplikasi bank." : "Find these numbers on your statement or banking app."}>
          <NumberInput label={isId ? "Sisa pokok utang" : "Outstanding debt"} prefix="Rp" value={outstanding} onChange={setOutstanding} step={1000000} hint={isId ? "Sisa pokok, bukan total tagihan awal" : "Remaining principal, not the original amount"} />
          <NumberInput label={isId ? "Cicilan bulanan saat ini" : "Current monthly payment"} prefix="Rp" value={monthlyPayment} onChange={setMonthlyPayment} step={100000} />
          <Slider label={isId ? "Bunga efektif tahunan" : "Effective annual interest rate"} help={isId ? "Bunga efektif dihitung dari sisa pokok yang belum dibayar, jadi porsi bunga mengecil seiring utang berkurang. Lihat angkanya di perjanjian kredit atau aplikasi bank. Kalau yang tertulis bunga per bulan, kalikan 12." : "Effective interest is charged on the remaining principal, so the interest portion shrinks as the debt goes down. Check your loan agreement or banking app. If only a monthly rate is shown, multiply it by 12."} value={interestRate} onChange={setInterestRate} min={0} max={30} step={0.1} format={(v) => `${Number(v).toLocaleString(isId ? "id-ID" : "en-US", { maximumFractionDigits: 1 })}%`} />
          </FormStep>
          <FormStep n={2} title={isId ? "Mau bayar lebih?" : "Want to pay more?"} desc={isId ? "Tambahan kecil tiap bulan langsung memotong pokok utang." : "A small extra each month goes straight to the principal."}>
          <div>
          <NumberInput label={isId ? "Tambahan pembayaran per bulan" : "Extra monthly payment"} prefix="Rp" value={extraPayment} onChange={setExtraPayment} step={100000} hint={isId ? "Masukkan tambahan yang sanggup dialokasikan untuk mempercepat pelunasan." : "Enter the extra amount you can allocate to accelerate payoff."} />
          <QuickChips active={extra} items={[250000, 500000, 1000000, 2000000].map((v) => ({ value: v, label: "+" + (v >= 1000000 ? (v / 1000000) + (isId ? " jt" : "M") : (v / 1000) + (isId ? " rb" : "k")), onClick: () => setExtraPayment(v) }))} />
          </div>
          </FormStep>
        </>
      }
      results={
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, marginBottom: 10 }}>
            <ResultTile label={isId ? "LAMA PELUNASAN" : "PAYOFF TIME"} value={duration(payoffMonths)} sub={isId ? "Dengan pembayaran saat ini" : "With current payment"} />
            <ResultTile label={isId ? "TOTAL BUNGA" : "TOTAL INTEREST"} value={money(interestTotal)} sub={isId ? "Estimasi sepanjang periode" : "Estimated over the payoff period"} />
          </div>
          <Card style={{ marginTop: 10, padding: 14, gap: 10 }}>
            <h4 style={{ margin: 0, color: "rgb(var(--c-forest-800))" }}>{isId ? "Dampak Pembayaran Tambahan" : "Impact of Extra Payment"}</h4>
            <BreakdownRow label={isId ? "Cicilan + tambahan" : "Payment + extra"} value={money(totalMonthly)} highlight />
            <BreakdownRow label={isId ? "Waktu lebih cepat" : "Time saved"} value={savedMonths ? duration(savedMonths) : "—"} />
            {Number.isFinite(baseMonths) && Number.isFinite(payoffMonths) && baseMonths > payoffMonths && (
              <BreakdownRow label={isId ? "Estimasi bunga yang dihemat" : "Estimated interest saved"} value={money(Math.max(0, (baseMonths * payment - principal) - interestTotal))} />
            )}
            {extra > 0 && Number.isFinite(payoffMonths) && <div style={{ display: "grid", gap: 12, marginTop: 6 }}>
              {[
                { label: (isId ? "Cicilan biasa · Rp " : "Regular payment · Rp ") + formatIDR(Math.round(payment)), months: baseMonths, interest: Number.isFinite(baseMonths) ? Math.max(0, baseMonths * payment - principal) : Infinity, color: "var(--calc-text)" },
                { label: (isId ? "Dengan tambahan · Rp " : "With extra · Rp ") + formatIDR(Math.round(totalMonthly)), months: payoffMonths, interest: interestTotal, color: "var(--calc-emerald)" },
              ].map((row) => <div key={row.label}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12 }}><span style={{ color: "var(--calc-muted)" }}>{row.label}</span><b style={{ whiteSpace: "nowrap" }}>{duration(row.months)}</b></div>
                <div style={{ height: 8, borderRadius: 99, background: "var(--calc-surface)", marginTop: 6, overflow: "hidden" }}><div style={{ height: "100%", borderRadius: 99, background: row.color, width: (Number.isFinite(row.months) && Number.isFinite(baseMonths) && baseMonths > 0 ? Math.max(4, row.months / baseMonths * 100) : 100) + "%" }}/></div>
                <div style={{ fontSize: 11, color: "var(--calc-muted)", marginTop: 4 }}>{isId ? "Total bunga ± Rp " : "Total interest ± Rp "}{money(row.interest)}</div>
              </div>)}
            </div>}
          </Card>
          <div style={{ marginTop: 10, padding: 12, background: "rgb(var(--c-forest-50))", borderRadius: 12, fontSize: 12, lineHeight: 1.55, color: "rgb(var(--c-forest-800))" }}>
            {isId
              ? "Kalkulator ini menggunakan metode amortisasi sederhana dengan asumsi bunga efektif tetap. Untuk KPR atau pinjaman dengan bunga floating, hasil aktual dapat berbeda."
              : "This calculator uses a simple amortization model assuming a constant effective interest rate. Actual results may differ for floating-rate mortgages or loans."}
          </div>
        </>
      }
      onSave={() => onSaveResult({
        id: "debt-payoff",
        title: isId ? "Pelunasan Utang" : "Debt Payoff",
        value: isId ? `${duration(payoffMonths)} · Rp ${formatIDR(Math.round(totalMonthly))}/bln` : `${duration(payoffMonths)} · Rp ${formatIDR(Math.round(totalMonthly))}/mo`,
        plan: { type: "debt-payoff", targetAmount: principal, monthlyAmount: totalMonthly, timeframe: Number.isFinite(payoffMonths) ? payoffMonths / 12 : 0 },
      })}
      onNavigate={onNavigate}
      primaryResults={[
        { label: isId ? "SISA POKOK UTANG" : "OUTSTANDING DEBT", value: money(principal), sub: isId ? "Saldo yang perlu dilunasi" : "Balance to be repaid" },
        { label: isId ? "PELUNASAN ESTIMASI" : "ESTIMATED PAYOFF", value: duration(payoffMonths), sub: isId ? "Dengan pembayaran saat ini" : "With current payment" }
      ].concat(Number.isFinite(payoffMonths) && payoffMonths > 0 ? [{ label: isId ? "Perkiraan lunas" : "Estimated payoff date", value: monthFromNow(payoffMonths, isId), sub: isId ? "Dihitung dari bulan ini" : "Counted from this month" }] : [])
        .concat(extra > 0 && Number.isFinite(payoffMonths) ? [{ label: isId ? "Tanpa tambahan, lunas dalam" : "Without extra, paid off in", value: duration(baseMonths), sub: savedMonths > 0 ? (isId ? "Tambahan membuatmu lunas " + duration(savedMonths) + " lebih cepat" : "The extra makes you debt-free " + duration(savedMonths) + " sooner") : undefined }] : [])}
      nextSteps={!Number.isFinite(payoffMonths)
        ? [isId ? <>Pembayaranmu belum menutup bunga bulanan, jadi utang tidak berkurang. Bayar di atas <b>Rp {formatIDR(Math.ceil(principal * monthlyRate))}/bulan</b>, atau tanyakan opsi restrukturisasi ke bank.</> : <>Your payment doesn't cover the monthly interest, so the debt never shrinks. Pay more than <b>Rp {formatIDR(Math.ceil(principal * monthlyRate))}/month</b>, or ask your bank about restructuring.</>]
        : principal <= 0 ? []
        : savedMonths > 0
          ? [isId ? <>Atur auto-debit tambahan <b>Rp {formatIDR(Math.round(extra))}</b> di tanggal gajian supaya tidak terlewat.</> : <>Set up an auto-debit of <b>Rp {formatIDR(Math.round(extra))}</b> on payday so you don't miss it.</>,
             isId ? "Kalau punya beberapa utang, arahkan tambahan ke utang dengan bunga tertinggi lebih dulu." : "If you have several debts, put the extra toward the highest-interest one first.",
             isId ? "Tanyakan ke bank apakah ada biaya pelunasan dipercepat sebelum membayar lebih." : "Ask your bank whether there's an early repayment fee before paying more."]
          : [isId ? "Coba isi tambahan pembayaran, mis. +Rp 500 rb, untuk melihat seberapa cepat utang lunas." : "Try an extra payment, e.g. +Rp 500k, to see how much sooner you'd be debt-free.",
             isId ? "Tanyakan ke bank apakah ada biaya pelunasan dipercepat sebelum membayar lebih." : "Ask your bank whether there's an early repayment fee before paying more."]}
      calcId="debt-payoff"
      relatedId="checkup"
    />
  );
}

// ============================================================
// 2. SIMULASI RUMAH (KPR vs Sewa Comparison)
// ============================================================
function RumahCalc({ onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => { const update = () => setLanguage(getAppLanguage()); window.addEventListener("wealthplanner:language-changed", update); return () => window.removeEventListener("wealthplanner:language-changed", update); }, []);
  const isId = language === "id";
  const initialKprMode = new URLSearchParams(window.location.search).get("mode") === "existing" ? "existing" : "new";
  const [kprMode,setKprMode]=React.useState(initialKprMode);
  const [homePrice,setHomePrice]=React.useState(1000000000); const [downPayment,setDownPayment]=React.useState(200000000); const [loanAmount,setLoanAmount]=React.useState(800000000);
  const [outstanding,setOutstanding]=React.useState(650000000); const [remainingYears,setRemainingYears]=React.useState(15); const [currentRate,setCurrentRate]=React.useState(7); const [currentInstallment,setCurrentInstallment]=React.useState(0);
  const [financingType,setFinancingType]=React.useState("conventional"); const [fixedRate,setFixedRate]=React.useState(5.5); const [fixedYears,setFixedYears]=React.useState(5); const [floatingRate,setFloatingRate]=React.useState(9); const [tenor,setTenor]=React.useState(20); const [syariahMargin,setSyariahMargin]=React.useState(5); const [rentalPrice,setRentalPrice]=React.useState(5000000); const [annualRentIncrease,setAnnualRentIncrease]=React.useState(5); const [investmentReturn,setInvestmentReturn]=React.useState(6); const [annualHomeAppreciation,setAnnualHomeAppreciation]=React.useState(0);
  // Skema KPR baru: "standard" = fix & floating (konvensional) / margin flat murabahah (syariah); "tiered" = fix berjenjang / margin berjenjang.
  const [rateScheme,setRateScheme]=React.useState("standard");
  const [convTiers,setConvTiers]=React.useState([{years:2,rate:5},{years:3,rate:7},{years:0,rate:9}]);
  const [syariahTiers,setSyariahTiers]=React.useState([{years:2,rate:6},{years:3,rate:8},{years:0,rate:10}]);
  React.useEffect(()=>{
    const params = new URLSearchParams(window.location.search);
    const planId = params.get("planId");
    if (!planId || !getStoredToken()) return;
    const saved = loadFinancialPlans().find((p:any) => p.id === planId);
    if (!saved) return;
    if (saved.kprMode) setKprMode(saved.kprMode);
    if (saved.financingType) setFinancingType(saved.financingType);
    if (typeof saved.homePrice === "number") setHomePrice(saved.homePrice);
    if (typeof saved.downPayment === "number") setDownPayment(saved.downPayment);
    if (typeof saved.loanAmount === "number") setLoanAmount(saved.loanAmount);
    if (typeof saved.outstanding === "number") setOutstanding(saved.outstanding);
    if (typeof saved.remainingYears === "number") setRemainingYears(saved.remainingYears);
    if (typeof saved.currentRate === "number") setCurrentRate(saved.currentRate);
    if (typeof saved.currentInstallment === "number") setCurrentInstallment(saved.currentInstallment);
    if (typeof saved.fixedRate === "number") setFixedRate(saved.fixedRate);
    if (typeof saved.fixedYears === "number") setFixedYears(saved.fixedYears);
    if (typeof saved.floatingRate === "number") setFloatingRate(saved.floatingRate);
    if (typeof saved.tenor === "number") setTenor(saved.tenor);
    if (typeof saved.syariahMargin === "number") setSyariahMargin(saved.syariahMargin);
    if (typeof saved.rentalPrice === "number") setRentalPrice(saved.rentalPrice);
    if (typeof saved.annualRentIncrease === "number") setAnnualRentIncrease(saved.annualRentIncrease);
    if (typeof saved.investmentReturn === "number") setInvestmentReturn(saved.investmentReturn);
    if (typeof saved.annualHomeAppreciation === "number") setAnnualHomeAppreciation(saved.annualHomeAppreciation);
    if (saved.rateScheme === "tiered") setRateScheme("tiered");
    if (Array.isArray(saved.tiers) && saved.tiers.length >= 2) (saved.financingType === "syariah" ? setSyariahTiers : setConvTiers)(saved.tiers.slice(0, MAX_KPR_TIERS));
  },[]);
  React.useEffect(()=>{if(kprMode==="new")setLoanAmount(Math.max(0,Number(homePrice||0)-Number(downPayment||0)));},[homePrice,downPayment,kprMode]);
  const safeLoan=kprMode==="existing"?Math.max(0,Number(outstanding||0)):Math.max(0,Math.min(Number(loanAmount||0),Number(homePrice||0)));
  const effectiveTenor=kprMode==="existing"?Math.max(1,Number(remainingYears||1)):Math.max(1,Number(tenor||1)); const months=effectiveTenor*12;
  const monthlyPaymentFor=(principal,rate,n)=>{if(principal<=0||n<=0)return 0;const r=rate/100/12;return r===0?principal/n:principal*(r*Math.pow(1+r,n))/(Math.pow(1+r,n)-1)};
  const balanceAfterPayments=(principal,rate,payment,n)=>{if(principal<=0||n<=0)return principal;const r=rate/100/12;if(r===0)return Math.max(0,principal-payment*n);return Math.max(0,principal*Math.pow(1+r,n)-payment*((Math.pow(1+r,n)-1)/r));};
  const isTiered=kprMode==="new"&&rateScheme==="tiered";
  const tiers=financingType==="syariah"?syariahTiers:convTiers;const setTiers=financingType==="syariah"?setSyariahTiers:setConvTiers;
  let tierPlan=[];
  let monthlyPayment=0,totalPaid=0,totalInterest=0,fixedPeriodInterest=0,schedule=[];
  const fullSchedule=[];
  const monthlyPayments=[];
  if(kprMode==="existing") { monthlyPayment=currentInstallment>0?currentInstallment:monthlyPaymentFor(safeLoan,currentRate,months); let balance=safeLoan; for(let m=1;m<=months;m++){const mr=currentRate/100/12;const interest=mr>0?balance*mr:0;let principal=Math.max(0,monthlyPayment-interest);if(m===months||principal>balance)principal=balance;const actual=principal+interest;monthlyPayments.push(actual);balance=Math.max(0,balance-principal);fullSchedule.push({month:m,rate:currentRate,payment:actual,principal,interest,balance});totalPaid+=actual;totalInterest+=interest;if(m===1||m===12||m===60||m===120||m===months)schedule.push({month:m,label:m%12===0?`${isId?"Tahun":"Year"} ${m/12}`:`${isId?"Bulan":"Month"} ${m}`,rate:currentRate,payment:actual,principal,interest,balance});} }
  else if(isTiered) {const t=tieredSchedule(safeLoan,effectiveTenor,tiers);tierPlan=t.plan;totalPaid=t.totalPaid;totalInterest=t.totalInterest;monthlyPayment=t.plan[0]?.payment||0;t.rows.forEach(r=>{monthlyPayments.push(r.payment);fullSchedule.push(r);});}
  else if(financingType==="conventional") {const fixedMonths=Math.min(months,Math.max(0,Number(fixedYears||0)*12));const initialRate=fixedMonths>0?fixedRate:floatingRate;const initialPayment=monthlyPaymentFor(safeLoan,initialRate,months);let balance=safeLoan,currentPayment=initialPayment;for(let m=1;m<=months;m++){const fixed=fixedMonths>0&&m<=fixedMonths;const rate=fixed?fixedRate:floatingRate;if(!fixed&&m===fixedMonths+1)currentPayment=monthlyPaymentFor(balance,floatingRate,months-m+1);const mr=rate/100/12;const interest=mr>0?balance*mr:0;let principal=currentPayment-interest;if(m===months||principal>balance)principal=balance;const actual=principal+interest;monthlyPayments.push(actual);balance=Math.max(0,balance-principal);fullSchedule.push({month:m,rate,fixed,payment:actual,principal,interest,balance});totalPaid+=actual;totalInterest+=interest;if(fixed)fixedPeriodInterest+=interest;if(m===1||m===12||m===60||m===120||m===180||m===months)schedule.push({month:m,label:m%12===0?`${isId?"Tahun":"Year"} ${m/12}`:`${isId?"Bulan":"Month"} ${m}`,rate,payment:actual,principal,interest,balance});}monthlyPayment=initialPayment;}
  else {const margin=safeLoan*(syariahMargin/100)*effectiveTenor;const selling=safeLoan+margin;monthlyPayment=selling/months;totalPaid=selling;totalInterest=margin;for(let m=1;m<=months;m++){monthlyPayments.push(monthlyPayment);fullSchedule.push({month:m,rate:syariahMargin,payment:monthlyPayment,principal:safeLoan/months,interest:margin/months,balance:Math.max(0,selling-monthlyPayment*m)});}schedule=[1,12,60,120,months].filter((m,i,a)=>m>0&&m<=months&&a.indexOf(m)===i).map(m=>({month:m,label:m%12===0?`${isId?"Tahun":"Year"} ${m/12}`:`${isId?"Bulan":"Month"} ${m}`,rate:syariahMargin,payment:monthlyPayment,principal:safeLoan/months,interest:margin/months,balance:Math.max(0,selling-monthlyPayment*m)}));}
  const fixedPayment=kprMode==="existing"||isTiered?monthlyPayment:financingType==="conventional"?monthlyPaymentFor(safeLoan,(fixedYears>0?fixedRate:floatingRate),months):monthlyPayment;
  const fixedMonths=isTiered?0:Math.min(months,Math.max(0,Number(fixedYears||0)*12));const remainingAfterFixed=isTiered?0:Math.max(0,months-fixedMonths);const balanceAfterFixed=financingType==="conventional"&&fixedMonths>0?balanceAfterPayments(safeLoan,fixedRate,fixedPayment,fixedMonths):safeLoan;const floatingPayment=financingType==="conventional"&&remainingAfterFixed>0?monthlyPaymentFor(balanceAfterFixed,floatingRate,remainingAfterFixed):fixedPayment;
  // Plan 2 invests the unused DP upfront and the monthly amount by which KPR exceeds rent. Plan 1 (KPR) invests the monthly amount by which rent exceeds the KPR installment (Jasmine OK 7 Dec 2026), at the same return. Rent increases annually; investment return compounds monthly.
  const initialInvestment=kprMode==="new"?Math.max(0,Number(downPayment||0)):0;
  const yearlyComparison=[];let cumulativeKPR=0,cumulativeRental=0,investmentBalance=initialInvestment,totalInvested=initialInvestment,buyerInvestment=0;
  for(let m=1;m<=months;m++){
    const currentRent=Number(rentalPrice||0)*Math.pow(1+Math.max(0,Number(annualRentIncrease||0))/100,Math.floor((m-1)/12));
    const currentKprPayment=monthlyPayments[m-1]??monthlyPayment;
    cumulativeKPR+=currentKprPayment;cumulativeRental+=currentRent;
    const monthlyInvestment=Math.max(0,currentKprPayment-currentRent);
    investmentBalance*=Math.pow(1+Math.max(-99,Number(investmentReturn||0))/100,1/12);
    investmentBalance+=monthlyInvestment;totalInvested+=monthlyInvestment;
    buyerInvestment*=Math.pow(1+Math.max(-99,Number(investmentReturn||0))/100,1/12);
    buyerInvestment+=Math.max(0,currentRent-currentKprPayment);
    if(m%12===0||m===months)yearlyComparison.push({month:m,kprCumulative:cumulativeKPR,rentalCumulative:cumulativeRental,investmentBalance,buyerInvestment});
  }
  // Cek kemampuan bayar (tambahan, tidak mengubah rumus KPR): cicilan terberat dibanding penghasilan bersih.
  const [monthlyIncome,setMonthlyIncome]=React.useState(0);
  const peakPayment=monthlyPayments.length?Math.max(...monthlyPayments):monthlyPayment;
  const incomeRatio=monthlyIncome>0?peakPayment/monthlyIncome*100:null;
  const affordKind=incomeRatio===null?null:incomeRatio<=30?"ok":incomeRatio<=40?"warn":"bad";
  const affordLabel=affordKind===null?"":affordKind==="ok"?(isId?"Aman":"Safe"):affordKind==="warn"?(isId?"Batas atas":"Upper limit"):(isId?"Terlalu berat":"Too heavy");
  const affordColor=affordKind==="ok"?"rgb(var(--c-accent-text))":affordKind==="warn"?"#B45309":"#DC2626";
  const pct1=(v)=>Number(v||0).toLocaleString(isId?"id-ID":"en-US",{maximumFractionDigits:1});
  const finalInvestmentValue=investmentBalance;const finalTotalInvested=totalInvested;const finalInvestmentGain=finalInvestmentValue-finalTotalInvested;
  const finTypeToggle = <div>
    <div className="wp-calc-label-row" style={{marginBottom:7}}><span className="wp-calc-label" style={{marginBottom:0}}>{isId?"Jenis pembiayaan":"Financing type"}</span><HelpTip label={isId?"Jenis pembiayaan":"Financing type"} text={isId?"Konvensional: memakai bunga, biasanya fixed beberapa tahun lalu floating. Syariah (murabahah): bank membeli rumah lalu menjualnya ke kamu dengan margin yang disepakati di awal, sehingga angsuran tetap sampai lunas.":"Conventional: uses interest, usually fixed for some years then floating. Sharia (murabaha): the bank buys the home and sells it to you at a margin agreed upfront, so installments stay fixed until paid off."}/></div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
      <button type="button" onClick={()=>setFinancingType("conventional")} style={{padding:"11px 10px",borderRadius:10,border:financingType==="conventional"?"2px solid rgb(var(--c-accent-text))":"1px solid rgb(var(--c-border))",background:financingType==="conventional"?"rgb(var(--c-forest-50))":"rgb(var(--c-surface))",fontSize:12,fontWeight:700}}>{isId?"KPR Konvensional":"Conventional Mortgage"}</button>
      <button type="button" aria-pressed={financingType==="syariah"} onClick={()=>setFinancingType("syariah")} style={{padding:"11px 10px",borderRadius:10,border:financingType==="syariah"?"2px solid rgb(var(--c-accent-text))":"1px solid rgb(var(--c-border))",background:financingType==="syariah"?"rgb(var(--c-forest-50))":"rgb(var(--c-surface))",fontSize:12,fontWeight:700}}>{isId?"KPR Syariah":"Sharia Mortgage"}</button>
    </div>
    <div className="wp-calc-label-row" style={{margin:"12px 0 7px"}}><span className="wp-calc-label" style={{marginBottom:0}}>{isId?"Jenis KPR":"Mortgage type"}</span><HelpTip label={isId?"Jenis KPR":"Mortgage type"} text={financingType==="conventional"?(isId?"Fix & floating: bunga tetap beberapa tahun, lalu mengikuti bunga pasar. Fix berjenjang: bunga sudah ditentukan bertahap, misalnya tahun 1-2, 3-5, lalu sisanya, dan cicilan dihitung ulang tiap tahap.":"Fixed & floating: a fixed rate for some years, then a market rate. Tiered fixed: the rate is set in steps (e.g. years 1-2, 3-5, then the rest) and the installment is recalculated at each step."):(isId?"Margin flat (murabahah): margin dihitung dari pokok x tenor, cicilan sama sampai lunas. Margin berjenjang: margin naik bertahap per periode, cicilan dihitung ulang tiap tahap.":"Flat margin (murabaha): margin = principal x tenor, same installment until paid off. Tiered margin: the margin steps up per period and the installment is recalculated at each step.")}/></div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
      <button type="button" aria-pressed={rateScheme==="standard"} onClick={()=>setRateScheme("standard")} style={{padding:"11px 10px",borderRadius:10,border:rateScheme==="standard"?"2px solid rgb(var(--c-accent-text))":"1px solid rgb(var(--c-border))",background:rateScheme==="standard"?"rgb(var(--c-forest-50))":"rgb(var(--c-surface))",fontSize:12,fontWeight:700}}>{financingType==="conventional"?(isId?"Fix & Floating":"Fixed & Floating"):(isId?"Margin Flat (Murabahah)":"Flat Margin (Murabaha)")}</button>
      <button type="button" aria-pressed={rateScheme==="tiered"} onClick={()=>setRateScheme("tiered")} style={{padding:"11px 10px",borderRadius:10,border:rateScheme==="tiered"?"2px solid rgb(var(--c-accent-text))":"1px solid rgb(var(--c-border))",background:rateScheme==="tiered"?"rgb(var(--c-forest-50))":"rgb(var(--c-surface))",fontSize:12,fontWeight:700}}>{financingType==="conventional"?(isId?"Fix Berjenjang":"Tiered Fixed"):(isId?"Margin Berjenjang":"Tiered Margin")}</button>
    </div>
  </div>;
  const tierRows=normalizeTiers(tiers,effectiveTenor);
  const updateTier=(i,key,val)=>setTiers(tiers.map((t,j)=>j===i?{...t,[key]:val}:t));
  const tierInputStyle={width:"100%",minWidth:0,border:"1px solid rgb(var(--c-border))",borderRadius:10,padding:"9px 10px",fontSize:13,fontWeight:700,background:"rgb(var(--c-surface))",color:"rgb(var(--c-charcoal))"};
  const tierEditor = <div className="wp-calc-field">
    <div className="wp-calc-label-row" style={{marginBottom:7}}><span className="wp-calc-label" style={{marginBottom:0}}>{financingType==="conventional"?(isId?"Bunga per tahap":"Rate per step"):(isId?"Margin per tahap":"Margin per step")}</span><HelpTip label={isId?"Tahap":"Steps"} text={isId?"Contoh brosur: tahun 1-2 sekian persen, tahun 3-5 sekian persen, lalu sisanya. Di awal tiap tahap, cicilan dihitung ulang dari sisa pokok dan sisa tenor.":"Brochure example: years 1-2 at one rate, years 3-5 at another, then the rest. At the start of each step the installment is recalculated from the remaining principal and remaining tenor."}/></div>
    <div style={{display:"grid",gap:8}}>
      {tiers.map((t,i)=>{const row=tierRows[i];const isLast=i===tiers.length-1;return <div key={i} style={{display:"grid",gridTemplateColumns:"minmax(0,1.1fr) minmax(0,1fr) minmax(0,1fr) 28px",gap:6,alignItems:"center",opacity:row?1:.5}}>
        <div style={{fontSize:12,fontWeight:700,color:"rgb(var(--c-charcoal))",lineHeight:1.3}}>{isId?"Tahap":"Step"} {i+1}<div style={{fontSize:11,fontWeight:500,color:"rgb(var(--c-muted))"}}>{row?(isId?"Tahun ":"Years ")+row.startYear+(row.endYear>row.startYear?"–"+row.endYear:""):(isId?"Melebihi tenor":"Beyond tenor")}</div></div>
        {isLast?<div style={{...tierInputStyle,background:"rgb(var(--c-cream))",fontWeight:600,color:"rgb(var(--c-muted))"}}>{row?(row.endYear-row.startYear+1):0} {isId?"thn (sisa)":"yrs (rest)"}</div>
          :<label style={{display:"flex",alignItems:"center",gap:4}}><input aria-label={(isId?"Lama tahap ":"Step length ")+(i+1)} type="number" inputMode="numeric" min={1} max={30} step={1} value={t.years} onChange={e=>updateTier(i,"years",Math.max(1,Math.round(Number(e.target.value)||1)))} style={tierInputStyle}/><span style={{fontSize:11,color:"rgb(var(--c-muted))"}}>{isId?"thn":"yrs"}</span></label>}
        <label style={{display:"flex",alignItems:"center",gap:4}}><input aria-label={(isId?"Rate tahap ":"Step rate ")+(i+1)} type="number" inputMode="decimal" min={0} max={30} step={0.25} value={t.rate} onChange={e=>updateTier(i,"rate",Math.max(0,Number(e.target.value)||0))} style={tierInputStyle}/><span style={{fontSize:11,color:"rgb(var(--c-muted))"}}>%</span></label>
        {tiers.length>2?<button type="button" aria-label={(isId?"Hapus tahap ":"Remove step ")+(i+1)} onClick={()=>setTiers(tiers.filter((_,j)=>j!==i))} style={{width:28,height:28,borderRadius:8,border:"1px solid rgb(var(--c-border))",background:"rgb(var(--c-surface))",color:"rgb(var(--c-muted))",fontSize:15,lineHeight:1}}>×</button>:<span/>}
      </div>})}
    </div>
    {tiers.length<MAX_KPR_TIERS&&<button type="button" onClick={()=>{const last=tiers[tiers.length-1];setTiers([...tiers.slice(0,-1),{...last,years:2},{years:0,rate:Number(last.rate||0)+1}]);}} style={{marginTop:8,padding:"8px 12px",borderRadius:10,border:"1px dashed rgb(var(--c-border))",background:"transparent",fontSize:12,fontWeight:700,color:"rgb(var(--c-accent-text))"}}>+ {isId?"Tambah tahap":"Add step"}</button>}
    {tiers.length>tierRows.length&&<div style={{fontSize:11,color:"#B45309",marginTop:6}}>{isId?"Total lama tahap melebihi tenor. Tahap yang lewat tenor tidak dihitung.":"Steps exceed the tenor. Steps beyond the tenor are ignored."}</div>}
  </div>;
  const newInputs = <>
    <FormStep n={2} title={isId?"Rumahnya":"The home"} desc={isId?"Harga dan uang muka yang kamu siapkan.":"The price and the down payment you've prepared."}>
    <NumberInput label={isId?"Harga rumah / nilai properti":"Home price / property value"} prefix="Rp" value={homePrice} onChange={setHomePrice} step={10000000}/>
    <div>
    <NumberInput label={isId?"Uang muka (DP)":"Down payment"} prefix="Rp" value={downPayment} onChange={setDownPayment} step={10000000}/>
    <QuickChips active={downPayment} items={[10,20,30].map((p)=>({value:Math.round(Number(homePrice||0)*p/100),label:"DP "+p+"%",onClick:()=>setDownPayment(Math.round(Number(homePrice||0)*p/100))}))}/>
    </div>
    <NumberInput label={isId?"Total pinjaman / pembiayaan":"Total loan / financing"} prefix="Rp" value={loanAmount} onChange={setLoanAmount} step={10000000}/>
    </FormStep>
    <FormStep n={3} title={financingType==="conventional"?(isId?"Bunga & tenor":"Interest & tenor"):(isId?"Margin & tenor":"Margin & tenor")} desc={isTiered?(isId?"Isi lama dan rate tiap tahap sesuai brosur bank. Tahap terakhir otomatis sampai akhir tenor.":"Enter each step's length and rate from the bank's brochure. The last step runs to the end of the tenor."):financingType==="conventional"?(isId?"Lihat brosur bank. Biasanya bunga fixed beberapa tahun, lalu floating.":"Check the bank's brochure. Usually fixed for a few years, then floating."):(isId?"Margin murabahah disepakati di awal dan tidak berubah.":"The murabaha margin is agreed upfront and doesn't change.")}>
    <Slider label="Tenor" value={tenor} onChange={setTenor} min={1} max={30} format={v=>`${v} ${isId?"tahun":"years"}`}/>
    {isTiered ? tierEditor : financingType==="conventional" ? <>
      <Slider label={isId?"Bunga fixed":"Fixed interest rate"} help={isId?"Bunga yang terkunci selama periode tertentu di awal KPR (sering disebut bunga promo).":"The rate locked for a set period at the start of the mortgage (often called a promo rate)."} value={fixedRate} onChange={setFixedRate} min={0} max={15} step={.25} format={v=>`${v}%/tahun`}/>
      <Slider label={isId?"Periode fixed":"Fixed-rate period"} value={fixedYears} onChange={setFixedYears} min={0} max={Math.max(1,tenor)} format={v=>v===0?(isId?"Tanpa periode fixed":"No fixed period"):`${v} ${isId?"tahun":"years"}`}/>
      <Slider label={isId?"Bunga floating setelah fixed":"Floating rate after fixed"} help={isId?"Bunga setelah masa fixed berakhir. Mengikuti suku bunga pasar dan kebijakan bank, jadi bisa naik atau turun. Isi angka yang konservatif.":"The rate after the fixed period ends. It follows market rates and bank policy, so it can go up or down. Use a conservative number."} value={floatingRate} onChange={setFloatingRate} min={0} max={20} step={.25} format={v=>`${v}%/tahun`}/>
    </> : <Slider label={isId?"Estimasi margin murabahah":"Estimated murabaha margin"} help={isId?"Margin keuntungan bank syariah per tahun dari pokok pembiayaan. Angka di sini ilustrasi, bukan penawaran.":"The sharia bank's yearly margin on the financing principal. This number is illustrative, not an offer."} value={syariahMargin} onChange={setSyariahMargin} min={0} max={15} step={.25} format={v=>`${v}%/${isId?"tahun (ilustrasi)":"year (illustrative)"}`}/>}
    </FormStep>
  </>;
  const existingInputs = <FormStep n={2} title={isId?"KPR yang sedang berjalan":"Your current mortgage"} desc={isId?"Cek di aplikasi bank atau surat tagihan.":"Check your banking app or statement."}>
    <NumberInput label={isId?"Sisa pokok pinjaman / pembiayaan":"Outstanding loan / financing principal"} prefix="Rp" value={outstanding} onChange={setOutstanding} step={10000000}/>
    <Slider label={isId?"Sisa tenor":"Remaining term"} value={remainingYears} onChange={setRemainingYears} min={1} max={30} format={v=>`${v} ${isId?"tahun":"years"}`}/>
    <Slider label={isId?"Suku bunga saat ini":"Current interest rate"} value={currentRate} onChange={setCurrentRate} min={0} max={20} step={.25} format={v=>`${v}%/tahun`}/>
    <NumberInput label={isId?"Cicilan saat ini / bulan (opsional)":"Current monthly payment (optional)"} prefix="Rp" value={currentInstallment} onChange={setCurrentInstallment} step={100000}/>
  </FormStep>;
  // Kartu hasil (gaya daftar). Semua angka dari perhitungan di atas; bunga tetap/mengambang = totalInterest yang dipisah per periode.
  const rpTight=v=>"Rp"+formatIDR(Math.round(v));
  const rateTxt=v=>String(v).replace(".",isId?",":".")+(isId?"%/tahun":"%/year");
  const isConv=financingType==="conventional";
  const tierPays=tierPlan.map(t=>t.payment);
  const hasRange=isTiered?tierPays.length>1&&Math.round(Math.min(...tierPays))!==Math.round(Math.max(...tierPays)):kprMode==="new"&&isConv&&fixedMonths>0&&remainingAfterFixed>0&&Math.round(floatingPayment)!==Math.round(fixedPayment);
  const lowPay=isTiered?Math.min(...tierPays):Math.min(fixedPayment,floatingPayment),highPay=isTiered?Math.max(...tierPays):Math.max(fixedPayment,floatingPayment);
  const yrsTxt=(t)=>{const a=Math.floor((t.startMonth-1)/12)+1,b=t.endMonth/12;return (isId?"Tahun ":"Years ")+a+(b>a?"–"+b:"");};
  const interestPct=safeLoan>0?Math.round(totalInterest/safeLoan*100):0;
  const kprHero=[
    {label:isId?"Ringkasan Cicilan KPR per Bulan":"Monthly KPR Installment Summary",value:hasRange?rpTight(lowPay)+"–"+rpTight(highPay):rpTight(monthlyPayment)},
    ...(kprMode==="new"?[
      {label:isId?"Harga properti":"Property price",value:rpTight(homePrice)},
      {label:isId?"Uang muka":"Down payment",value:rpTight(downPayment)},
    ]:[]),
    {label:kprMode==="existing"?(isId?"Sisa pokok pinjaman":"Outstanding principal"):(isId?"Pokok pinjaman":"Loan principal"),value:rpTight(safeLoan)},
    ...(isTiered?tierPlan.map(t=>({label:(isId?"Cicilan ":"Installment ")+yrsTxt(t).toLowerCase()+" · "+rateTxt(t.rate),value:rpTight(t.payment)+(isId?"/bln":"/mo")})):[]),
    ...(kprMode==="new"&&isConv&&fixedMonths>0?[{label:(isId?"Bunga tetap":"Fixed interest")+" · "+fixedMonths+(isId?" bulan":" months")+" · "+rateTxt(fixedRate),value:rpTight(fixedPeriodInterest)}]:[]),
    ...(kprMode==="new"&&isConv&&remainingAfterFixed>0?[{label:(isId?"Bunga mengambang":"Floating interest")+" · "+remainingAfterFixed+(isId?" bulan":" months")+" · "+rateTxt(floatingRate),value:rpTight(totalInterest-fixedPeriodInterest)}]:[]),
    {label:(kprMode==="existing"||isConv?(isId?"Total bunga":"Total interest"):(isId?"Total margin":"Total margin"))+" · "+interestPct+(isId?"% dari pinjaman":"% of loan"),value:rpTight(totalInterest),strong:true},
    {label:kprMode==="existing"||isConv?(isId?"Total angsuran pokok dan bunga":"Total principal and interest"):(isId?"Total angsuran pokok dan margin":"Total principal and margin"),value:rpTight(totalPaid)},
  ];
  // Saran langkah berikutnya, dari angka yang sudah dihitung di atas.
  const n3 = kprMode==="new" ? 4 : 3;
  const kprNext = [
    incomeRatio===null ? (isId?"Isi penghasilan bersih di langkah \u201cCek kemampuan bayar\u201d untuk melihat apakah cicilan ini aman.":"Enter your net income under \u201cAffordability check\u201d to see whether this installment is safe.")
      : affordKind==="ok" ? (isId?<>Cicilan terberat {pct1(incomeRatio)}% dari penghasilan, masih di bawah 30%.</>:<>The highest installment is {pct1(incomeRatio)}% of income, below 30%.</>)
      : (isId?<>Cicilan terberat <b>{pct1(incomeRatio)}%</b> dari penghasilan. Coba DP lebih besar atau tenor lebih panjang agar di bawah 30%.</>:<>The highest installment is <b>{pct1(incomeRatio)}%</b> of income. Try a bigger down payment or a longer tenor to get under 30%.</>),
    kprMode==="new"&&financingType==="conventional"&&fixedMonths>0&&remainingAfterFixed>0&&floatingPayment>fixedPayment ? (isId?<>Setelah masa fixed {fixedYears} tahun, cicilan bisa naik jadi <b>Rp {formatIDR(Math.round(floatingPayment))}/bulan</b> (+Rp {formatIDR(Math.round(floatingPayment-fixedPayment))}). Siapkan ruang di anggaran dari sekarang.</>:<>After the {fixedYears}-year fixed period, the installment may rise to <b>Rp {formatIDR(Math.round(floatingPayment))}/month</b> (+Rp {formatIDR(Math.round(floatingPayment-fixedPayment))}). Make room in your budget now.</>) : null,
    isTiered&&hasRange ? (isId?<>Cicilan berubah tiap tahap, antara <b>Rp {formatIDR(Math.round(lowPay))}</b> dan <b>Rp {formatIDR(Math.round(highPay))}/bulan</b>. Pastikan cicilan tertinggi masih muat di anggaran.</>:<>The installment changes each step, between <b>Rp {formatIDR(Math.round(lowPay))}</b> and <b>Rp {formatIDR(Math.round(highPay))}/month</b>. Make sure the highest installment still fits your budget.</>) : null,
    kprMode==="new" ? (isId?"Siapkan dana di luar DP untuk provisi, administrasi, asuransi, pajak, dan notaris, yang belum dihitung di sini.":"Set aside money beyond the down payment for provision, admin, insurance, tax, and notary costs, which aren't included here.")
      : (isId?"Kalau bunga floating terasa berat, tanyakan ke bank soal biaya pelunasan dipercepat atau opsi pindah bank (take over).":"If the floating rate feels heavy, ask your bank about early repayment fees or refinancing with another bank."),
  ];
  return <CalcLayout nextSteps={kprNext} inputs={< >
    <FormStep n={1} title={isId?"Situasi KPR-mu":"Your mortgage situation"} desc={isId?"Pilih yang paling sesuai.":"Pick the one that fits."}>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
      <button type="button" aria-pressed={kprMode==="new"} onClick={()=>setKprMode("new")} style={{padding:"11px 10px",borderRadius:10,border:kprMode==="new"?"2px solid rgb(var(--c-accent-text))":"1px solid rgb(var(--c-border))",background:kprMode==="new"?"rgb(var(--c-forest-50))":"rgb(var(--c-surface))",fontSize:12,fontWeight:700}}>{isId?"KPR Baru":"New Mortgage"}</button>
      <button type="button" aria-pressed={kprMode==="existing"} onClick={()=>setKprMode("existing")} style={{padding:"11px 10px",borderRadius:10,border:kprMode==="existing"?"2px solid rgb(var(--c-accent-text))":"1px solid rgb(var(--c-border))",background:kprMode==="existing"?"rgb(var(--c-forest-50))":"rgb(var(--c-surface))",fontSize:12,fontWeight:700}}>{isId?"KPR Berjalan":"Existing Mortgage"}</button>
    </div>
    {kprMode==="new" && finTypeToggle}
    </FormStep>
    {kprMode==="new" ? newInputs : existingInputs}
    <FormStep n={n3} title={isId?"Bandingkan dengan sewa (Plan 2)":"Compare with renting (Plan 2)"} desc={isId?"Plan 1 = KPR. Plan 2 = sewa rumah, lalu DP dan selisih cicilan diinvestasikan.":"Plan 1 = mortgage. Plan 2 = rent, and invest the down payment and the payment difference."}><NumberInput label={isId?"Biaya sewa rumah per bulan":"Monthly rent"} prefix="Rp" value={rentalPrice} onChange={setRentalPrice} step={500000}/><NumberInput label={isId?"Kenaikan sewa per tahun":"Annual rent increase"} value={annualRentIncrease} onChange={setAnnualRentIncrease} suffix="%/tahun" step={1} hint={isId?"Asumsi kenaikan sewa setiap tahun.":"Assumed annual rent increase."}/><NumberInput label={isId?"Imbal hasil investasi per tahun":"Annual investment return"} value={investmentReturn} onChange={setInvestmentReturn} suffix="%/tahun" step={1} hint={isId?"Asumsi imbal hasil investasi; tidak dijamin. DP dan selisih cicilan KPR dengan sewa diinvestasikan.":"Assumed investment return; not guaranteed. The down payment and positive difference between mortgage payments and rent are invested."}/><NumberInput label={isId?"Kenaikan harga rumah per tahun":"Annual home price appreciation"} value={annualHomeAppreciation} onChange={setAnnualHomeAppreciation} suffix="%/tahun" step={1} hint={isId?"Asumsi kenaikan nilai rumah; default 0% agar tidak mengasumsikan harga pasti naik.":"Assumed home value appreciation; defaults to 0% without assuming prices will rise."}/>
    </FormStep>
    <FormStep n={n3+1} title={isId?"Cek kemampuan bayar":"Affordability check"} help={isId?"DSR (debt service ratio): porsi penghasilan untuk membayar cicilan. Di sini dihitung dari cicilan terberat dibagi penghasilan bersih; di bawah 30% ditandai aman.":"DSR (debt service ratio): the share of income going to installments. Here it's the highest installment divided by net income; under 30% is marked safe."}>
    <NumberInput label={isId?"Penghasilan bersih per bulan":"Net monthly income"} prefix="Rp" value={monthlyIncome} onChange={setMonthlyIncome} step={500000} hint={isId?"Opsional. Bank umumnya membatasi cicilan maksimal 30–40% penghasilan. Isi untuk melihat apakah cicilan ini aman.":"Optional. Banks usually cap installments at 30–40% of income. Fill in to see whether this installment is safe."}/>
    {incomeRatio!==null&&<div style={{padding:12,borderRadius:12,border:"1px solid rgb(var(--c-border))",background:"rgb(var(--c-surface))",fontSize:12.5,lineHeight:1.55,color:"rgb(var(--c-charcoal))"}}>
      <div style={{display:"flex",justifyContent:"space-between",gap:8,fontWeight:700}}><span>{isId?"Cicilan terberat":"Highest installment"} Rp {formatIDR(Math.round(peakPayment))}</span><span style={{color:affordColor}}>{pct1(incomeRatio)}% · {affordLabel}</span></div>
      <div style={{height:8,borderRadius:99,background:"rgb(var(--c-border))",position:"relative",marginTop:8}}><div style={{height:"100%",width:Math.min(100,incomeRatio)+"%",background:affordColor,borderRadius:99}}/><div aria-hidden="true" style={{position:"absolute",left:"30%",top:-3,height:14,borderLeft:"2px solid rgb(var(--c-charcoal))"}}/></div>
      <div style={{marginTop:6,color:"rgb(var(--c-muted))"}}>{affordKind==="ok"?(isId?"Masih di bawah batas aman 30% penghasilan.":"Still below the 30% safe limit."):(isId?"Di atas 30% penghasilan. Coba DP lebih besar atau tenor lebih panjang.":"Above 30% of income. Try a larger down payment or a longer tenor.")}</div>
    </div>}
    </FormStep>
  </>} results={<>
    <div className="wp-kpr-detail-grid">
    <div className="card wp-kpr-card">
      <h4 style={{margin:"0 0 6px",fontSize:14,fontWeight:800,color:"rgb(var(--c-charcoal))"}}>{isId?"Tabel Angsuran":"Installment Schedule"}</h4>
      <p style={{fontSize:11,lineHeight:1.5,color:"rgb(var(--c-muted))",margin:"0 0 12px"}}>{kprMode==="existing"?(isId?"Jadwal angsuran bulanan dari sisa pinjaman dan bunga saat ini.":"Monthly schedule from your outstanding loan and current rate."):isTiered?(isId?"Jadwal angsuran bulanan per tahap. Di awal tiap tahap, cicilan dihitung ulang dari sisa pokok dan sisa tenor.":"Monthly schedule per step. At the start of each step, the installment is recalculated from the remaining principal and tenor."):financingType==="conventional"?(isId?"Jadwal angsuran bulanan berdasarkan bunga tetap dan bunga mengambang yang kamu masukkan.":"Monthly schedule based on the fixed and floating rates you entered."):(isId?"Jadwal angsuran bulanan dengan margin murabahah tetap. Sisa = harga jual yang belum dibayar.":"Monthly schedule with a fixed murabaha margin. Remaining = unpaid selling price.")}</p>
      <div className="wp-kpr-table-wrap"><table className="wp-kpr-table">
        <thead><tr><th>{isId?"Bulan":"Month"}</th><th>{isId?"Cicilan":"Payment"}</th><th>{isId?"Pokok":"Principal"}</th><th>{kprMode==="new"&&financingType==="syariah"?"Margin":(isId?"Bunga":"Interest")}</th><th>{isId?"Sisa pinjaman":"Remaining"}</th></tr></thead>
        <tbody>{fullSchedule.map((r,i)=><React.Fragment key={r.month}>
          {isTiered&&i>0&&fullSchedule[i-1].tier!==r.tier&&<tr className="wp-kpr-sep"><td colSpan={5}>{isId?"Mulai tahap":"Step"} {r.tier+1}: {financingType==="syariah"?"margin":(isId?"bunga":"rate")} {String(r.rate).replace(".",isId?",":".")}%/{isId?"tahun":"year"}</td></tr>}
          {kprMode==="new"&&!isTiered&&financingType==="conventional"&&i>0&&fullSchedule[i-1].fixed&&!r.fixed&&<tr className="wp-kpr-sep"><td colSpan={5}>{isId?"Mulai bunga mengambang":"Floating rate starts"} {String(floatingRate).replace(".",isId?",":".")}%/{isId?"tahun":"year"}</td></tr>}
          <tr><td>{r.month}</td><td>{"Rp"+formatIDR(Math.round(r.payment))}</td><td>{"Rp"+formatIDR(Math.round(r.principal))}</td><td>{"Rp"+formatIDR(Math.round(r.interest))}</td><td>{"Rp"+formatIDR(Math.round(r.balance))}</td></tr>
        </React.Fragment>)}</tbody>
      </table></div>
    </div>
    <div className="card wp-kpr-card">
      <h4 style={{margin:"0 0 6px",fontSize:14,fontWeight:800,color:"rgb(var(--c-charcoal))"}}>{isId?"Perbandingan KPR vs Sewa":"Mortgage vs Rent"}</h4>
      <p style={{fontSize:11,lineHeight:1.5,color:"rgb(var(--c-muted))",margin:"0 0 12px"}}>{isId?"Perbandingan jika KPR vs Sewa (DP diinvestasikan dari selisih cicilan KPR dengan biaya sewa setiap bulan).":"Compare buying versus renting, investing the down payment and positive monthly difference."}</p>
      <div className="wp-kpr-table-wrap wp-kpr-table-short"><table className="wp-kpr-table">
        <thead><tr><th>{isId?"Tahun":"Year"}</th><th>{isId?"Bayar KPR":"Mortgage paid"}</th><th>{isId?"Bayar sewa":"Rent paid"}</th><th>{isId?"Nilai Rumah*":"Home value*"}</th><th>{isId?"Hasil Investasi**":"Investment result**"}</th></tr></thead>
        <tbody>{yearlyComparison.map((r)=>{const equity=Math.max(0,Number(homePrice||0)*Math.pow(1+Math.max(-99,Number(annualHomeAppreciation||0))/100,r.month/12)-Math.max(0,fullSchedule[r.month-1]?.balance??0));const buyerWealth=equity+r.buyerInvestment;const kprAhead=buyerWealth>=r.investmentBalance;return <tr key={r.month}>
          <td>{r.month%12===0?r.month/12:(isId?"Bln "+r.month:"Mo "+r.month)}</td><td>{formatIDR(Math.round(r.kprCumulative))}</td><td>{formatIDR(Math.round(r.rentalCumulative))}</td>
          <td className={kprAhead?"wp-kpr-win":""}>{formatIDR(Math.round(buyerWealth))}</td><td className={kprAhead?"":"wp-kpr-win"}>{formatIDR(Math.round(r.investmentBalance))}</td>
        </tr>})}</tbody>
      </table></div>
      <p style={{fontSize:11,lineHeight:1.5,color:"rgb(var(--c-muted))",margin:"10px 0 0"}}>{isId?"Angka dalam Rupiah. Bayar KPR dan Bayar sewa = total yang sudah dibayar sampai akhir tahun itu. *Nilai Rumah (posisi jika KPR) = nilai rumah dikurangi sisa pinjaman, ditambah hasil investasi dari selisih saat sewa lebih mahal dari cicilan. **Hasil Investasi (posisi jika sewa) = DP yang diinvestasikan ditambah selisih saat cicilan lebih mahal dari sewa. Angka hijau = yang lebih besar di tahun itu. Biaya KPR, pajak, perawatan, biaya jual rumah, dan pajak investasi belum dihitung.":"Amounts in Rupiah. Mortgage paid and Rent paid = totals paid by the end of that year. *Home value (if buying) = home value minus remaining loan, plus investing the difference whenever rent exceeds the installment. **Investment result (if renting) = invested down payment plus the difference whenever the installment exceeds rent. Green = the larger one that year. Mortgage fees, taxes, maintenance, selling costs and investment tax are not included."}</p>
    </div>
    </div>
    {kprMode==="new"&&financingType==="syariah"&&<div className="card" style={{marginTop:14,background:"rgb(var(--c-cream))"}}><h4 style={{marginBottom:8}}>{isId?"Bagaimana KPR Syariah bekerja?":"How does Sharia mortgage work?"}</h4><p style={{fontSize:12,lineHeight:1.6,color:"rgb(var(--c-forest-800))",margin:0}}>{isTiered?(isId?"Pada skema margin berjenjang, margin per tahap disepakati di akad dan cicilan dihitung ulang di awal tiap tahap. Angka di sini adalah ilustrasi edukatif, bukan penawaran lembaga tertentu.":"In a tiered-margin scheme, the margin for each step is agreed in the contract and the installment is recalculated at each step. This is an educational illustration, not an offer from a specific provider."):isId?"Pada skenario murabahah, margin disepakati di awal dan pembayaran mengikuti struktur akad produk. Angka di sini adalah ilustrasi edukatif, bukan penawaran lembaga tertentu.":"In a murabaha scenario, the margin is agreed upfront and payments follow the product contract. This is an educational illustration, not an offer from a specific provider."}</p></div>}
    <div style={{marginTop:16,padding:"12px 16px",background:"rgb(var(--c-cream))",borderRadius:14,fontSize:11,color:"rgb(var(--c-muted))",lineHeight:1.55}}> {isId?"Disclaimer: hasil adalah simulasi/estimasi edukatif, bukan penawaran pembiayaan. Biaya provisi, administrasi, asuransi, pajak, notaris, dan biaya lain belum diperhitungkan.":"Disclaimer: this is an educational estimate, not a financing offer. Provision, administration, insurance, tax, notary, and other costs are excluded."}</div>
    <div style={{marginTop:14,padding:12,borderRadius:14,background:"rgb(var(--c-forest-50))",color:"rgb(var(--c-forest-800))",fontSize:12,lineHeight:1.55}}><strong style={{display:"block",marginBottom:5}}>{isId?"Tahukah kamu?":"Did you know?"}</strong>{isId?"Pelunasan KPR tidak selalu otomatis menyelesaikan seluruh kewajiban ketika pencari nafkah meninggal. Siapkan strategi pelunasan KPR dan proteksi jiwa agar keluarga tetap punya pilihan untuk mempertahankan rumahnya.":"Paying off a mortgage is not always automatic when the primary earner dies. Plan for mortgage repayment and life protection so your family can retain the option to keep their home."}</div>
    <a href="https://www.wealthplanner.id/konsultasiasuransi" target="_blank" rel="noopener" style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8,marginTop:12,minHeight:46,padding:"12px 16px",borderRadius:12,background:"rgb(var(--c-forest-800))",color:"rgb(var(--c-surface))",fontSize:13,fontWeight:800,textDecoration:"none"}}>{isId?"Konsultasikan Rencana":"Discuss Your Plan"} <ArrowRight size={16}/></a>
  </>} onSave={()=>onSaveResult({id:"rumah",title:"KPR",value:`Rp ${formatIDR(Math.round(safeLoan))} · Rp ${formatIDR(Math.round(monthlyPayment))}/bln`,plan:{type:"home",targetAmount:kprMode==="existing"?safeLoan:homePrice,obligationAmount:safeLoan,monthlyAmount:monthlyPayment,timeframe:effectiveTenor,preparedAssets:kprMode==="new"?downPayment:0,financingType,kprMode,homePrice,downPayment,loanAmount,outstanding,remainingYears,currentRate,currentInstallment,fixedRate,fixedYears,floatingRate,tenor,syariahMargin,rentalPrice,annualRentIncrease,investmentReturn,annualHomeAppreciation,rateScheme,tiers}})} onNavigate={onNavigate} heroVariant="list" primaryResults={kprHero}
      calcId="rumah" relatedId="kpr"/>;
}

// ============================================================
// 3. INVESTMENT PLANNER
// ============================================================
// Illustrative potential returns only; adjust these assumptions to your product research.
const DEFAULT_INSTRUMENTS = [
  { id: "money-market", nameKey: "moneyMarket", name: "", returnPct: 4.5, weight: 20 },
  { id: "sukuk", nameKey: "fixedIncome", name: "", returnPct: 6.5, weight: 25 },
  { id: "equity", nameKey: "equity", name: "", returnPct: 10, weight: 35 },
  { id: "gold", nameKey: "gold", name: "", returnPct: 6, weight: 15 },
  { id: "other", nameKey: "other", name: "", returnPct: 7, weight: 5 },
];

function InvestCalc({ onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => {
    const update = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", update);
    return () => window.removeEventListener("wealthplanner:language-changed", update);
  }, []);
  const isId = language === "id";
  const [starting, setStarting] = React.useState(120000000);
  const [monthly, setMonthly] = React.useState(2000000);
  const [years, setYears] = React.useState(10);
  const [instruments, setInstruments] = React.useState(() => DEFAULT_INSTRUMENTS.map((item) => ({ ...item })));
  const [returnHelpOpen, setReturnHelpOpen] = React.useState(false);
  const [allocationHelpOpen, setAllocationHelpOpen] = React.useState(false);
  const [nextId, setNextId] = React.useState(1);

  const instrumentNames = {
    moneyMarket: isId ? "Pasar Uang" : "Money Market",
    fixedIncome: isId ? "Sukuk / pendapatan tetap" : "Sukuk / fixed income",
    equity: isId ? "Saham / reksa dana saham" : "Stocks / equity funds",
    gold: isId ? "Emas" : "Gold",
    other: isId ? "Lainnya (properti, dll.)" : "Others (property, etc.)",
    new: isId ? "Instrumen baru" : "New instrument",
  };
  const nameFor = (item) => item.name !== "" ? item.name : (instrumentNames[item.nameKey] || instrumentNames.new);
  const totalWeight = instruments.reduce((sum, item) => sum + (Number(item.weight) || 0), 0);
  const weightedReturn = totalWeight > 0
    ? instruments.reduce((sum, item) => sum + (Number(item.returnPct) || 0) * (Number(item.weight) || 0), 0) / totalWeight
    : 0;
  const safeStarting = Math.max(0, Number(starting) || 0);
  const safeMonthly = Math.max(0, Number(monthly) || 0);
  const safeYears = Math.max(1, Math.min(30, Number(years) || 1));
  const annualRate = Math.max(0, Number(weightedReturn) || 0) / 100;
  const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
  const months = safeYears * 12;
  const fvContributions = (periods) => monthlyRate === 0
    ? safeMonthly * periods
    : safeMonthly * ((Math.pow(1 + monthlyRate, periods) - 1) / monthlyRate);
  const finalValue = Math.max(0, safeStarting * Math.pow(1 + annualRate, safeYears) + fvContributions(months));
  const totalContributed = safeStarting + safeMonthly * months;
  const investmentReturn = finalValue - totalContributed;
  const series = Array.from({ length: safeYears + 1 }, (_, year) => ({
    year,
    value: Math.max(0, safeStarting * Math.pow(1 + annualRate, year) + fvContributions(year * 12)),
    contributed: safeStarting + safeMonthly * 12 * year,
  }));
  const chartMax = Math.max(1, ...series.map((point) => Math.max(point.value, point.contributed)));
  const chartX = (year) => 12 + (year / safeYears) * 316;
  const chartY = (value) => 104 - (Math.max(0, value) / chartMax) * 88;
  const valuePoints = series.map((point) => chartX(point.year) + "," + chartY(point.value)).join(" ");
  const contributedPoints = series.map((point) => chartX(point.year) + "," + chartY(point.contributed)).join(" ");
  const formatPercent = (value, digits = 2) => {
    const formatted = (Number.isFinite(value) ? value : 0).toFixed(digits);
    return formatted.replace(".", isId ? "," : ".") + "%";
  };
  const updateInstrument = (id, field, value) => {
    setInstruments((current) => current.map((item) => item.id === id ? { ...item, [field]: value } : item));
  };
  const addInstrument = () => {
    if (instruments.length >= 10) return;
    setInstruments((current) => [...current, { id: "custom-" + nextId, nameKey: "new", name: "", returnPct: 5, weight: 0 }]);
    setNextId((id) => id + 1);
  };
  const normalizeWeights = () => {
    if (totalWeight <= 0) return;
    const exact = instruments.map((item) => (Number(item.weight) || 0) * 100 / totalWeight);
    const rounded = exact.map((weight) => Math.round(weight));
    const largestIndex = instruments.reduce((largest, item, index) =>
      (Number(item.weight) || 0) > (Number(instruments[largest].weight) || 0) ? index : largest, 0);
    rounded[largestIndex] += 100 - rounded.reduce((sum, weight) => sum + weight, 0);
    setInstruments((current) => current.map((item, index) => ({ ...item, weight: Math.max(0, rounded[index]) })));
  };

  const fieldStyle = {
    width: "100%", minWidth: 0, boxSizing: "border-box", border: "1px solid rgb(var(--c-border))",
    borderRadius: 8, background: "rgb(var(--c-cream))", color: "rgb(var(--c-charcoal))",
    padding: "6px 7px", fontSize: 12, lineHeight: 1.35,
  };
  const smallLabelStyle = { fontSize: 11, lineHeight: 1.25, color: "rgb(var(--c-muted))", minWidth: 0, overflowWrap: "anywhere" };
  const helpButtonStyle = {
    display: "inline-flex", alignItems: "center", justifyContent: "center", width: 18, height: 18,
    flex: "0 0 18px", borderRadius: 999, border: "1px solid rgb(var(--c-border))",
    background: "rgb(var(--c-forest-50))", color: "rgb(var(--c-forest-800))",
    fontSize: 11, fontWeight: 800, cursor: "pointer", padding: 0,
  };
  const rowStyle = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 0", borderBottom: "1px solid rgb(var(--c-border))", minWidth: 0 };

  return (
    <CalcLayout
      inputs={
        <>
          <FormStep n={1} title={isId ? "Modal & setoran" : "Capital & contributions"} desc={isId ? "Uang yang sudah diinvestasikan dan rencana setoran rutin." : "What you've invested so far and your regular deposit plan."}>
          <NumberInput label={isId ? "Total investasi saat ini" : "Current investment"} prefix="Rp" value={starting} onChange={setStarting} step={5000000} />
          <NumberInput label={isId ? "Setoran bulanan" : "Monthly contribution"} prefix="Rp" value={monthly} onChange={setMonthly} step={250000} />
          <Slider label={isId ? "Jangka waktu" : "Time horizon"} value={safeYears} onChange={setYears} min={1} max={30} step={1} format={(v) => isId ? v + " tahun" : v + " years"} />
          </FormStep>
          <FormStep n={2} title={isId ? "Alokasi aset" : "Asset allocation"} desc={isId ? "Return dihitung dari bobot tiap instrumen." : "The return is calculated from each instrument's weight."}>
          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: "rgb(var(--c-forest-800))" }}>{isId ? "Return (rata-rata tertimbang)" : "Return (weighted average)"}</span>
              <button type="button" aria-expanded={returnHelpOpen} onClick={() => setReturnHelpOpen((open) => !open)} style={helpButtonStyle} aria-label={isId ? "Penjelasan return" : "Return explanation"}>!</button>
            </div>
            {returnHelpOpen && <div style={{ padding: "9px 10px", border: "1px solid rgb(var(--c-border))", borderRadius: 10, background: "rgb(var(--c-cream))", color: "rgb(var(--c-forest-800))", fontSize: 12, lineHeight: 1.5 }}>{isId ? "Rata-rata tertimbang dari tabel potensi return dan bobot di bawah. Ubah bobot, return ikut berubah." : "Weighted average of the potential returns and weights in the table below. Change the weights and the return will update."}</div>}
            <div aria-readonly="true" style={{ display: "flex", alignItems: "center", gap: 10, border: "1px solid rgb(var(--c-border))", borderRadius: 10, padding: "10px 12px", background: "rgb(var(--c-cream))" }}>
              <div style={{ height: 6, flex: 1, minWidth: 0, borderRadius: 99, background: "rgb(var(--c-border))", overflow: "hidden" }}><div style={{ width: Math.max(0, Math.min(100, weightedReturn / 30 * 100)) + "%", height: "100%", borderRadius: 99, background: "rgb(var(--c-accent-text))" }} /></div>
              <strong style={{ whiteSpace: "nowrap", fontSize: 13, color: "rgb(var(--c-charcoal))" }}>{formatPercent(weightedReturn)}/{isId ? "tahun" : "year"}</strong>
            </div>
          </div>
          <Card style={{ marginTop: 10, padding: 14, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
              <h4 style={{ margin: 0, fontSize: 14, color: "rgb(var(--c-charcoal))" }}>{isId ? "Alokasi aset" : "Asset allocation"}</h4>
              <button type="button" aria-expanded={allocationHelpOpen} onClick={() => setAllocationHelpOpen((open) => !open)} style={helpButtonStyle} aria-label={isId ? "Penjelasan alokasi aset" : "Asset allocation explanation"}>!</button>
            </div>
            {allocationHelpOpen && <div style={{ marginBottom: 10, padding: "9px 10px", border: "1px solid rgb(var(--c-border))", borderRadius: 10, background: "rgb(var(--c-cream))", color: "rgb(var(--c-forest-800))", fontSize: 12, lineHeight: 1.5 }}>{isId ? "Ubah nama instrumen, potensi return, dan bobot sesuai rencanamu. Total bobot harus 100%. Return rata-rata dihitung otomatis dari bobot dan ikut mengubah proyeksi di atas." : "Edit instrument names, potential returns, and weights to fit your plan. Total weight must be 100%. The weighted average return is calculated automatically and updates the projection above."}</div>}
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.5fr) minmax(0,.9fr) minmax(0,.8fr) 28px", gap: 6, alignItems: "center", minWidth: 0, marginBottom: 4 }}>
              <span style={smallLabelStyle}>{isId ? "Instrumen" : "Instrument"}</span>
              <span style={smallLabelStyle}>{isId ? "Potensi return" : "Potential return"}</span>
              <span style={{ ...smallLabelStyle, textAlign: "right" }}>{isId ? "Bobot" : "Weight"}</span><span />
            </div>
            <div style={{ display: "grid", gap: 3, minWidth: 0 }}>
              {instruments.map((item) => (
                <div key={item.id} style={{ display: "grid", gridTemplateColumns: "minmax(0,1.5fr) minmax(0,.9fr) minmax(0,.8fr) 28px", gap: 6, alignItems: "center", minWidth: 0 }}>
                  <input aria-label={isId ? "Nama instrumen" : "Instrument name"} value={nameFor(item)} onChange={(event) => updateInstrument(item.id, "name", event.target.value)} style={{ ...fieldStyle, textAlign: "left" }} />
                  <div style={{ position: "relative", minWidth: 0 }}>
                    <input aria-label={isId ? "Potensi return (%)" : "Potential return (%)"} type="number" min={0} max={30} step={0.5} value={item.returnPct} onChange={(event) => updateInstrument(item.id, "returnPct", event.target.value === "" ? 0 : Math.max(0, Math.min(30, Number(event.target.value) || 0)))} style={{ ...fieldStyle, paddingRight: 21, textAlign: "right" }} />
                    <span aria-hidden="true" style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", fontSize: 11, color: "rgb(var(--c-muted))" }}>%</span>
                  </div>
                  <div style={{ position: "relative", minWidth: 0 }}>
                    <input aria-label={isId ? "Bobot (%)" : "Weight (%)"} type="number" min={0} max={100} step={5} value={item.weight} onChange={(event) => updateInstrument(item.id, "weight", event.target.value === "" ? 0 : Math.max(0, Math.min(100, Number(event.target.value) || 0)))} style={{ ...fieldStyle, paddingRight: 21, textAlign: "right" }} />
                    <span aria-hidden="true" style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", fontSize: 11, color: "rgb(var(--c-muted))" }}>%</span>
                  </div>
                  <button type="button" aria-label={isId ? "Hapus instrumen" : "Remove instrument"} title={isId ? "Hapus instrumen" : "Remove instrument"} disabled={instruments.length <= 1} onClick={() => setInstruments((current) => current.length > 1 ? current.filter((entry) => entry.id !== item.id) : current)} style={{ width: 28, height: 30, border: "1px solid rgb(var(--c-border))", borderRadius: 8, background: "rgb(var(--c-cream))", color: "rgb(var(--c-charcoal))", cursor: instruments.length <= 1 ? "not-allowed" : "pointer", opacity: instruments.length <= 1 ? 0.4 : 1, fontSize: 13, padding: 0 }}>✕</button>
                </div>
              ))}
            </div>
            <button type="button" disabled={instruments.length >= 10} onClick={addInstrument} style={{ width: "100%", marginTop: 9, border: "1px dashed rgb(var(--c-accent))", borderRadius: 10, background: "transparent", color: "rgb(var(--c-accent-text))", padding: "9px 10px", fontSize: 12, fontWeight: 700, cursor: instruments.length >= 10 ? "not-allowed" : "pointer", opacity: instruments.length >= 10 ? 0.45 : 1 }}>{isId ? "+ Tambah instrumen" : "+ Add instrument"}</button>
            <div style={{ ...rowStyle, flexWrap: "wrap", alignItems: "flex-start", marginTop: 4 }}>
              <span style={{ fontSize: 12, color: "rgb(var(--c-forest-800))" }}>{isId ? "Total bobot" : "Total weight"}</span>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end", gap: 6, minWidth: 0 }}>
                {totalWeight === 100
                  ? <span style={{ display: "inline-flex", borderRadius: 999, padding: "4px 8px", background: "rgb(var(--c-forest-50))", color: "rgb(var(--c-forest-800))", fontSize: 10.5, fontWeight: 700 }}>{isId ? "Sesuai 100%" : "Matches 100%"}</span>
                  : <><span style={{ display: "inline-flex", borderRadius: 8, padding: "4px 7px", background: "rgb(var(--c-cream))", border: "1px solid rgb(var(--c-border))", color: "rgb(var(--c-charcoal))", fontSize: 10.5, fontWeight: 700 }}>{isId ? "Total bobot " + totalWeight + "% — harus 100%" : "Total weight " + totalWeight + "% — must be 100%"}</span>{totalWeight > 0 && <button type="button" onClick={normalizeWeights} style={{ border: "1px solid rgb(var(--c-border))", borderRadius: 8, padding: "5px 7px", background: "rgb(var(--c-surface))", color: "rgb(var(--c-forest-800))", fontSize: 10.5, fontWeight: 700, cursor: "pointer" }}>{isId ? "Samakan ke 100%" : "Normalize to 100%"}</button>}</>}
              </div>
            </div>
            <div style={{ ...rowStyle, borderBottom: 0, paddingBottom: 0 }}>
              <span style={{ fontSize: 12, color: "rgb(var(--c-forest-800))" }}>{isId ? "Rata-rata tertimbang (return)" : "Weighted average (return)"}</span>
              <strong style={{ fontSize: 12, color: "rgb(var(--c-accent-text))", whiteSpace: "nowrap" }}>{formatPercent(weightedReturn)}/{isId ? "tahun" : "year"}</strong>
            </div>
          </Card>
          </FormStep>
        </>
      }
      results={
        <>
          <ResultTile
            label={(isId ? "Proyeksi nilai investasi" : "Projected investment value") + " (" + safeYears + " " + (isId ? "tahun" : "years") + ")"}
            value={formatIDR(Math.round(finalValue))}
            sub={(isId ? "Modal disetor" : "Capital contributed") + " " + formatIDR(Math.round(totalContributed)) + " · " + (isId ? "asumsi, bukan jaminan" : "assumption, not a guarantee")}
          />
          <Card style={{ marginTop: 10, padding: 14, minWidth: 0, overflow: "hidden" }}>
            <h4 style={{ margin: "0 0 4px", fontSize: 14, color: "rgb(var(--c-charcoal))" }}>{isId ? "Grafik proyeksi" : "Projection chart"}</h4>
            <svg viewBox="0 0 340 125" width="100%" height="auto" role="img" aria-label={isId ? "Grafik nilai investasi dan modal disetor per tahun" : "Chart of investment value and capital contributed by year"} style={{ display: "block", maxWidth: "100%", overflow: "hidden" }}>
              <line x1="12" y1="104" x2="328" y2="104" stroke="rgb(var(--c-border))" strokeWidth="1" />
              <polyline points={contributedPoints} fill="none" stroke="rgb(var(--c-muted))" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
              <polyline points={valuePoints} fill="none" stroke="rgb(var(--c-accent-text))" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
              <text x="12" y="121" fontSize="10" fill="rgb(var(--c-muted))">{isId ? "Tahun 0" : "Year 0"}</text>
              <text x="328" y="121" textAnchor="end" fontSize="10" fill="rgb(var(--c-muted))">{isId ? "Tahun " + safeYears : "Year " + safeYears}</text>
            </svg>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 16px", alignItems: "center", fontSize: 11, color: "rgb(var(--c-forest-800))", marginTop: 4 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 99, background: "rgb(var(--c-accent-text))" }} />{isId ? "Nilai investasi" : "Investment value"}</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 99, background: "rgb(var(--c-muted))" }} />{isId ? "Modal disetor" : "Capital contributed"}</span>
            </div>
          </Card>
          <Card style={{ marginTop: 10, padding: 14, minWidth: 0 }}>
            <h4 style={{ margin: "0 0 10px", fontSize: 14, color: "rgb(var(--c-charcoal))" }}>{isId ? "Ringkasan investasi" : "Investment summary"}</h4>
            <div className="stack" style={{ gap: 0 }}>
              <BreakdownRow label={isId ? "Dana awal" : "Starting amount"} value={formatIDR(Math.round(safeStarting))} />
              <BreakdownRow label={isId ? "Total setoran" : "Total contributions"} value={formatIDR(Math.round(safeMonthly * months))} sub={months + " " + (isId ? "bulan" : "months") + " × " + formatIDR(Math.round(safeMonthly))} />
              <BreakdownRow label={isId ? "Return dari investasi" : "Investment return"} value={formatIDR(Math.round(investmentReturn))} sub={formatPercent(weightedReturn) + " / " + (isId ? "tahun" : "year")} highlight />
              <div className="divider" style={{ margin: "8px 0" }} />
              <BreakdownRow label={isId ? "Total akhir" : "Final total"} value={formatIDR(Math.round(finalValue))} highlight />
            </div>
          </Card>
          <p style={{ margin: "8px 0 0", fontSize: 10.5, lineHeight: 1.5, color: "rgb(var(--c-muted))" }}>{isId ? "Potensi return adalah asumsi ilustratif, bukan jaminan. Simulasi edukatif, bukan rekomendasi produk investasi." : "Potential returns are illustrative assumptions, not guarantees. This is an educational simulation, not an investment product recommendation."}</p>
          <div style={{ marginTop: 10, padding: "10px 12px", borderRadius: 12, background: "rgb(var(--c-forest-50))", color: "rgb(var(--c-forest-800))", fontSize: 12, lineHeight: 1.55 }}>
            {isId ? "Tahukah kamu? Investasi yang bagus bukan sekadar menghasilkan return tinggi. Susun target nominal dan waktunya, lalu sesuaikan strategi investasi dengan profil risiko serta kebutuhan likuiditasmu." : "Did you know? A good investment is not just about high returns. Set a target amount and timeline, then match your investment strategy to your risk profile and liquidity needs."}
          </div>
          <a href="https://www.wealthplanner.id/konsultasiasuransi" target="_blank" rel="noopener" style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 10, textAlign: "center", textDecoration: "none", borderRadius: 12, padding: "12px 14px", fontSize: 13, fontWeight: 700, background: "rgb(var(--c-accent))", color: "rgb(var(--c-accent-ink))" }}>{isId ? "Konsultasikan Rencana" : "Consult Your Plan"}</a>

        </>
      }
      onSave={() => onSaveResult({
        id: "invest",
        title: isId ? "Investasi" : "Investment",
        value: formatIDR(Math.round(finalValue)),
        plan: { type: "investment", targetAmount: finalValue, monthlyAmount: safeMonthly, timeframe: safeYears, preparedAssets: safeStarting },
      })}
      onNavigate={onNavigate}
      nextSteps={[
        totalWeight !== 100 ? (isId ? `Total bobot alokasi masih ${formatPercent(totalWeight, 0)}. Rapikan ke 100% supaya return rata-ratanya tepat.` : `Allocation weights add up to ${formatPercent(totalWeight, 0)}. Bring them to 100% so the average return is right.`) : null,
        safeMonthly > 0 ? (isId ? <>Atur setoran otomatis <b>Rp {formatIDR(Math.round(safeMonthly))}/bulan</b> di tanggal gajian supaya konsisten.</> : <>Set up an automatic <b>Rp {formatIDR(Math.round(safeMonthly))}/month</b> deposit on payday to stay consistent.</>) : (isId ? "Coba isi setoran bulanan untuk melihat efek menabung rutin." : "Try a monthly contribution to see the effect of regular saving."),
        isId ? <>Dari estimasi Rp {formatIDR(Math.round(finalValue))}, <b>Rp {formatIDR(Math.round(totalContributed))}</b> adalah setoranmu sendiri; sisanya potensi hasil investasi yang tidak dijamin.</> : <>Of the estimated Rp {formatIDR(Math.round(finalValue))}, <b>Rp {formatIDR(Math.round(totalContributed))}</b> is your own money; the rest is potential, unguaranteed return.</>,
        isId ? "Cocokkan alokasi dengan profil risiko dan jangka waktumu, lalu tinjau setahun sekali." : "Match the allocation to your risk profile and time horizon, and review it once a year.",
      ]}
      primaryResults={[{label:isId?"ESTIMASI NILAI INVESTASI":"ESTIMATED INVESTMENT VALUE",value:formatIDR(Math.round(finalValue)),sub:(isId?"Dalam ":"In ")+safeYears+(isId?" tahun":" years")},{label:isId?"SETORAN BULANAN":"MONTHLY CONTRIBUTION",value:formatIDR(Math.round(safeMonthly)),sub:(isId?"Total setoran ":"Total contributions ")+formatIDR(Math.round(totalContributed))}]}
      calcId="invest"
      relatedId="invest"
    />
  );
}

// ============================================================
// 4. INSURANCE CALCULATOR (WITH INFLATION)
// ============================================================
function InsuranceCalc({ onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  const isId = language === "id";
  const [income, setIncome] = React.useState(20000000);
  const [debt, setDebt] = React.useState(830000000);
  const [debtAuto, setDebtAuto] = React.useState(false);
  const [goals, setGoals] = React.useState(300000000);
  const [goalsAuto, setGoalsAuto] = React.useState(false);
  const [expenses, setExpenses] = React.useState(9000000);
  const [lifeCover, setLifeCover] = React.useState(1000000000);
  const [criticalCover, setCriticalCover] = React.useState(200000000);
  const [premium, setPremium] = React.useState(1900000);
  const [hasHealth, setHasHealth] = React.useState(true);
  const [healthLimit, setHealthLimit] = React.useState(1000000000);
  const safe = (v) => Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0;
  const nIncome = safe(income), nDebt = safe(debt), nGoals = safe(goals), nExpenses = safe(expenses);
  const nLife = safe(lifeCover), nCritical = safe(criticalCover), nPremium = safe(premium), nLimit = safe(healthLimit);
  React.useEffect(() => {
    const change = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", change);
    return () => window.removeEventListener("wealthplanner:language-changed", change);
  }, []);
  React.useEffect(() => {
    try {
      const raw = JSON.parse(window.localStorage.getItem("wp-calc-checkup") || "null");
      if (raw && Number.isFinite(Number(raw.debtOutstanding)) && Number(raw.debtOutstanding) >= 0) {
        setDebt(Number(raw.debtOutstanding)); setDebtAuto(true);
      }
    } catch { /* Ignore invalid local storage. */ }
    try {
      const raw = window.localStorage.getItem("wp-calc-goals-total");
      if (raw !== null && raw.trim() !== "" && Number.isFinite(Number(raw)) && Number(raw) >= 0) {
        setGoals(Number(raw)); setGoalsAuto(true);
      }
    } catch { /* Ignore invalid local storage. */ }
  }, []);
  const needLife = nDebt + nGoals + nExpenses * 12 * 5 + 50000000;
  const shortLife = Math.max(0, needLife - nLife);
  const needCritical = nIncome * 12 * 3;
  const shortCritical = Math.max(0, needCritical - nCritical);
  const gapTotal = shortLife + shortCritical;
  const lifeRatio = needLife > 0 ? nLife / needLife : 1;
  const criticalRatio = needCritical > 0 ? nCritical / needCritical : 1;
  const premiumPct = nIncome > 0 ? nPremium / nIncome * 100 : 0;
  const healthRatio = hasHealth ? Math.min(1, nLimit / 500000000) : 0;
  const protectionScore = Math.min(1, lifeRatio) * 8 + Math.min(1, criticalRatio) * 6 + healthRatio * 4 + (nPremium > 0 ? premiumPct <= 15 ? 2 : premiumPct <= 20 ? 1 : 0 : 0);
  React.useEffect(() => {
    try { window.localStorage.setItem("wp-calc-insurance", JSON.stringify({ protectionScore, gapTotal })); } catch { /* Storage unavailable. */ }
  }, [protectionScore, gapTotal]);
  const fmtShort = (value) => {
    const n = Number.isFinite(Number(value)) ? Number(value) : 0;
    const units = [[1e12, isId ? "triliun" : "trillion"], [1e9, isId ? "miliar" : "billion"], [1e6, isId ? "jt" : "million"]];
    for (const [scale, unit] of units) if (n >= scale) {
      const x = (n / scale).toLocaleString(isId ? "id-ID" : "en-US", { maximumFractionDigits: 2 });
      return "Rp " + x + " " + unit;
    }
    return "Rp " + n.toLocaleString(isId ? "id-ID" : "en-US", { maximumFractionDigits: 0 });
  };
  const chipStyle = (kind) => ({
    display: "inline-flex", alignItems: "center", borderRadius: 999, padding: "3px 8px",
    fontSize: 10.5, fontWeight: 700, whiteSpace: "nowrap",
    background: kind === "ok" ? "rgb(var(--c-forest-50))" : "rgb(var(--c-cream))",
    color: kind === "ok" ? "rgb(var(--c-forest-800))" : kind === "bad" ? "rgb(var(--c-down))" : "rgb(var(--c-charcoal))",
    border: "1px solid " + (kind === "ok" ? "rgb(var(--c-forest-100))" : kind === "bad" ? "rgb(var(--c-down))" : "rgb(var(--c-warn))")
  });
  const status = (ratio) => ratio >= 1 ? { text: isId ? "Cukup" : "Adequate", kind: "ok" } : ratio >= .5 ? { text: isId ? "Kurang" : "Short", kind: "warn" } : { text: isId ? "Rendah" : "Low", kind: "bad" };
  const healthStatus = !hasHealth ? { text: isId ? "Belum ada" : "None", kind: "bad" } : nLimit >= 500000000 ? { text: isId ? "Cukup" : "Adequate", kind: "ok" } : { text: isId ? "Kurang" : "Short", kind: "warn" };
  const premiumStatus = premiumPct <= 10 ? { text: isId ? "Sehat" : "Healthy", kind: "ok" } : premiumPct <= 15 ? { text: isId ? "Waspada" : "Caution", kind: "warn" } : { text: isId ? "Tinggi" : "High", kind: "bad" };
  const small = { fontSize: 11, color: "rgb(var(--c-muted))", lineHeight: 1.5 };
  const cardStyle = { padding: 14, border: "1px solid rgb(var(--c-border))", borderRadius: 14, background: "rgb(var(--c-surface))", display: "grid", gap: 10, minWidth: 0 };
  const rowStyle = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", minWidth: 0 };
  const chip = (s) => <span style={chipStyle(s.kind)}>{s.text}</span>;
  const line = (label, value, extra) => <div style={rowStyle}><span style={{ fontSize: 12, color: "rgb(var(--c-charcoal))" }}>{label}</span><div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", justifyContent: "flex-end" }}><strong style={{ fontSize: 12, color: "rgb(var(--c-charcoal))", overflowWrap: "anywhere" }}>{value}</strong>{extra}</div></div>;
  const inputLabel = (label, auto, onEdit) => <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}><span>{label}</span>{auto && <span style={chipStyle("ok")}>{isId ? "otomatis dari " + (label === (isId ? "Utang tersisa" : "Outstanding debt") ? "Checkup" : "Goals") : "auto from " + (label === (isId ? "Utang tersisa" : "Outstanding debt") ? "Checkup" : "Goals")}</span>}</div>;
  const choiceStyle = (active) => ({ flex: 1, border: "1px solid rgb(var(--c-border))", borderRadius: 10, padding: "10px 12px", background: active ? "rgb(var(--c-accent))" : "rgb(var(--c-surface))", color: active ? "rgb(var(--c-accent-ink))" : "rgb(var(--c-charcoal))", fontWeight: 700, cursor: "pointer" });
  return <CalcLayout
    inputs={<div style={{ display: "grid", gap: 16, minWidth: 0 }}>
      <FormStep n={1} title={isId ? "Penghasilan & pengeluaran" : "Income & expenses"} desc={isId ? "Yang perlu digantikan jika terjadi risiko." : "What would need replacing if something happens."}>
      <NumberInput label={isId ? "Penghasilan / bulan" : "Income / month"} prefix="Rp" value={income} onChange={setIncome} step={500000}/>
      <NumberInput label={isId ? "Pengeluaran bulanan keluarga" : "Family monthly expenses"} prefix="Rp" value={expenses} onChange={setExpenses} step={500000}/>
      </FormStep>
      <FormStep n={2} title={isId ? "Kewajiban yang harus tetap jalan" : "Obligations that must continue"} desc={isId ? "Terisi otomatis dari kalkulator lain jika sudah dihitung." : "Filled in from other calculators if you've used them."}>
      <NumberInput label={inputLabel(isId ? "Utang tersisa" : "Outstanding debt", debtAuto)} prefix="Rp" value={debt} onChange={(v) => { setDebt(v); setDebtAuto(false); }} step={10000000}/>
      <NumberInput label={inputLabel(isId ? "Dana pendidikan & tujuan keluarga" : "Education & family goals fund", goalsAuto)} help={isId ? "Total target yang harus tetap tercapai walau pencari nafkah tidak ada, mis. dana pendidikan anak." : "Goals that must still be reached even without the breadwinner, e.g. children's education."} prefix="Rp" value={goals} onChange={(v) => { setGoals(v); setGoalsAuto(false); }} step={10000000}/>
      </FormStep>
      <FormStep n={3} title={isId ? "Proteksi yang sudah kamu punya" : "Protection you already have"} desc={isId ? "Lihat di polis. Isi 0 kalau belum punya." : "Check your policies. Enter 0 if you have none."}>
      <NumberInput label={isId ? "Santunan jiwa terpasang" : "Life cover in force"} help={isId ? "Uang pertanggungan (UP) asuransi jiwa: uang yang dibayarkan ke ahli waris jika tertanggung meninggal dunia. Lihat di polis." : "Life insurance sum assured: the amount paid to beneficiaries if the insured dies. Check your policy."} prefix="Rp" value={lifeCover} onChange={setLifeCover} step={50000000}/>
      <NumberInput label={isId ? "Santunan sakit kritis terpasang" : "Critical illness cover in force"} help={isId ? "Santunan tunai saat didiagnosis penyakit kritis yang tercantum di polis (mis. kanker, stroke, serangan jantung)." : "A cash benefit paid on diagnosis of a critical illness listed in the policy (e.g. cancer, stroke, heart attack)."} prefix="Rp" value={criticalCover} onChange={setCriticalCover} step={25000000}/>
      <NumberInput label={isId ? "Premi / bulan terpasang" : "Premium / month in force"} help={isId ? "Total premi semua polis per bulan (jiwa, sakit kritis, kesehatan)." : "Total monthly premium across all policies (life, critical illness, health)."} prefix="Rp" value={premium} onChange={setPremium} step={100000}/>
      <div><div style={{ fontSize: 12, fontWeight: 600, color: "rgb(var(--c-charcoal))", marginBottom: 7 }}>{isId ? "Asuransi kesehatan rawat inap" : "Inpatient health insurance"}</div><div style={{ display: "flex", gap: 8 }}><button type="button" aria-pressed={hasHealth} onClick={() => setHasHealth(true)} style={choiceStyle(hasHealth)}>{isId ? "Ada" : "Yes"}</button><button type="button" aria-pressed={!hasHealth} onClick={() => setHasHealth(false)} style={choiceStyle(!hasHealth)}>{isId ? "Tidak ada" : "None"}</button></div></div>
      {hasHealth && <NumberInput label={isId ? "Limit tahunan" : "Annual limit"} help={isId ? "Batas maksimal biaya rawat inap yang ditanggung polis dalam satu tahun." : "The maximum inpatient cost your policy covers in a year."} prefix="Rp" value={healthLimit} onChange={setHealthLimit} step={50000000}/>}
      </FormStep>
    </div>}
    results={<div style={{ display: "grid", gap: 10, minWidth: 0 }}>
      <ResultTile label={isId ? "Gap proteksi (jiwa + sakit kritis)" : "Protection gap (life + critical illness)"} value={fmtShort(gapTotal)} sub={isId ? "Masuk ke skor Proteksi di Financial Checkup" : "Feeds the Protection score in Financial Check-Up"}/>
      <Card padding={14}><div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>{isId ? "Jiwa" : "Life"}</div>
        {line(isId ? "Utang" : "Debt", fmtShort(nDebt))}
        {line(isId ? "Dana pendidikan & tujuan" : "Education & goals fund", fmtShort(nGoals))}
        {line(isId ? "Biaya hidup keluarga 5 tahun" : "Family living costs, 5 years", fmtShort(nExpenses * 12 * 5))}
        {line(isId ? "Dana akhir hayat" : "Final expenses", fmtShort(50000000))}
        {line((isId ? "Kebutuhan − terpasang " : "Need − cover in force ") + fmtShort(nLife), shortLife > 0 ? (isId ? "Kurang " : "Shortfall ") + fmtShort(shortLife) : (isId ? "Tercukupi" : "Fully covered"), chip(shortLife > 0 ? status(lifeRatio) : { text: isId ? "Cukup" : "Adequate", kind: "ok" }))}
      </Card>
      <Card padding={14}><div style={{ fontWeight: 700, fontSize: 14 }}>{isId ? "Kesehatan" : "Health"}</div>
        {line(isId ? "Rawat inap & limit tahunan" : "Inpatient & annual limit", hasHealth ? (isId ? "Ada · " : "Yes · ") + fmtShort(nLimit) : (isId ? "Tidak ada" : "None"), chip(healthStatus))}
        <div style={small}>{isId ? "Patokan limit minimal Rp 500 jt/tahun adalah asumsi, sesuaikan." : "The Rp 500 million/year minimum limit benchmark is an assumption; adjust it."}</div>
      </Card>
      <Card padding={14}><div style={{ fontWeight: 700, fontSize: 14 }}>{isId ? "Sakit kritis" : "Critical illness"}</div>
        {line(isId ? "Pengganti penghasilan 3 tahun" : "3-year income replacement", fmtShort(needCritical))}
        {line((isId ? "Kebutuhan − terpasang " : "Need − cover in force ") + fmtShort(nCritical), shortCritical > 0 ? (isId ? "Kurang " : "Shortfall ") + fmtShort(shortCritical) : (isId ? "Tercukupi" : "Fully covered"), chip(shortCritical > 0 ? status(criticalRatio) : { text: isId ? "Cukup" : "Adequate", kind: "ok" }))}
      </Card>
      <Card padding={14}><div style={{ fontWeight: 700, fontSize: 14 }}>{isId ? "Beban premi" : "Premium burden"}</div>
        <div style={{ height: 8, borderRadius: 99, background: "rgb(var(--c-border))", overflow: "hidden" }}><div style={{ height: "100%", width: Math.min(100, premiumPct / 20 * 100) + "%", background: premiumStatus.kind === "ok" ? "rgb(var(--c-accent-text))" : premiumStatus.kind === "warn" ? "rgb(var(--c-warn))" : "rgb(var(--c-down))" }}/></div>
        {line((fmtShort(nPremium) + (isId ? "/bln dari penghasilan" : "/month of income")), nIncome > 0 ? premiumPct.toLocaleString(isId ? "id-ID" : "en-US", { maximumFractionDigits: 1 }) + "%" : "-", chip(premiumStatus))}
        <div style={small}>{isId ? "Patokan umum 7–10% dari penghasilan." : "General benchmark: 7–10% of income."}</div>
      </Card>
      <div style={small}>{isId ? "Patokan umum untuk edukasi, bukan rekomendasi produk." : "General benchmarks for education, not a product recommendation."}</div>
      <div style={{ background: "rgb(var(--c-forest-50))", borderRadius: 12, padding: 12, fontSize: 12, lineHeight: 1.55, color: "rgb(var(--c-forest-800))", overflowWrap: "anywhere" }}>{isId ? "Tahukah kamu? Besar proteksi ideal bukan sekadar mengikuti nominal polis orang lain. Hitung kebutuhan santunan berdasarkan penghasilan, tanggungan, utang, dan tujuan keluarga agar perlindungannya sesuai kebutuhan." : "Did you know? The ideal amount of protection is not about copying someone else's policy. Calculate the benefit you need based on income, dependents, debts, and family goals so your coverage fits your needs."}</div>
      <a href="https://www.wealthplanner.id/konsultasiasuransi" target="_blank" rel="noopener" style={{ display: "block", width: "100%", boxSizing: "border-box", background: "rgb(var(--c-accent))", color: "rgb(var(--c-accent-ink))", borderRadius: 10, padding: "12px 14px", fontSize: 13, fontWeight: 700, textAlign: "center", textDecoration: "none" }}>{isId ? "Konsultasikan Rencana" : "Consult Your Plan"}</a>
    </div>}
    onSave={() => onSaveResult({ id: "insurance", title: isId ? "Kebutuhan Asuransi" : "Insurance Needs", value: fmtShort(gapTotal) + " gap", plan: { type: "income_protection", targetAmount: gapTotal, income: nIncome, timeframe: 5, preparedAssets: nLife + nCritical } })}
    nextSteps={(() => {
      const tips = [];
      if (shortLife > 0) tips.push(isId ? <>Tambah uang pertanggungan jiwa sekitar <b>{fmtShort(shortLife)}</b> agar kebutuhan keluarga tertutup.</> : <>Add about <b>{fmtShort(shortLife)}</b> of life cover so the family's needs are met.</>);
      if (shortCritical > 0) tips.push(isId ? <>Tambah santunan sakit kritis sekitar <b>{fmtShort(shortCritical)}</b> (3 tahun penghasilan).</> : <>Add about <b>{fmtShort(shortCritical)}</b> of critical illness cover (3 years of income).</>);
      if (!hasHealth) tips.push(isId ? "Pastikan ada asuransi kesehatan rawat inap, minimal BPJS Kesehatan yang aktif." : "Make sure you have inpatient health cover, at least an active BPJS Kesehatan.");
      if (nPremium > 0 && premiumPct > 10) tips.push(isId ? `Premi sekarang ${premiumPct.toLocaleString("id-ID", { maximumFractionDigits: 1 })}% dari penghasilan, di atas patokan 7–10%. Tinjau ulang polis yang tumpang tindih.` : `Premiums are ${premiumPct.toLocaleString("en-US", { maximumFractionDigits: 1 })}% of income, above the 7–10% benchmark. Review overlapping policies.`);
      if (!tips.length) tips.push(isId ? "Proteksimu sudah memenuhi patokan. Tinjau ulang setiap ada perubahan besar: menikah, punya anak, atau ambil KPR." : "Your cover meets the benchmarks. Review it after big life changes: marriage, a child, or a mortgage.");
      return tips.slice(0, 3);
    })()}
    onNavigate={onNavigate} primaryResults={[{label:isId?"TOTAL UANG PERTANGGUNGAN IDEAL":"IDEAL LIFE COVERAGE",value:fmtShort(needLife),sub:isId?"Kebutuhan proteksi jiwa":"Life protection need"},{label:isId?"PREMI PER BULAN":"PREMIUM PER MONTH",value:fmtShort(nPremium),sub:nIncome>0?(isId?premiumPct.toLocaleString("id-ID",{maximumFractionDigits:1})+"% dari income":premiumPct.toLocaleString("en-US",{maximumFractionDigits:1})+"% of income"):"-"}]}
      calcId="insurance" relatedId="insurance"
  />;
}

function BreakdownRow({ label, value, sub, highlight, muted }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, padding: "9px 0", borderBottom: "1px solid rgb(var(--c-border))", color: muted ? "rgb(var(--c-muted))" : "rgb(var(--c-charcoal))", minWidth: 0 }}>
      <div style={{ minWidth: 0, flex: "1 1 50%" }}>
        <div style={{ fontSize: 12, fontWeight: highlight ? 700 : 500, lineHeight: 1.4, overflowWrap: "anywhere" }}>{label}</div>
        {sub && <div style={{ fontSize: 10, lineHeight: 1.45, color: "rgb(var(--c-muted))", marginTop: 3 }}>{sub}</div>}
      </div>
      <div style={{ minWidth: 0, maxWidth: "60%", textAlign: "right", fontSize: highlight ? 14 : 12, fontWeight: highlight ? 800 : 600, color: highlight ? "rgb(var(--c-accent-text))" : "rgb(var(--c-charcoal))", fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>{value}</div>
    </div>
  );
}

// ============================================================
// 5. EDUCATION FUND CALCULATOR
// ============================================================
function EduCalc({ onSaveResult, onNavigate }) {
  const currentYear = new Date().getFullYear();
  const [language, setLanguage] = React.useState(getAppLanguage());
  const isId = language === "id";
  React.useEffect(() => {
    const change = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", change);
    return () => window.removeEventListener("wealthplanner:language-changed", change);
  }, []);
  const levelDurations = { TK: 2, SD: 6, SMP: 3, SMA: 3, Kuliah: 4 };
  const levelOrder = ["TK", "SD", "SMP", "SMA", "Kuliah"];
  const levelLabel = (level) => ({ TK: isId ? "TK" : "Kindergarten", SD: isId ? "SD" : "Elementary School", SMP: isId ? "SMP" : "Junior High School", SMA: isId ? "SMA" : "Senior High School", Kuliah: isId ? "Kuliah" : "College / University" }[level] || level);
  const frequencyOptions = [
    { value: "once", label: isId ? "Sekali bayar" : "One-time", payments: 1 },
    { value: "monthly", label: isId ? "Bulanan" : "Monthly", payments: 12 },
    { value: "quarterly", label: isId ? "Kuartalan" : "Quarterly", payments: 4 },
    { value: "semester", label: isId ? "Semesteran" : "Per semester", payments: 2 },
    { value: "annual", label: isId ? "Tahunan" : "Annual", payments: 1 },
  ];

  const [educationLevel, setEducationLevel] = React.useState("SD");
  const [startYear, setStartYear] = React.useState(currentYear + 1);
  const [inflation, setInflation] = React.useState(6);
  const [returnRate, setReturnRate] = React.useState(6);
  const [duration, setDuration] = React.useState(levelDurations.SD);
  const [costItems, setCostItems] = React.useState([
    { id: "pangkal", name: "Uang Pangkal", amount: 50000000, frequency: "once" },
    { id: "spp", name: "SPP", amount: 1500000, frequency: "monthly" },
    { id: "lainnya", name: "Lainnya", amount: 0, frequency: "annual" },
  ]);
  const [educationPlans, setEducationPlans] = React.useState([]);
  const [childName, setChildName] = React.useState("");

  const safeStartYear = Math.floor(Number(startYear) || currentYear);
  const safeDuration = Math.max(1, Math.floor(Number(duration) || 1));
  const yearsUntilStart = Math.max(0, safeStartYear - currentYear);
  const inflationRate = Math.max(0, Number(inflation) || 0) / 100;
  const annualReturn = Math.max(0, Number(returnRate) || 0) / 100;
  const paymentCount = (frequency) => frequencyOptions.find((x) => x.value === frequency)?.payments ?? 1;
  const frequencyLabel = (frequency) => frequencyOptions.find((x) => x.value === frequency)?.label ?? frequency;
  const costNameLabel = (name) => isId ? name : ({ "Uang Pangkal": "Entrance Fee", "SPP": "Tuition Fee", "Lainnya": "Other Costs", "Biaya Lainnya": "Other Costs" }[name] || name);
  const rupiah = (amount) => `Rp ${formatIDR(Math.round(Number.isFinite(Number(amount)) ? Number(amount) : 0))}`;

  const calculateStage = ({ level, year, years, inflationPct, returnPct, items }) => {
    const safeYear = Math.floor(Number(year) || currentYear);
    const safeYears = Math.max(1, Math.floor(Number(years) || 1));
    const infl = Math.max(0, Number(inflationPct) || 0) / 100;
    const ret = Math.max(0, Number(returnPct) || 0) / 100;
    const monthsUntilStart = Math.max(0, safeYear - currentYear) * 12;

    const yearlyCosts = Array.from({ length: safeYears }, (_, i) => {
      const targetYear = safeYear + i;
      const yearsFromNow = Math.max(0, targetYear - currentYear);
      const cost = items.reduce((sum, item) => {
        const nominal = Math.max(0, Number(item.amount) || 0);
        const inflated = nominal * Math.pow(1 + infl, yearsFromNow);
        const payments = item.frequency === "once" ? (i === 0 ? 1 : 0) : paymentCount(item.frequency);
        return sum + inflated * payments;
      }, 0);
      return { year: targetYear, cost };
    });

    const total = yearlyCosts.reduce((sum, item) => sum + item.cost, 0);
    const requiredAtStart = yearlyCosts.reduce((sum, item, i) => {
      const discount = Math.pow(1 + ret, i);
      return sum + (discount > 0 ? item.cost / discount : item.cost);
    }, 0);

    let monthlySaving;
    if (monthsUntilStart === 0) {
      monthlySaving = requiredAtStart;
    } else if (ret === 0) {
      monthlySaving = requiredAtStart / monthsUntilStart;
    } else {
      const im = Math.pow(1 + ret, 1 / 12) - 1;
      const denominator = Math.pow(1 + im, monthsUntilStart) - 1;
      monthlySaving = denominator > 0 ? requiredAtStart * im / denominator : requiredAtStart / monthsUntilStart;
    }

    return {
      id: `${level}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      level,
      startYear: safeYear,
      duration: safeYears,
      inflation: Number(inflationPct) || 0,
      returnRate: Number(returnPct) || 0,
      costItems: items.map((item) => ({ ...item, amount: Math.max(0, Number(item.amount) || 0) })),
      yearlyCosts,
      total,
      requiredAtStart,
      monthlySaving: Number.isFinite(monthlySaving) ? monthlySaving : requiredAtStart,
      monthsUntilStart,
    };
  };

  const currentStage = calculateStage({
    level: educationLevel,
    year: safeStartYear,
    years: safeDuration,
    inflationPct: inflation,
    returnPct: returnRate,
    items: costItems,
  });
  const savedEducationNeed = educationPlans.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
  const totalEducationNeed = savedEducationNeed + currentStage.total;

  const applyLevel = (level) => {
    setEducationLevel(level);
    setDuration(levelDurations[level] ?? 4);
  };
  const updateCostItem = (id, patch) => setCostItems((prev) => prev.map((item) => item.id === id ? { ...item, ...patch } : item));
  const addCostItem = () => setCostItems((prev) => [...prev, { id: `cost-${Date.now()}`, name: isId ? "Biaya Lainnya" : "Other Costs", amount: 0, frequency: "annual" }]);
  const removeCostItem = (id) => setCostItems((prev) => prev.length <= 1 ? prev : prev.filter((item) => item.id !== id));

  const addEducationPlan = () => {
    setEducationPlans((prev) => [...prev, { ...currentStage, id: `${educationLevel}-${Date.now()}` }]);
    const nextLevel = levelOrder[levelOrder.indexOf(educationLevel) + 1];
    if (nextLevel) {
      setEducationLevel(nextLevel);
      setDuration(levelDurations[nextLevel]);
    }
    setStartYear(safeStartYear + safeDuration);
  };
  const removeEducationPlan = (id) => setEducationPlans((prev) => prev.filter((item) => item.id !== id));

  const infoText = isId ? "Uang yang harus sudah ada di hari pertama jenjang dimulai. Karena sisa dana tetap diinvestasikan dengan return yang kamu isi sambil dipakai membayar biaya tiap tahun, jumlahnya lebih kecil dari total biaya." : "The amount needed on the first day of this education stage. Because the remaining funds stay invested at your assumed return while annual costs are paid, this amount is lower than the total cost.";

  // Rincian per komponen: memecah total jenjang per komponen biaya dengan rumus yang sama
  // seperti calculateStage (nominal x (1+inflasi)^tahun dari sekarang x jumlah bayar per tahun).
  // Jumlah semua komponen = total jenjang. Tidak ada rumus baru.
  const componentBreakdown = (stage) => {
    const infl = Math.max(0, Number(stage.inflation) || 0) / 100;
    return stage.costItems.map((cost, idx) => {
      const nominal = Math.max(0, Number(cost.amount) || 0);
      let total = 0;
      for (let i = 0; i < stage.duration; i++) {
        const yearsFromNow = Math.max(0, stage.startYear + i - currentYear);
        const payments = cost.frequency === "once" ? (i === 0 ? 1 : 0) : paymentCount(cost.frequency);
        total += nominal * Math.pow(1 + infl, yearsFromNow) * payments;
      }
      return { key: `${cost.id}-${idx}`, name: costNameLabel(cost.name) || (isId ? "Biaya" : "Cost"), frequency: cost.frequency, nominal, total };
    });
  };
  const frequencyNote = (cost, years) => cost.frequency === "once"
    ? (isId ? "sekali, awal jenjang" : "once, at the start")
    : `${frequencyLabel(cost.frequency).toLowerCase()} · ${paymentCount(cost.frequency)}x/${isId ? "thn" : "yr"} × ${years} ${isId ? "thn" : "yrs"}`;

  const stageColor = (level) => ({ TK: "#6EE7B7", SD: "#34D399", SMP: "#0E9F6E", SMA: "#60A5FA", Kuliah: "#2563EB" }[level] || "#9CA3AF");
  const renderStageBody = (item, isCurrent) => {
    const parts = componentBreakdown(item);
    let running = 0;
    const years = item.yearlyCosts.map((y, i) => { running += y.cost; return { ...y, n: i + 1, cumulative: running }; });
    return <div className="wp-edu-stage-body">
      <div className="wp-kpr-detail-grid">
        <div className="wp-edu-sub">
          <h5>{isId ? "Per komponen biaya" : "By cost item"}</h5>
          <div className="wp-edu-table-wrap"><table className="wp-edu-table">
            <thead><tr><th>{isId ? "Komponen" : "Item"}</th><th>{isId ? "Harga hari ini" : "Today"}</th><th>{isId ? "Total jenjang" : "Stage total"}</th></tr></thead>
            <tbody>{parts.map((c) => <tr key={c.key}>
              <td>{c.name}<small>{frequencyNote(c, item.duration)}</small></td>
              <td>{rupiah(c.nominal)}</td>
              <td className="is-strong">{rupiah(c.total)}</td>
            </tr>)}</tbody>
            <tfoot><tr><td>Total</td><td></td><td className="is-accent">{rupiah(item.total)}</td></tr></tfoot>
          </table></div>
          <p className="wp-edu-p">{isId ? `Total jenjang sudah termasuk kenaikan biaya ${item.inflation}%/tahun.` : `Stage total includes ${item.inflation}%/year cost increases.`}</p>
        </div>
        <div className="wp-edu-sub">
          <h5>{isId ? "Per tahun" : "Per year"}</h5>
          <div className="wp-edu-table-wrap"><table className="wp-edu-table">
            <thead><tr><th>{isId ? "Tahun" : "Year"}</th><th>{isId ? "Ke" : "No."}</th><th>{isId ? "Biaya" : "Cost"}</th><th>{isId ? "Kumulatif" : "Cumulative"}</th></tr></thead>
            <tbody>{years.map((y) => <tr key={y.year}>
              <td className="is-strong">{y.year}</td>
              <td className="is-muted">{y.n}</td>
              <td className="is-strong">{rupiah(y.cost)}</td>
              <td className="is-muted">{rupiah(y.cumulative)}</td>
            </tr>)}</tbody>
          </table></div>
          <p className="wp-edu-p">{isId ? `Dana siap saat mulai lebih kecil dari total karena sisa dana tetap tumbuh ${item.returnRate}%/tahun selama dipakai.` : `The fund needed at the start is lower than the total because the rest keeps growing ${item.returnRate}%/year while it is used.`}</p>
        </div>
      </div>
      {!isCurrent && <div className="wp-edu-stage-actions"><button type="button" className="wp-edu-remove" onClick={() => removeEducationPlan(item.id)}><Trash2 size={13} />{isId ? "Hapus jenjang ini" : "Remove this stage"}</button></div>}
    </div>;
  };

  const nearestStage = [...educationPlans, currentStage].sort((a, b) => a.startYear - b.startYear)[0];
  const allStages = [...educationPlans, { ...currentStage, id: "current" }];

  return <CalcLayout
    inputs={<>
      <FormStep n={1} title={isId ? "Jenjang yang direncanakan" : "Planned education stage"} desc={isId ? "Hitung per jenjang, lalu tambahkan jenjang berikutnya." : "Calculate one stage at a time, then add the next one."} aside={educationPlans.length > 0 ? <Tag variant="accent">{educationPlans.length} {isId ? "jenjang ditambahkan" : "stages added"}</Tag> : null}>
      <div className="wp-calc-field">
        <label htmlFor="edu-child-name" className="wp-calc-label">{isId ? "Nama anak (opsional)" : "Child's name (optional)"}</label>
        <input id="edu-child-name" type="text" value={childName} maxLength={40} onChange={(e) => setChildName(e.target.value)} placeholder={isId ? "mis. Aisyah" : "e.g. Aisyah"} style={{ width: "100%", boxSizing: "border-box", padding: "0 13px", fontSize: 13 }} />
      </div>
      <div>
        <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "rgb(var(--c-forest-800))", marginBottom: 7 }}>{isId ? "Jenjang pendidikan" : "Education stage"}</label>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
          {levelOrder.map((level) => <button key={level} type="button" onClick={() => applyLevel(level)} style={{ minWidth: 0, padding: "9px 6px", borderRadius: 9, border: educationLevel === level ? "2px solid rgb(var(--c-accent-text))" : "1px solid rgb(var(--c-border))", background: educationLevel === level ? "rgb(var(--c-forest-50))" : "rgb(var(--c-surface))", color: "rgb(var(--c-charcoal))", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>{levelLabel(level)}</button>)}
        </div>
      </div>
      <NumberInput label={isId ? "Tahun mulai pendidikan" : "Education start year"} value={startYear} onChange={setStartYear} min={currentYear} step={1} hint={yearsUntilStart === 0 ? (isId ? "Pendidikan dimulai tahun ini." : "Education starts this year.") : (isId ? `Sekitar ${yearsUntilStart} tahun lagi.` : `In about ${yearsUntilStart} years.`)} />
      <Slider label={isId ? "Durasi pendidikan" : "Education duration"} value={duration} onChange={setDuration} min={1} max={12} step={1} format={(v) => `${v} ${isId ? "tahun" : "years"}`} />
      </FormStep>
      <FormStep n={2} title={isId ? "Rincian biaya (harga hari ini)" : "Cost breakdown (today's prices)"} desc={isId ? "Atur komponen biaya dan frekuensi pembayaran sesuai kondisi sekolah/kampus." : "Set cost items and payment frequency based on your school or university."}>
      <div className="wp-edu-costs">
        <div className="wp-edu-list">
        <div className="wp-edu-list-head" aria-hidden="true"><span>{isId ? "Komponen" : "Item"}</span><span>{isId ? "Nominal" : "Amount"}</span><span>{isId ? "Frekuensi" : "Frequency"}</span><span></span></div>
        {costItems.map((item) => <div key={item.id} className="wp-edu-cost">
          <input className="wp-edu-input wp-edu-name" aria-label={isId ? "Nama biaya" : "Cost name"} value={costNameLabel(item.name)} onChange={(e) => updateCostItem(item.id, { name: e.target.value })} placeholder={isId ? "Nama biaya" : "Cost name"} />
          <div className="wp-edu-amount"><NumberInput label="" prefix="Rp" value={item.amount} onChange={(v) => updateCostItem(item.id, { amount: v })} step={100000} /></div>
          <select className="wp-edu-input wp-edu-freq" aria-label={isId ? "Frekuensi bayar" : "Payment frequency"} value={item.frequency} onChange={(e) => updateCostItem(item.id, { frequency: e.target.value })}>
            {frequencyOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
          <div className="wp-edu-delcell">{costItems.length > 1 && <button type="button" className="wp-edu-del" onClick={() => removeCostItem(item.id)} aria-label={(isId ? "Hapus " : "Remove ") + costNameLabel(item.name)} title={isId ? "Hapus" : "Remove"}><Trash2 size={15} /></button>}</div>
          <div className="wp-edu-cost-hint">{item.frequency === "once" ? (isId ? "Dibayar satu kali pada awal jenjang." : "Paid once at the start of the stage.") : (isId ? `${paymentCount(item.frequency)}x per tahun selama ${safeDuration} tahun · ${rupiah((Number(item.amount) || 0) * paymentCount(item.frequency))}/tahun (harga hari ini)` : `${paymentCount(item.frequency)}x per year for ${safeDuration} years · ${rupiah((Number(item.amount) || 0) * paymentCount(item.frequency))}/year (today's price)`)}</div>
        </div>)}
        </div>
        <button type="button" className="wp-edu-add" onClick={addCostItem}><Plus size={14} />{isId ? "Tambah komponen biaya" : "Add cost item"}</button>
      </div>
      </FormStep>
      <FormStep n={3} title={isId ? "Asumsi" : "Assumptions"}>
      <Slider label={isId ? "Inflasi / kenaikan biaya pendidikan" : "Education cost inflation"} help={isId ? "Perkiraan kenaikan biaya sekolah per tahun. Biaya pendidikan bisa naik lebih cepat dari inflasi umum; cek kenaikan uang sekolah beberapa tahun terakhir di sekolah tujuan." : "Expected yearly increase in school fees. Education costs can rise faster than general inflation; check the school's fee increases over recent years."} value={inflation} onChange={setInflation} min={0} max={15} step={0.5} format={(v) => `${v}%/${isId ? "tahun" : "year"}`} />
      <Slider label={isId ? "Estimasi return investasi" : "Estimated investment return"} help={isId ? "Imbal hasil tahunan dari tempat dana pendidikan disimpan (tabungan, deposito, reksa dana). Tidak dijamin; pakai angka yang konservatif." : "Yearly return from where the education fund is kept (savings, deposits, mutual funds). Not guaranteed; use a conservative number."} value={returnRate} onChange={setReturnRate} min={0} max={15} step={0.5} format={(v) => `${v}%/tahun`} />
      </FormStep>
      <div className="wp-edu-sim">
        <div style={{ fontSize: 11, color: "var(--calc-muted)", marginBottom: 5 }}>{isId ? "Simulasi saat ini" : "Current simulation"}</div>
        <div style={{ fontSize: 14, fontWeight: 700, color: "rgb(var(--c-charcoal))" }}>{educationLevel} · {safeStartYear}–{safeStartYear + safeDuration - 1}</div>
        <div style={{ fontSize: 14, fontWeight: 700, color: "rgb(var(--c-accent-text))", marginTop: 4 }}>{rupiah(currentStage.total)}</div>
      </div>
      <Button onClick={addEducationPlan} icon={<Plus size={15} />} iconRight={<ArrowRight size={14} />}>{isId ? "Tambahkan" : "Add"} {levelLabel(educationLevel)}</Button>
    </>}
    results={<>
      <section className="wp-edu-recap" aria-label={isId ? "Rekap dana pendidikan" : "Education fund summary"}>
        <div className="wp-edu-recap-top">
          <div className="min-w-0">
            <span>{isId ? "Total dana pendidikan" : "Total education fund"}{childName.trim() ? ` · ${childName.trim()}` : ""}</span>
            <b>{rupiah(totalEducationNeed)}</b>
            <small>{allStages.length} {isId ? "jenjang" : (allStages.length === 1 ? "stage" : "stages")} · {Math.min(...allStages.map((x) => x.startYear))}–{Math.max(...allStages.map((x) => x.startYear + x.duration - 1))}</small>
          </div>
          {nearestStage && <div className="wp-edu-recap-side">
            <span>{isId ? "Mulai menabung" : "Start saving"}</span>
            <b>{nearestStage.monthsUntilStart === 0 ? (isId ? "Siapkan sekarang" : "Prepare now") : `${rupiah(nearestStage.monthlySaving)}/${isId ? "bln" : "mo"}`}</b>
            <small>{isId ? "untuk" : "for"} {levelLabel(nearestStage.level)} ({nearestStage.startYear})</small>
          </div>}
        </div>
        <div className="wp-edu-bar" aria-hidden="true">{allStages.map((st) => <i key={st.id} style={{ flexGrow: Math.max(st.total, 1), background: stageColor(st.level) }} />)}</div>
        <div className="wp-edu-legend">{allStages.map((st) => <span key={st.id}><i style={{ background: stageColor(st.level) }} />{levelLabel(st.level)} {totalEducationNeed > 0 ? Math.round(st.total / totalEducationNeed * 100) : 0}%</span>)}</div>
      </section>
      <div className="wp-edu-stages">
        {allStages.map((st) => {
          const isCurrent = st.id === "current";
          return <details key={st.id} className="wp-edu-stage" open={isCurrent ? true : undefined}>
            <summary>
              <div className="wp-edu-stage-name">
                <i style={{ background: stageColor(st.level) }} />
                <div className="min-w-0">
                  <b>{levelLabel(st.level)}</b>{isCurrent && <em>{isId ? "simulasi" : "simulation"}</em>}
                  <small>{st.startYear}–{st.startYear + st.duration - 1} · {st.duration} {isId ? "tahun" : "years"}</small>
                </div>
              </div>
              <div className="wp-edu-stage-nums">
                <div><span>{isId ? "Total biaya" : "Total cost"}</span><b>{rupiah(st.total)}</b></div>
                <div><span className="wp-calc-label-row" onClick={(e) => e.preventDefault()}>{isId ? "Dana siap saat mulai" : "Fund at start"}<HelpTip label={isId ? "Dana siap saat mulai" : "Fund at start"} text={infoText} /></span><b>{rupiah(st.requiredAtStart)}</b></div>
                <div><span>{isId ? "Tabungan/bulan" : "Saving/month"}</span><b className="is-accent">{st.monthsUntilStart === 0 ? (isId ? "Siapkan sekarang" : "Prepare now") : rupiah(st.monthlySaving)}</b></div>
              </div>
              <ChevronRight size={16} className="wp-edu-chev" aria-hidden="true" />
            </summary>
            {renderStageBody(st, isCurrent)}
          </details>;
        })}
      </div>
      <div className="wp-edu-note">{isId ? "Catatan: uang pangkal sekali bayar dihitung di tahun pertama. Biaya lain mengikuti frekuensi pembayaran × durasi. Inflasi dan return adalah asumsi, sesuaikan." : "Note: one-time entrance fees are counted in the first year. Other costs follow the selected payment frequency × duration. Inflation and returns are assumptions; adjust as needed."}</div>
      <a className="wp-edu-cta" href="https://www.wealthplanner.id/konsultasiasuransi" target="_blank" rel="noopener noreferrer">{isId ? "Diskusikan rencana keuanganmu" : "Discuss Your Plan"} →</a>
    </>}
    onSave={() => onSaveResult({
      id: "edu",
      title: "Dana Pendidikan",
      value: formatIDR(Math.round(totalEducationNeed)),
      plan: {
        type: "education",
        targetAmount: totalEducationNeed,
        monthlyAmount: nearestStage?.monthlySaving ?? 0,
        timeframe: nearestStage?.monthsUntilStart ? nearestStage.monthsUntilStart / 12 : 0,
        targetYear: nearestStage?.startYear ?? safeStartYear,
        stages: educationPlans,
      },
    })}
    onNavigate={onNavigate}
    nextSteps={[
      !nearestStage ? null : nearestStage.monthsUntilStart === 0
        ? (isId ? <>{levelLabel(nearestStage.level)} dimulai tahun ini: siapkan <b>{rupiah(nearestStage.requiredAtStart)}</b> sebelum jenjang dimulai.</> : <>{levelLabel(nearestStage.level)} starts this year: have <b>{rupiah(nearestStage.requiredAtStart)}</b> ready before it begins.</>)
        : (isId ? <>Sisihkan <b>{rupiah(nearestStage.monthlySaving)}/bulan</b> selama {nearestStage.monthsUntilStart} bulan di pos tabungan khusus pendidikan{childName.trim() ? " " + childName.trim() : ""}, terpisah dari dana darurat.</> : <>Set aside <b>{rupiah(nearestStage.monthlySaving)}/month</b> for {nearestStage.monthsUntilStart} months in a dedicated education fund{childName.trim() ? " for " + childName.trim() : ""}, separate from your emergency fund.</>),
      levelOrder.indexOf(educationLevel) < levelOrder.length - 1 ? (isId ? `Klik "Tambahkan ${levelLabel(educationLevel)}", lalu isi jenjang berikutnya untuk melihat total kebutuhan sampai lulus.` : `Click "Add ${levelLabel(educationLevel)}", then fill in the next stage to see the total until graduation.`) : null,
      isId ? "Cek ulang biaya ke sekolah/kampus tujuan setiap tahun dan perbarui angkanya di sini." : "Check fees with the target school each year and update the numbers here.",
    ]}
    primaryResults={[{label:isId?"TOTAL BIAYA PENDIDIKAN":"TOTAL EDUCATION COST",value:rupiah(totalEducationNeed),sub:(isId?"Gabungan rencana pendidikan":"Combined education plans")+(childName.trim()?(isId?" untuk ":" for ")+childName.trim():"")},{label:isId?"TABUNGAN BULANAN":"MONTHLY SAVING",value:rupiah(Math.round(nearestStage?.monthlySaving ?? 0)),sub:isId?"Untuk simulasi jenjang aktif":"For the active education stage"}]}
      calcId="edu"
    relatedId="edu"
  />;
}

// ============================================================
// 6. PENSION CALCULATOR
// ============================================================
function PensionCalc({ onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => {
    const updateLanguage = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", updateLanguage);
    return () => window.removeEventListener("wealthplanner:language-changed", updateLanguage);
  }, []);
  const isId = language === "id";

  const [monthlyNeeded, setMonthlyNeeded] = React.useState(10000000);
  const [retirementAge, setRetirementAge] = React.useState(60);
  const [lifeExpectancy, setLifeExpectancy] = React.useState(85);
  const [currentAge, setCurrentAge] = React.useState(35);
  const [inflation, setInflation] = React.useState(3);
  const [returnRate, setReturnRate] = React.useState(6);

  const yearsToRetirement = Math.max(0, retirementAge - currentAge);
  const yearsInRetirement = Math.max(1, lifeExpectancy - retirementAge);
  const futureMonthly = monthlyNeeded * Math.pow(1 + inflation / 100, yearsToRetirement);
  const monthlyInRetirement = futureMonthly * Math.pow(1 + inflation / 100, yearsInRetirement / 2);
  const totalNeed = monthlyInRetirement * 12 * yearsInRetirement;
  const monthlyRate = returnRate / 100 / 12;
  const months = yearsToRetirement * 12;
  const monthlyPayment = months <= 0
    ? totalNeed
    : monthlyRate === 0
      ? totalNeed / months
      : totalNeed * monthlyRate / (Math.pow(1 + monthlyRate, months) - 1);
  const money = (value) => new Intl.NumberFormat(isId ? "id-ID" : "en-US", { maximumFractionDigits: 0 }).format(Number(value) || 0);
  // Saran: setoran bila mulai 5 tahun lebih lambat (rumus setoran yang sama, waktu menabung 60 bulan lebih pendek).
  const lateMonths = months - 60;
  const lateMonthlyPayment = lateMonths <= 0 ? null : monthlyRate === 0 ? totalNeed / lateMonths : totalNeed * monthlyRate / (Math.pow(1 + monthlyRate, lateMonths) - 1);
  const years = (value) => `${value} ${isId ? "tahun" : value === 1 ? "year" : "years"}`;
  const age = (value) => `${isId ? "Usia" : "Age"} ${value}`;

  return (
    <CalcLayout
      inputs={
        <>
          <FormStep n={1} title={isId ? "Tentang kamu" : "About you"} desc={isId ? "Untuk menghitung berapa lama menabung dan berapa lama dana dipakai." : "To work out how long you save and how long the fund must last."}>
          <Slider label={isId ? "Usia sekarang" : "Current age"} value={currentAge} onChange={(value) => { setCurrentAge(value); setRetirementAge((prev) => Math.max(prev, value + 1)); }} min={20} max={70} format={(value) => years(value)} />
          <Slider label={isId ? "Target usia pensiun" : "Target retirement age"} value={retirementAge} onChange={(value) => { setRetirementAge(value); setLifeExpectancy((prev) => Math.max(prev, value + 1)); }} min={Math.max(21, currentAge + 1)} max={80} format={(value) => years(value)} />
          <Slider label={isId ? "Perkiraan usia harapan" : "Estimated life expectancy"} help={isId ? "Sampai usia berapa dana pensiun perlu cukup. Rencanakan sampai usia yang cukup panjang supaya dana tidak habis lebih dulu." : "The age your retirement fund needs to last until. Plan for a long enough life so the money doesn't run out first."} value={lifeExpectancy} onChange={setLifeExpectancy} min={retirementAge + 1} max={110} format={(value) => years(value)} />
          </FormStep>
          <FormStep n={2} title={isId ? "Gaya hidup saat pensiun" : "Lifestyle in retirement"} desc={isId ? "Pakai nilai uang hari ini; kenaikan harga dihitung otomatis." : "Use today's money; price increases are calculated automatically."}>
          <NumberInput label={isId ? "Biaya hidup per bulan saat pensiun (harga hari ini)" : "Monthly living cost in retirement (today's prices)"} prefix="Rp" value={monthlyNeeded} onChange={setMonthlyNeeded} step={500000} />
          </FormStep>
          <FormStep n={3} title={isId ? "Asumsi" : "Assumptions"}>
          <Slider label={isId ? "Inflasi biaya hidup" : "Living cost inflation"} help={isId ? "Perkiraan kenaikan harga kebutuhan hidup per tahun." : "Expected yearly increase in living costs."} value={inflation} onChange={setInflation} min={0} max={15} step={0.5} format={(value) => `${value}%`} />
          <Slider label={isId ? "Return investasi" : "Investment return"} help={isId ? "Imbal hasil tahunan dari tempat tabungan pensiunmu disimpan. Tidak dijamin; pakai angka yang konservatif sesuai profil risikomu." : "Yearly return where your retirement savings are kept. Not guaranteed; use a conservative number that fits your risk profile."} value={returnRate} onChange={setReturnRate} min={0} max={20} step={0.5} format={(value) => `${value}%`} />
          </FormStep>
        </>
      }
      results={
        <>
          <ResultTile
            label={isId ? "Tabungan Bulanan Dibutuhkan" : "Required Monthly Savings"}
            value={money(Math.round(monthlyPayment))}
            sub={isId ? `Mulai sekarang hingga umur ${retirementAge}` : `From now until age ${retirementAge}`}
          />
          <Card style={{ marginTop: 16 }}>
            <h4 style={{ marginTop: 0, marginBottom: 16 }}>{isId ? "Simulasi Pensiun" : "Retirement Simulation"}</h4>
            <BreakdownRow label={isId ? "Tahun hingga pensiun" : "Years until retirement"} value={years(yearsToRetirement)} />
            <BreakdownRow
              label={isId ? "Estimasi kebutuhan bulanan saat pensiun" : "Estimated monthly needs in retirement"}
              value={money(Math.round(monthlyInRetirement))}
              sub={isId
                ? `Dari ${money(Math.round(futureMonthly))} setelah penyesuaian inflasi selama ${yearsToRetirement} tahun menuju pensiun.`
                : `From ${money(Math.round(futureMonthly))}, adjusted for inflation over ${yearsToRetirement} years until retirement.`}
            />
            <BreakdownRow label={isId ? "Lama masa pensiun" : "Retirement duration"} value={years(yearsInRetirement)} sub={`${age(retirementAge)}–${lifeExpectancy}`} />
            <BreakdownRow label={isId ? "Total dana yang dibutuhkan" : "Total retirement fund needed"} value={money(Math.round(totalNeed))} highlight />
            <BreakdownRow label={isId ? "Asumsi inflasi biaya hidup" : "Assumed living cost inflation"} value={`${inflation}% / ${isId ? "tahun" : "year"}`} />
            <BreakdownRow label={isId ? "Asumsi return investasi" : "Assumed investment return"} value={`${returnRate}% / ${isId ? "tahun" : "year"}`} />
          </Card>
          <div style={{ marginTop: 10, padding: "11px 13px", background: "rgb(var(--c-cream))", border: "1px solid rgb(var(--c-border))", borderRadius: 12, fontSize: 11.5, lineHeight: 1.55, color: "rgb(var(--c-forest-800))" }}>
            {isId
              ? "Simulasi ini merupakan estimasi edukatif berdasarkan asumsi inflasi dan return investasi, bukan jaminan hasil investasi. Sesuaikan asumsi dengan kondisi dan profil risiko kamu."
              : "This is an educational estimate based on assumed inflation and investment returns, not a guarantee of investment results. Adjust the assumptions to your circumstances and risk profile."}
          </div>
          <a href="https://www.wealthplanner.id/konsultasiasuransi" target="_blank" rel="noopener" style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 10, textAlign: "center", padding: "12px 14px", borderRadius: 10, background: "rgb(var(--c-accent))", color: "rgb(var(--c-accent-ink))", textDecoration: "none", fontSize: 13, fontWeight: 700 }}>
            {isId ? "Diskusikan rencana pensiunmu" : "Discuss your retirement plan"}
          </a>
        </>
      }
      onSave={() => onSaveResult({ id: "pension", title: isId ? "Dana Pensiun" : "Retirement Fund", value: money(Math.round(monthlyPayment)) + (isId ? "/bln" : "/mo"), plan: { type: "retirement", targetAmount: totalNeed, monthlyAmount: monthlyPayment, timeframe: yearsToRetirement } })}
      onNavigate={onNavigate}
      nextSteps={[
        months > 0 ? (isId ? <>Atur setoran otomatis <b>Rp {money(Math.round(monthlyPayment))}/bulan</b> ke rekening atau reksa dana khusus pensiun.</> : <>Set up an automatic <b>Rp {money(Math.round(monthlyPayment))}/month</b> transfer to a dedicated retirement account or fund.</>) : (isId ? "Usia pensiun sudah tercapai: fokus menjaga dana yang ada cukup sampai usia harapan." : "You're at retirement age: focus on making existing funds last."),
        lateMonthlyPayment !== null ? (isId ? <>Mulai sekarang paling berpengaruh: kalau baru mulai 5 tahun lagi, setorannya naik jadi <b>Rp {money(Math.round(lateMonthlyPayment))}/bulan</b>.</> : <>Starting now matters most: begin 5 years later and the deposit rises to <b>Rp {money(Math.round(lateMonthlyPayment))}/month</b>.</>) : null,
        isId ? "Cek apakah sudah punya JHT/BPJS Ketenagakerjaan atau dana pensiun kantor; saldonya mengurangi kebutuhan ini." : "Check existing pension schemes (e.g. BPJS JHT or an employer plan); their balance reduces this need.",
      ]}
      primaryResults={[{label:isId?"TOTAL KEBUTUHAN DANA PENSIUN":"TOTAL RETIREMENT FUND NEEDED",value:money(Math.round(totalNeed)),sub:isId?"Untuk seluruh masa pensiun":"For the full retirement period"},{label:isId?"TABUNGAN BULANAN":"MONTHLY SAVING",value:money(Math.round(monthlyPayment)),sub:isId?"Mulai sekarang hingga usia pensiun":"From now until retirement"}]}
      calcId="pension"
      relatedId="pension"
    />
  );
}

// ============================================================
// 7. HAJI & UMROH CALCULATOR
// ============================================================
function HajiCalc({ onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => {
    const updateLanguage = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", updateLanguage);
    return () => window.removeEventListener("wealthplanner:language-changed", updateLanguage);
  }, []);
  const isId = language === "id";

  const tahunSaatIni = new Date().getFullYear();
  const [daftarHaji, setDaftarHaji] = React.useState(40000000);
  const [nilaiManfaatSubsidi, setNilaiManfaatSubsidi] = React.useState(0);
  const [targetTahunInput, setTargetTahunInput] = React.useState(String(tahunSaatIni + 2));
  const [dpSetoran, setDpSetoran] = React.useState(10000000);
  const [inflasi, setInflasi] = React.useState(5);
  const [returnInvestasi, setReturnInvestasi] = React.useState(0);

  const finite = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
  const targetParsed = targetTahunInput.trim() === "" ? tahunSaatIni : Number(targetTahunInput);
  const targetBerangkat = Number.isFinite(targetParsed) ? targetParsed : tahunSaatIni;
  const tahunMenuju = Math.max(0, targetBerangkat - tahunSaatIni);
  const biayaHaji = Math.max(0, finite(daftarHaji));
  const bantuanAwal = Math.max(0, finite(nilaiManfaatSubsidi));
  const dp = Math.max(0, finite(dpSetoran));
  const inflasiRate = Math.max(0, finite(inflasi));
  const returnRate = Math.max(0, finite(returnInvestasi));
  const totalBiayaDenganInflasi = finite(biayaHaji * Math.pow(1 + inflasiRate / 100, tahunMenuju));
  const estimasiBantuan = finite(bantuanAwal * Math.pow(1 + inflasiRate / 100, tahunMenuju));
  const estimasiBiayaJemaah = Math.max(finite(totalBiayaDenganInflasi - estimasiBantuan), 0);
  const sisaDana = Math.max(finite(estimasiBiayaJemaah - dp), 0);
  const totalBulan = tahunMenuju * 12;
  const returnBulanan = returnRate / 100 / 12;
  const annuityDenominator = Math.pow(1 + returnBulanan, totalBulan) - 1;
  const budgetBulananRaw = totalBulan <= 0
    ? sisaDana
    : returnBulanan === 0
      ? sisaDana / totalBulan
      : annuityDenominator > 0
        ? sisaDana * returnBulanan / annuityDenominator
        : 0;
  const budgetBulanan = Math.max(finite(budgetBulananRaw), 0);
  const budgetTanpaInvestasi = totalBulan > 0 ? finite(sisaDana / totalBulan) : 0;
  const hemat = Math.max(finite(budgetTanpaInvestasi - budgetBulanan), 0);
  const percent = (value) => {
    const rounded = Math.round(finite(value) * 10) / 10;
    return `${rounded.toLocaleString(isId ? "id-ID" : "en-US", { maximumFractionDigits: 1 })}%`;
  };
  const clampTargetYear = () => {
    const parsed = targetTahunInput.trim() === "" ? tahunSaatIni : Number(targetTahunInput);
    const safeYear = Number.isFinite(parsed) ? Math.round(parsed) : tahunSaatIni;
    setTargetTahunInput(String(Math.min(tahunSaatIni + 30, Math.max(tahunSaatIni, safeYear))));
  };

  const labelStyle = { display: "block", fontSize: 12, fontWeight: 600, color: "rgb(var(--c-forest-800))", marginBottom: 6 };
  const yearInputStyle = {
    width: "100%", boxSizing: "border-box", border: "1px solid rgb(var(--c-border))",
    borderRadius: 10, padding: "11px 12px", fontSize: 13,
    background: "rgb(var(--c-surface))", color: "rgb(var(--c-charcoal))",
  };
  const resultCardStyle = {
    minWidth: 0, background: "rgb(var(--c-forest-50))",
    border: "1px solid rgb(var(--c-forest-100))", borderRadius: 16, padding: 14,
    boxSizing: "border-box",
  };
  const resultLabelStyle = {
    minHeight: 30, fontSize: 10, fontWeight: 700, letterSpacing: ".06em",
    color: "rgb(var(--c-forest-800))", textTransform: "uppercase", marginBottom: 8,
  };
  const resultValueStyle = { fontSize: 24, fontWeight: 800, lineHeight: 1.15, color: "rgb(var(--c-accent-text))", overflowWrap: "anywhere" };
  const subStyle = { fontSize: 11, color: "rgb(var(--c-forest-800))", lineHeight: 1.45, marginTop: 7, overflowWrap: "anywhere" };

  return (
    <CalcLayout
      inputs={
        <>
          <FormStep n={1} title={isId ? "Biaya & rencana berangkat" : "Cost & departure plan"}>
          <NumberInput label={isId ? "Biaya haji saat ini (acuan)" : "Current Hajj cost (reference)"} help={isId ? "Biaya per orang yang berlaku tahun ini: dari pengumuman resmi pemerintah untuk haji reguler, atau dari travel pilihanmu untuk haji khusus/umroh." : "This year's cost per person: from the official government announcement for regular Hajj, or from your chosen travel agent for special Hajj/Umrah."} prefix="Rp" value={daftarHaji} onChange={setDaftarHaji} step={1000000} />
          <NumberInput
            help={isId ? "Nilai manfaat adalah hasil pengelolaan dana setoran haji yang dipakai menutup sebagian biaya haji reguler, sehingga yang dibayar jemaah (Bipih) lebih kecil dari total biaya penyelenggaraan (BPIH)." : "The benefit value comes from managing pilgrims' Hajj deposits and covers part of the regular Hajj cost, so what the pilgrim pays (Bipih) is less than the total operating cost (BPIH)."}
            label={isId ? "Perkiraan Nilai Manfaat Haji & Subsidi Pemerintah" : "Estimated Hajj Benefit Value & Government Subsidy"}
            prefix="Rp" value={nilaiManfaatSubsidi} onChange={setNilaiManfaatSubsidi} step={1000000}
            hint={isId ? "Masukkan estimasi gabungan bantuan pembiayaan. Isi 0 jika belum ada estimasi." : "Enter the combined estimate of financing assistance. Enter 0 if you have no estimate yet."}
          />
          <div>
            <label style={labelStyle}>{isId ? "Target tahun keberangkatan" : "Target departure year"}</label>
            <input
              type="text" inputMode="numeric" pattern="[0-9]*"
              aria-label={isId ? "Target tahun keberangkatan" : "Target departure year"}
              placeholder={isId ? "Masukkan tahun" : "Enter year"}
              value={targetTahunInput}
              onChange={(event) => setTargetTahunInput(event.target.value.replace(/[^0-9]/g, ""))}
              onBlur={clampTargetYear}
              style={yearInputStyle}
            />
          </div>
          </FormStep>
          <FormStep n={2} title={isId ? "Dana yang sudah ada" : "Funds you already have"}>
          <NumberInput label={isId ? "DP / Setoran awal" : "Down payment / Initial deposit"} prefix="Rp" value={dpSetoran} onChange={setDpSetoran} step={1000000} />
          </FormStep>
          <FormStep n={3} title={isId ? "Asumsi" : "Assumptions"}>
          <Slider label={isId ? "Estimasi inflasi biaya haji" : "Estimated Hajj cost inflation"} help={isId ? "Perkiraan kenaikan biaya haji per tahun sampai tahun keberangkatan." : "Expected yearly increase in Hajj cost until your departure year."} value={inflasi} onChange={setInflasi} min={0} max={10} step={0.5} format={percent} />
          <Slider label={isId ? "Estimasi return investasi tahunan" : "Estimated annual investment return"} help={isId ? "Isi 0 kalau ditabung biasa. Isi di atas 0 kalau disimpan di instrumen syariah yang memberi imbal hasil. Tidak dijamin." : "Use 0 for a plain savings account. Above 0 if kept in a sharia instrument that pays a return. Not guaranteed."} value={returnInvestasi} onChange={setReturnInvestasi} min={0} max={20} step={0.5} format={percent} />
          </FormStep>
        </>
      }
      results={
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, marginBottom: 10 }}>
            <div style={resultCardStyle}>
              <div style={resultLabelStyle}>{isId ? "Target berangkat" : "Target departure"}</div>
              <div style={resultValueStyle}>{targetBerangkat}</div>
              <div style={subStyle}>
                {tahunMenuju === 0 ? (isId ? "Tahun ini" : "This year") : (isId ? `Dalam ${tahunMenuju} tahun` : `In ${tahunMenuju} ${tahunMenuju === 1 ? "year" : "years"}`)}
              </div>
            </div>
            <div style={resultCardStyle}>
              <div style={resultLabelStyle}>{isId ? "Estimasi biaya jemaah (setelah bantuan)" : "Estimated pilgrim cost (after assistance)"}</div>
              <div style={resultValueStyle}>{formatIDR(Math.round(estimasiBiayaJemaah))}</div>
              <div style={subStyle}>
                {isId ? "Estimasi total biaya" : "Estimated total cost"} {formatIDR(Math.round(totalBiayaDenganInflasi))} − {isId ? "bantuan" : "assistance"} {formatIDR(Math.round(estimasiBantuan))}
              </div>
            </div>
          </div>
          <Card style={{ marginTop: 10, padding: 14, gap: 10 }}>
            <h4 style={{ margin: 0, color: "rgb(var(--c-forest-800))" }}>{isId ? "Rencana Pelunasan" : "Payoff Plan"}</h4>
            <BreakdownRow label={isId ? "DP / Setoran awal" : "Down payment / Initial deposit"} value={formatIDR(Math.round(dp))} />
            <BreakdownRow label={isId ? "Sisa dana dibutuhkan" : "Remaining funds needed"} value={formatIDR(Math.round(sisaDana))} />
            <BreakdownRow label={isId ? "Budget bulanan yang diperlukan" : "Required monthly budget"} value={formatIDR(Math.round(budgetBulanan))} highlight />
            {returnRate > 0 && hemat > 0 && <BreakdownRow label={isId ? `Lebih hemat berkat investasi ${percent(returnRate)}/thn` : `Saved thanks to ${percent(returnRate)}/yr investment return`} value={`−${formatIDR(Math.round(hemat))}/${isId ? "bln" : "mo"}`} muted />}
          </Card>
          <div style={{ marginTop: 10, padding: "10px 12px", background: "rgb(var(--c-cream))", border: "1px solid rgb(var(--c-border))", borderRadius: 12, fontSize: 11.5, lineHeight: 1.5, color: "rgb(var(--c-forest-800))" }}>
            {isId
              ? "Untuk Haji Reguler, total biaya penyelenggaraan (BPIH) tidak selalu sama dengan biaya yang dibayar jemaah (Bipih). Masukkan perkiraan gabungan Nilai Manfaat Haji dan subsidi pemerintah jika ingin memperhitungkan bantuan tersebut. Nilai aktual dapat berubah setiap tahun; proyeksi bantuan di kalkulator ini hanya asumsi, bukan angka resmi untuk tahun keberangkatan mendatang."
              : "For Regular Hajj, the total operating cost (BPIH) is not always the same as the amount paid by the pilgrim (Bipih). Enter a combined estimate of Hajj Benefit Value and government subsidy if you want to include that assistance. Actual values may change every year; the assistance projection in this calculator is only an assumption, not an official figure for a future departure year."}
          </div>
          <div style={{ marginTop: 10, padding: 12, background: "rgb(var(--c-forest-50))", borderRadius: 12, fontSize: 12, lineHeight: 1.55, color: "rgb(var(--c-forest-800))" }}>
            {isId
              ? "Tahukah kamu? Persiapan haji bukan hanya soal biaya pelunasan, tetapi juga kesiapan menghadapi risiko kesehatan dan meninggal dunia. Rencanakan dana haji sekaligus pelajari opsi proteksi dan skema badal haji sesuai ketentuan yang berlaku."
              : "Did you know? Hajj preparation is not only about the final payment, but also readiness for health risks and death. Plan your Hajj funds while learning about protection options and badal Hajj arrangements, subject to applicable rules."}
          </div>
          <a href="https://www.wealthplanner.id/konsultasiasuransi" target="_blank" rel="noopener" aria-label={isId ? "Konsultasikan Rencana" : "Consult Your Plan"} style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 10, textAlign: "center", background: "rgb(var(--c-accent))", color: "rgb(var(--c-accent-ink))", borderRadius: 10, padding: "12px 14px", fontSize: 13, fontWeight: 700, textDecoration: "none" }}>
            {isId ? "Konsultasikan Rencana" : "Consult Your Plan"}
          </a>
        </>
      }
      onSave={() => onSaveResult({
        id: "haji",
        title: isId ? "Haji & Umroh" : "Hajj & Umrah",
        value: `${targetBerangkat} · Rp ${formatIDR(Math.round(budgetBulanan))}/${isId ? "bln" : "mo"}`,
        plan: { type: "hajj", targetAmount: estimasiBiayaJemaah, monthlyAmount: budgetBulanan, timeframe: tahunMenuju, preparedAssets: dp, targetYear: targetBerangkat },
      })}
      onNavigate={onNavigate}
      nextSteps={[
        sisaDana <= 0
          ? (isId ? "Dana yang ada sudah menutup estimasi biaya jemaah. Simpan di rekening terpisah supaya tidak terpakai." : "Your funds already cover the estimated pilgrim cost. Keep them in a separate account so they aren't spent.")
          : totalBulan > 0
            ? (isId ? <>Sisihkan <b>Rp {formatIDR(Math.round(budgetBulanan))}/bulan</b> sampai {targetBerangkat} di rekening atau instrumen syariah khusus haji.</> : <>Set aside <b>Rp {formatIDR(Math.round(budgetBulanan))}/month</b> until {targetBerangkat} in a dedicated sharia account or instrument.</>)
            : (isId ? <>Keberangkatan tahun ini: masih kurang <b>Rp {formatIDR(Math.round(sisaDana))}</b>.</> : <>Departing this year: still <b>Rp {formatIDR(Math.round(sisaDana))}</b> short.</>),
        isId ? "Cek ulang biaya acuan setiap tahun saat biaya baru diumumkan, lalu perbarui angkanya di sini." : "Check the reference cost each year when new fees are announced, then update it here.",
      ]}
      primaryResults={[{label:isId?"TOTAL BIAYA HAJI (SETELAH INFLASI)":"TOTAL HAJJ COST (AFTER INFLATION)",value:formatIDR(Math.round(totalBiayaDenganInflasi)),sub:isId?"Sebelum bantuan / subsidi":"Before assistance / subsidy"},{label:isId?"TABUNGAN BULANAN":"MONTHLY SAVING",value:formatIDR(Math.round(budgetBulanan)),sub:isId?"Budget hingga tahun keberangkatan":"Budget until departure year"}]}
      calcId="haji"
      relatedId={null}
    />
  );
}
// ============================================================
// 8. WARISAN CALCULATOR (REBUILT — CLEAN, SIMPLE, PIE CHART)
// ============================================================
// Redeploy trigger: refresh WarisanCalc production build.
function WarisanCalc({ onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => { const update = () => setLanguage(getAppLanguage()); window.addEventListener("wealthplanner:language-changed", update); return () => window.removeEventListener("wealthplanner:language-changed", update); }, []);
  const isId = language === "id";
  // INPUT STATE
  const [totalAset, setTotalAset] = React.useState(1000000000);
  const [hutang, setHutang] = React.useState(0);
  const [biayaPemakaman, setBiayaPemakaman] = React.useState(10000000);
  const [genderPewaris, setGenderPewaris] = React.useState("laki"); // "laki" → pasangan=Istri; "perempuan" → pasangan=Suami
  const [jumlahIstri, setJumlahIstri] = React.useState(1);
  const [suamiHidup, setSuamiHidup] = React.useState(true);
  const [jumlahAnakLaki, setJumlahAnakLaki] = React.useState(1);
  const [jumlahAnakPerempuan, setJumlahAnakPerempuan] = React.useState(1);
  const [ayahHidup, setAyahHidup] = React.useState(true);
  const [ibuHidup, setIbuHidup] = React.useState(true);
  const [modeWarisan, setModeWarisan] = React.useState("syariah");
  const [targetWarisan, setTargetWarisan] = React.useState(1000000000);

  // CALCULATIONS
  const hartaBersih = Math.max(0, totalAset - hutang - biayaPemakaman);
  const totalAnak = jumlahAnakLaki + jumlahAnakPerempuan;
  const adaAnak = totalAnak > 0;
  const adaAnakLaki = jumlahAnakLaki > 0;

  // ===== FARAIDH LOGIC =====
  // Aturan dasar (sesuai tabel):
  //  Pasangan: Suami 1/4 (ada anak) / 1/2 (tdk); Istri 1/8 (ada anak) / 1/4 (tdk)
  //  Ibu:      1/6 (ada anak) / 1/3 (tdk)
  //  Ayah:     1/6 (ada anak)  / Sisa/Ashabah (tdk ada anak)
  //  Anak:     Jika ada anak laki — semua ashabah, laki 2× perempuan
  //            Jika hanya anak perempuan — 1 anak: 1/2; 2+ anak: 2/3 (dibagi rata),
  //                                        sisa ke ashabah (ayah jika hidup)

  // 1) Pasangan
  let pasanganInfo = null;
  if (genderPewaris === "laki" && jumlahIstri > 0) {
    const total = adaAnak ? 1/8 : 1/4;
    pasanganInfo = {
      tipe: "istri",
      jumlah: jumlahIstri,
      totalFraksi: total,
      perOrang: total / jumlahIstri,
      label: adaAnak ? "1/8" : "1/4",
    };
  } else if (genderPewaris === "perempuan" && suamiHidup) {
    const total = adaAnak ? 1/4 : 1/2;
    pasanganInfo = {
      tipe: "suami",
      jumlah: 1,
      totalFraksi: total,
      perOrang: total,
      label: adaAnak ? "1/4" : "1/2",
    };
  }
  const pasanganFraksi = pasanganInfo ? pasanganInfo.totalFraksi : 0;

  // 2) Ibu
  const ibuFraksi = ibuHidup ? (adaAnak ? 1/6 : 1/3) : 0;

  // 3) Ayah — porsi tetap hanya jika ada anak
  const ayahTetap = (ayahHidup && adaAnak) ? 1/6 : 0;

  // 4) Anak
  let anakInfo = null;
  if (adaAnak) {
    if (adaAnakLaki) {
      // Semua anak ashabah, berbagi sisa setelah furudh
      const sisaUntukAnak = Math.max(0, 1 - pasanganFraksi - ibuFraksi - ayahTetap);
      const unit = sisaUntukAnak / (2 * jumlahAnakLaki + jumlahAnakPerempuan);
      anakInfo = {
        mode: "ashabah",
        fraksiLaki: 2 * unit,
        fraksiPerempuan: unit,
        totalFraksi: sisaUntukAnak,
      };
    } else {
      // Hanya anak perempuan → fardh
      const total = jumlahAnakPerempuan === 1 ? 1/2 : 2/3;
      anakInfo = {
        mode: "furudh",
        totalFraksi: total,
        perOrang: total / jumlahAnakPerempuan,
        label: jumlahAnakPerempuan === 1 ? "1/2" : "2/3",
      };
    }
  }
  const anakFraksi = anakInfo ? anakInfo.totalFraksi : 0;

  // Sisa untuk Ayah (ashabah) — bisa terjadi:
  //   • Tidak ada anak → ayah dapat seluruh sisa
  //   • Anak perempuan saja → ayah dapat 1/6 (tetap) + sisa setelah anak perempuan
  const ayahSisa = ayahHidup
    ? Math.max(0, 1 - pasanganFraksi - ibuFraksi - ayahTetap - anakFraksi)
    : 0;
  // Ayah hanya boleh mengambil sisa kalau "berhak ashabah" — yaitu saat tidak ada anak laki
  const ayahDapatSisa = ayahHidup && !adaAnakLaki ? ayahSisa : 0;

  // ===== BUILD DISPLAY ROWS =====
  const ahliWaris = [];

  // Pasangan
  if (pasanganInfo) {
    if (pasanganInfo.tipe === "istri") {
      for (let i = 0; i < pasanganInfo.jumlah; i++) {
        ahliWaris.push({
          nama: `Istri${pasanganInfo.jumlah > 1 ? " " + (i + 1) : ""}`,
          status: "Ashabul Furudh",
          fraksiText: pasanganInfo.jumlah > 1
            ? `${pasanganInfo.label} ÷ ${pasanganInfo.jumlah}`
            : pasanganInfo.label,
          fraksi: pasanganInfo.perOrang,
        });
      }
    } else {
      ahliWaris.push({
        nama: "Suami",
        status: "Ashabul Furudh",
        fraksiText: pasanganInfo.label,
        fraksi: pasanganInfo.totalFraksi,
      });
    }
  }

  // Ayah — gabung porsi tetap + sisa
  if (ayahHidup) {
    const ayahTotal = ayahTetap + ayahDapatSisa;
    if (ayahTotal > 1e-9) {
      let status, fraksiText;
      if (ayahTetap > 0 && ayahDapatSisa > 0) {
        status = "Ashabul Furudh + Ashabah";
        fraksiText = "1/6 + sisa";
      } else if (ayahTetap > 0) {
        status = "Ashabul Furudh";
        fraksiText = "1/6";
      } else {
        status = "Ashabah";
        fraksiText = "Sisa";
      }
      ahliWaris.push({ nama: "Ayah", status, fraksiText, fraksi: ayahTotal });
    }
  }

  // Ibu
  if (ibuHidup) {
    ahliWaris.push({
      nama: "Ibu",
      status: "Ashabul Furudh",
      fraksiText: adaAnak ? "1/6" : "1/3",
      fraksi: ibuFraksi,
    });
  }

  // Anak
  if (anakInfo) {
    if (anakInfo.mode === "ashabah") {
      for (let i = 0; i < jumlahAnakLaki; i++) {
        ahliWaris.push({
          nama: `Anak Laki-laki${jumlahAnakLaki > 1 ? " " + (i + 1) : ""}`,
          status: "Ashabah",
          fraksiText: `${(anakInfo.fraksiLaki * 100).toFixed(1)}%`,
          fraksi: anakInfo.fraksiLaki,
        });
      }
      for (let i = 0; i < jumlahAnakPerempuan; i++) {
        ahliWaris.push({
          nama: `Anak Perempuan${jumlahAnakPerempuan > 1 ? " " + (i + 1) : ""}`,
          status: "Ashabah",
          fraksiText: `${(anakInfo.fraksiPerempuan * 100).toFixed(1)}%`,
          fraksi: anakInfo.fraksiPerempuan,
        });
      }
    } else {
      // Hanya anak perempuan
      for (let i = 0; i < jumlahAnakPerempuan; i++) {
        ahliWaris.push({
          nama: `Anak Perempuan${jumlahAnakPerempuan > 1 ? " " + (i + 1) : ""}`,
          status: "Ashabul Furudh",
          fraksiText: jumlahAnakPerempuan > 1
            ? `${anakInfo.label} ÷ ${jumlahAnakPerempuan}`
            : anakInfo.label,
          fraksi: anakInfo.perOrang,
        });
      }
    }
  }

  // Koreksi 'aul: normalisasi bagian saat total furudh melebihi harta.
  const totalFraksiSebelumAul = ahliWaris.reduce((sum, aw) => sum + aw.fraksi, 0);
  const adaAul = totalFraksiSebelumAul > 1 + 1e-9;
  if (adaAul) ahliWaris.forEach((aw) => { aw.fraksi /= totalFraksiSebelumAul; aw.fraksiText = "Bagian disesuaikan ('aul)"; });

  // Tambahkan nominal
  ahliWaris.forEach((aw) => { aw.nominal = hartaBersih * aw.fraksi; });

  // PIE CHART DATA
  const pieData = ahliWaris.map((aw) => ({
    name: aw.nama,
    value: Math.round(aw.nominal),
    fraksi: aw.fraksi,
  }));

  const COLORS = ["rgb(var(--c-accent))", "rgb(var(--c-forest-800))", "rgb(var(--c-accent-text))", "rgb(var(--c-forest-50))", "rgb(var(--c-accent-ink))", "rgb(var(--c-muted))", "rgb(var(--c-charcoal))"];

  const pctTarget = targetWarisan > 0 ? Math.min(100, Math.round((Math.max(0, hartaBersih) / targetWarisan) * 100)) : 0;
  const kurangTarget = Math.max(0, targetWarisan - Math.max(0, hartaBersih));
  const totalNominalBagi = ahliWaris.reduce((sum, aw) => sum + aw.nominal, 0);
  const modeBtn = (active) => ({
    flex: 1, minWidth: 0, padding: "8px 6px", borderRadius: 10, border: 0, cursor: "pointer",
    font: "inherit", fontSize: 12, fontWeight: 700,
    background: active ? "rgb(var(--c-accent))" : "rgb(var(--c-cream))",
    color: active ? "rgb(var(--c-accent-ink))" : "rgb(var(--c-forest-800))",
  });
  const th = { padding: "6px 0", fontWeight: 600, color: "rgb(var(--c-forest-800))", fontSize: 11 };
  const td = { padding: "7px 0", fontSize: 12, fontWeight: 600, fontVariantNumeric: "tabular-nums" };

  return (
    <CalcLayout
      nextSteps={[
        kurangTarget > 0 ? <>Harta bersih masih kurang <b>Rp {formatIDR(Math.round(kurangTarget))}</b> dari target. Asuransi jiwa bisa menutup kekurangan ini.</> : "Harta bersih sudah mencapai target warisan.",
        "Simpan daftar aset dan utang di satu tempat agar keluarga mudah mengurusnya.",
        modeWarisan === "syariah" ? "Untuk kasus lebih lengkap (saudara, kakek/nenek, wasiat), konsultasikan ke ahli faraidh atau Pengadilan Agama." : "Pembagian ke tiap ahli waris (faraidh) hanya ditampilkan pada mode Syariah.",
      ]}
      primaryResults={[{label:isId?"TOTAL HARTA YANG DIBAGI":"TOTAL ESTATE TO DISTRIBUTE",value:formatIDR(Math.round(Math.max(0,hartaBersih))),sub:"Aset "+formatIDR(totalAset)+" − Hutang "+formatIDR(hutang)+" − Pemakaman "+formatIDR(biayaPemakaman)}]}
      calcId="warisan"
      onNavigate={onNavigate}
      onSave={() => onSaveResult({
        id: "warisan",
        title: "Perencanaan Warisan",
        value: modeWarisan === "umum"
          ? `Harta bersih ${formatIDR(Math.round(hartaBersih))} · ${pctTarget}% dari target`
          : `${ahliWaris.length} ahli waris · Total ${formatIDR(Math.round(totalNominalBagi))}`,
        plan: { type: "inheritance", targetAmount: modeWarisan === "umum" ? targetWarisan : totalAset, preparedAssets: totalAset - hutang, timeframe: 1 },
      })}
      inputs={
        <>
          <FormStep n={1} title="Metode pembagian" help="Faraidh: pembagian warisan menurut hukum Islam, dengan bagian yang sudah ditentukan untuk tiap ahli waris. Umum: hanya menghitung harta bersih dan kecukupannya terhadap target.">
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={() => setModeWarisan("umum")} style={modeBtn(modeWarisan === "umum")}>Umum</button>
            <button type="button" onClick={() => setModeWarisan("syariah")} style={modeBtn(modeWarisan === "syariah")}>Syariah (Faraidh)</button>
          </div>
          </FormStep>
          <FormStep n={2} title="Harta yang ditinggalkan" desc="Utang dan biaya dibayar lebih dulu sebelum harta dibagi.">
          <NumberInput label="Total Aset" prefix="Rp" value={totalAset} onChange={setTotalAset} step={50000000} />
          <NumberInput label="Hutang" prefix="Rp" value={hutang} onChange={setHutang} step={10000000} />
          <NumberInput label="Biaya Pemakaman & Kewajiban" help="Biaya pengurusan jenazah dan kewajiban lain yang harus diselesaikan lebih dulu sebelum harta dibagi ke ahli waris." prefix="Rp" value={biayaPemakaman} onChange={setBiayaPemakaman} step={5000000} />
          </FormStep>
          <FormStep n={3} title="Target warisan">
          <NumberInput label="Target Warisan" prefix="Rp" value={targetWarisan} onChange={setTargetWarisan} step={50000000} hint="Target digunakan untuk melihat kecukupan harta bersih." />
          </FormStep>
          {modeWarisan === "syariah" && (
            <FormStep n={4} title="Ahli waris yang masih hidup" desc="Kalkulator ini mencakup pasangan, anak, ayah, dan ibu.">
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: "rgb(var(--c-forest-800))", marginBottom: 7 }}>Jenis Kelamin Pewaris</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" onClick={() => setGenderPewaris("laki")} style={modeBtn(genderPewaris === "laki")}>Laki-laki</button>
                  <button type="button" onClick={() => setGenderPewaris("perempuan")} style={modeBtn(genderPewaris === "perempuan")}>Perempuan</button>
                </div>
                <div style={{ fontSize: 11, marginTop: 5, lineHeight: 1.4, color: "rgb(var(--c-muted))" }}>Menentukan pasangan ahli waris: laki-laki → istri, perempuan → suami.</div>
              </div>
              {genderPewaris === "laki" ? (
                <Slider label="Jumlah Istri" value={jumlahIstri} onChange={setJumlahIstri} min={0} max={4} step={1} format={(v) => `${v}`} />
              ) : (
                <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>
                  <input type="checkbox" checked={suamiHidup} onChange={(e) => setSuamiHidup(e.target.checked)} style={{ width: 16, height: 16 }} /> Suami masih hidup
                </label>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 10 }}>
                <Slider label="Anak Laki-laki" value={jumlahAnakLaki} onChange={setJumlahAnakLaki} min={0} max={10} step={1} format={(v) => `${v}`} />
                <Slider label="Anak Perempuan" value={jumlahAnakPerempuan} onChange={setJumlahAnakPerempuan} min={0} max={10} step={1} format={(v) => `${v}`} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 10 }}>
                <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>
                  <input type="checkbox" checked={ayahHidup} onChange={(e) => setAyahHidup(e.target.checked)} style={{ width: 16, height: 16 }} /> Ayah masih hidup
                </label>
                <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>
                  <input type="checkbox" checked={ibuHidup} onChange={(e) => setIbuHidup(e.target.checked)} style={{ width: 16, height: 16 }} /> Ibu masih hidup
                </label>
              </div>
            </FormStep>
          )}
        </>
      }
      results={
        <div style={{ display: "grid", gap: 10 }}>
          <ResultTile
            label="Total harta bersih"
            value={formatIDR(Math.round(Math.max(0, hartaBersih)))}
            sub={`Aset ${formatIDR(totalAset)} − Hutang ${formatIDR(hutang)} − Pemakaman ${formatIDR(biayaPemakaman)}`}
          />
          {modeWarisan === "umum" && (
            <Card style={{ padding: 14 }}>
              <h4 style={{ margin: "0 0 8px", fontSize: 14 }}>Target Warisan</h4>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 5 }}>
                <span style={{ color: "rgb(var(--c-muted))" }}>Harta bersih vs target</span><b>{pctTarget}%</b>
              </div>
              <div style={{ height: 8, borderRadius: 8, background: "rgb(var(--c-border))", overflow: "hidden", marginBottom: 8 }}>
                <div style={{ width: `${pctTarget}%`, height: "100%", background: "rgb(var(--c-accent))" }} />
              </div>
              <BreakdownRow label="Target warisan" value={formatIDR(targetWarisan)} />
              <BreakdownRow label="Total harta bersih" value={formatIDR(Math.round(Math.max(0, hartaBersih)))} />
              <BreakdownRow label={kurangTarget > 0 ? "Kekurangan dari target" : "Target tercapai"} value={formatIDR(Math.round(kurangTarget))} highlight />
              <div style={{ fontSize: 11, marginTop: 8, color: "rgb(var(--c-muted))" }}>Pembagian ke ahli waris (faraidh) hanya ditampilkan pada mode Syariah.</div>
            </Card>
          )}
          {modeWarisan === "syariah" && (
            <Card style={{ padding: 14, overflow: "auto" }}>
              <h4 style={{ margin: "0 0 6px", fontSize: 14 }}>Pembagian Warisan (Faraidh)</h4>
              {ahliWaris.length > 0 ? (
                <>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ borderBottom: "1px solid rgb(var(--c-border))" }}>
                        <th style={{ ...th, textAlign: "left" }}>Ahli Waris</th>
                        <th style={{ ...th, textAlign: "right" }}>Fraksi</th>
                        <th style={{ ...th, textAlign: "right" }}>%</th>
                        <th style={{ ...th, textAlign: "right" }}>Nominal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ahliWaris.map((aw, idx) => (
                        <tr key={idx} style={{ borderBottom: "1px solid rgb(var(--c-border))" }}>
                          <td style={{ padding: "7px 0", fontSize: 12, fontWeight: 600 }}>
                            <div>{aw.nama}</div>
                            <div style={{ fontSize: 10, fontWeight: 400, color: "rgb(var(--c-muted))" }}>{aw.status}</div>
                          </td>
                          <td style={{ ...td, textAlign: "right" }}>{aw.fraksiText}</td>
                          <td style={{ ...td, textAlign: "right" }}>{(aw.fraksi * 100).toFixed(1).replace(".", ",")}%</td>
                          <td style={{ ...td, textAlign: "right", color: "rgb(var(--c-accent-text))" }}>{formatIDR(Math.round(aw.nominal))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700, marginTop: 8 }}>
                    <span>Total dibagikan</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{formatIDR(Math.round(totalNominalBagi))}</span>
                  </div>
                  {adaAul && <div style={{ fontSize: 11, marginTop: 6, color: "rgb(var(--c-muted))" }}>Terjadi 'aul: bagian dikurangi secara proporsional.</div>}
                </>
              ) : (
                <div style={{ fontSize: 12, color: "rgb(var(--c-muted))" }}>Belum ada ahli waris yang dipilih.</div>
              )}
            </Card>
          )}
          {modeWarisan === "syariah" && ahliWaris.length > 0 && (
            <Card style={{ padding: 14 }}>
              <h4 style={{ margin: "0 0 8px", fontSize: 14 }}>Visualisasi Pembagian</h4>
              <SimplePieChart data={pieData} colors={COLORS} />
            </Card>
          )}
          <div style={{ padding: "10px 12px", borderRadius: 12, background: "rgb(var(--c-cream))", borderLeft: "3px solid rgb(var(--c-accent))", fontSize: 11, lineHeight: 1.5, color: "rgb(var(--c-forest-800))" }}>
            <strong>Disclaimer:</strong> Simulasi ini bersifat edukatif dan dapat berbeda tergantung kondisi ahli waris serta ketentuan syariah yang berlaku. Untuk kasus kompleks, konsultasikan dengan ahli faraidh atau Pengadilan Agama.
          </div>
        </div>
      }
    />
  );
}

// Simple Pie Chart Component
function SimplePieChart({ data, colors }) {
  const total = data.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
  if (!data.length || total <= 0) return null;

  let currentAngle = -90;
  const slices = data.map((item, idx) => {
    const percentage = item.value / total;
    const sliceAngle = percentage * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sliceAngle;
    currentAngle = endAngle;
    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;
    const x1 = 100 + 80 * Math.cos(startRad);
    const y1 = 100 + 80 * Math.sin(startRad);
    const x2 = 100 + 80 * Math.cos(endRad);
    const y2 = 100 + 80 * Math.sin(endRad);
    const largeArc = sliceAngle > 180 ? 1 : 0;
    const pathData = `M 100 100 L ${x1} ${y1} A 80 80 0 ${largeArc} 1 ${x2} ${y2} Z`;
    return <path key={idx} d={pathData} fill={colors[idx % colors.length]} stroke="rgb(var(--c-surface))" strokeWidth="1.5" />;
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "center", width: "100%", minWidth: 0 }}>
      <svg role="img" aria-label="Inheritance distribution chart" viewBox="0 0 200 200" style={{ display: "block", width: "min(100%, 220px)", height: "auto", aspectRatio: "1 / 1", flex: "0 1 auto" }}>
        {slices}
      </svg>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 9, width: "100%", minWidth: 0 }}>
        {data.map((item, idx) => (
          <div key={idx} style={{ display: "flex", gap: 8, alignItems: "center", minWidth: 0, fontSize: 12, color: "rgb(var(--c-charcoal))" }}>
            <span aria-hidden="true" style={{ width: 11, height: 11, borderRadius: 3, background: colors[idx % colors.length], flex: "0 0 11px" }} />
            <span style={{ flex: "1 1 auto", minWidth: 0, overflowWrap: "anywhere" }}>{item.name}</span>
            <span style={{ flex: "0 0 auto", fontWeight: 700, color: "rgb(var(--c-forest-800))", fontVariantNumeric: "tabular-nums" }}>{(item.fraksi * 100).toFixed(1).replace(".", ",")}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// 9. ZAKAT CALCULATOR
// ============================================================
function ZakatCalc({ onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => {
    const update = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", update);
    return () => window.removeEventListener("wealthplanner:language-changed", update);
  }, []);
  const isId = language === "id";
  const [tab, setTab] = React.useState("income");
  const [income, setIncome] = React.useState(20000000);
  const [basis, setBasis] = React.useState("gross");
  const [basicNeeds, setBasicNeeds] = React.useState(9000000);
  const [goldPrice, setGoldPrice] = React.useState(2500000);
  const [rate, setRate] = React.useState(2.5);
  const [showIncomeInfo, setShowIncomeInfo] = React.useState(false);
  const [savings, setSavings] = React.useState(60000000);
  const [investments, setInvestments] = React.useState(120000000);
  const [goldSilver, setGoldSilver] = React.useState(30000000);
  const [receivables, setReceivables] = React.useState(0);
  const [debts, setDebts] = React.useState(10000000);
  const [showDebtInfo, setShowDebtInfo] = React.useState(false);
  const [waqfTarget, setWaqfTarget] = React.useState(30000000);
  const [waqfInstallment, setWaqfInstallment] = React.useState(250000);

  const fmt = (n) => formatIDR(Math.round(Number.isFinite(n) ? n : 0));
  const pct = (n) => `${Number(n).toLocaleString(isId ? "id-ID" : "en-US", { maximumFractionDigits: 1 })}%`;
  const monthlyNisab = 85 * goldPrice / 12;
  const incomeBasis = basis === "gross" ? income : Math.max(0, income - basicNeeds);
  const monthlyZakat = incomeBasis >= monthlyNisab ? incomeBasis * rate / 100 : 0;
  const annualZakat = monthlyZakat * 12;
  const totalAssets = savings + investments + goldSilver + receivables;
  const netWealth = Math.max(0, totalAssets - debts);
  const maalNisab = 85 * goldPrice;
  const maalZakat = netWealth >= maalNisab ? netWealth * 0.025 : 0;
  const waqfMonths = waqfTarget > 0 && waqfInstallment > 0 ? Math.ceil(waqfTarget / waqfInstallment) : 0;
  const waqfYears = Math.floor(waqfMonths / 12);
  const waqfRemainder = waqfMonths % 12;
  const duration = waqfMonths === 0 ? "-" : waqfRemainder === 0
    ? `${waqfYears} ${isId ? "tahun" : "years"} (${waqfMonths} ${isId ? "bulan" : "months"})`
    : `${waqfYears} ${isId ? "tahun" : "years"} ${waqfRemainder} ${isId ? "bulan" : "months"} (${waqfMonths} ${isId ? "bulan" : "months"})`;
  const tabButton = (key, label) => <button type="button" aria-pressed={tab === key} onClick={() => setTab(key)} style={{ minWidth: 0, padding: "10px 5px", borderRadius: 10, border: tab === key ? "1px solid rgb(var(--c-accent))" : "1px solid rgb(var(--c-border))", background: tab === key ? "rgb(var(--c-accent))" : "rgb(var(--c-surface))", color: tab === key ? "rgb(var(--c-accent-ink))" : "rgb(var(--c-charcoal))", font: "inherit", fontSize: 12, fontWeight: 700, lineHeight: 1.3, overflowWrap: "anywhere", cursor: "pointer" }}>{label}</button>;
  const infoButton = (open, toggle, label) => <button type="button" aria-label={label} aria-expanded={open} onClick={toggle} style={{ width: 20, height: 20, flex: "0 0 20px", borderRadius: 999, border: "1px solid rgb(var(--c-border))", background: "rgb(var(--c-cream))", color: "rgb(var(--c-forest-800))", font: "inherit", fontSize: 12, fontWeight: 800, cursor: "pointer", padding: 0 }}>!</button>;
  const infoBoxStyle = { padding: "10px 12px", borderRadius: 10, background: "rgb(var(--c-cream))", border: "1px solid rgb(var(--c-border))", color: "rgb(var(--c-charcoal))", fontSize: 11, lineHeight: 1.5, overflowWrap: "anywhere" };
  const noteStyle = { padding: "10px 12px", borderRadius: 10, background: "rgb(var(--c-cream))", color: "rgb(var(--c-forest-800))", fontSize: 11, lineHeight: 1.5 };
  const summaryTitle = { margin: "0 0 8px", fontSize: 14, color: "rgb(var(--c-charcoal))" };
  const statusChip = (due) => <span style={{ display: "inline-flex", alignItems: "center", padding: "5px 9px", borderRadius: 999, background: "rgb(var(--c-forest-50))", border: "1px solid rgb(var(--c-border))", color: "rgb(var(--c-forest-800))", fontSize: 11, fontWeight: 700 }}>{due ? (isId ? "Wajib zakat" : "Zakat due") : (isId ? "Belum wajib" : "Not yet due")}</span>;
  const saveValue = tab === "income" ? `${fmt(monthlyZakat)}/bln` : tab === "maal" ? fmt(maalZakat) : `${fmt(waqfInstallment)} /bln · ${waqfMonths} ${isId ? "bulan" : "months"}`;

  return <CalcLayout
    inputs={<>
      <FormStep n={1} title={isId ? "Mau hitung apa?" : "What do you want to calculate?"}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 6 }}>
        {tabButton("income", isId ? "Zakat Penghasilan" : "Income Zakat")}
        {tabButton("maal", isId ? "Zakat Maal" : "Wealth Zakat (Zakat Maal)")}
        {tabButton("waqf", isId ? "Wakaf" : "Waqf")}
      </div>
      </FormStep>
      <FormStep n={2} title={tab === "income" ? (isId ? "Penghasilan bulanan" : "Monthly income") : tab === "maal" ? (isId ? "Harta yang sudah tersimpan 1 tahun (haul)" : "Wealth held for one year (haul)") : (isId ? "Rencana wakaf uang" : "Cash waqf plan")} help={tab === "maal" ? (isId ? "Haul: harta sudah dimiliki penuh selama satu tahun hijriah. Zakat maal wajib bila harta bersih mencapai nisab dan sudah haul." : "Haul: wealth fully owned for one lunar (hijri) year. Zakat maal is due once net wealth reaches the nisab and has completed a haul.") : tab === "waqf" ? (isId ? "Wakaf uang: menyerahkan uang untuk dikelola nazhir (pengelola wakaf) dan hasilnya dimanfaatkan untuk kepentingan umum, sementara pokoknya tetap terjaga." : "Cash waqf: money handed to a nazhir (waqf manager) to be managed so its proceeds serve the public while the principal is preserved.") : undefined}>
      {tab === "income" && <>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 7 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "rgb(var(--c-forest-800))" }}>{isId ? "Penghasilan / bulan" : "Income / month"}</span>
            {infoButton(showIncomeInfo, () => setShowIncomeInfo(!showIncomeInfo), isId ? "Penjelasan bruto dan netto" : "Gross and net explanation")}
          </div>
          {showIncomeInfo && <div style={{ ...infoBoxStyle, marginBottom: 9 }}>{isId ? "Ulama berbeda pendapat. Bruto: dihitung dari seluruh penghasilan kotor sebelum dikurangi apa pun. Netto: dihitung dari penghasilan setelah dikurangi kebutuhan pokok. Isi sesuai pendapat yang kamu ikuti." : "Scholars differ in opinion. Gross: calculated from all income before any deductions. Net: calculated after deducting basic needs. Choose according to the opinion you follow."}</div>}
          <NumberInput label="" prefix="Rp" value={income} onChange={setIncome} step={500000} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 8 }}>
          <button type="button" aria-pressed={basis === "gross"} onClick={() => setBasis("gross")} style={{ padding: 9, borderRadius: 10, border: basis === "gross" ? "1px solid rgb(var(--c-accent))" : "1px solid rgb(var(--c-border))", background: basis === "gross" ? "rgb(var(--c-accent))" : "rgb(var(--c-surface))", color: basis === "gross" ? "rgb(var(--c-accent-ink))" : "rgb(var(--c-charcoal))", font: "inherit", fontSize: 12, fontWeight: 700 }}>{isId ? "Bruto" : "Gross"}</button>
          <button type="button" aria-pressed={basis === "net"} onClick={() => setBasis("net")} style={{ padding: 9, borderRadius: 10, border: basis === "net" ? "1px solid rgb(var(--c-accent))" : "1px solid rgb(var(--c-border))", background: basis === "net" ? "rgb(var(--c-accent))" : "rgb(var(--c-surface))", color: basis === "net" ? "rgb(var(--c-accent-ink))" : "rgb(var(--c-charcoal))", font: "inherit", fontSize: 12, fontWeight: 700 }}>{isId ? "Netto" : "Net"}</button>
        </div>
        {basis === "net" && <NumberInput label={isId ? "Kebutuhan pokok / bulan" : "Basic needs / month"} prefix="Rp" value={basicNeeds} onChange={setBasicNeeds} step={500000} />}
      </>}
      {tab === "maal" && <>
        <NumberInput label={isId ? "Tabungan & kas" : "Savings & cash"} prefix="Rp" value={savings} onChange={setSavings} step={1000000} />
        <NumberInput label={isId ? "Investasi (reksa dana, saham, sukuk)" : "Investments (mutual funds, stocks, sukuk)"} prefix="Rp" value={investments} onChange={setInvestments} step={1000000} />
        <NumberInput label={isId ? "Emas & perak" : "Gold & silver"} prefix="Rp" value={goldSilver} onChange={setGoldSilver} step={1000000} />
        <NumberInput label={isId ? "Piutang lancar" : "Current receivables"} prefix="Rp" value={receivables} onChange={setReceivables} step={1000000} />
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 7 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "rgb(var(--c-forest-800))" }}>{isId ? "Utang jatuh tempo" : "Debts due"}</span>
            {infoButton(showDebtInfo, () => setShowDebtInfo(!showDebtInfo), isId ? "Penjelasan utang jatuh tempo" : "Explanation of debts due")}
          </div>
          {showDebtInfo && <div style={{ ...infoBoxStyle, marginBottom: 9 }}>{isId ? "Utang yang harus dibayar dalam waktu dekat. Sebagian ulama membolehkannya dikurangkan dari total harta sebelum dihitung zakat." : "Debts payable in the near future. Some scholars allow these to be deducted from total assets before calculating zakat."}</div>}
          <NumberInput label="" prefix="Rp" value={debts} onChange={setDebts} step={1000000} />
        </div>
      </>}
      {tab === "waqf" && <>
        <NumberInput label={isId ? "Target wakaf uang" : "Cash waqf target"} prefix="Rp" value={waqfTarget} onChange={setWaqfTarget} step={1000000} />
        <NumberInput label={isId ? "Rencana cicilan wakaf / bulan" : "Planned waqf installment / month"} prefix="Rp" value={waqfInstallment} onChange={setWaqfInstallment} step={50000} />
      </>}
      </FormStep>
      {tab !== "waqf" && <FormStep n={3} title={isId ? "Nisab" : "Nisab"} help={isId ? "Nisab = batas minimal harta yang wajib dizakati. Kalkulator ini memakai 85 gram emas × harga emas per gram (per tahun); untuk zakat penghasilan dibagi 12 per bulan. BAZNAS menetapkan angka nisab rupiah setiap tahun, cek di baznas.go.id." : "Nisab = the minimum wealth on which zakat is due. This calculator uses 85 grams of gold × the gold price per gram (per year); for income zakat it is divided by 12 per month. BAZNAS sets the rupiah nisab each year; check baznas.go.id."}>
      {tab === "income" && <>
        <NumberInput label={isId ? "Harga emas per gram" : "Gold price per gram"} prefix="Rp" value={goldPrice} onChange={setGoldPrice} step={50000} hint={isId ? "Contoh, isi harga emas terkini. Nisab = 85 gram emas." : "Example; enter the current gold price. Nisab = 85 grams of gold."} />
        <Slider label={isId ? "Tarif zakat" : "Zakat rate"} help={isId ? "Tarif zakat penghasilan yang umum dipakai adalah 2,5%." : "The commonly used income zakat rate is 2.5%."} value={rate} onChange={setRate} min={0} max={10} step={0.5} format={pct} />
      </>}
      {tab === "maal" && <>
        <NumberInput label={isId ? "Harga emas per gram" : "Gold price per gram"} prefix="Rp" value={goldPrice} onChange={setGoldPrice} step={50000} hint={isId ? "Nisab = 85 gram emas." : "Nisab = 85 grams of gold."} />
      </>}
      </FormStep>}
    </>}
    results={<div style={{ display: "grid", gap: 10, minWidth: 0 }}>
      {tab === "income" && <>
        <ResultTile label={isId ? "Zakat penghasilan / bulan" : "Income zakat / month"} value={fmt(monthlyZakat)} sub={incomeBasis >= monthlyNisab ? (isId ? `Penghasilan di atas nisab bulanan ${fmt(monthlyNisab)}` : `Income is above the monthly nisab of ${fmt(monthlyNisab)}`) : (isId ? `Belum mencapai nisab bulanan ${fmt(monthlyNisab)}, belum wajib zakat penghasilan` : `Below the monthly nisab of ${fmt(monthlyNisab)}; income zakat is not yet due`)} />
        <Card style={{ padding: 14 }}>
          <h4 style={summaryTitle}>{isId ? "Ringkasan zakat" : "Zakat summary"}</h4>
          <BreakdownRow label={isId ? "Dasar perhitungan" : "Calculation basis"} value={`${basis === "gross" ? (isId ? "Bruto" : "Gross") : (isId ? "Netto" : "Net")} · ${fmt(incomeBasis)}`} />
          <BreakdownRow label={isId ? "Nisab / bulan" : "Nisab / month"} value={fmt(monthlyNisab)} />
          <BreakdownRow label={isId ? "Zakat / bulan" : "Zakat / month"} value={fmt(monthlyZakat)} highlight />
          <BreakdownRow label={isId ? "Zakat / tahun" : "Zakat / year"} value={fmt(annualZakat)} />
        </Card>
        <div style={noteStyle}>{isId ? "Simulasi edukatif. Konfirmasi nisab dan haul ke lembaga zakat resmi." : "Educational estimate. Confirm the nisab and haul with an official zakat institution."}</div>
      </>}
      {tab === "maal" && <>
        <ResultTile label={isId ? "Zakat maal" : "Wealth zakat (Zakat Maal)"} value={fmt(maalZakat)} sub={netWealth >= maalNisab ? (isId ? "2,5% dari harta bersih, sudah di atas nisab" : "2.5% of net wealth, above the nisab") : (isId ? "Harta bersih belum mencapai nisab, belum wajib zakat maal" : "Net wealth is below the nisab; wealth zakat is not yet due")} />
        <Card style={{ padding: 14 }}>
          <h4 style={summaryTitle}>{isId ? "Ringkasan zakat maal" : "Wealth zakat summary"}</h4>
          <BreakdownRow label={isId ? "Total harta" : "Total assets"} value={fmt(totalAssets)} />
          <BreakdownRow label={isId ? "− Utang jatuh tempo" : "− Debts due"} value={fmt(debts)} />
          <BreakdownRow label={isId ? "Harta bersih" : "Net wealth"} value={fmt(netWealth)} highlight />
          <BreakdownRow label={isId ? "Nisab (85 g emas)" : "Nisab (85 g gold)"} value={fmt(maalNisab)} />
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "rgb(var(--c-charcoal))" }}>{isId ? "Status" : "Status"}</span>
            {statusChip(netWealth >= maalNisab)}
            {infoButton(showDebtInfo, () => setShowDebtInfo(!showDebtInfo), isId ? "Penjelasan haul zakat maal" : "Explanation of wealth zakat haul")}
          </div>
          {showDebtInfo && <div style={{ ...infoBoxStyle, marginTop: 8 }}>{isId ? "Zakat maal wajib bila harta bersih mencapai nisab dan sudah dimiliki penuh selama satu tahun hijriah (haul)." : "Wealth zakat is due when net wealth reaches the nisab and has been owned for one full Hijri year (haul)."}</div>}
        </Card>
        <div style={noteStyle}>{isId ? "Simulasi edukatif. Konfirmasi nisab dan haul ke lembaga zakat resmi." : "Educational estimate. Confirm the nisab and haul with an official zakat institution."}</div>
      </>}
      {tab === "waqf" && <>
        <Card style={{ padding: 14 }}>
          <h4 style={summaryTitle}>{isId ? "Ringkasan wakaf" : "Waqf summary"}</h4>
          <BreakdownRow label={isId ? "Lama" : "Duration"} value={duration} />
          <BreakdownRow label={isId ? "Total wakaf" : "Total waqf"} value={waqfTarget > 0 && waqfInstallment > 0 ? fmt(waqfTarget) : "-"} highlight />
        </Card>
        <div style={noteStyle}>{isId ? "Wakaf bersifat sukarela, tidak termasuk kewajiban zakat." : "Waqf is voluntary and is not a zakat obligation."}</div>
      </>}
      <div style={{ padding: 12, borderRadius: 12, background: "rgb(var(--c-forest-50))", color: "rgb(var(--c-forest-800))", fontSize: 12, lineHeight: 1.55, overflowWrap: "anywhere" }}>
        {isId ? "Tahukah kamu? Wakaf bisa menjadi amal jariyah yang manfaatnya terus mengalir. Kamu bisa merencanakan wakaf melalui alokasi aset atau mengeksplorasi skema proteksi jiwa dengan manfaat santunan yang diniatkan untuk wakaf, sesuai ketentuan polis dan lembaga wakaf." : "Did you know? Waqf can be a continuing charity (sadaqah jariyah) whose benefits keep flowing. You can plan waqf through asset allocation or explore life-protection schemes whose benefit is intended for waqf, subject to the policy terms and the waqf institution."}
      </div>
      <a href="https://www.wealthplanner.id/konsultasiasuransi" target="_blank" rel="noopener" style={{ display: "block", width: "100%", boxSizing: "border-box", textAlign: "center", padding: "12px 14px", borderRadius: 10, background: "rgb(var(--c-accent))", color: "rgb(var(--c-accent-ink))", textDecoration: "none", fontSize: 13, fontWeight: 700 }}>{isId ? "Konsultasikan Rencana" : "Consult Your Plan"}</a>
    </div>}
    onSave={() => onSaveResult({ id: "zakat", title: isId ? "Zakat dan Wakaf" : "Zakat and Waqf", value: saveValue, plan: null })}
    onNavigate={onNavigate}
    primaryResults={tab==="income"?([{label:isId?"ZAKAT PER TAHUN":"ANNUAL INCOME ZAKAT",value:fmt(annualZakat),sub:incomeBasis>=monthlyNisab?(isId?"Sudah mencapai nisab":"Above nisab"):(isId?"Belum mencapai nisab":"Below nisab")},{label:isId?"ZAKAT PER BULAN":"MONTHLY INCOME ZAKAT",value:fmt(monthlyZakat),sub:isId?"Dasar perhitungan penghasilan":"Based on income"}]):tab==="maal"?([{label:isId?"ZAKAT MAAL":"WEALTH ZAKAT",value:fmt(maalZakat),sub:netWealth>=maalNisab?(isId?"Sudah mencapai nisab":"Above nisab"):(isId?"Belum mencapai nisab":"Below nisab")},{label:isId?"SETARA PER BULAN":"MONTHLY EQUIVALENT",value:fmt(maalZakat/12),sub:isId?"Zakat maal dibayar setahun sekali":"Wealth zakat is paid annually"}]):([{label:isId?"TARGET WAKAF":"WAQF TARGET",value:fmt(waqfTarget),sub:waqfMonths?(waqfMonths+(isId?" bulan cicilan":" months of installments")):(isId?"Isi target dan cicilan":"Enter target and installment")},{label:isId?"CICILAN PER BULAN":"MONTHLY INSTALLMENT",value:fmt(waqfInstallment),sub:isId?"Wakaf rutin":"Planned waqf installment"}].concat(waqfMonths>0?[{label:isId?"Perkiraan target tercapai":"Estimated completion",value:monthFromNow(waqfMonths,isId),sub:isId?"Dihitung dari bulan ini":"Counted from this month"}]:[]))}
    nextSteps={tab === "income"
      ? (monthlyZakat > 0
        ? [isId ? <>Salurkan <b>Rp {fmt(monthlyZakat)}/bulan</b> lewat BAZNAS atau LAZ resmi supaya mendapat bukti setor zakat.</> : <>Pay <b>Rp {fmt(monthlyZakat)}/month</b> through BAZNAS or an official LAZ to get a zakat receipt.</>,
           isId ? "Simpan bukti setor: zakat yang dibayar ke lembaga zakat resmi dapat menjadi pengurang penghasilan bruto saat lapor SPT." : "Keep the receipts: zakat paid to an official zakat body can be deducted from gross income in your tax return."]
        : [isId ? <>Penghasilan belum mencapai nisab bulanan <b>Rp {fmt(monthlyNisab)}</b>, jadi belum wajib zakat penghasilan. Infak dan sedekah tetap bisa kapan saja.</> : <>Income is below the monthly nisab of <b>Rp {fmt(monthlyNisab)}</b>, so income zakat isn't due yet. You can still give charity anytime.</>])
      : tab === "maal"
        ? (maalZakat > 0
          ? [isId ? <>Bayar zakat maal <b>Rp {fmt(maalZakat)}</b> saat haul (1 tahun hijriah) tercapai, lewat BAZNAS atau LAZ resmi.</> : <>Pay <b>Rp {fmt(maalZakat)}</b> of zakat maal when the haul (one hijri year) is complete, through BAZNAS or an official LAZ.</>,
             isId ? "Catat tanggal haul-mu di Kalender supaya tidak terlewat tahun depan." : "Note your haul date in the Calendar so you don't miss it next year."]
          : [isId ? <>Harta bersih masih kurang <b>Rp {fmt(Math.max(0, maalNisab - netWealth))}</b> dari nisab, jadi belum wajib zakat maal.</> : <>Net wealth is <b>Rp {fmt(Math.max(0, maalNisab - netWealth))}</b> below the nisab, so zakat maal isn't due yet.</>])
        : (waqfMonths > 0
          ? [isId ? <>Dengan <b>Rp {fmt(waqfInstallment)}/bulan</b>, target wakaf tercapai sekitar <b>{monthFromNow(waqfMonths, true)}</b>.</> : <>At <b>Rp {fmt(waqfInstallment)}/month</b>, your waqf target is reached around <b>{monthFromNow(waqfMonths, false)}</b>.</>,
             isId ? "Salurkan lewat nazhir wakaf uang yang terdaftar di Badan Wakaf Indonesia (BWI)." : "Give through a cash-waqf nazhir registered with Badan Wakaf Indonesia (BWI)."]
          : [isId ? "Isi target dan cicilan per bulan untuk melihat kapan target wakaf tercapai." : "Enter a target and monthly installment to see when your waqf target is reached."])}
      calcId="zakat"
    relatedId={null}
  />;
}


function PrimaryResultCard({ slides = [] }) {
  const [active, setActive] = React.useState(0);
  const ref = React.useRef(null);
  React.useEffect(() => { const el = ref.current; if (!el) return; el.scrollLeft = 0; setActive(0); }, [slides.length, slides.map((s) => s.label).join("|")]);
  const onScroll = (event) => { const el = event.currentTarget; const step = el.clientWidth + 12; setActive(Math.max(0, Math.min(slides.length - 1, Math.round(el.scrollLeft / step)))); };
  if (!slides.length) return null;
  return <div className="wp-calc-primary-wrap"><div ref={ref} className="wp-calc-primary-scroller" onScroll={onScroll} aria-label="Hasil utama">
    {slides.map((slide,index)=><div className="wp-calc-primary-slide" key={index}><div className="wp-calc-primary-head"><span>{slide.label}</span>{slides.length>1&&<span>{index+1}/{slides.length}</span>}</div><div className="wp-calc-primary-value">{slide.value}</div>{slide.sub&&<div className="wp-calc-primary-sub">{slide.sub}</div>}</div>)}
  </div>{slides.length>1&&<div className="wp-calc-primary-dots" aria-hidden="true">{slides.map((_,index)=><span key={index} className={index===active?"on":""}/>)}</div>}</div>;
}

// Label hasil lama ditulis KAPITAL; tampilkan dalam huruf kalimat tanpa mengubah singkatan.
const KEEP_UPPER = new Set(["KPR", "DSR", "DP", "UP", "BPIH", "PRO", "AI"]);
function resultLabel(label) {
  const text = String(label || "");
  if (text !== text.toUpperCase()) return text;
  return text.toLowerCase().split(" ").map((word, index) => {
    const bare = word.replace(/[^a-z]/gi, "").toUpperCase();
    if (KEEP_UPPER.has(bare)) return word.toUpperCase();
    return index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  }).join(" ");
}

function CalcLayout({ inputs, results, primaryResults = [], onSave, onNavigate, calcId, nextSteps = [], heroVariant = "default" }) {
  const [saved, setSaved] = React.useState(false);
  const [language, setLanguage] = React.useState(getAppLanguage());

  React.useEffect(() => {
    const updateLanguage = () => {
      setLanguage(getAppLanguage());
    };

    window.addEventListener("wealthplanner:language-changed", updateLanguage);

    return () => {
      window.removeEventListener(
        "wealthplanner:language-changed",
        updateLanguage
      );
    };
  }, []);

  const isId = language === "id";

  const copy = isId
    ? {
        input: "Input",
        autoUpdate: "auto-update",
        results: "Hasil Perhitungan",
        save: "Simpan Hasil",
        saved: "Tersimpan",
        protect: "Lindungi Rencana",
        live: "Ikut berubah",
        detail: "Rincian hasil",
        seeResult: "Lihat hasil",
        next: "Langkah berikutnya",
        disclaimer: "Hasil adalah simulasi edukatif berdasarkan angka yang kamu isi, bukan penawaran produk.",
      }
    : {
        input: "Input",
        autoUpdate: "auto-update",
        results: "Calculation Results",
        save: "Save Result",
        saved: "Saved",
        protect: "Protect Plan",
        live: "Updates live",
        detail: "Result details",
        seeResult: "See result",
        next: "Next steps",
        disclaimer: "Results are educational estimates based on the numbers you enter, not a product offer.",
      };

  const save = () => {
    if (!saved) {
      // false = belum login; ajakan Masuk sudah ditampilkan.
      if (onSave() === false) return false;
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    }
    return true;
  };

  const goProtection = () => {
    if (!save()) return;
    onNavigate({ name: "protection", calculatorId: calcId });
  };

  const [first, ...rest] = primaryResults;
  const resultsRef = React.useRef(null);
  const scrollToResults = () => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="wp-calc-layout">
      <div className="wp-calc-grid">
        <div className="wp-calc-input-card">
          <div className="wp-calc-input-head">
            <h3>{copy.input}</h3>
            <Tag>{copy.autoUpdate}</Tag>
          </div>
          <div className="wp-calc-input-body">{inputs}</div>
        </div>

        <div className="wp-calc-results-column" ref={resultsRef}>
          {first && heroVariant === "list" && <section className="wp-calc-hero wp-calc-hero--list" aria-live="polite">
            <div className="wp-calc-hero-title">{first.label}</div>
            <div className="wp-calc-hero-value">{first.value}</div>
            {rest.length > 0 && <div className="wp-calc-hero-list">
              {rest.map((row, index) => <div key={index} className={"wp-calc-hero-li" + (row.strong ? " strong" : "")}>
                <span>{row.label}</span>
                <b>{row.value}</b>
              </div>)}
            </div>}
          </section>}
          {first && heroVariant !== "list" && <section className="wp-calc-hero" aria-live="polite">
            <div className="wp-calc-hero-top"><span>{resultLabel(first.label)}</span><span className="wp-calc-live">{copy.live}</span></div>
            <div className="wp-calc-hero-value">{first.value}</div>
            {first.sub && <p className="wp-calc-hero-sub">{first.sub}</p>}
            {first.extra}
            {rest.length > 0 && <div className="wp-calc-hero-rows">
              {rest.map((slide, index) => <div key={index} className="wp-calc-hero-row">
                <span>{resultLabel(slide.label)}{slide.sub && <small>{slide.sub}</small>}</span>
                <b>{slide.value}</b>
              </div>)}
            </div>}
          </section>}
          {nextSteps.filter(Boolean).length > 0 && <section className="wp-calc-next" aria-label={copy.next}>
            <h4>{copy.next}</h4>
            <ol>{nextSteps.filter(Boolean).map((step, index) => <li key={index}><i>{index + 1}</i><span>{step}</span></li>)}</ol>
          </section>}
          <div className="wp-calc-actions">
            <Button variant="secondary" size="sm" onClick={save} icon={saved ? <Check size={14} /> : <Plus size={14} />}>
              {saved ? copy.saved : copy.save}
            </Button>
            {calcId !== "insurance" && <Button variant="primary" size="sm" onClick={goProtection} iconRight={<ArrowRight size={14} />}>{copy.protect}</Button>}
          </div>
          <p className="wp-calc-disclaimer">{copy.disclaimer}</p>
        </div>
      </div>
      <div className="wp-calc-output-card">
        <h3>{copy.detail}</h3>
        <div className="wp-calc-output-detail">{results}</div>
      </div>
      {first && <div className="wp-calc-mobile-bar">
        <div className="min-w-0"><span>{resultLabel(first.label)}</span><b>{first.value}</b></div>
        <button type="button" onClick={scrollToResults}>{copy.seeResult}</button>
      </div>}

      <style>{`
.wp-calculator{--calc-bg:#F4F5F7;--calc-card:#FFFFFF;--calc-border:#E5E7EB;--calc-surface:#ECEEF2;--calc-text:#111827;--calc-muted:#6B7280;--calc-emerald:#0E9F6E;--calc-blue:#2563EB;--calc-positive:#047857;--calc-warning:#B45309;--calc-danger:#DC2626;--calc-result:linear-gradient(150deg,#FFFFFF 0%,#EEF2F7 55%,#DCEFE6 100%);--calc-primary:linear-gradient(145deg,#374151,#111827);--calc-primary-ink:#FFFFFF;--calc-progress:linear-gradient(90deg,#4ADE9F,#0E9F6E);color:var(--calc-text);font-family:Inter,system-ui,sans-serif}
.dark .wp-calculator{--calc-bg:#0A0B0E;--calc-card:#14161B;--calc-border:#24272F;--calc-surface:#1D2027;--calc-text:#F3F4F6;--calc-muted:#9CA3AF;--calc-emerald:#34D399;--calc-blue:#60A5FA;--calc-positive:#34D399;--calc-warning:#FBBF24;--calc-danger:#F87171;--calc-result:linear-gradient(150deg,#1A1D24 0%,#14161B 55%,#0F2219 100%);--calc-primary:linear-gradient(145deg,#FFFFFF,#C9CED8);--calc-primary-ink:#111827;--calc-progress:linear-gradient(90deg,#6EE7B7,#34D399)}
.wp-calc-grid{display:grid!important;grid-template-columns:1fr!important;gap:14px!important;align-items:start}.wp-calc-results-column{display:flex;flex-direction:column;gap:12px;min-width:0;scroll-margin-top:16px}
.wp-calc-input-card{background:var(--calc-card);border:1px solid var(--calc-border);border-radius:22px;padding:20px;min-width:0;color:var(--calc-text)}.wp-calc-input-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:18px;flex-wrap:wrap}.wp-calc-input-head h3{margin:0;font-size:16px;font-weight:700;color:var(--calc-text)}
.wp-calc-hero{background:linear-gradient(150deg,#2D3035,#16181B);color:#fff;border:1px solid transparent;border-radius:24px;padding:24px;display:flex;flex-direction:column;gap:10px;box-shadow:0 24px 48px -24px rgba(17,24,39,.45);min-width:0}
.dark .wp-calculator{--c-accent:63 207 149;--c-accent-ink:11 42 29;--c-accent-text:110 231 168}
.dark .wp-calc-hero{background:linear-gradient(150deg,#1F2124,#141516);border-color:#2B2D30;box-shadow:none}
.wp-calc-hero-top{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:13px;color:rgba(255,255,255,.68)}.wp-calc-live{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:600;color:#4ADE9F;white-space:nowrap}.wp-calc-live:before{content:"";width:6px;height:6px;border-radius:50%;background:#4ADE9F}
.wp-calc-hero-value{font-size:clamp(28px,3.2vw,38px);line-height:1.08;font-weight:700;letter-spacing:-.03em;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;color:#fff}.wp-calc-hero-sub{margin:0;font-size:13.5px;line-height:1.5;color:rgba(255,255,255,.8)}
.wp-calc-hero-rows{border-top:1px solid rgba(255,255,255,.12);padding-top:10px;margin-top:4px;display:grid;gap:10px}.wp-calc-hero-row{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;font-size:13px}.wp-calc-hero-row span{color:rgba(255,255,255,.66);min-width:0}.wp-calc-hero-row small{display:block;font-size:11.5px;color:rgba(255,255,255,.48);margin-top:2px}.wp-calc-hero-row b{font-weight:600;text-align:right;font-variant-numeric:tabular-nums;color:#fff;overflow-wrap:anywhere}
.wp-calc-hero--list{gap:6px;padding:22px 22px 10px}.wp-calc-hero-title{font-size:13px;font-weight:700;color:#fff}.wp-calc-hero--list .wp-calc-hero-value{font-size:clamp(22px,2.1vw,27px);font-weight:800;letter-spacing:-.02em;margin-bottom:6px}
.wp-calc-hero-list{display:flex;flex-direction:column}.wp-calc-hero-li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:11px 0;border-top:1px solid rgba(255,255,255,.12);font-size:13px}.wp-calc-hero-li span{color:rgba(255,255,255,.78);min-width:0}.wp-calc-hero-li b{font-weight:700;color:#fff;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.wp-calc-hero-li.strong b{font-size:16px;font-weight:800}
.wp-kpr-detail-grid{display:grid;grid-template-columns:1fr;gap:14px;align-items:start}.wp-calculator .wp-kpr-card{padding:16px;min-width:0;margin:0}@media(min-width:1024px){.wp-kpr-detail-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.wp-kpr-table-wrap{max-height:700px}}@media(max-width:640px){.wp-kpr-table td,.wp-kpr-table th{padding:7px 7px;font-size:11px}}
.wp-kpr-table-wrap{max-height:560px;overflow:auto;border:1px solid var(--calc-border);border-radius:12px}.wp-kpr-table{width:100%;border-collapse:collapse;font-size:11.5px;font-variant-numeric:tabular-nums}.wp-kpr-table th{position:sticky;top:0;background:var(--calc-surface);color:var(--calc-muted);font-weight:700;text-align:right;padding:8px 10px;white-space:nowrap}.wp-kpr-table td{padding:7px 10px;text-align:right;white-space:nowrap;color:var(--calc-text);border-top:1px solid var(--calc-border)}.wp-kpr-table th:first-child,.wp-kpr-table td:first-child{text-align:center;font-weight:700}.wp-kpr-table td:nth-child(2){font-weight:700}.wp-kpr-table-short{max-height:none!important}.wp-kpr-table-short .wp-kpr-table td,.wp-kpr-table-short .wp-kpr-table th{padding-left:8px;padding-right:8px}.wp-kpr-table td.wp-kpr-win{color:var(--calc-emerald);font-weight:700}.wp-kpr-table tr.wp-kpr-sep td{text-align:left;font-weight:700;font-size:11px;color:var(--calc-emerald);background:var(--calc-surface)}
.wp-edu-costs{display:grid;gap:8px;container-type:inline-size}
.wp-edu-list{background:var(--calc-surface);border:1px solid var(--calc-border);border-radius:16px;overflow:hidden}
.wp-edu-list-head{display:none}
.wp-edu-cost{display:grid;grid-template-columns:minmax(0,1fr) 104px 32px;grid-template-areas:"name name del" "amount freq freq" "hint hint hint";gap:6px 8px;align-items:center;padding:10px 12px;min-width:0}
.wp-edu-cost+.wp-edu-cost{border-top:1px solid var(--calc-border)}
.wp-edu-name{grid-area:name}.wp-edu-amount{grid-area:amount;min-width:0}.wp-edu-freq{grid-area:freq}.wp-edu-delcell{grid-area:del;display:flex;justify-content:center}.wp-edu-cost-hint{grid-area:hint}
@container (min-width:520px){.wp-edu-list-head{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr) minmax(112px,.75fr) 32px;gap:8px;padding:9px 12px 0;font-size:11px;font-weight:600;color:var(--calc-muted)}.wp-edu-cost{grid-template-columns:minmax(0,1fr) minmax(0,1.15fr) minmax(112px,.75fr) 32px;grid-template-areas:"name amount freq del" "hint hint hint hint";padding:8px 12px}.wp-edu-list-head+.wp-edu-cost{padding-top:6px}}
@container (max-width:260px){.wp-edu-cost{grid-template-columns:minmax(0,1fr) 32px;grid-template-areas:"name del" "amount amount" "freq freq" "hint hint"}}
.wp-calculator .wp-edu-cost .wp-edu-input{height:40px;min-height:40px;width:100%;min-width:0;box-sizing:border-box;border-radius:12px;padding:0 12px;font-size:13px;font-weight:600;font-family:Inter,system-ui,sans-serif;background:var(--calc-card)!important;color:var(--calc-text)!important;-webkit-text-fill-color:var(--calc-text);border:1px solid var(--calc-border)!important;outline:none}
.wp-calculator .wp-edu-cost .wp-edu-input:focus{border-color:var(--calc-emerald)!important}.wp-calculator .wp-edu-cost select.wp-edu-input{font-weight:500;cursor:pointer}
.wp-edu-amount .wp-calc-field>label{display:none}.wp-calculator .wp-edu-cost .wp-calc-affix{height:40px;box-sizing:border-box;padding:0 4px 0 12px;background:var(--calc-card)!important;border-color:var(--calc-border)!important;color:var(--calc-muted)}.wp-calculator .wp-edu-cost .wp-calc-field input[inputmode="numeric"]{height:40px;min-height:40px;font-size:14px;font-weight:800;padding-left:4px;background:var(--calc-card)!important;color:var(--calc-text)!important;-webkit-text-fill-color:var(--calc-text);border-color:var(--calc-border)!important;border-left:0!important}
.wp-edu-cost-hint{font-size:11px;line-height:1.4;color:var(--calc-muted);padding:0 2px}
.wp-edu-del{flex:none;width:32px;height:32px;display:inline-grid;place-items:center;border:0;border-radius:10px;background:transparent;color:var(--calc-muted);cursor:pointer}.wp-edu-del:hover{background:var(--calc-card);color:var(--calc-danger)}
.wp-edu-add{display:inline-flex;align-items:center;justify-content:center;gap:6px;width:100%;height:40px;border:1px dashed var(--calc-border);border-radius:14px;background:transparent;color:var(--calc-positive);font-size:12.5px;font-weight:700;cursor:pointer}.wp-edu-add:hover{border-color:var(--calc-emerald)}
.wp-edu-recap{background:var(--calc-card);border:1px solid var(--calc-border);border-radius:20px;padding:20px;display:grid;gap:14px;color:var(--calc-text)}
.wp-edu-recap-top{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap}.wp-edu-recap-top span{display:block;font-size:12.5px;font-weight:600;color:var(--calc-muted)}
.wp-edu-recap-top b{display:block;margin-top:4px;font-size:clamp(26px,3vw,34px);line-height:1.1;font-weight:800;letter-spacing:-.03em;color:var(--calc-text);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.wp-edu-recap-top small{display:block;margin-top:4px;font-size:12px;color:var(--calc-muted)}
.wp-edu-recap-side{text-align:right}.wp-edu-recap-side b{font-size:17px;letter-spacing:-.01em;color:var(--calc-positive)}
.wp-edu-bar{display:flex;gap:3px;height:10px;border-radius:999px;overflow:hidden;background:var(--calc-surface)}.wp-edu-bar i{display:block;flex-basis:0;min-width:6px}
.wp-edu-legend{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;color:var(--calc-muted)}.wp-edu-legend span{display:inline-flex;align-items:center;gap:6px}.wp-edu-legend i,.wp-edu-stage-name>i{width:9px;height:9px;border-radius:50%;flex:none}
.wp-edu-stages{display:grid;gap:10px;margin-top:12px}.wp-edu-stage{background:var(--calc-card);border:1px solid var(--calc-border);border-radius:18px;min-width:0;overflow:hidden}
.wp-edu-stage>summary{list-style:none;display:grid;grid-template-columns:minmax(130px,.8fr) minmax(0,2.4fr) 18px;align-items:center;gap:14px;padding:14px 16px;cursor:pointer}.wp-edu-stage>summary::-webkit-details-marker{display:none}
.wp-edu-stage-name{display:flex;align-items:center;gap:10px;min-width:0}.wp-edu-stage-name b{font-size:15px;font-weight:700;color:var(--calc-text)}.wp-edu-stage-name em{font-style:normal;margin-left:7px;font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--calc-surface);color:var(--calc-positive);vertical-align:2px}.wp-edu-stage-name small{display:block;margin-top:2px;font-size:11.5px;color:var(--calc-muted)}
.wp-edu-stage-nums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.wp-edu-stage-nums>div{min-width:0;text-align:right}.wp-edu-stage-nums span{display:block;font-size:11px;font-weight:600;color:var(--calc-muted);margin-bottom:3px}.wp-edu-stage-nums span.wp-calc-label-row{display:flex;justify-content:flex-end}
.wp-edu-stage-nums b{display:block;font-size:14px;font-weight:800;color:var(--calc-text);font-variant-numeric:tabular-nums;white-space:nowrap}.wp-edu-stage-nums b.is-accent{color:var(--calc-positive)}
.wp-edu-chev{color:var(--calc-muted);transition:transform .15s}.wp-edu-stage[open] .wp-edu-chev{transform:rotate(90deg)}
.wp-edu-stage-body{border-top:1px solid var(--calc-border);padding:14px 16px 16px}.wp-edu-sub{min-width:0}.wp-edu-sub h5{margin:0 0 8px;font-size:12.5px;font-weight:700;color:var(--calc-text)}
.wp-edu-p{margin:8px 0 0;font-size:11.5px;line-height:1.5;color:var(--calc-muted)}
.wp-edu-table-wrap{overflow:auto;border:1px solid var(--calc-border);border-radius:12px}.wp-edu-table{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}
.wp-calculator .wp-edu-table th{background:var(--calc-surface);color:var(--calc-muted);font-size:11px;font-weight:700;text-align:right;padding:8px 10px;white-space:nowrap}.wp-calculator .wp-edu-table td{padding:8px 10px;text-align:right;white-space:nowrap;color:var(--calc-text);border-top:1px solid var(--calc-border)}
.wp-calculator .wp-edu-table th:first-child,.wp-calculator .wp-edu-table td:first-child{text-align:left}.wp-edu-table td:first-child{white-space:normal;font-weight:600}.wp-edu-table td small{display:block;margin-top:1px;font-size:10.5px;font-weight:500;color:var(--calc-muted)}
.wp-calculator .wp-edu-table td.is-strong{font-weight:700}.wp-calculator .wp-edu-table td.is-muted{color:var(--calc-muted)}.wp-calculator .wp-edu-table td.is-accent{color:var(--calc-positive);font-weight:800}.wp-calculator .wp-edu-table tfoot td{background:var(--calc-surface);font-weight:800}
.wp-edu-stage-actions{display:flex;justify-content:flex-end;margin-top:10px}.wp-edu-remove{display:inline-flex;align-items:center;gap:5px;border:0;background:transparent;color:var(--calc-danger);font-size:12px;font-weight:600;cursor:pointer;padding:4px 2px}
.wp-edu-sim{background:var(--calc-surface);border:1px solid var(--calc-border);border-radius:16px;padding:14px}
.wp-edu-note{margin-top:12px;padding:12px 14px;background:var(--calc-surface);border-radius:14px;font-size:11.5px;line-height:1.55;color:var(--calc-muted)}
.wp-calculator a.wp-edu-cta{display:block;margin-top:12px;text-align:center;padding:14px 16px;border-radius:14px;background:var(--calc-primary);color:var(--calc-primary-ink)!important;font-weight:700;text-decoration:none}
@media(max-width:760px){.wp-edu-stage>summary{grid-template-columns:minmax(0,1fr) 18px;gap:10px;padding:14px}.wp-edu-stage-nums{grid-column:1/-1;grid-row:2;grid-template-columns:1fr;gap:6px;padding-top:10px;border-top:1px solid var(--calc-border)}.wp-edu-stage-nums>div{display:flex;justify-content:space-between;align-items:center;gap:10px}.wp-edu-stage-nums span{margin:0}.wp-edu-stage-body{padding:12px 14px 14px}.wp-edu-recap{padding:16px}.wp-edu-recap-side{text-align:left}}
@media(max-width:640px){.wp-calculator .wp-edu-table td,.wp-calculator .wp-edu-table th{padding:7px 8px;font-size:11px}.wp-edu-table td:first-child{min-width:108px}}
.wp-calc-disclaimer{margin:0;font-size:11.5px;line-height:1.5;color:var(--calc-muted)}
.wp-calc-mobile-bar{display:none}
.wp-calc-label-row{display:inline-flex;align-items:center;gap:6px;min-width:0}.wp-calc-label-row .wp-calc-label{margin-bottom:0}div.wp-calc-label-row{display:flex;margin-bottom:7px}
.wp-calc-tip-wrap{position:relative;display:inline-flex}.wp-calc-tip{width:18px;height:18px;flex:none;border-radius:50%;border:1px solid var(--calc-border);background:var(--calc-surface);color:var(--calc-muted);font-size:11px;font-weight:700;line-height:1;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}.wp-calc-tip:hover,.wp-calc-tip[aria-expanded="true"]{border-color:var(--calc-emerald);color:var(--calc-text)}
.wp-calculator .wp-calc-tip-pop{position:fixed;z-index:60;padding:10px 12px;border-radius:12px;background:#16181B;color:#fff!important;font-size:12px!important;font-weight:500!important;line-height:1.5;letter-spacing:0;text-transform:none;font-variant-numeric:normal;box-shadow:0 12px 28px -10px rgba(0,0,0,.45);white-space:normal;text-align:left}.dark .wp-calculator .wp-calc-tip-pop{background:#F3F4F6;color:#111827!important}
.wp-calc-step{display:grid;gap:12px;padding-bottom:16px;border-bottom:1px solid var(--calc-border)}.wp-calc-step:last-child{border-bottom:0;padding-bottom:0}.wp-calc-step-head{display:flex;gap:10px;align-items:flex-start}.wp-calc-step-n{flex:none;width:24px;height:24px;border-radius:50%;background:var(--calc-text);color:var(--calc-card);font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;margin-top:1px}.wp-calc-step-head h4{margin:0;font-size:14px;font-weight:700;color:var(--calc-text);display:flex;align-items:center;gap:6px;flex-wrap:wrap}.wp-calc-step-head p{margin:3px 0 0;font-size:12px;line-height:1.5;color:var(--calc-muted)}.wp-calc-step-body{display:grid;gap:14px;min-width:0}
.wp-calc-chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:7px}.wp-calc-chip{border:1px solid var(--calc-border);background:var(--calc-surface);color:var(--calc-text);border-radius:999px;padding:5px 11px;font-size:12px;font-weight:600;cursor:pointer}.wp-calc-chip:hover{border-color:var(--calc-emerald)}.wp-calc-chip.on{background:var(--calc-text);color:var(--calc-card);border-color:var(--calc-text)}
.wp-calc-next{background:var(--calc-card);border:1px solid var(--calc-border);border-radius:20px;padding:16px 18px}.wp-calc-next h4{margin:0 0 10px;font-size:14px;font-weight:700;color:var(--calc-text)}.wp-calc-next ol{list-style:none;margin:0;padding:0;display:grid;gap:10px}.wp-calc-next li{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.5;color:var(--calc-text)}.wp-calc-next li i{font-style:normal;flex:none;width:20px;height:20px;border-radius:50%;background:var(--calc-surface);border:1px solid var(--calc-border);font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;margin-top:1px}.wp-calc-next li b{font-weight:700}
@media(max-width:1023px){.wp-calc-mobile-bar{display:flex;position:fixed;left:12px;right:12px;bottom:calc(74px + env(safe-area-inset-bottom));z-index:35;align-items:center;justify-content:space-between;gap:10px;background:#16181B;color:#fff;border-radius:18px;padding:10px 10px 10px 16px;box-shadow:0 16px 32px -12px rgba(0,0,0,.5)}.wp-calc-mobile-bar span{display:block;font-size:11px;color:rgba(255,255,255,.62);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wp-calc-mobile-bar b{display:block;font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}.wp-calc-mobile-bar button{flex:none;border:0;border-radius:99px;background:#4ADE9F;color:#0B2A1D;font-weight:700;font-size:12.5px;padding:10px 14px}.wp-calc-layout{padding-bottom:72px}}.wp-calc-field{display:flex;flex-direction:column}
.wp-calc-label{display:block;font-size:13px;font-weight:600;letter-spacing:-.005em;color:var(--calc-text);margin-bottom:7px}.wp-calc-affix{height:46px;padding:0 11px;display:flex;align-items:center;background:var(--calc-surface);border:1px solid var(--calc-border);color:var(--calc-muted);font-size:12px}
.wp-calc-slider-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px}.wp-calc-slider-head label{font-size:12px;font-weight:600;color:var(--calc-text)}.wp-calc-slider-head span{font-size:12px;font-weight:800;color:var(--calc-text);font-variant-numeric:tabular-nums}.wp-calc-range{width:100%;height:6px;accent-color:var(--calc-emerald);margin:4px 0 10px}
.wp-calc-range::-webkit-slider-thumb{appearance:none;width:20px;height:20px;border-radius:50%;background:#fff;border:2px solid var(--calc-emerald)}.wp-calc-range::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:#fff;border:2px solid var(--calc-emerald)}
.wp-calc-primary-scroller{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-ms-overflow-style:none;border-radius:20px}.wp-calc-primary-scroller::-webkit-scrollbar{display:none}.wp-calc-primary-slide{flex:0 0 100%;min-width:0;scroll-snap-align:start;background:var(--calc-result);border:1px solid var(--calc-border);border-radius:20px;padding:20px}
.wp-calc-primary-head{display:flex;justify-content:space-between;gap:12px;color:var(--calc-muted);font-size:12px;font-weight:700;letter-spacing:.06em}.wp-calc-primary-value{margin-top:10px;font-size:34px;line-height:1.05;font-weight:800;letter-spacing:-.03em;color:var(--calc-text);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.wp-calc-primary-sub{margin-top:7px;font-size:12px;line-height:1.45;color:var(--calc-muted)}
.wp-calc-primary-dots{display:flex;justify-content:center;gap:6px;margin-top:9px;height:6px}.wp-calc-primary-dots span{width:6px;height:6px;border-radius:999px;background:var(--calc-border)}.wp-calc-primary-dots span.on{width:18px;background:var(--calc-text)}
.wp-calc-actions{display:flex;gap:10px}.wp-calc-actions>button{flex:1 1 0;min-width:0}.wp-calc-input-body{display:grid;gap:16px}.wp-calc-output-card{background:var(--calc-card);border:1px solid var(--calc-border);border-radius:20px;padding:18px;color:var(--calc-text)}.wp-calc-output-card>h3{font-size:16px;font-weight:700;margin:0 0 12px}.wp-calc-output-detail{min-width:0}.wp-calc-output-detail .wp-calc-legacy-result{display:none}
.wp-calculator .card{background:var(--calc-card);border:1px solid var(--calc-border);border-radius:20px;padding:18px}.wp-calculator .card-tight{padding:12px 14px}.wp-calculator .row{display:flex;align-items:center}.wp-calculator .row-between{display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:8px 12px}.wp-calculator .row-between>*{min-width:0}.wp-calculator .row-between>*:last-child{margin-left:auto;text-align:right;overflow-wrap:anywhere;word-break:break-word}.wp-calculator .stack{display:flex;flex-direction:column}.wp-calculator .muted{color:var(--calc-muted)}.wp-calculator .mono{font-variant-numeric:tabular-nums}.wp-calculator .divider{height:1px;background:var(--calc-border)}
.wp-calculator input[type="text"],.wp-calculator input[inputmode],.wp-calculator input[type="number"]{min-height:46px;border-radius:14px;border:1px solid var(--calc-border);background:var(--calc-bg);color:var(--calc-text);font-family:Inter,system-ui,sans-serif}.wp-calculator .wp-calc-field input[inputmode="numeric"]{height:46px;font-size:15px;font-weight:800;text-align:right;font-variant-numeric:tabular-nums}
@media(min-width:1024px){.wp-calculator .wp-calc-grid{grid-template-columns:minmax(0,1fr) minmax(340px,400px)!important;gap:20px!important}.wp-calc-results-column{position:sticky;top:16px}}@media(max-width:420px){.wp-calc-actions{gap:8px}.wp-calc-actions button{font-size:12px}.wp-calc-primary-value{font-size:32px}}
      `}</style>
    </div>
  );
}

// Pertanyaan per kalkulator untuk tampilan hub (mockup). Hanya teks; mesin kalkulator tidak berubah.
const HUB_QUESTIONS = {
  checkup: { id: "Seberapa sehat keuanganmu?", en: "How healthy are your finances?" },
  rumah: { id: "Berapa cicilan rumah yang aman?", en: "How much home installment is safe?" },
  edu: { id: "Berapa dana pendidikan anak?", en: "How much do you need for education?" },
  pension: { id: "Berapa dana pensiunmu nanti?", en: "How much will you need to retire?" },
  warisan: { id: "Bagaimana warisan dibagi?", en: "How is an inheritance divided?" },
  haji: { id: "Berapa biaya Haji?", en: "How much does Hajj cost?" },
  zakat: { id: "Berapa zakat & wakafmu?", en: "How much zakat & waqf?" },
  invest: { id: "Investasimu jadi berapa nanti?", en: "How much will your investment grow?" },
  insurance: { id: "Berapa uang pertanggungan yang kamu butuh?", en: "How much coverage do you need?" },
  "debt-payoff": { id: "Kapan utangmu lunas?", en: "When will your debt be paid off?" },
};
const HUB_ORDER = ["rumah", "edu", "pension", "warisan", "haji", "zakat", "invest", "insurance", "debt-payoff"];
const PLAN_TYPE_LABEL = { cashflow: "Cashflow", home: "Rumah", education: "Dana Pendidikan", retirement: "Dana Pensiun", hajj: "Haji", investment: "Investasi", income_protection: "Asuransi", inheritance: "Warisan" };

export function FinancialCalculator({ onOpen }: { onOpen: (id: string) => void }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => {
    const update = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", update);
    return () => window.removeEventListener("wealthplanner:language-changed", update);
  }, []);

  const isId = language === "id";
  const allItems = HUB_SECTIONS.flatMap((section) => section.items);
  const items = HUB_ORDER.map((key) => allItems.find((item) => item.id === key)).filter(Boolean);
  // Rencana tersimpan milik akun; jangan tampilkan ke pengunjung tanpa login.
  const isGuest = !getStoredToken();
  const plans = (isGuest ? [] : loadFinancialPlans()).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const fmt = (n) => "Rp " + Number(n || 0).toLocaleString("id-ID");

  return (
    <div data-tour="calculator-header" className="wp-calculator-hub wpm-page mx-auto flex w-full max-w-[1120px] flex-col gap-5 pb-4 lg:gap-6">
      <header className="hidden lg:block">
        <h1 className="wpm-h1">{isId ? "Kalkulator" : "Calculator"}</h1>
        <p className="wpm-sub">{isId ? "Hitung dulu, baru putuskan. Hasilnya bisa disimpan jadi rencana." : "Calculate first, then decide. Results can be saved as a plan."}</p>
      </header>

      <section className="wpm-hero flex items-center justify-between gap-6 p-6 lg:p-9">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[#3FCF95]">Financial Check-Up</p>
          <h2 className="mt-2 text-[26px] font-bold leading-tight tracking-[-0.03em] text-white lg:text-[38px]">{isId ? "Seberapa sehat keuanganmu?" : "How healthy are your finances?"}</h2>
          <p className="mt-3 max-w-[520px] text-[14px] leading-relaxed text-white/70 lg:text-[15px]">{isId ? "Cek cashflow, utang, dana darurat, dan likuiditas dalam satu kali jalan." : "Check cash flow, debt, emergency fund, and liquidity in one go."}</p>
          <button type="button" onClick={() => onOpen("checkup")} className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#3FCF95] px-5 text-[14px] font-semibold text-[#0B3B28]">{isId ? "Mulai check-up" : "Start check-up"} <ArrowRight size={16}/></button>
        </div>
        <span aria-hidden="true" className="hidden h-[132px] w-[132px] shrink-0 items-center justify-center rounded-full border-[10px] border-white/10 text-[#3FCF95] sm:flex"><Activity size={40} strokeWidth={1.8}/></span>
      </section>

      <section data-tour="calculator-list" className="min-w-0">
        <div className="mb-3 flex items-baseline justify-between"><h2 className="wpm-section">{isId ? "Untuk rencana besar" : "For big plans"}</h2><span className="text-[13px] wpm-mut">{items.length} {isId ? "kalkulator" : "calculators"}</span></div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {items.map((item, index) => {
            const Icon = item.icon;
            const text = item.text[isId ? "id" : "en"];
            const question = HUB_QUESTIONS[item.id]?.[isId ? "id" : "en"] || text.title;
            return (
              <button key={item.id} type="button" data-tour={index === 0 ? "calculator-first-item" : undefined} onClick={() => onOpen(item.id)} aria-label={`${text.title}: ${question}`} className="wpm-card flex min-w-0 items-center gap-4 p-4 text-left transition hover:-translate-y-0.5 sm:flex-col sm:items-start sm:p-6">
                <span className="wpm-icon-tile"><Icon size={18} strokeWidth={1.9}/></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold leading-snug wpm-ink sm:text-[17px]">{question}</span>
                  <span className="mt-1 block text-[12.5px] wpm-mut sm:mt-3">{text.title} · {text.desc}</span>
                </span>
                <ChevronRight size={18} className="shrink-0 wpm-mut sm:hidden" aria-hidden="true"/>
              </button>
            );
          })}
        </div>
      </section>

      <section className="min-w-0">
        <div className="mb-3 flex items-baseline justify-between"><h2 className="wpm-section">{isId ? "Rencana tersimpan" : "Saved plans"}</h2>{plans.length > 0 && <Link to="/goals" className="wpm-link">{isId ? "Semua rencana" : "All plans"}</Link>}</div>
        {plans.length ? <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-5">
          {plans.slice(0, 4).map((plan) => {
            const target = plan.targetAmount ?? plan.obligationAmount ?? plan.homePrice ?? plan.loanAmount ?? 0;
            const saved = plan.createdAt ? new Date(plan.createdAt).toLocaleDateString(isId ? "id-ID" : "en-US", { day: "numeric", month: "short" }) : "";
            return <Link key={plan.id} to="/goals" className="wpm-card block p-5">
              <p className="text-[12px] wpm-mut">{PLAN_TYPE_LABEL[plan.type] || plan.type}{saved ? ` · ${isId ? "disimpan" : "saved"} ${saved}` : ""}</p>
              <p className="mt-1 truncate text-[15px] font-semibold wpm-ink">{plan.name}</p>
              {target > 0 && <p className="mt-1 text-[13px] wpm-mut">{isId ? "Butuh" : "Needs"} {fmt(target)}{plan.monthlyAmount ? ` · ${isId ? "setor" : "save"} ${fmt(plan.monthlyAmount)}/${isId ? "bln" : "mo"}` : ""}</p>}
            </Link>;
          })}
        </div> : <p className="wpm-card-dash p-5 text-[13.5px]">{isGuest ? <>{isId ? "Semua kalkulator gratis tanpa login. " : "Every calculator is free without signing in. "}<Link to="/login?next=/calculator" className="wpm-link">{isId ? "Masuk" : "Sign in"}</Link>{isId ? " untuk menyimpan hasilnya jadi rencana." : " to save results as plans."}</> : isId ? "Belum ada rencana tersimpan. Pilih kalkulator di atas, lalu simpan hasilnya." : "No saved plans yet. Pick a calculator above and save the result."}</p>}
      </section>
    </div>
  );
}

export function CalculatorDetail({ id, onBack, onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  const [showHint, setShowHint] = React.useState(false);
  React.useEffect(() => { const update = () => setLanguage(getAppLanguage()); window.addEventListener("wealthplanner:language-changed", update); return () => window.removeEventListener("wealthplanner:language-changed", update); }, []);
  const isId = language === "id";
  const meta=CALCULATOR_META.find(x=>x.id===id)||CALCULATOR_META[0];
  return <div className="wp-calculator" style={{display:"grid",gap:8}}>
    <style>{`
      .wp-calculator .calc-detail-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
      .wp-calculator .calc-back{min-height:38px;border:0;background:transparent;color:var(--calc-muted);font-size:13.5px;font-weight:600;padding:0;text-align:left}
      .wp-calculator .calc-detail-head{display:grid;gap:4px;margin-bottom:10px;min-width:0}
      .wp-calculator .calc-detail-eyebrow{margin:0;font-size:13px;font-weight:600;color:var(--calc-positive)}
      .wp-calculator .calc-detail-title{margin:0;font-size:clamp(24px,3vw,32px);line-height:1.15;font-weight:700;letter-spacing:-.03em;color:var(--calc-text);overflow-wrap:anywhere;text-wrap:balance}
      .wp-calculator .calc-hint-button{width:30px;height:30px;flex:0 0 30px;border:1px solid var(--calc-border);border-radius:50%;background:var(--calc-card);color:var(--calc-muted);display:flex;align-items:center;justify-content:center}
      .wp-calculator .calc-detail-subtitle{margin:6px 0 0;padding:9px 11px;border:1px solid var(--calc-border);border-radius:12px;background:var(--calc-card);font-size:12px;line-height:1.45;color:var(--calc-muted)}
    `}</style>
    <div className="calc-detail-top">
      <button type="button" className="calc-back" onClick={onBack}>{isId ? "← Semua kalkulator" : "← All calculators"}</button>
      <button type="button" className="calc-hint-button" onClick={() => setShowHint(v => !v)} aria-label={isId ? "Info kalkulator" : "Calculator information"} aria-expanded={showHint}><Info size={17} strokeWidth={2.2}/></button>
    </div>
    <header className="calc-detail-head">
      <p className="calc-detail-eyebrow">{isId ? (id === "rumah" ? "KPR/KPA" : meta.title) : (id === "rumah" ? "Mortgage" : (meta.titleEn || meta.title))}</p>
      <h1 className="calc-detail-title">{HUB_QUESTIONS[id]?.[isId ? "id" : "en"] || (isId ? meta.title : (meta.titleEn || meta.title))}</h1>
      {showHint && <p className="calc-detail-subtitle">{!isId && meta.descEn ? meta.descEn : meta.desc}</p>}
    </header>
    <CalculatorBody id={id} onSaveResult={onSaveResult} onNavigate={onNavigate}/>
  </div>;
}
