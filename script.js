const SERVER_URL = "https://WSTAW-TUTAJ-ADRES-RENDER.onrender.com";\nconst socket = io(SERVER_URL);
const $ = id => document.getElementById(id);
let myColor = null;
let roomCode = null;
let game = new Chess();
let selected = null;
let legalMoves = [];
let lastMove = null;
let names = ["Białe", "Czarne"];
let gameStarted = false;

function showLobbyMessage(message) { $("lobbyMessage").textContent = message; }
function showGameMessage(message) { $("gameMessage").textContent = message || ""; }

function enterGame(result) {
  roomCode = result.code;
  myColor = result.color;
  $("lobby").classList.add("hidden");
  $("game").classList.remove("hidden");
  $("codeLabel").textContent = roomCode;
  $("myColor").textContent = myColor === "w" ? "Białe" : "Czarne";
  applyState(result.state);
}

$("createBtn").onclick = () => {
  const name = $("playerName").value.trim() || "Białe";
  socket.emit("create-room", name, result => {
    if (!result.ok) return showLobbyMessage(result.error);
    enterGame(result);
    showGameMessage("Pokój utworzony. Wyślij koledze kod: " + result.code);
  });
};

$("joinBtn").onclick = () => {
  const name = $("playerName").value.trim() || "Czarne";
  const code = $("roomCode").value.trim().toUpperCase();
  if (!code) return showLobbyMessage("Wpisz kod pokoju.");
  socket.emit("join-room", { code, name }, result => {
    if (!result.ok) return showLobbyMessage(result.error);
    enterGame(result);
    showGameMessage("Dołączono do partii!");
  });
};

$("copyBtn").onclick = async () => {
  try {
    await navigator.clipboard.writeText(roomCode);
    showGameMessage("Kod pokoju skopiowany: " + roomCode);
  } catch {
    showGameMessage("Twój kod pokoju: " + roomCode);
  }
};

$("newGameBtn").onclick = () => {
  socket.emit("new-game", result => {
    if (!result.ok) showGameMessage(result.error || "Nie można rozpocząć nowej partii.");
    else showGameMessage("Nowa partia rozpoczęta!");
  });
};

socket.on("game-state", applyState);
socket.on("opponent-left", () => {
  gameStarted = false;
  showGameMessage("Przeciwnik opuścił pokój. Ta partia została zakończona.");
  render();
});

function applyState(state) {
  game.load(state.fen);
  names = state.names || names;
  gameStarted = state.started;
  selected = null;
  legalMoves = [];
  $("whiteName").textContent = names[0] || "Białe";
  $("blackName").textContent = names[1] || "Czarne";
  updateStatus(state);
  render(state);
}

function updateStatus(state) {
  let text;
  if (!state.started) text = "Oczekiwanie na kolegę…";
  else if (state.checkmate) text = "SZACH MAT! " + (state.turn === "w" ? "Czarne" : "Białe") + " wygrywają!";
  else if (state.stalemate) text = "REMIS — PAT!";
  else if (state.draw) text = "REMIS!";
  else if (state.check) text = (state.turn === "w" ? "Białe" : "Czarne") + " — SZACH!";
  else text = "Ruch: " + (state.turn === "w" ? "białych" : "czarnych");
  $("status").textContent = text;
  $("turnText").textContent = !state.started ? "Czekamy na drugiego gracza" :
    (state.turn === myColor ? "Teraz Twój ruch" : "Ruch przeciwnika");
}

function render(state) {
  const board = $("board");
  board.innerHTML = "";
  const rows = game.board();
  const files = "abcdefgh";
  for (let vr = 0; vr < 8; vr++) {
    for (let vc = 0; vc < 8; vc++) {
      const r = myColor === "b" ? 7-vr : vr;
      const c = myColor === "b" ? 7-vc : vc;
      const name = files[c] + (8-r);
      const piece = rows[r][c];
      const sq = document.createElement("div");
      sq.className = "square " + ((r+c)%2 === 0 ? "light" : "dark");
      if (selected === name) sq.classList.add("selected");
      if (lastMove && (lastMove.from === name || lastMove.to === name)) sq.classList.add("last-move");
      const target = legalMoves.find(m => m.to === name);
      if (target) sq.classList.add(piece ? "capture" : "possible");
      if (piece) {
        const key = piece.color + piece.type;
        const chars = {wk:"♔",wq:"♕",wr:"♖",wb:"♗",wn:"♘",wp:"♙",bk:"♚",bq:"♛",br:"♜",bb:"♝",bn:"♞",bp:"♟︎"};
        sq.textContent = chars[key];
        sq.classList.add(piece.color === "w" ? "white-piece" : "black-piece");
      }
      sq.onclick = () => clickSquare(name);
      board.appendChild(sq);
    }
  }
  const history = game.history();
  $("history").textContent = history.length ? history.map((m,i) =>
    (i%2===0 ? (Math.floor(i/2)+1)+". " : "") + m
  ).join("  ") : "Brak ruchów";
}

function clickSquare(square) {
  if (!gameStarted || game.game_over() || game.turn() !== myColor) return;
  const piece = game.get(square);
  if (selected === null) {
    if (!piece || piece.color !== myColor) return;
    selected = square;
    legalMoves = game.moves({ square, verbose: true });
    return render();
  }
  if (selected === square) {
    selected = null; legalMoves = []; return render();
  }
  const move = legalMoves.find(m => m.to === square);
  if (move) {
    let promotion = "q";
    if (move.flags.includes("p")) {
      const answer = prompt("Promocja: q=hetman, r=wieża, b=goniec, n=skoczek", "q");
      if (answer === null) { selected = null; legalMoves = []; return render(); }
      promotion = answer.toLowerCase();
      if (!["q","r","b","n"].includes(promotion)) promotion = "q";
    }
    const from = selected;
    selected = null; legalMoves = [];
    socket.emit("make-move", { from, to: square, promotion }, result => {
      if (!result.ok) showGameMessage(result.error);
    });
    return render();
  }
  if (piece && piece.color === myColor) {
    selected = square;
    legalMoves = game.moves({ square, verbose: true });
  } else {
    selected = null; legalMoves = [];
  }
  render();
}
