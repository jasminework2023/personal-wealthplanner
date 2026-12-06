import { useEffect, useState } from "react";
import { getStoredToken } from "./useFinanceData";

export type NetWorthPoint = { period: string; totalAssets: number; totalLiabilities: number; netWorth: number };

/**
 * Read-only Net Worth untuk Beranda.
 * Rumus dan sumber data SAMA PERSIS dengan Laporan > Net Worth (DashboardFinance):
 *   Total utang  = jumlah remainingPrincipal utang aktif dari /api/debt-tracker
 *   Net Worth    = assets.totalAssets (dari /api/dashboard) - Total utang
 * Riwayat dibaca dengan GET /api/net-worth-history (tidak menulis snapshot;
 * snapshot harian tetap hanya dicatat oleh halaman Laporan seperti sebelumnya).
 */
export function useNetWorth(totalAssets: number, enabled: boolean) {
  const [debts, setDebts] = useState<any[]>([]);
  const [history, setHistory] = useState<NetWorthPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!enabled) { setLoading(false); return; }
    const token = getStoredToken();
    if (!token) { setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    setError("");
    (async () => {
      try {
        const [debtRes, histRes] = await Promise.all([
          fetch("/api/debt-tracker?token=" + encodeURIComponent(token), { cache: "no-store" }),
          fetch("/api/net-worth-history?token=" + encodeURIComponent(token), { cache: "no-store" }),
        ]);
        const debtPayload = await debtRes.json().catch(() => ({}));
        const histPayload = await histRes.json().catch(() => ({}));
        if (cancelled) return;
        if (!debtRes.ok) throw new Error(debtPayload.error || "Gagal memuat data utang");
        setDebts(Array.isArray(debtPayload.debts) ? debtPayload.debts : []);
        setHistory(histRes.ok && Array.isArray(histPayload.history) ? histPayload.history : []);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Gagal memuat Net Worth");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [enabled]);

  const totalLiabilities = debts
    .filter((debt) => debt.active && Number(debt.remainingPrincipal) > 0)
    .reduce((sum, debt) => sum + (Number(debt.remainingPrincipal) || 0), 0);
  const netWorth = (Number(totalAssets) || 0) - totalLiabilities;
  return { netWorth, totalLiabilities, history, loading, error };
}
