const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const Chess = require("chess.js").Chess;
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));

const rooms = new Map();

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code;
  do {
    code = Array.from({ length: 6 }, () =>
      chars[Math.floor(Math.random() * chars.length)]
    ).join("");
  } while (rooms.has(code));
  return code;
}

function state(room) {
  return {
    fen: room.game.fen(),
    history: room.game.history(),
    turn: room.game.turn(),
    check: room.game.in_check(),
    checkmate: room.game.in_checkmate(),
    stalemate: room.game.in_stalemate(),
    draw: room.game.in_draw(),
    names: room.names,
    started: room.players.length === 2
  };
}

io.on("connection", socket => {
  socket.on("create-room", (name, callback) => {
    const code = makeCode();
    const room = {
      game: new Chess(),
      players: [socket.id],
      names: [(String(name || "Białe")).slice(0, 18)]
    };
    rooms.set(code, room);
    socket.join(code);
    socket.data.room = code;
    socket.data.color = "w";
    callback({ ok: true, code, color: "w", state: state(room) });
  });

  socket.on("join-room", ({ code, name }, callback) => {
    code = String(code || "").trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) return callback({ ok: false, error: "Nie znaleziono takiego pokoju." });
    if (room.players.length >= 2) return callback({ ok: false, error: "Pokój jest już pełny." });

    room.players.push(socket.id);
    room.names.push(String(name || "Czarne").slice(0, 18));
    socket.join(code);
    socket.data.room = code;
    socket.data.color = "b";

    callback({ ok: true, code, color: "b", state: state(room) });
    io.to(code).emit("game-state", state(room));
  });

  socket.on("make-move", ({ from, to, promotion }, callback) => {
    const code = socket.data.room;
    const room = rooms.get(code);
    if (!room) return callback({ ok: false, error: "Pokój już nie istnieje." });
    if (room.players.length !== 2) return callback({ ok: false, error: "Poczekaj, aż kolega dołączy." });

    const expectedPlayer = room.players[room.game.turn() === "w" ? 0 : 1];
    if (socket.id !== expectedPlayer) return callback({ ok: false, error: "Teraz ruch przeciwnika." });

    try {
      const move = room.game.move({
        from,
        to,
        promotion: promotion || "q"
      });
      if (!move) return callback({ ok: false, error: "Nielegalny ruch." });

      io.to(code).emit("game-state", state(room));
      callback({ ok: true });
    } catch (error) {
      callback({ ok: false, error: "Nie udało się wykonać ruchu." });
    }
  });

  socket.on("new-game", callback => {
    const room = rooms.get(socket.data.room);
    if (!room) return callback({ ok: false, error: "Pokój już nie istnieje." });
    if (room.players.length !== 2) return callback({ ok: false, error: "Brakuje drugiego gracza." });
    room.game.reset();
    io.to(room.code).emit("game-state", state(room));
    callback({ ok: true });
  });

  socket.on("disconnect", () => {
    const code = socket.data.room;
    const room = rooms.get(code);
    if (!room) return;
    io.to(code).emit("opponent-left");
    rooms.delete(code);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("Royal Chess działa na porcie " + PORT);
});
