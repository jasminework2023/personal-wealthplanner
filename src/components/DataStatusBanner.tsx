import { Link2, CircleCheck } from "lucide-react";

export function DataStatusBanner({ isRealData, username, error }: { isRealData: boolean; username: string | null; error: string | null }) {
  if (isRealData) {
    return (
      <div className="flex items-center gap-2 text-[13px] text-forest-700 bg-forest-50 border border-forest-100 rounded-lg px-3.5 py-2 mb-4">
        <CircleCheck size={15} />
        Data asli tersambung{username ? ` — ${username}` : ""}.
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 text-[13px] bg-amber-50 border border-amber-100 rounded-lg px-3.5 py-3 mb-4">
      <Link2 size={15} className="text-amber-700 shrink-0" />
      <span className="text-amber-800 flex-1">
        {error ? `${error}.` : "Data akunmu belum tersambung."} Masuk dengan email pembelian untuk melihat data aslimu.
      </span>
      <a href="/login" className="bg-amber-600 text-white rounded-md px-2.5 py-1 text-[12px] font-medium hover:bg-amber-700 text-center">
        Masuk dengan email
      </a>
    </div>
  );
}
