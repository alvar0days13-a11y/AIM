// Mensajero Instantáneo: servidor sin dependencias (solo Node.js 18+)
const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const PORT = process.env.PORT || 3000;
const users = new Map();                 // id -> {name, away, res, timer}
const rooms = new Map([["General", []]]); // sala -> últimos mensajes
const NAME_RE = /^[\p{L}\p{N}_ .-]{1,16}$/u;

const byName = n => [...users.values()].find(u => u.name.toLowerCase() === n.toLowerCase());
const send = (u, ev, d) => { if (u.res) u.res.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`); };
const all = (ev, d) => users.forEach(u => send(u, ev, d));
const userList = () => [...users.values()].filter(u => u.res).map(u => ({ name: u.name, away: u.away }));
const json = (res, code, o) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
const body = req => new Promise(ok => {
  let s = "";
  req.on("data", c => { s += c; if (s.length > 5000) req.destroy(); });
  req.on("end", () => { try { ok(JSON.parse(s)); } catch { ok({}); } });
});

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const p = url.pathname;

  if (req.method === "GET" && p === "/") {
    return fs.readFile(path.join(__dirname, "public", "index.html"), (e, d) => {
      res.writeHead(e ? 500 : 200, { "Content-Type": "text/html; charset=utf-8" }); res.end(d || "error");
    });
  }

  if (req.method === "POST" && p === "/login") {
    const b = await body(req), name = String(b.name || "").trim();
    if (!NAME_RE.test(name)) return json(res, 400, { error: "Nombre no válido (máx. 16 caracteres)." });
    if (byName(name)) return json(res, 409, { error: "Ese nombre ya está en uso." });
    const id = crypto.randomBytes(12).toString("hex");
    const u = { name, away: false, res: null, timer: null };
    u.timer = setTimeout(() => users.delete(id), 15000);
    users.set(id, u);
    return json(res, 200, { id });
  }

  if (req.method === "GET" && p === "/events") {
    const id = url.searchParams.get("id"), u = users.get(id);
    if (!u) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    clearTimeout(u.timer);
    if (u.res) try { u.res.end(); } catch {}
    u.res = res;
    send(u, "hello", { name: u.name, rooms: [...rooms.keys()], users: userList() });
    all("users", userList());
    const hb = setInterval(() => res.write(": hb\n\n"), 25000);
    req.on("close", () => {
      clearInterval(hb);
      if (u.res === res) {
        u.res = null; all("users", userList());
        u.timer = setTimeout(() => users.delete(id), 15000);
      }
    });
    return;
  }

  if (req.method === "GET" && p === "/history") {
    return json(res, 200, rooms.get(url.searchParams.get("room")) || []);
  }

  if (req.method === "POST") {
    const b = await body(req), u = users.get(b.id);
    if (!u) return json(res, 401, { error: "Sesión caducada." });

    if (p === "/send") {
      const text = String(b.text || "").trim().slice(0, 500), to = b.to || {};
      if (!text) return json(res, 400, {});
      const ts = Date.now();
      if (to.type === "room") {
        const h = rooms.get(to.name);
        if (!h) return json(res, 404, { error: "La sala no existe." });
        const m = { kind: "room", room: to.name, from: u.name, text, ts };
        h.push(m); if (h.length > 100) h.shift();
        all("msg", m);
      } else {
        const t = byName(String(to.name || ""));
        if (!t || !t.res) return json(res, 404, { error: "Esa persona no está conectada." });
        const m = { kind: "dm", from: u.name, to: t.name, text, ts };
        send(t, "msg", m); if (t !== u) send(u, "msg", m);
      }
      return json(res, 200, {});
    }

    if (p === "/room") {
      const name = String(b.name || "").trim().slice(0, 24);
      if (!name || rooms.has(name) || rooms.size >= 50) return json(res, 400, { error: "No se pudo crear la sala (nombre repetido o vacío)." });
      rooms.set(name, []); all("rooms", [...rooms.keys()]);
      return json(res, 200, {});
    }

    if (p === "/away") { u.away = !!b.away; all("users", userList()); return json(res, 200, {}); }
  }
  res.writeHead(404); res.end();
}).listen(PORT, () => console.log("Mensajero Instantáneo en http://localhost:" + PORT));
