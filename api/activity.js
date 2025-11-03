const crypto = require("crypto");
const { sql, ensureTables } = require("./_lib/db");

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

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ message: "Method not allowed" });
    return;
  }
  await ensureTables();
  const body = parseBody(req);
  const type = body.type;
  if (!type) {
    res.status(400).json({ message: "Activity type is required" });
    return;
  }
  const eventId = body.id || (crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString("hex"));
  const detail = body.detail ? JSON.stringify(body.detail) : JSON.stringify({});
  const occurredAt = body.occurredAt || new Date().toISOString();
  await sql`
    INSERT INTO tattvastay_activity (id, user_id, type, detail, occurred_at)
    VALUES (${eventId}, ${body.userId || null}, ${type}, ${detail}, ${occurredAt})
    ON CONFLICT (id) DO NOTHING;
  `;
  res.status(201).json({ ok: true });
};
