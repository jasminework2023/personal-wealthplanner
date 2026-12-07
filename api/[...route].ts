import type { VercelRequest, VercelResponse } from "@vercel/node";

import h_access from "../server/api/access.js";
import h_ai_assistant from "../server/api/ai-assistant.js";
import h_ai_membership from "../server/api/ai-membership.js";
import h_add_asset_item from "../server/api/add-asset-item.js";
import h_add_budget_category from "../server/api/add-budget-category.js";
import h_add_transaction from "../server/api/add-transaction.js";
import h_connect_sheet from "../server/api/connect-sheet.js";
import h_create_payment from "../server/api/create-payment.js";
import h_create_ai_membership_payment from "../server/api/create-ai-membership-payment.js";
import h_create_wealth_tracker_payment from "../server/api/create-wealth-tracker-payment.js";
import h_dashboard from "../server/api/dashboard.js";
import h_debt_tracker from "../server/api/debt-tracker.js";
import h_reminders from "../server/api/reminders.js";
import h_net_worth_history from "../server/api/net-worth-history.js";
import h_delete_asset_item from "../server/api/delete-asset-item.js";
import h_delete_transaction from "../server/api/delete-transaction.js";
import h_receipt_ai from "../server/api/receipt-ai.js";
import h_setup from "../server/api/setup.js";
import h_wallets from "../server/api/wallets.js";
import h_update_asset_target from "../server/api/update-asset-target.js";
import h_update_asset from "../server/api/update-asset.js";
import h_update_budget from "../server/api/update-budget.js";
import h_update_transaction from "../server/api/update-transaction.js";
import h_wealth_tracker_payment from "../server/api/wealth-tracker-payment.js";
import h_wealth_tracker_webhook from "../server/api/wealth-tracker-webhook.js";
import h_xendit_webhook from "../server/api/xendit-webhook.js";
import h_lynk_webhook from "../server/api/lynk-webhook.js";
import h_managed_assets from "../server/api/managed-assets.js";
import h_asset_tracker_stocks from "../server/api/asset-tracker-stocks.js";
import h_exchange_rate from "../server/api/exchange-rate.js";
import h_telegram_link from "../server/api/telegram-link.js";
import h_telegram_webhook from "../server/api/telegram-webhook.js";
import h_auth_request_code from "../server/api/auth-request-code.js";
import h_auth_verify_code from "../server/api/auth-verify-code.js";
import h_auth_logout from "../server/api/auth-logout.js";
import { applySessionAuth } from "../server/lib/session.js";

const handlers: Record<string, (req: VercelRequest, res: VercelResponse) => unknown> = {
  "ai-assistant": h_ai_assistant,
  "ai-membership": h_ai_membership,
  access: h_access,
  "add-asset-item": h_add_asset_item,
  "add-budget-category": h_add_budget_category,
  "add-transaction": h_add_transaction,
  "connect-sheet": h_connect_sheet,
  "create-payment": h_create_payment,
  "create-ai-membership-payment": h_create_ai_membership_payment,
  "create-wealth-tracker-payment": h_create_wealth_tracker_payment,
  dashboard: h_dashboard,
  "debt-tracker": h_debt_tracker,
  reminders: h_reminders,
  "net-worth-history": h_net_worth_history,
  "delete-asset-item": h_delete_asset_item,
  "delete-transaction": h_delete_transaction,
  "receipt-ai": h_receipt_ai,
  setup: h_setup,
  wallets: h_wallets,
  "update-asset-target": h_update_asset_target,
  "update-asset": h_update_asset,
  "update-budget": h_update_budget,
  "update-transaction": h_update_transaction,
  "wealth-tracker-payment": h_wealth_tracker_payment,
  "wealth-tracker-webhook": h_wealth_tracker_webhook,
  "xendit-webhook": h_xendit_webhook,
  "lynk-webhook": h_lynk_webhook,
  "managed-assets": h_managed_assets,
  "asset-tracker-stocks": h_asset_tracker_stocks,
  "exchange-rate": h_exchange_rate,
  "telegram-link": h_telegram_link,
  "telegram-webhook": h_telegram_webhook,
  "auth-request-code": h_auth_request_code,
  "auth-verify-code": h_auth_verify_code,
  "auth-logout": h_auth_logout,
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Vercel catch-all params are normally available as req.query.route.
  // Keep a pathname fallback so this remains robust if the runtime supplies
  // the route parameter in a different shape.
  const routeParam = req.query.route;
  let route = Array.isArray(routeParam) ? routeParam.join("/") : String(routeParam || "");

  if (!route) {
    const pathname = new URL(req.url || "/", "http://localhost").pathname;
    route = pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  }

  // Normalize route values from different Vercel runtimes. Some deployments
  // expose the catch-all parameter as "dashboard", while others may include
  // the "/api/" prefix. The handler map keys are always the first API segment.
  route = route.replace(/^\/?api\/?/i, "").replace(/^\/+|\/+$/g, "");

  const name = route.split("/").filter(Boolean)[0] || "";
  const target = handlers[name];

  if (!target) {
    return res.status(404).json({ error: `API route tidak ditemukan: /api/${route}` });
  }

  // Email-login sessions: swap a session token for the account's dashboard
  // token, and block old link tokens once LEGACY_TOKEN_ACCESS=off.
  const auth = await applySessionAuth(req, name);
  if (!auth.ok) return res.status(auth.status).json(auth.body);

  return await target(req, res);
}
