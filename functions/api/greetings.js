const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});

const clean = (value, max = 2000) => String(value ?? "").trim().slice(0, max);

export async function onRequest({ request, env }) {
  if (!env.GIFTI_DB) return json({ error: "Database binding is not configured." }, 503);

  if (request.method === "POST") {
    let body;
    try {
      if (Number(request.headers.get("content-length") || 0) > 20000) return json({ error: "Request is too large." }, 413);
      body = await request.json();
    } catch {
      return json({ error: "Invalid JSON." }, 400);
    }

    const cardId = clean(body.cardId, 80);
    const category = clean(body.category, 80);
    const recipientName = clean(body.recipientName, 100);
    const senderName = clean(body.senderName, 100);
    const message = clean(body.message, 3000);
    const media = Array.isArray(body.media) ? body.media.slice(0, 8) : [];
    const theme = body.theme && typeof body.theme === "object" ? body.theme : {};

    if (!cardId || !category || !recipientName || !message) {
      return json({ error: "Card, category, recipient and message are required." }, 400);
    }
    if (JSON.stringify(media).length > 12000 || JSON.stringify(theme).length > 3000) {
      return json({ error: "Personalization data is too large." }, 413);
    }

    const id = crypto.randomUUID();
    const code = crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
    try {
      await env.GIFTI_DB.prepare(
        "INSERT INTO greetings (id, code, card_id, category, recipient_name, sender_name, message, media_json, theme_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(id, code, cardId, category, recipientName, senderName, message, JSON.stringify(media), JSON.stringify(theme)).run();
      return json({ id, code, url: new URL("/?gift=" + code, request.url).toString() }, 201);
    } catch (error) {
      return json({ error: "Could not save this greeting." }, 500);
    }
  }

  if (request.method === "GET") {
    const code = clean(new URL(request.url).searchParams.get("code"), 20).toUpperCase();
    if (!/^[A-F0-9]{12}$/.test(code)) return json({ error: "A valid gift code is required." }, 400);
    const row = await env.GIFTI_DB.prepare(
      "SELECT code, card_id AS cardId, category, recipient_name AS recipientName, sender_name AS senderName, message, media_json AS media, theme_json AS theme, created_at AS createdAt FROM greetings WHERE code = ?"
    ).bind(code).first();
    if (!row) return json({ error: "This greeting was not found." }, 404);
    try {
      row.media = JSON.parse(row.media || "[]");
      row.theme = JSON.parse(row.theme || "{}");
    } catch {
      row.media = [];
      row.theme = {};
    }
    return json(row);
  }

  return new Response("Method Not Allowed", { status: 405, headers: { allow: "GET, POST" } });
}
