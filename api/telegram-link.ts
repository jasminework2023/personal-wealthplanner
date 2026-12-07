import handler from "../server/api/telegram-link.js";
import { withSessionAuth } from "../server/lib/session.js";

// Deployed as its own function (outside the catch-all router), so it applies
// the login-session check itself.
export default withSessionAuth("telegram-link", handler);
