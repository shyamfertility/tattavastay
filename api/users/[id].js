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

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  await ensureTables();
  const { id } = req.query || {};
  if (!id) {
    res.status(400).json({ message: "Missing user id" });
    return;
  }

  if (req.method === "GET") {
    const row = await sql`SELECT * FROM tattvastay_users WHERE id = ${id} LIMIT 1;`;
    if (!row.rowCount) {
      res.status(404).json({ message: "User not found" });
      return;
    }
    res.status(200).json({ user: mapUserRow(row.rows[0]) });
    return;
  }

  if (req.method === "PATCH") {
    const body = parseBody(req);
    const updates = [];
    if (Object.prototype.hasOwnProperty.call(body, "name")) {
      updates.push(sql`name = ${body.name || null}`);
    }
    if (Object.prototype.hasOwnProperty.call(body, "phone")) {
      updates.push(sql`phone = ${body.phone || null}`);
    }
    if (Object.prototype.hasOwnProperty.call(body, "preferences")) {
      updates.push(sql`preferences = ${JSON.stringify(body.preferences || {})}`);
    }
    if (Object.prototype.hasOwnProperty.call(body, "lastLoginAt")) {
      updates.push(sql`last_login_at = ${body.lastLoginAt || null}`);
    }
    if (!updates.length) {
      res.status(400).json({ message: "No updatable fields provided" });
      return;
    }
    updates.push(sql`updated_at = ${new Date().toISOString()}`);
    const updated = await sql`
      UPDATE tattvastay_users
      SET ${sql.join(updates, sql`, `)}
      WHERE id = ${id}
      RETURNING *;
    `;
    if (!updated.rowCount) {
      res.status(404).json({ message: "User not found" });
      return;
    }
    res.status(200).json({ user: mapUserRow(updated.rows[0]) });
    return;
  }

  res.setHeader("Allow", "GET,PATCH");
  res.status(405).json({ message: "Method not allowed" });
};
