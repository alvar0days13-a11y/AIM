// Mensajero Instantáneo: servidor sin dependencias (solo Node.js 18+)
const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const PORT = process.env.PORT || 3000;
const HTML = "<!DOCTYPE html>\n<html lang=\"es\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>Mensajero Instantáneo</title>\n<style>\n:root{--desk:#3a6ea5;--gray:#d4d0c8;--blue1:#0a246a;--blue2:#a6caf0}\n@media (prefers-color-scheme:dark){:root{--desk:#1c3350}}\nhtml,body{height:100%;margin:0}\nbody{background:var(--desk);font:13px Tahoma,Verdana,Arial,sans-serif;color:#000;overflow:hidden;position:relative}\n*{box-sizing:border-box}\n.win{position:absolute;background:var(--gray);border:2px outset #fff;box-shadow:2px 2px 8px rgba(0,0,0,.5);width:300px;max-width:calc(100% - 8px);display:flex;flex-direction:column}\n.title{background:linear-gradient(90deg,var(--blue1),var(--blue2));color:#fff;font-weight:bold;padding:3px 6px;display:flex;justify-content:space-between;align-items:center;cursor:move;touch-action:none;user-select:none}\n.title button{width:18px;height:16px;padding:0;line-height:12px;font-weight:bold}\nbutton,input{font:inherit}\nbutton{background:var(--gray);border:2px outset #fff;cursor:pointer;padding:3px 10px}\nbutton:active{border-style:inset}\n.body{padding:8px;display:flex;flex-direction:column;gap:6px;min-height:0}\n.logo{text-align:center;font-size:42px;line-height:1}\n.logo b{display:block;font-size:20px;color:#1a3fa0;font-style:italic}\ninput[type=text]{border:2px inset #fff;padding:3px;background:#fff;color:#000;width:100%}\n.log{background:#fff;color:#000;border:2px inset #fff;height:220px;overflow-y:auto;padding:4px;word-wrap:break-word}\n.me{color:#c00;font-weight:bold}.them{color:#00c;font-weight:bold}.sys{color:#777;font-style:italic}\n.row{display:flex;gap:4px}\n.list{background:#fff;color:#000;border:2px inset #fff;height:280px;overflow-y:auto}\n.grp{font-weight:bold;padding:3px 4px;background:#eee;border-bottom:1px solid #ccc}\n.bud{padding:3px 6px 3px 18px;cursor:pointer}\n.bud:hover{background:var(--blue1);color:#fff}\n.bud.away{color:#888;font-style:italic}\n.small{font-size:11px;color:#444}.err{color:#c00}\n.emo{flex-wrap:wrap}.emo button{padding:1px 3px;font-size:14px}\n#banner{position:fixed;bottom:0;left:0;right:0;background:#c00;color:#fff;text-align:center;padding:4px;display:none;z-index:99999}\n</style>\n</head>\n<body>\n<div id=\"banner\">Reconectando…</div>\n<script>\n(function(){\nvar me=\"\",id=\"\",es=null,users=[],rooms=[],logs={},wins={},z=10,prev=null,buddy=null,away=false,audio=null;\nvar $=function(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};\nvar EMO=[[\":'(\",\"😭\"],[\":)\",\"😊\"],[\":D\",\"😃\"],[\":(\",\"😢\"],[\";)\",\"😉\"],[\":P\",\"😛\"],[\":O\",\"😮\"],[\"<3\",\"❤️\"],[\"xD\",\"😆\"],[\"B)\",\"😎\"]];\nfunction emo(t){EMO.forEach(function(p){t=t.split(p[0]).join(p[1])});return t}\nfunction ctx(){audio=audio||new (window.AudioContext||window.webkitAudioContext)();return audio}\nfunction beep(){try{var a=ctx(),o=a.createOscillator(),g=a.createGain();o.frequency.value=880;g.gain.value=.05;o.connect(g);g.connect(a.destination);o.start();o.stop(a.currentTime+.12)}catch(e){}}\nfunction door(open){try{var a=ctx(),t=a.currentTime,o=a.createOscillator(),g=a.createGain();o.type=open?\"sawtooth\":\"square\";o.frequency.setValueAtTime(open?180:140,t);o.frequency.exponentialRampToValueAtTime(open?420:50,t+(open?.35:.18));g.gain.setValueAtTime(.06,t);g.gain.exponentialRampToValueAtTime(.001,t+(open?.4:.22));o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+.45)}catch(e){}}\nfunction post(url,data){data.id=id;return fetch(url,{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify(data)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||\"Error\");return j})})}\nfunction mkWin(key,title,x,y){\n  var w=$(\"div\",\"win\");w.style.left=x+\"px\";w.style.top=y+\"px\";w.style.zIndex=++z;\n  var t=$(\"div\",\"title\");t.appendChild($(\"span\",null,title));var cb=$(\"button\",null,\"×\");t.appendChild(cb);w.appendChild(t);\n  var b=$(\"div\",\"body\");w.appendChild(b);document.body.appendChild(w);\n  var sx,sy,ox,oy,d=false;\n  t.addEventListener(\"pointerdown\",function(e){if(e.target===cb)return;d=true;sx=e.clientX;sy=e.clientY;ox=w.offsetLeft;oy=w.offsetTop;w.style.zIndex=++z;t.setPointerCapture(e.pointerId)});\n  t.addEventListener(\"pointermove\",function(e){if(!d)return;w.style.left=Math.max(0,ox+e.clientX-sx)+\"px\";w.style.top=Math.max(0,oy+e.clientY-sy)+\"px\"});\n  t.addEventListener(\"pointerup\",function(){d=false});\n  w.addEventListener(\"pointerdown\",function(){w.style.zIndex=++z});\n  cb.onclick=function(){w.remove();if(key)delete wins[key]};\n  return {w:w,b:b,close:cb.onclick};\n}\nfunction signOn(){\n  var saved=\"\";try{saved=localStorage.getItem(\"aim-name\")||\"\"}catch(e){}\n  var m=mkWin(null,\"Iniciar sesión\",Math.max(8,innerWidth/2-150),50);\n  var l=$(\"div\",\"logo\",\"🏃\");l.appendChild($(\"b\",null,\"Mensajero Instantáneo\"));m.b.appendChild(l);\n  m.b.appendChild($(\"label\",null,\"Nombre de usuario\"));\n  var i=$(\"input\");i.type=\"text\";i.maxLength=16;i.value=saved;m.b.appendChild(i);\n  var err=$(\"div\",\"small err\",\"\");m.b.appendChild(err);\n  var go=$(\"button\",null,\"Entrar\");m.b.appendChild(go);\n  function enter(){\n    var n=i.value.trim();if(!n){err.textContent=\"Escribe un nombre.\";return}\n    go.disabled=true;\n    fetch(\"/login\",{method:\"POST\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({name:n})})\n      .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||\"Error\");return j})})\n      .then(function(j){id=j.id;me=n;try{localStorage.setItem(\"aim-name\",n)}catch(e){}m.close();connect()})\n      .catch(function(e){err.textContent=e.message;go.disabled=false});\n  }\n  go.onclick=enter;i.onkeydown=function(e){if(e.key===\"Enter\")enter()};i.focus();\n}\nfunction names(){return users.map(function(u){return u.name})}\nfunction checkDoors(){var cur=names();if(prev){var a=cur.some(function(n){return prev.indexOf(n)<0}),b=prev.some(function(n){return cur.indexOf(n)<0});if(a)door(true);else if(b)door(false)}prev=cur}\nfunction connect(){\n  es=new EventSource(\"/events?id=\"+id);\n  es.addEventListener(\"hello\",function(e){var d=JSON.parse(e.data);rooms=d.rooms;users=d.users;prev=names();document.getElementById(\"banner\").style.display=\"none\";if(!buddy){buildBuddy();openChat(\"room\",\"General\")}else renderBuddy()});\n  es.addEventListener(\"users\",function(e){users=JSON.parse(e.data);checkDoors();renderBuddy()});\n  es.addEventListener(\"rooms\",function(e){rooms=JSON.parse(e.data);renderBuddy()});\n  es.addEventListener(\"msg\",function(e){\n    var m=JSON.parse(e.data),key=m.kind===\"room\"?\"room:\"+m.room:\"dm:\"+(m.from===me?m.to:m.from);\n    var L=logs[key]=logs[key]||[];L.push(m);if(L.length>200)L.shift();\n    if(m.kind===\"dm\"&&m.from!==me){beep();if(!wins[key])openChat(\"dm\",m.from)}\n    renderLog(key);\n  });\n  es.onerror=function(){document.getElementById(\"banner\").style.display=\"block\";if(es.readyState===2){alert(\"La sesión terminó. Vuelve a entrar.\");location.reload()}};\n}\nfunction buildBuddy(){\n  buddy=mkWin(\"buddy\",\"Lista de \"+me,Math.max(8,innerWidth-316),20);\n  buddy.b.appendChild($(\"div\",\"small\",\"Toca una sala o una persona para abrir el chat.\"));\n  buddy.list=$(\"div\",\"list\");buddy.b.appendChild(buddy.list);\n  var r=$(\"div\",\"row\"),ni=$(\"input\");ni.type=\"text\";ni.maxLength=24;ni.placeholder=\"Nueva sala…\";\n  var nb=$(\"button\",null,\"Crear\");r.appendChild(ni);r.appendChild(nb);buddy.b.appendChild(r);\n  nb.onclick=function(){var n=ni.value.trim();if(!n)return;post(\"/room\",{name:n}).then(function(){ni.value=\"\";openChat(\"room\",n)}).catch(function(e){alert(e.message)})};\n  ni.onkeydown=function(e){if(e.key===\"Enter\")nb.onclick()};\n  var r2=$(\"div\",\"row\"),ab=$(\"button\",null,\"Ausente\"),so=$(\"button\",null,\"Salir\");\n  ab.onclick=function(){away=!away;ab.textContent=away?\"Volver\":\"Ausente\";post(\"/away\",{away:away})};\n  so.onclick=function(){es.close();location.reload()};\n  r2.appendChild(ab);r2.appendChild(so);buddy.b.appendChild(r2);\n  renderBuddy();\n}\nfunction renderBuddy(){\n  var L=buddy.list;L.textContent=\"\";\n  L.appendChild($(\"div\",\"grp\",\"Salas (\"+rooms.length+\")\"));\n  rooms.forEach(function(n){var e=$(\"div\",\"bud\",\"💬 \"+n);e.onclick=function(){openChat(\"room\",n)};L.appendChild(e)});\n  var others=users.filter(function(u){return u.name!==me});\n  L.appendChild($(\"div\",\"grp\",\"Conectados (\"+others.length+\")\"));\n  others.forEach(function(u){var e=$(\"div\",\"bud\"+(u.away?\" away\":\"\"),\"🟢 \"+u.name+(u.away?\" (ausente)\":\"\"));e.onclick=function(){openChat(\"dm\",u.name)};L.appendChild(e)});\n  if(!others.length)L.appendChild($(\"div\",\"bud small\",\"Nadie más conectado. Comparte el enlace.\"));\n}\nfunction openChat(type,name){\n  var key=(type===\"room\"?\"room:\":\"dm:\")+name;\n  if(wins[key]){wins[key].w.style.zIndex=++z;return}\n  var n=Object.keys(wins).length;\n  var m=mkWin(key,type===\"room\"?\"Sala: \"+name:\"Privado con \"+name,12+n*22,20+n*26);\n  m.log=$(\"div\",\"log\");m.b.appendChild(m.log);\n  var row=$(\"div\",\"row\"),inp=$(\"input\");inp.type=\"text\";inp.maxLength=500;inp.placeholder=\"Escribe un mensaje…\";\n  var sb=$(\"button\",null,\"Enviar\");row.appendChild(inp);row.appendChild(sb);m.b.appendChild(row);\n  var bar=$(\"div\",\"row emo\");[\"😊\",\"😃\",\"😢\",\"😉\",\"😛\",\"😮\",\"😎\",\"😍\",\"😂\",\"👍\",\"❤️\",\"🎉\"].forEach(function(s){var b=$(\"button\",null,s);b.onclick=function(){inp.value+=s;inp.focus()};bar.appendChild(b)});m.b.insertBefore(bar,row);\n  function go(){var t=inp.value.trim();if(!t)return;inp.value=\"\";post(\"/send\",{to:{type:type,name:name},text:t}).catch(function(e){var d=$(\"div\",\"sys\",e.message);m.log.appendChild(d)})}\n  sb.onclick=go;inp.onkeydown=function(e){if(e.key===\"Enter\")go()};\n  wins[key]=m;\n  if(type===\"room\"){\n    fetch(\"/history?room=\"+encodeURIComponent(name)).then(function(r){return r.json()}).then(function(h){\n      var cur=logs[key]||[];logs[key]=h.concat(cur.filter(function(c){return !h.some(function(x){return x.ts===c.ts&&x.from===c.from&&x.text===c.text})}));renderLog(key)});\n  }\n  renderLog(key);inp.focus();\n}\nfunction renderLog(key){\n  var m=wins[key];if(!m)return;var log=m.log;\n  var end=log.scrollTop+log.clientHeight>=log.scrollHeight-20;\n  log.textContent=\"\";\n  (logs[key]||[]).forEach(function(d){\n    var e=$(\"div\"),s=$(\"span\",d.from===me?\"me\":\"them\",d.from+\": \");\n    e.appendChild(s);e.appendChild(document.createTextNode(emo(d.text)));log.appendChild(e);\n  });\n  if(!log.childNodes.length)log.appendChild($(\"div\",\"sys\",key.indexOf(\"room:\")===0?\"Aún no hay mensajes. Di hola.\":\"Conversación privada. Solo ustedes dos la ven.\"));\n  if(end)log.scrollTop=log.scrollHeight;\n}\nsignOn();\n})();\n</script>\n</body>\n</html>\n";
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
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(HTML);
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
