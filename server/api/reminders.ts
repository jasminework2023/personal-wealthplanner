import { createClient } from "@supabase/supabase-js";
import { google } from "googleapis";
import type { VercelRequest, VercelResponse } from "@vercel/node";

// Pengingat Kalender Keuangan disimpan di tab "Reminders" pada Google Sheet
// milik customer (pola yang sama dengan tab "Debt Tracker"). Sebelumnya data
// ini hanya ada di localStorage browser sehingga hilang saat ganti perangkat,
// ganti browser, atau cache dibersihkan.
const SHEET = "Reminders";
const HEADERS = ["ID", "Judul", "Tanggal", "Nominal", "Jenis", "Ulangi Bulanan", "Dibuat", "Diperbarui"];
const KINDS = ["subscription", "insurance", "debt", "bill", "other"];
const norm = (v: unknown) => String(v ?? "").trim().replace(/\s+/g, " ").toLowerCase();
const display = (v: unknown) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, 200);
const iso = (v: unknown) => { const s = String(v ?? "").trim(); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ""; };
const money = (v: unknown) => { const n = Number(String(v ?? "").replace(/[^0-9.-]/g, "")); return Number.isFinite(n) && n > 0 ? n : 0; };

function sheetsClient() {
  const raw = process.env.GOOGLE_CREDENTIALS;
  if (!raw) throw new Error("GOOGLE_CREDENTIALS belum diset");
  const c = JSON.parse(raw);
  const auth = new google.auth.JWT({ email: c.client_email, key: c.private_key, scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
  return google.sheets({ version: "v4", auth });
}

async function authUser(token: string) {
  const sb = createClient(process.env.SUPABASE_URL as string, process.env.SUPABASE_SERVICE_ROLE_KEY as string);
  const { data, error } = await sb.from("users").select("spreadsheet_id,is_active").eq("dashboard_token", token).single();
  if (error || !data) throw Object.assign(new Error("Akun tidak ditemukan"), { status: 404 });
  if (!data.is_active) throw Object.assign(new Error("Akun belum aktif"), { status: 403 });
  if (!data.spreadsheet_id) throw Object.assign(new Error("Spreadsheet belum tersedia"), { status: 404 });
  return data as { spreadsheet_id: string };
}

async function sheetExists(sheets: any, id: string) {
  const meta = await sheets.spreadsheets.get({ spreadsheetId: id, fields: "sheets.properties" });
  return (meta.data.sheets || []).some((s: any) => norm(s.properties?.title) === norm(SHEET));
}

async function ensureSheet(sheets: any, id: string) {
  if (!(await sheetExists(sheets, id))) {
    await sheets.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: [{ addSheet: { properties: { title: SHEET } } }] } });
  }
  const h = await sheets.spreadsheets.values.get({ spreadsheetId: id, range: `'${SHEET}'!A1:H1` });
  if (!h.data.values?.[0]?.length) {
    await sheets.spreadsheets.values.update({ spreadsheetId: id, range: `'${SHEET}'!A1:H1`, valueInputOption: "RAW", requestBody: { values: [HEADERS] } });
  }
}

async function readReminders(sheets: any, id: string) {
  const r = await sheets.spreadsheets.values.get({ spreadsheetId: id, range: `'${SHEET}'!A2:H2000` });
  return (r.data.values || []).map((x: any[], i: number) => ({
    id: display(x[0]),
    title: display(x[1]),
    date: iso(x[2]),
    amount: money(x[3]) || undefined,
    kind: KINDS.includes(norm(x[4])) ? norm(x[4]) : "other",
    recurringMonthly: ["true", "ya", "yes", "1"].includes(norm(x[5])),
    createdAt: display(x[6]),
    sheetRow: i + 2,
  })).filter((r: any) => r.id && r.title && r.date);
}

function toRow(b: any, createdAt: string, now: string) {
  return [display(b.id), display(b.title), iso(b.date), money(b.amount) || "", KINDS.includes(norm(b.kind)) ? norm(b.kind) : "other", b.recurringMonthly ? "TRUE" : "FALSE", createdAt, now];
}
const valid = (b: any) => !!(display(b?.id) && display(b?.title) && iso(b?.date));
const strip = ({ sheetRow, createdAt, ...r }: any) => r;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const token = String(req.method === "GET" ? req.query.token || "" : req.body?.token || "").trim();
  if (!token) return res.status(400).json({ error: "Token tidak ditemukan" });
  try {
    const user = await authUser(token);
    const sheets = sheetsClient();
    const id = user.spreadsheet_id;

    if (req.method === "GET") {
      // Read-only: tidak membuat tab baru hanya karena halaman dibuka.
      if (!(await sheetExists(sheets, id))) return res.status(200).json({ reminders: [] });
      return res.status(200).json({ reminders: (await readReminders(sheets, id)).map(strip) });
    }

    const b = req.body || {};
    const action = String(b.action || "");
    await ensureSheet(sheets, id);
    const now = new Date().toISOString();

    if (action === "upsert") {
      const r = b.reminder;
      if (!valid(r)) return res.status(400).json({ error: "Judul dan tanggal pengingat wajib diisi" });
      const existing = (await readReminders(sheets, id)).find((x: any) => x.id === display(r.id));
      if (existing) {
        await sheets.spreadsheets.values.update({ spreadsheetId: id, range: `'${SHEET}'!A${existing.sheetRow}:H${existing.sheetRow}`, valueInputOption: "RAW", requestBody: { values: [toRow(r, existing.createdAt || now, now)] } });
      } else {
        await sheets.spreadsheets.values.append({ spreadsheetId: id, range: `'${SHEET}'!A2:H`, valueInputOption: "RAW", insertDataOption: "INSERT_ROWS", requestBody: { values: [toRow(r, now, now)] } });
      }
      return res.status(200).json({ success: true });
    }

    if (action === "import") {
      // Memindahkan pengingat lama dari localStorage. Hanya menambah ID yang
      // belum ada di sheet; tidak pernah menimpa atau menghapus baris.
      const incoming = (Array.isArray(b.reminders) ? b.reminders : []).filter(valid).slice(0, 200);
      const have = new Set((await readReminders(sheets, id)).map((x: any) => x.id));
      const rows = incoming.filter((r: any) => !have.has(display(r.id))).map((r: any) => toRow(r, now, now));
      if (rows.length) {
        await sheets.spreadsheets.values.append({ spreadsheetId: id, range: `'${SHEET}'!A2:H`, valueInputOption: "RAW", insertDataOption: "INSERT_ROWS", requestBody: { values: rows } });
      }
      return res.status(200).json({ success: true, imported: rows.length });
    }

    if (action === "delete") {
      const existing = (await readReminders(sheets, id)).find((x: any) => x.id === display(b.id));
      if (!existing) return res.status(200).json({ success: true });
      await sheets.spreadsheets.values.clear({ spreadsheetId: id, range: `'${SHEET}'!A${existing.sheetRow}:H${existing.sheetRow}` });
      return res.status(200).json({ success: true });
    }

    return res.status(400).json({ error: "Action tidak dikenali" });
  } catch (e) {
    console.error("reminders:", e);
    return res.status((e as any)?.status || 500).json({ error: (e as Error).message || "Gagal memproses pengingat" });
  }
}
