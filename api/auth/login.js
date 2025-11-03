const crypto = require("crypto");
const { sql, ensureTables, mapUserRow } = require("../_lib/db");

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

function normaliseUsername(username) {
  return String(username || "").trim().toLowerCase();
}

function hashPassword(password) {
  return crypto.createHash("sha256").update(String(password || "")).digest("hex");
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ message: "Method not allowed" });
    return;
  }
  await ensureTables();
  const body = parseBody(req);
  const usernameLower = normaliseUsername(body.username);
  const password = body.password;
  if (!usernameLower || !password) {
    res.status(400).json({ message: "username and password are required" });
    return;
  }
  const result = await sql`
    SELECT * FROM tattvastay_users WHERE username_lower = ${usernameLower} LIMIT 1;
  `;
  if (!result.rowCount) {
    res.status(401).json({ message: "Invalid credentials", code: "INVALID_CREDENTIALS" });
    return;
  }
  const user = result.rows[0];
  const passwordHash = hashPassword(password);
  if (user.password_hash !== passwordHash) {
    res.status(401).json({ message: "Invalid credentials", code: "INVALID_CREDENTIALS" });
    return;
  }
  const now = new Date().toISOString();
  await sql`
    UPDATE tattvastay_users
    SET last_login_at = ${now}, updated_at = ${now}
    WHERE id = ${user.id};
  `;
  res.status(200).json({ user: mapUserRow({ ...user, last_login_at: now, updated_at: now }) });
};
