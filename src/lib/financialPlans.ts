export type FinancialPlanType =
  | "cashflow"
  | "home"
  | "education"
  | "retirement"
  | "hajj"
  | "investment"
  | "income_protection"
  | "inheritance";

export interface FinancialPlan {
  id: string;
  calculatorId: string;
  type: FinancialPlanType;
  name: string;
  targetAmount?: number;
  obligationAmount?: number;
  monthlyAmount?: number;
  timeframe?: number;
  targetYear?: number;
  preparedAssets?: number;
  existingProtection?: number;
  income?: number;
  expense?: number;
  financingType?: string;
  kprMode?: string;
  homePrice?: number;
  downPayment?: number;
  loanAmount?: number;
  outstanding?: number;
  remainingYears?: number;
  currentRate?: number;
  currentInstallment?: number;
  fixedRate?: number;
  fixedYears?: number;
  floatingRate?: number;
  tenor?: number;
  syariahMargin?: number;
  rentalPrice?: number;
  createdAt: number;
}

const KEY = "wealthplanner_financial_plans_v1";

export function loadFinancialPlans(): FinancialPlan[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFinancialPlan(plan: Omit<FinancialPlan, "id" | "createdAt"> & { id?: string }) {
  const current = loadFinancialPlans();
  const next: FinancialPlan = {
    ...plan,
    id: plan.id || `${plan.calculatorId}-${Date.now()}`,
    createdAt: Date.now(),
  };
  // Goals are persistent records. Saving a new plan must never remove an
  // existing goal just because it uses the same calculator type.
  // When an explicit id is supplied, update that specific plan instead.
  const updated = plan.id
    ? current.map((p) => (p.id === next.id ? next : p))
    : [next, ...current];
  localStorage.setItem(KEY, JSON.stringify(updated));
  return next;
}

const PENDING_KEY = "wealthplanner_pending_plan_v1";

type NewFinancialPlan = Parameters<typeof saveFinancialPlan>[0];

/**
 * A calculator result a visitor wanted to save before signing in. Kept only for
 * this browser tab, and turned into a real plan by savePendingPlan() after login.
 */
export function setPendingPlan(plan: NewFinancialPlan | null) {
  try {
    if (plan) sessionStorage.setItem(PENDING_KEY, JSON.stringify(plan));
    else sessionStorage.removeItem(PENDING_KEY);
  } catch { /* storage unavailable: nothing to keep */ }
}

export function savePendingPlan() {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return;
    sessionStorage.removeItem(PENDING_KEY);
    const plan = JSON.parse(raw);
    if (plan?.calculatorId && plan?.type) saveFinancialPlan(plan);
  } catch { /* ignore an unreadable pending plan; login must still continue */ }
}

export function removeFinancialPlan(id: string) {
  localStorage.setItem(KEY, JSON.stringify(loadFinancialPlans().filter((p) => p.id !== id)));
}

export function getPlanTypeLabel(type: FinancialPlanType) {
  const labels: Record<FinancialPlanType, string> = {
    cashflow: "Cashflow & Kebutuhan Keluarga",
    home: "KPR & Rumah",
    education: "Dana Pendidikan Anak",
    retirement: "Dana Pensiun",
    hajj: "Dana Pelunasan Haji",
    investment: "Aset & Investasi",
    income_protection: "Proteksi Penghasilan",
    inheritance: "Warisan",
  };
  return labels[type];
}
