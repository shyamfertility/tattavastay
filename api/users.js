const crypto = require("crypto");
const { sql, ensureTables, mapUserRow } = require("./_lib/db");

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
  return String(username || "").trim();
}

function hashPassword(password) {
  return crypto.createHash("sha256").update(String(password || "")).digest("hex");
}

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method === "POST") {
    await ensureTables();
    const body = parseBody(req);
    const usernameRaw = normaliseUsername(body.username);
    const password = body.password;
    if (!usernameRaw || !password) {
      res.status(400).json({ message: "username and password are required" });
      return;
    }
    const usernameLower = usernameRaw.toLowerCase();
    const existing = await sql`
      SELECT id FROM tattvastay_users WHERE username_lower = ${usernameLower} LIMIT 1;
    `;
    if (existing.rowCount) {
      res.status(409).json({ message: "Username already exists", code: "USERNAME_EXISTS" });
      return;
    }

    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);
    const userId = body.id || (crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString("hex"));
    const preferences = body.preferences ? JSON.stringify(body.preferences) : JSON.stringify({});
    const inserted = await sql`
      INSERT INTO tattvastay_users (id, username, username_lower, password_hash, name, phone, preferences, created_at, updated_at)
      VALUES (${userId}, ${usernameRaw}, ${usernameLower}, ${passwordHash}, ${body.name || null}, ${body.phone || null}, ${preferences}, ${now}, ${now})
      RETURNING *;
    `;
    res.status(201).json({ user: mapUserRow(inserted.rows[0]) });
    return;
  }

  if (req.method === "GET") {
    await ensureTables();
    const { id, username } = req.query || {};
    if (!id && !username) {
      res.status(400).json({ message: "Provide id or username to lookup a user" });
      return;
    }
    let result;
    if (id) {
      result = await sql`SELECT * FROM tattvastay_users WHERE id = ${id} LIMIT 1;`;
    } else {
      const uname = normaliseUsername(username);
      result = await sql`SELECT * FROM tattvastay_users WHERE username_lower = ${uname.toLowerCase()} LIMIT 1;`;
    }
    if (!result.rowCount) {
      res.status(404).json({ message: "User not found" });
      return;
    }
    res.status(200).json({ user: mapUserRow(result.rows[0]) });
    return;
  }

  res.setHeader("Allow", "GET,POST");
  res.status(405).json({ message: "Method not allowed" });
};
