/* Hide service for the published site (Cloudflare Worker + KV).

   The site is static (GitHub Pages), so it can't change the data itself.
   This keeps the list of listings dad has hidden:

     GET  /hidden        public: {"hidden": [ids], "updated_at": ...}
     GET  /check         needs the passcode: 200 if it's right, 401 if not
     POST /hide          needs the passcode: {"ids": [...], "hidden": true|false}
                         (hidden: false undoes a hide)

   The passcode goes in the Authorization header ("Bearer <passcode>") and is
   compared with the PASSCODE secret (set with `wrangler secret put PASSCODE`).
   The site filters these ids out as soon as it loads, and the laptop's
   scheduled update (apply_web_hides.py) copies them into listings.db so the
   listings also stay off the next publish and the clean site. */

const KEY = "hidden";

function cors(env, req) {
  const origin = req.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  return {
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0] || "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers },
  });
}

// Constant-time comparison, so the passcode can't be guessed by timing.
async function passcodeOk(req, env) {
  const auth = req.headers.get("Authorization") || "";
  const given = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!env.PASSCODE || !given) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(given)),
    crypto.subtle.digest("SHA-256", enc.encode(env.PASSCODE)),
  ]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

async function load(env) {
  return (await env.HIDES.get(KEY, "json")) || { ids: {}, updated_at: null };
}

export default {
  async fetch(req, env) {
    const h = cors(env, req);
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });

    if (req.method === "GET" && url.pathname === "/hidden") {
      const state = await load(env);
      const hidden = Object.keys(state.ids).filter(id => state.ids[id]).map(Number);
      // "changes" includes undone hides (false), for the laptop's sync.
      return json({ hidden, changes: state.ids, updated_at: state.updated_at }, 200, h);
    }

    if (req.method === "GET" && url.pathname === "/check") {
      return (await passcodeOk(req, env)) ? json({ ok: true }, 200, h) : json({ ok: false }, 401, h);
    }

    if (req.method === "POST" && url.pathname === "/hide") {
      if (!(await passcodeOk(req, env))) return json({ error: "wrong passcode" }, 401, h);
      let body;
      try { body = await req.json(); } catch { return json({ error: "bad JSON" }, 400, h); }
      const ids = Array.isArray(body.ids) ? body.ids.filter(n => Number.isInteger(n) && n > 0) : [];
      if (!ids.length || ids.length > 500) return json({ error: "send 1-500 listing ids" }, 400, h);
      const hide = body.hidden !== false;
      const state = await load(env);
      ids.forEach(id => { state.ids[id] = hide; });
      state.updated_at = new Date().toISOString();
      await env.HIDES.put(KEY, JSON.stringify(state));
      return json({ ok: true, count: ids.length, hidden: hide }, 200, h);
    }

    return json({ error: "not found" }, 404, h);
  },
};
