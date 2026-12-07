import type { VercelRequest, VercelResponse } from "@vercel/node";
import handler from "../server/api/wallets.js";
import { withSessionAuth } from "../server/lib/session.js";

// Explicit endpoint avoids relying on the catch-all route for /api/wallets.
// It bypasses the catch-all router, so it applies the login-session check itself.
const wallets = withSessionAuth("wallets", handler);
export default async function walletsHandler(req: VercelRequest, res: VercelResponse) {
  return await wallets(req, res);
}
