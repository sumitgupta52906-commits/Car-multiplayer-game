const http = require("http");
const WebSocket = require("ws");

const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("APEX HORIZON 3D Server Running");
});

const wss = new WebSocket.Server({ server });

let nextId = 1;
const clients = new Map();
const queue = [];
const matches = new Map();

function removeFromQueue(ws) {
  const idx = queue.indexOf(ws);
  if (idx !== -1) queue.splice(idx, 1);
}

function leaveMatch(ws) {
  const c = clients.get(ws);
  if (!c || !c.matchId) return;
  const match = matches.get(c.matchId);
  if (match) {
    match.players.delete(ws);
    for (const peerWs of match.players) {
      if (peerWs.readyState === WebSocket.OPEN) {
        peerWs.send(JSON.stringify({ type: "opponentLeft", id: c.id }));
      }
    }
    if (match.players.size === 0) matches.delete(c.matchId);
  }
  c.matchId = null;
}

wss.on("connection", (ws) => {
  const id = `racer_${nextId++}`;
  clients.set(ws, { id, ws, name: id, carId: 0, neon: "none", matchId: null });
  ws.send(JSON.stringify({ type: "welcome", id }));

  ws.on("message", (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    const c = clients.get(ws);
    if (!c) return;

    if (msg.type === "joinQueue") {
      leaveMatch(ws);
      removeFromQueue(ws);
      c.name = String(msg.name || id).slice(0, 20);
      c.carId = Number(msg.carId) || 0;
      c.neon = msg.neon || "none";

      while (queue.length > 0) {
        const oppWs = queue.shift();
        if (oppWs === ws || oppWs.readyState !== WebSocket.OPEN) continue;
        const opp = clients.get(oppWs);
        if (!opp) continue;

        const matchId = `m_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        c.matchId = matchId;
        opp.matchId = matchId;
        matches.set(matchId, { players: new Set([ws, oppWs]) });

        ws.send(JSON.stringify({ type: "matchFound", matchId, opponentName: opp.name }));
        oppWs.send(JSON.stringify({ type: "matchFound", matchId, opponentName: c.name }));
        return;
      }

      queue.push(ws);
      ws.send(JSON.stringify({ type: "waiting" }));
    } else if (msg.type === "state" && c.matchId) {
      const match = matches.get(c.matchId);
      if (!match) return;
      const payload = JSON.stringify({
        type: "state",
        id: c.id,
        carId: typeof msg.carId === "number" ? msg.carId : c.carId,
        neon: typeof msg.neon === "string" ? msg.neon : c.neon,
        x: msg.x,
        z: msg.z,
        rotY: msg.rotY
      });
      for (const peerWs of match.players) {
        if (peerWs !== ws && peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(payload);
        }
      }
    } else if (msg.type === "chat" && c.matchId) {
      const match = matches.get(c.matchId);
      if (!match) return;
      const text = String(msg.message || "").trim().slice(0, 50);
      if (!text) return;
      const payload = JSON.stringify({ type: "chat", from: c.name, message: text });
      for (const peerWs of match.players) {
        if (peerWs !== ws && peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(payload);
        }
      }
    }
  });

  ws.on("close", () => {
    removeFromQueue(ws);
    leaveMatch(ws);
    clients.delete(ws);
  });
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
