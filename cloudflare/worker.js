import { DurableObject } from "cloudflare:workers";

const ALLOWED_ORIGINS = new Set([
  "https://jjakjamnik.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000"
]);
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function json(data, status = 200, origin = "*") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "POST, OPTIONS, GET",
      "access-control-allow-headers": "content-type",
      "cache-control": "no-store"
    }
  });
}

function randomCode(length = 6) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, byte => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("");
}

function randomToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

function normalizeName(value, fallback) {
  const name = String(value || "").trim().replace(/[<>]/g, "").slice(0, 18);
  return name || fallback;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "null";

    if (request.method === "OPTIONS") {
      if (!ALLOWED_ORIGINS.has(origin)) return new Response(null, { status: 403 });
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": origin,
          "access-control-allow-methods": "POST, OPTIONS, GET",
          "access-control-allow-headers": "content-type",
          "access-control-max-age": "86400",
          "vary": "Origin"
        }
      });
    }

    if (url.pathname === "/health") {
      return json({ ok: true, service: "kapslowy-wyscig-online" }, 200, allowedOrigin);
    }

    if (url.pathname === "/api/create" && request.method === "POST") {
      if (!ALLOWED_ORIGINS.has(origin)) return json({ error: "origin_not_allowed" }, 403, allowedOrigin);
      let body = {};
      try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400, allowedOrigin); }

      for (let attempt = 0; attempt < 8; attempt++) {
        const code = randomCode();
        const room = env.ROOMS.getByName(code);
        const result = await room.fetch("https://room.internal/create", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: normalizeName(body.name, "Gospodarz") })
        });
        if (result.status === 409) continue;
        const data = await result.json();
        return json({ ...data, code }, result.status, allowedOrigin);
      }
      return json({ error: "room_code_unavailable" }, 503, allowedOrigin);
    }

    if (url.pathname === "/api/join" && request.method === "POST") {
      if (!ALLOWED_ORIGINS.has(origin)) return json({ error: "origin_not_allowed" }, 403, allowedOrigin);
      let body = {};
      try { body = await request.json(); } catch { return json({ error: "invalid_json" }, 400, allowedOrigin); }
      const code = String(body.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
      if (code.length !== 6) return json({ error: "invalid_code" }, 400, allowedOrigin);
      const room = env.ROOMS.getByName(code);
      const result = await room.fetch("https://room.internal/join", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: normalizeName(body.name, "Gość") })
      });
      return json(await result.json(), result.status, allowedOrigin);
    }

    if (url.pathname.startsWith("/ws/")) {
      if (!ALLOWED_ORIGINS.has(origin)) return new Response("Origin not allowed", { status: 403 });
      const code = url.pathname.slice(4).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
      if (code.length !== 6) return new Response("Invalid room code", { status: 400 });
      const room = env.ROOMS.getByName(code);
      return room.fetch(request);
    }

    return json({ error: "not_found" }, 404, allowedOrigin);
  }
};

export class RaceRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/create" && request.method === "POST") {
      const existing = await this.ctx.storage.get("room");
      if (existing) return Response.json({ error: "code_taken" }, { status: 409 });
      const body = await request.json();
      const room = {
        createdAt: Date.now(),
        players: {
          host: { token: randomToken(), name: normalizeName(body.name, "Gospodarz") },
          guest: null
        }
      };
      await this.ctx.storage.put("room", room);
      await this.ctx.storage.setAlarm(Date.now() + 2 * 60 * 60 * 1000);
      return Response.json({ ok: true, role: "host", token: room.players.host.token, name: room.players.host.name });
    }

    if (url.pathname === "/join" && request.method === "POST") {
      const room = await this.ctx.storage.get("room");
      if (!room) return Response.json({ error: "room_not_found" }, { status: 404 });
      if (room.players.guest) return Response.json({ error: "room_full" }, { status: 409 });
      const body = await request.json();
      room.players.guest = { token: randomToken(), name: normalizeName(body.name, "Gość") };
      await this.ctx.storage.put("room", room);
      await this.ctx.storage.setAlarm(Date.now() + 2 * 60 * 60 * 1000);
      this.broadcast({ type: "player-joined", player: { role: "guest", name: room.players.guest.name } });
      return Response.json({ ok: true, role: "guest", token: room.players.guest.token, name: room.players.guest.name });
    }

    if (url.pathname === "/ws" && request.headers.get("Upgrade") === "websocket") {
      const room = await this.ctx.storage.get("room");
      if (!room) return new Response("Room not found", { status: 404 });
      const token = url.searchParams.get("token") || "";
      const role = room.players.host.token === token ? "host"
        : room.players.guest?.token === token ? "guest" : null;
      if (!role) return new Response("Invalid room token", { status: 403 });

      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];

      for (const socket of this.ctx.getWebSockets()) {
        const attachment = socket.deserializeAttachment();
        if (attachment?.token === token) {
          try { socket.close(4001, "Reconnected"); } catch {}
        }
      }

      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ role, token });
      server.send(JSON.stringify({
        type: "connected",
        role,
        players: {
          host: room.players.host.name,
          guest: room.players.guest?.name || null
        }
      }));
      this.broadcast({ type: "player-connected", role });
      await this.ctx.storage.setAlarm(Date.now() + 2 * 60 * 60 * 1000);
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response("Not found", { status: 404 });
  }

  webSocketMessage(socket, message) {
    const attachment = socket.deserializeAttachment();
    if (!attachment?.role) return;
    if (typeof message !== "string" || message.length > 32768) {
      try { socket.close(1009, "Message too large"); } catch {}
      return;
    }
    let packet;
    try { packet = JSON.parse(message); } catch { return; }
    const allowed = new Set(["ready", "start", "move", "game-state", "turn", "finish", "ping"]);
    if (!packet || !allowed.has(packet.type)) return;
    if (packet.type === "game-state" && attachment.role !== "host") return;
    if (packet.type === "start" && attachment.role !== "host") return;
    this.broadcast({ type: "relay", from: attachment.role, packet });
    this.ctx.storage.setAlarm(Date.now() + 2 * 60 * 60 * 1000);
  }

  webSocketClose(socket, code, reason, wasClean) {
    const attachment = socket.deserializeAttachment();
    if (attachment?.role) this.broadcast({ type: "player-disconnected", role: attachment.role });
  }

  webSocketError(socket) {
    const attachment = socket.deserializeAttachment();
    if (attachment?.role) this.broadcast({ type: "player-disconnected", role: attachment.role });
  }

  broadcast(packet) {
    const data = JSON.stringify(packet);
    for (const socket of this.ctx.getWebSockets()) {
      try { socket.send(data); } catch {}
    }
  }

  async alarm() {
    for (const socket of this.ctx.getWebSockets()) {
      try { socket.close(4000, "Room expired"); } catch {}
    }
    await this.ctx.storage.deleteAll();
  }
}
