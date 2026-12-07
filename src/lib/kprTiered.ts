// KPR berjenjang (fix berjenjang konvensional / margin berjenjang syariah).
// Mengikuti template "Mortgage Calculator bywealthplanner.id" (sheet "KPR Konven Fix Berjenjang"
// dan "KPR Syariah Margin Berjenjang"): setiap tahap memakai anuitas (PMT) dengan rate tahap itu,
// dihitung dari sisa pokok di awal tahap dan sisa bulan sampai akhir tenor.
// Bunga/margin per bulan = sisa pokok x rate/12 (sama dengan IPMT di Excel).

export type KprTier = { years: number; rate: number };
export type KprTierPlan = { index: number; startMonth: number; endMonth: number; rate: number; payment: number; interest: number };
export type KprTierRow = { month: number; tier: number; rate: number; payment: number; principal: number; interest: number; balance: number };

export const MAX_KPR_TIERS = 5;

function annuity(principal: number, ratePct: number, n: number) {
  if (principal <= 0 || n <= 0) return 0;
  const r = ratePct / 100 / 12;
  return r === 0 ? principal / n : principal * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
}

// Durasi tahap terakhir selalu = sisa tenor, supaya pinjaman lunas tepat di akhir tenor.
export function normalizeTiers(tiers: KprTier[], tenorYears: number) {
  const tenor = Math.max(1, Math.round(Number(tenorYears) || 1));
  const list = (tiers || []).slice(0, MAX_KPR_TIERS);
  const out: { startYear: number; endYear: number; rate: number }[] = [];
  let start = 1;
  for (let i = 0; i < list.length && start <= tenor; i++) {
    const isLast = i === list.length - 1;
    const years = isLast ? tenor - start + 1 : Math.max(1, Math.round(Number(list[i].years) || 1));
    const end = Math.min(tenor, start + years - 1);
    out.push({ startYear: start, endYear: end, rate: Math.max(0, Number(list[i].rate) || 0) });
    start = end + 1;
  }
  if (out.length && out[out.length - 1].endYear < tenor) out[out.length - 1].endYear = tenor;
  return out;
}

export function tieredSchedule(loan: number, tenorYears: number, tiers: KprTier[]) {
  const norm = normalizeTiers(tiers, tenorYears);
  const months = Math.max(1, Math.round(Number(tenorYears) || 1)) * 12;
  const rows: KprTierRow[] = [];
  const plan: KprTierPlan[] = [];
  let balance = Math.max(0, Number(loan) || 0);
  let totalInterest = 0, totalPaid = 0;
  norm.forEach((t, idx) => {
    const startMonth = (t.startYear - 1) * 12 + 1;
    const endMonth = t.endYear * 12;
    const payment = annuity(balance, t.rate, months - startMonth + 1);
    let tierInterest = 0;
    for (let m = startMonth; m <= endMonth; m++) {
      const interest = balance * (t.rate / 100 / 12);
      let principal = payment - interest;
      if (m === months || principal > balance) principal = balance;
      const actual = principal + interest;
      balance = Math.max(0, balance - principal);
      rows.push({ month: m, tier: idx, rate: t.rate, payment: actual, principal, interest, balance });
      tierInterest += interest; totalInterest += interest; totalPaid += actual;
    }
    plan.push({ index: idx, startMonth, endMonth, rate: t.rate, payment, interest: tierInterest });
  });
  return { rows, plan, totalInterest, totalPaid };
}
