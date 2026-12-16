const assert = require("node:assert/strict");
const test = require("node:test");
const Chess = require("../tools/games/chess-engine");

function uci(move){
  return Chess.squareName(move.from) + Chess.squareName(move.to) + (move.promotion || "");
}

test("starts with 20 legal moves and leaves the original position unchanged", () => {
  const game = Chess.createGame();
  const moves = Chess.getLegalMoves(game);

  assert.equal(moves.length,20);
  assert.ok(moves.some(move => uci(move) === "e2e4"));
  assert.equal(game.turn,"w");
  assert.equal(game.board[Chess.parseSquare("e2")],"P");
});

test("rejects moves that leave the moving king in check", () => {
  const game = Chess.createGame("4r1k1/8/8/8/8/8/4R3/4K3 w - - 0 1");
  const moves = Chess.getLegalMoves(game,Chess.parseSquare("e2"));

  assert.ok(moves.every(move => move.to % 8 === 4));
  assert.ok(!moves.some(move => uci(move) === "e2d2"));
});

test("supports castling, en passant, and all four promotion choices", () => {
  const castles = Chess.getLegalMoves(Chess.createGame("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"));
  const enPassant = Chess.getLegalMoves(Chess.createGame("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1"));
  const promotions = Chess.getLegalMoves(Chess.createGame("4k3/P7/8/8/8/8/8/4K3 w - - 0 1"));

  assert.ok(castles.some(move => move.castle === "king"));
  assert.ok(castles.some(move => move.castle === "queen"));
  assert.ok(enPassant.some(move => move.enPassant && uci(move) === "e5d6"));
  assert.deepEqual(promotions.filter(move => move.from === Chess.parseSquare("a7")).map(move => move.promotion).sort(),["b","n","q","r"]);
});

test("recognizes checkmate, stalemate, and the 50-move draw", () => {
  assert.equal(Chess.getStatus(Chess.createGame("7k/6Q1/6K1/8/8/8/8/8 b - - 0 1")).type,"checkmate");
  assert.equal(Chess.getStatus(Chess.createGame("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")).type,"stalemate");
  const draw = Chess.getStatus(Chess.createGame("4k3/8/8/8/8/8/8/4K3 w - - 100 51"));
  assert.equal(draw.type,"draw");
  assert.equal(draw.drawReason,"The 50-move rule");
});

test("bot returns a legal move and threefold repetition is detected", () => {
  const initial = Chess.createGame();
  const botMove = Chess.chooseBestMove(initial,2);
  assert.ok(Chess.getLegalMoves(initial).some(move => uci(move) === uci(botMove)));

  let game = initial;
  for(const moveText of ["g1f3","g8f6","f3g1","f6g8","g1f3","g8f6","f3g1","f6g8"]){
    const move = Chess.getLegalMoves(game).find(candidate => uci(candidate) === moveText);
    assert.ok(move,`expected legal move ${moveText}`);
    game = Chess.applyMove(game,move);
  }
  assert.equal(Chess.getStatus(game).drawReason,"Threefold repetition");
});
