# Deployment checklist — Personal Wealthplanner

## Required Vercel Environment Variables

Set these in **Project Settings → Environment Variables** for the environment you deploy:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `GOOGLE_CREDENTIALS`
- `GROQ_API_KEY` — receipt AI provider utama (opsional jika memakai OpenAI saja)
- `GROQ_RECEIPT_MODEL` — nama model vision Groq; pastikan valid di console Groq
- `OPENAI_API_KEY` — cadangan / provider alternatif receipt AI
- `OPENAI_RECEIPT_MODEL` — optional; defaults to `gpt-4.1-mini`

Minimal salah satu dari `GROQ_API_KEY` atau `OPENAI_API_KEY` harus diisi.

Payment features additionally need the Xendit variables used by the payment routes.

After changing environment variables, redeploy so the new values are available to Functions.

## Receipt AI

The receipt flow now:

1. Accepts an image from camera/gallery.
2. Resizes it to a maximum of 1800px.
3. Compresses it to JPEG and keeps the request payload around 3 MB or less.
4. Sends the image to `/api/receipt-ai`.
5. Memanggil Groq lebih dulu, lalu fallback ke OpenAI (chat completions + image input) kalau Groq server error / penuh.
6. Shows the detected transaction for review.
7. Saves only after the user presses **Konfirmasi & simpan**.

This avoids sending the original full-resolution phone photo directly to a Vercel Function. Vercel documents a 4.5 MB request-payload limit for Functions.

## If Vercel still shows a red deployment

Open the failed deployment → **Deploy Logs** and capture the first red `Error` line. The Vite build itself can succeed while a later Function/deployment step fails, so the exact red line is needed for that remaining infrastructure issue.

## Login dengan kode email

1. Jalankan `SUPABASE_LOGIN_EMAIL_MIGRATION.sql` di Supabase SQL Editor (tabel `user_sessions` dan `login_attempts`).
2. Pastikan env Vercel sudah ada: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `TELEGRAM_WEBHOOK_SECRET`.
3. Tidak perlu mengubah SMTP atau template email di Supabase: kode dibuat oleh Supabase Auth lalu dikirim lewat Resend oleh server.
4. Masa transisi: biarkan `LEGACY_TOKEN_ACCESS` kosong/`on`. Link lama tetap jalan.
5. Setelah customer pindah ke login email, set `LEGACY_TOKEN_ACCESS=off` lalu redeploy. Link `?token=` ditolak dan customer diarahkan ke halaman Masuk.
