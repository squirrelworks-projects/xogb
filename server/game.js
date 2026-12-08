// code -> { code, board, turn, players: { X: socketId, O: socketId }, names: { X, O }, winner }
const games = new Map();

// 4 bogstaver uden I, O og L, så de ikke forveksles med 1 og 0
function makeCode() {
  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ";
  let code;
  do {
    code = Array.from(
      { length: 4 },
      () => letters[Math.floor(Math.random() * letters.length)],
    ).join("");
  } while (games.has(code));
  return code;
}

// Det, klienten må se. socket-id'erne bliver på serveren.
function stateOf(game) {
  return {
    code: game.code,
    board: game.board,
    turn: game.turn,
    names: game.names,
    winner: game.winner,
  };
}

// Alle 8 måder at få tre på stribe
const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8], // vandret
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8], // lodret
  [0, 4, 8],
  [2, 4, 6], // diagonalt
];

function findWinner(board) {
  for (const [a, b, c] of LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c])
      return board[a];
  }
  if (board.every((cell) => cell !== null)) return "draw";
  return null;
}

export function registerGameHandlers(io) {
  io.on("connection", (socket) => {
    console.log("forbundet:", socket.id);

    // server events
    socket.on("game:create", ({ name } = {}, ack) => {
      const code = makeCode();
      const game = {
        code,
        board: Array(9).fill(null),
        turn: "X",
        players: { X: socket.id, O: null },
        names: { X: name || "Spiller X", O: null },
        winner: null,
      };

      games.set(code, game);
      socket.join(code);
      socket.data.code = code;
      ack({ code, mark: "X" });
      io.to(code).emit("game:state", stateOf(game));
    });

    socket.on("game:join", ({ code, name } = {}, ack) => {
      const game = games.get(
        String(code ?? "")
          .trim()
          .toUpperCase(),
      );
      if (!game) return ack({ error: "Spillet findes ikke" });
      if (game.players.O) return ack({ error: "Spillet er fuldt" });

      game.players.O = socket.id;
      game.names.O = name || "Spiller O";
      socket.join(game.code);
      socket.data.code = game.code;
      ack({ code: game.code, mark: "O" });
      io.to(game.code).emit("game:state", stateOf(game));
    });

    socket.on("game:move", ({ code, index } = {}, ack) => {
      const game = games.get(code);
      if (!game) return ack({ error: "Spillet findes ikke" });
      if (!game.players.O) return ack({ error: "Venter på modstander" });
      if (game.winner) return ack({ error: "Spillet er slut" });
      if (game.players[game.turn] !== socket.id)
        return ack({ error: "Det er ikke din tur" });
      if (!Number.isInteger(index) || index < 0 || index > 8)
        return ack({ error: "Ugyldigt felt" });
      if (game.board[index] !== null)
        return ack({ error: "Feltet er optaget" });

      game.board[index] = game.turn;
      game.winner = findWinner(game.board);
      if (!game.winner) game.turn = game.turn === "X" ? "O" : "X";

      ack({ ok: true });
      io.to(code).emit("game:state", stateOf(game));

      socket.on("game:restart", ({ code } = {}) => {
        const game = games.get(code);
        if (!game || !game.winner) return;
        if (socket.id !== game.players.X && socket.id !== game.players.O)
          return;
        game.board = Array(9).fill(null);
        game.turn = "X";
        game.winner = null;
        io.to(code).emit("game:state", stateOf(game));
      });

      socket.on("disconnect", () => {
        const game = games.get(socket.data.code);
        if (!game) return;
        const mark = game.players.X === socket.id ? "X" : "O";
        socket.to(game.code).emit("game:left", { name: game.names[mark] });
        games.delete(game.code);
      });
    });
  });
}
