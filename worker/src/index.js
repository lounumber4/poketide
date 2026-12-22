const ALLOWED_ORIGIN_RE = /^(https:\/\/(playmanatide\.com|www\.playmanatide\.com|([a-z0-9-]+\.)?manatide\.pages\.dev)|http:\/\/(127\.0\.0\.1|localhost)(:\d+)?)$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PBKDF2_ITERATIONS = 100000;
const SESSION_DAYS = 30;
const MAX_SAVE_BYTES = 262144; // 256 KB

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const headers = {
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
  };
  if (ALLOWED_ORIGIN_RE.test(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function json(request, data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(request),
    },
  });
}

function bytesToHex(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

function hexToBytes(hex) {
  if (typeof hex !== "string" || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    const b = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(b)) return null;
    out[i] = b;
  }
  return out;
}

function constantTimeEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function sha256Hex(str) {
  const data = new TextEncoder().encode(str);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(digest));
}

async function hashPassword(password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    key,
    256
  );
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(bits))}`;
}

async function verifyPassword(password, stored) {
  if (typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = parseInt(parts[1], 10);
  if (!Number.isFinite(iterations) || iterations < 10000) return false;
  const salt = hexToBytes(parts[2]);
  const expected = hexToBytes(parts[3]);
  if (!salt || !expected) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    expected.length * 8
  );
  return constantTimeEqual(new Uint8Array(bits), expected);
}

function formatUser(row) {
  return {
    id: row.id,
    email: row.email,
    marketingOptIn: Boolean(row.marketing_opt_in),
    addonUnlocked: Boolean(row.addon_unlocked),
    realmId: row.realm_id || "default",
  };
}

function parseSave(saveJson) {
  if (!saveJson) return null;
  try {
    return JSON.parse(saveJson);
  } catch {
    return null;
  }
}

function serializeSave(raw) {
  if (raw == null) return { ok: true, value: null };
  let str;
  if (typeof raw === "string") {
    try {
      JSON.parse(raw);
      str = raw;
    } catch {
      return { ok: false, error: "Invalid save JSON." };
    }
  } else if (typeof raw === "object") {
    str = JSON.stringify(raw);
  } else {
    return { ok: false, error: "Save payload must be an object." };
  }
  const bytes = new TextEncoder().encode(str).byteLength;
  if (bytes > MAX_SAVE_BYTES) {
    return { ok: false, error: "Save payload exceeds 256 KB limit." };
  }
  return { ok: true, value: str };
}

function getBearerToken(request) {
  const auth = request.headers.get("Authorization") || "";
  const m = auth.match(/^Bearer\s+([a-f0-9]{32,128})$/i);
  return m ? m[1] : null;
}

async function createSession(env, userId) {
  const raw = new Uint8Array(32);
  crypto.getRandomValues(raw);
  const token = bytesToHex(raw);
  const tokenHash = await sha256Hex(token);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86400 * 1000);
  await env.DB.prepare(
    "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)"
  )
    .bind(tokenHash, userId, now.toISOString(), expires.toISOString())
    .run();
  return token;
}

async function requireAuth(request, env) {
  const token = getBearerToken(request);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const nowIso = new Date().toISOString();
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.marketing_opt_in, u.addon_unlocked, u.realm_id, u.save_json, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`
  )
    .bind(tokenHash)
    .first();
  if (!row) return null;
  if (row.expires_at <= nowIso) {
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
    return null;
  }
  return { tokenHash, userRow: row };
}

async function readJsonBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (request.method === "GET" && path === "/api/health") {
        return json(request, { ok: true, service: "manatide-api" });
      }

      if (request.method === "POST" && path === "/api/auth/register") {
        const body = await readJsonBody(request);
        if (!body || typeof body !== "object") {
          return json(request, { error: "Invalid JSON body." }, 400);
        }
        const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
        const password = typeof body.password === "string" ? body.password : "";
        const marketingOptIn = body.marketingOptIn ? 1 : 0;

        if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
          return json(request, { error: "Please enter a valid email address." }, 400);
        }
        if (password.length < 8 || password.length > 128) {
          return json(request, { error: "Password must be at least 8 characters." }, 400);
        }

        const saveCheck = serializeSave(body.initialSave ?? null);
        if (!saveCheck.ok) {
          return json(request, { error: saveCheck.error }, 400);
        }

        const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
        if (existing) {
          return json(request, { error: "An account with that email already exists." }, 409);
        }

        const id = crypto.randomUUID();
        const passwordHash = await hashPassword(password);
        const nowIso = new Date().toISOString();

        await env.DB.prepare(
          `INSERT INTO users (id, email, password_hash, marketing_opt_in, addon_unlocked, realm_id, save_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, 0, 'default', ?, ?, ?)`
        )
          .bind(id, email, passwordHash, marketingOptIn, saveCheck.value, nowIso, nowIso)
          .run();

        const token = await createSession(env, id);
        return json(
          request,
          {
            token,
            user: {
              id,
              email,
              marketingOptIn: Boolean(marketingOptIn),
              addonUnlocked: false,
              realmId: "default",
            },
            save: parseSave(saveCheck.value),
          },
          201
        );
      }

      if (request.method === "POST" && path === "/api/auth/login") {
        const body = await readJsonBody(request);
        if (!body || typeof body !== "object") {
          return json(request, { error: "Invalid JSON body." }, 400);
        }
        const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
        const password = typeof body.password === "string" ? body.password : "";
        if (!email || !password) {
          return json(request, { error: "Email and password are required." }, 400);
        }

        const row = await env.DB.prepare(
          "SELECT id, email, password_hash, marketing_opt_in, addon_unlocked, realm_id, save_json FROM users WHERE email = ?"
        )
          .bind(email)
          .first();

        if (!row) {
          return json(request, { error: "Invalid email or password." }, 401);
        }
        const valid = await verifyPassword(password, row.password_hash);
        if (!valid) {
          return json(request, { error: "Invalid email or password." }, 401);
        }

        await env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?")
          .bind(row.id, new Date().toISOString())
          .run();

        const token = await createSession(env, row.id);
        return json(request, {
          token,
          user: formatUser(row),
          save: parseSave(row.save_json),
        });
      }

      if (request.method === "POST" && path === "/api/auth/logout") {
        const token = getBearerToken(request);
        if (token) {
          const tokenHash = await sha256Hex(token);
          await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
        }
        return json(request, { ok: true });
      }

      if (request.method === "GET" && path === "/api/me") {
        const auth = await requireAuth(request, env);
        if (!auth) return json(request, { error: "Unauthorized." }, 401);
        return json(request, {
          user: formatUser(auth.userRow),
          save: parseSave(auth.userRow.save_json),
        });
      }

      if (request.method === "PUT" && path === "/api/save") {
        const auth = await requireAuth(request, env);
        if (!auth) return json(request, { error: "Unauthorized." }, 401);
        const body = await readJsonBody(request);
        if (!body || typeof body !== "object") {
          return json(request, { error: "Invalid JSON body." }, 400);
        }
        const payload = Object.prototype.hasOwnProperty.call(body, "save") ? body.save : body;
        const saveCheck = serializeSave(payload);
        if (!saveCheck.ok) {
          return json(request, { error: saveCheck.error }, 400);
        }
        const nowIso = new Date().toISOString();
        await env.DB.prepare("UPDATE users SET save_json = ?, updated_at = ? WHERE id = ?")
          .bind(saveCheck.value, nowIso, auth.userRow.id)
          .run();
        return json(request, { ok: true, updatedAt: nowIso });
      }

      return json(request, { error: "Not found." }, 404);
    } catch (err) {
      return json(request, { error: "Internal server error." }, 500);
    }
  },
};