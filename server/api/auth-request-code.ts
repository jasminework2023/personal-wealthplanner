import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getSupabase } from "../lib/supabase.js";
import { sendLoginCodeEmail } from "../lib/email.js";

// Batas permintaan kode per email.
const MIN_SECONDS_BETWEEN_CODES = 60;
const MAX_CODES_PER_HOUR = 5;

// Same answer whether or not the email is a customer, so the form cannot be
// used to find out who bought the product.
const GENERIC_OK = {
  sent: true,
  message: "Kalau email ini terdaftar sebagai pembeli, kode masuk sudah dikirim. Cek juga folder Spam/Promosi.",
};

export function normalizeEmail(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

export function isValidEmail(email: string) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function findActiveCustomerByEmail(email: string) {
  const { data, error } = await getSupabase()
    .from("users")
    .select("user_id, username, email, spreadsheet_id, is_active")
    .eq("email", email)
    .eq("is_active", 1)
    .limit(10);
  if (error) throw new Error(error.message);
  const rows = data || [];
  // If an email somehow has several active rows, prefer the one already connected to a Sheet.
  return rows.find((r: any) => r.spreadsheet_id) || rows[0] || null;
}

async function generateEmailOtp(email: string): Promise<string> {
  const admin = getSupabase().auth.admin;
  let result = await admin.generateLink({ type: "magiclink", email });
  if (result.error) {
    // First login for this customer: create the Supabase Auth user (email is
    // already proven by the purchase), then ask again.
    const created = await admin.createUser({ email, email_confirm: true });
    if (created.error && !/already|registered|exists/i.test(created.error.message)) throw new Error(created.error.message);
    result = await admin.generateLink({ type: "magiclink", email });
  }
  if (result.error) throw new Error(result.error.message);
  const otp = String((result.data as any)?.properties?.email_otp || "");
  if (!otp) throw new Error("Supabase tidak mengembalikan kode OTP.");
  return otp;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return res.status(503).json({ error: "Login email belum dikonfigurasi." });

  const email = normalizeEmail((req.body as any)?.email);
  if (!isValidEmail(email)) return res.status(400).json({ error: "Masukkan email yang valid." });

  try {
    const sb = getSupabase();
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { data: recent, error: recentError } = await sb
      .from("login_attempts")
      .select("created_at")
      .eq("email", email)
      .eq("kind", "request")
      .gte("created_at", hourAgo)
      .order("created_at", { ascending: false })
      .limit(MAX_CODES_PER_HOUR);
    if (recentError) throw new Error(recentError.message);

    const last = recent?.[0]?.created_at ? new Date(recent[0].created_at).getTime() : 0;
    const waitSeconds = Math.ceil((last + MIN_SECONDS_BETWEEN_CODES * 1000 - Date.now()) / 1000);
    if (waitSeconds > 0) {
      return res.status(429).json({ error: `Tunggu ${waitSeconds} detik sebelum minta kode baru.`, retryAfter: waitSeconds });
    }
    if ((recent?.length || 0) >= MAX_CODES_PER_HOUR) {
      return res.status(429).json({ error: "Terlalu banyak permintaan kode. Coba lagi dalam 1 jam." });
    }

    await sb.from("login_attempts").insert({ email, kind: "request" });

    const customer = await findActiveCustomerByEmail(email);
    if (!customer) return res.status(200).json(GENERIC_OK);

    const code = await generateEmailOtp(email);
    await sendLoginCodeEmail({ to: email, name: customer.username || "Kamu", code });
    return res.status(200).json(GENERIC_OK);
  } catch (error) {
    console.error("auth-request-code error:", error);
    return res.status(500).json({ error: "Gagal mengirim kode. Coba lagi sebentar lagi." });
  }
}
