(function(root, factory){
  const engine = factory();
  if(typeof module !== "undefined" && module.exports) module.exports = engine;
  if(root) root.ToolNestChess = engine;
})(typeof globalThis !== "undefined" ? globalThis : this, function(){
  "use strict";

  const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const PIECE_VALUES = { p:100, n:320, b:330, r:500, q:900, k:20000 };
  const FILES = "abcdefgh";
  const PAWN_FILE_DELTAS = [-1,1];
  const KNIGHT_OFFSETS = [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
  const RAY_DIRECTIONS = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];

  function parseSquare(value){
    if(typeof value !== "string" || !/^[a-h][1-8]$/.test(value)) return -1;
    return (Number(value[1]) - 1) * 8 + FILES.indexOf(value[0]);
  }

  function squareName(square){
    if(!Number.isInteger(square) || square < 0 || square > 63) return "";
    return `${FILES[square % 8]}${Math.floor(square / 8) + 1}`;
  }

  function positionKey(state){
    return `${state.board.join("")} ${state.turn} ${state.castling || "-"} ${state.enPassant == null ? "-" : squareName(state.enPassant)}`;
  }

  function createGame(fen){
    const parts = (fen || START_FEN).trim().split(/\s+/);
    if(parts.length !== 6) throw new Error("Invalid chess position.");
    const rows = parts[0].split("/");
    if(rows.length !== 8) throw new Error("Invalid chess board.");
    const board = Array(64).fill(null);
    rows.forEach((row, rowIndex) => {
      let file = 0;
      const rank = 7 - rowIndex;
      for(const token of row){
        if(/[1-8]/.test(token)){
          file += Number(token);
        }else if(/[pnbrqkPNBRQK]/.test(token)){
          if(file > 7) throw new Error("Invalid chess board.");
          board[rank * 8 + file] = token;
          file += 1;
        }else{
          throw new Error("Invalid chess piece.");
        }
      }
      if(file !== 8) throw new Error("Invalid chess board.");
    });
    if(board.filter(piece => piece === "K").length !== 1 || board.filter(piece => piece === "k").length !== 1){
      throw new Error("A chess position must contain one king per side.");
    }
    if(parts[1] !== "w" && parts[1] !== "b") throw new Error("Invalid side to move.");
    const enPassant = parts[3] === "-" ? null : parseSquare(parts[3]);
    if(parts[3] !== "-" && enPassant < 0) throw new Error("Invalid en passant square.");
    const state = {
      board,
      turn:parts[1],
      castling:parts[2] === "-" ? "" : parts[2],
      enPassant,
      halfmove:Number(parts[4]),
      fullmove:Number(parts[5]),
      positionKeys:[],
    };
    if(!Number.isInteger(state.halfmove) || state.halfmove < 0 ||
      !Number.isInteger(state.fullmove) || state.fullmove < 1 ||
      /[^KQkq]/.test(state.castling) || new Set(state.castling).size !== state.castling.length){
      throw new Error("Invalid chess position metadata.");
    }
    state.positionKeys = [positionKey(state)];
    return state;
  }

  function cloneState(state){
    return {
      board:state.board.slice(),
      turn:state.turn,
      castling:state.castling,
      enPassant:state.enPassant,
      halfmove:state.halfmove,
      fullmove:state.fullmove,
      positionKeys:(state.positionKeys || []).slice(),
    };
  }

  function colorOf(piece){
    if(!piece) return "";
    return piece === piece.toUpperCase() ? "w" : "b";
  }

  function isSquareAttacked(state, target, byColor){
    const targetFile = target % 8, targetRank = Math.floor(target / 8);
    const pawnRank = targetRank + (byColor === "w" ? -1 : 1);
    if(pawnRank >= 0 && pawnRank < 8){
      const pawn = byColor === "w" ? "P" : "p";
      for(const fileDelta of PAWN_FILE_DELTAS){
        const file = targetFile + fileDelta;
        if(file >= 0 && file < 8 && state.board[pawnRank * 8 + file] === pawn) return true;
      }
    }

    const knight = byColor === "w" ? "N" : "n";
    for(const [df,dr] of KNIGHT_OFFSETS){
      const file = targetFile + df, rank = targetRank + dr;
      if(file >= 0 && file < 8 && rank >= 0 && rank < 8 && state.board[rank*8+file] === knight) return true;
    }

    const king = byColor === "w" ? "K" : "k";
    for(let df = -1; df <= 1; df += 1){
      for(let dr = -1; dr <= 1; dr += 1){
        if(!df && !dr) continue;
        const file = targetFile + df, rank = targetRank + dr;
        if(file >= 0 && file < 8 && rank >= 0 && rank < 8 && state.board[rank*8+file] === king) return true;
      }
    }

    for(const [df,dr] of RAY_DIRECTIONS){
      let file = targetFile + df, rank = targetRank + dr;
      while(file >= 0 && file < 8 && rank >= 0 && rank < 8){
        const piece = state.board[rank*8+file];
        if(piece){
          const type = piece.toLowerCase();
          if(colorOf(piece) === byColor &&
            (type === "q" || (df && dr && type === "b") || ((!df || !dr) && type === "r"))){
            return true;
          }
          break;
        }
        file += df;
        rank += dr;
      }
    }
    return false;
  }

  function isInCheck(state, color){
    const king = color === "w" ? "K" : "k";
    const square = state.board.indexOf(king);
    return square < 0 || isSquareAttacked(state, square, color === "w" ? "b" : "w");
  }

  function addPawnMove(moves, from, to, color, extra){
    const rank = Math.floor(to / 8);
    if(rank === (color === "w" ? 7 : 0)){
      ["q","r","b","n"].forEach(promotion => moves.push(Object.assign({from,to,promotion},extra)));
    }else{
      moves.push(Object.assign({from,to},extra));
    }
  }

  function pseudoMoves(state, from){
    const moves = [];
    const color = state.turn;
    const board = state.board;
    const start = from == null ? 0 : from;
    const end = from == null ? 63 : from;
    for(let square = start; square <= end; square += 1){
      const piece = board[square];
      if(!piece || colorOf(piece) !== color) continue;
      const file = square % 8, rank = Math.floor(square / 8);
      const type = piece.toLowerCase();
      if(type === "p"){
        const direction = color === "w" ? 1 : -1;
        const nextRank = rank + direction;
        if(nextRank >= 0 && nextRank <= 7){
          const forward = nextRank * 8 + file;
          if(!board[forward]){
            addPawnMove(moves, square, forward, color);
            const doubleRank = rank + direction * 2;
            const double = doubleRank * 8 + file;
            if(rank === (color === "w" ? 1 : 6) && !board[double]){
              moves.push({from:square,to:double});
            }
          }
          for(const df of [-1,1]){
            const targetFile = file + df;
            if(targetFile < 0 || targetFile > 7) continue;
            const target = nextRank * 8 + targetFile;
            const captured = board[target];
            if(captured && colorOf(captured) !== color && captured.toLowerCase() !== "k"){
              addPawnMove(moves, square, target, color);
            }else if(state.enPassant === target){
              moves.push({from:square,to:target,enPassant:true});
            }
          }
        }
      }else if(type === "n" || type === "k"){
        const offsets = type === "n"
          ? [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]]
          : [[1,1],[1,0],[1,-1],[0,1],[0,-1],[-1,1],[-1,0],[-1,-1]];
        offsets.forEach(([df,dr]) => {
          const targetFile = file + df, targetRank = rank + dr;
          if(targetFile < 0 || targetFile > 7 || targetRank < 0 || targetRank > 7) return;
          const to = targetRank * 8 + targetFile, target = board[to];
          if(!target || (colorOf(target) !== color && target.toLowerCase() !== "k")){
            moves.push({from:square,to});
          }
        });
        if(type === "k"){
          const enemy = color === "w" ? "b" : "w";
          const home = color === "w" ? 4 : 60;
          if(square === home && !isSquareAttacked(state, home, enemy)){
            const kingRight = color === "w" ? "K" : "k";
            const queenRight = color === "w" ? "Q" : "q";
            if(state.castling.includes(kingRight) && !board[home+1] && !board[home+2] &&
              board[home+3] === (color === "w" ? "R" : "r") &&
              !isSquareAttacked(state,home+1,enemy)){
              moves.push({from:square,to:home+2,castle:"king"});
            }
            if(state.castling.includes(queenRight) && !board[home-1] && !board[home-2] && !board[home-3] &&
              board[home-4] === (color === "w" ? "R" : "r") &&
              !isSquareAttacked(state,home-1,enemy)){
              moves.push({from:square,to:home-2,castle:"queen"});
            }
          }
        }
      }else{
        const directions = type === "b" ? [[1,1],[1,-1],[-1,1],[-1,-1]]
          : type === "r" ? [[1,0],[-1,0],[0,1],[0,-1]]
          : [[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
        directions.forEach(([df,dr]) => {
          let targetFile = file + df, targetRank = rank + dr;
          while(targetFile >= 0 && targetFile < 8 && targetRank >= 0 && targetRank < 8){
            const to = targetRank * 8 + targetFile, target = board[to];
            if(!target){
              moves.push({from:square,to});
            }else{
              if(colorOf(target) !== color && target.toLowerCase() !== "k") moves.push({from:square,to});
              break;
            }
            targetFile += df;
            targetRank += dr;
          }
        });
      }
    }
    return moves;
  }

  function applyMove(state, move){
    const next = cloneState(state);
    const board = next.board;
    const piece = board[move.from];
    if(!piece || colorOf(piece) !== state.turn) throw new Error("That piece cannot move now.");
    let capturedSquare = move.to;
    if(move.enPassant) capturedSquare = move.to + (state.turn === "w" ? -8 : 8);
    const captured = board[capturedSquare];
    board[move.from] = null;
    if(move.enPassant) board[capturedSquare] = null;
    board[move.to] = move.promotion
      ? (state.turn === "w" ? move.promotion.toUpperCase() : move.promotion.toLowerCase())
      : piece;
    if(move.castle){
      const rankStart = state.turn === "w" ? 0 : 7;
      const rookFrom = rankStart * 8 + (move.castle === "king" ? 7 : 0);
      const rookTo = rankStart * 8 + (move.castle === "king" ? 5 : 3);
      board[rookTo] = board[rookFrom];
      board[rookFrom] = null;
    }

    if(piece.toLowerCase() === "k"){
      next.castling = next.castling.replace(state.turn === "w" ? /[KQ]/g : /[kq]/g,"");
    }
    const rightsBySquare = {0:"Q",7:"K",56:"q",63:"k"};
    [move.from,capturedSquare].forEach(square => {
      const right = rightsBySquare[square];
      if(right) next.castling = next.castling.replace(right,"");
    });
    next.enPassant = piece.toLowerCase() === "p" && Math.abs(move.to - move.from) === 16
      ? (move.from + move.to) / 2
      : null;
    next.halfmove = piece.toLowerCase() === "p" || captured ? 0 : state.halfmove + 1;
    next.fullmove = state.fullmove + (state.turn === "b" ? 1 : 0);
    next.turn = state.turn === "w" ? "b" : "w";
    next.positionKeys.push(positionKey(next));
    return next;
  }

  function getLegalMoves(state, from){
    const movingColor = state.turn;
    return pseudoMoves(state, from).filter(move => !isInCheck(applyMove(state,move),movingColor));
  }

  function isInsufficientMaterial(state){
    const minors = [];
    for(let square = 0; square < 64; square += 1){
      const piece = state.board[square];
      if(!piece || piece.toLowerCase() === "k") continue;
      const type = piece.toLowerCase();
      if(type === "p" || type === "r" || type === "q") return false;
      minors.push({type,square});
    }
    if(minors.length <= 1) return true;
    return minors.every(item => item.type === "b") &&
      minors.every(item => ((item.square % 8) + Math.floor(item.square / 8)) % 2 ===
        ((minors[0].square % 8) + Math.floor(minors[0].square / 8)) % 2);
  }

  function getStatus(state){
    const legalMoves = getLegalMoves(state);
    const check = isInCheck(state,state.turn);
    if(!legalMoves.length){
      return {over:true,type:check ? "checkmate" : "stalemate",check,legalMoves};
    }
    if(state.halfmove >= 100){
      return {over:true,type:"draw",drawReason:"The 50-move rule",check,legalMoves};
    }
    const currentKey = positionKey(state);
    if((state.positionKeys || []).filter(key => key === currentKey).length >= 3){
      return {over:true,type:"draw",drawReason:"Threefold repetition",check,legalMoves};
    }
    if(isInsufficientMaterial(state)){
      return {over:true,type:"draw",drawReason:"Insufficient material",check,legalMoves};
    }
    return {over:false,type:"playing",check,legalMoves};
  }

  function materialScore(state){
    let score = 0;
    state.board.forEach((piece,square) => {
      if(!piece) return;
      const type = piece.toLowerCase(), value = PIECE_VALUES[type];
      const advancement = type === "p" ? (piece === "P" ? Math.floor(square / 8) : 7 - Math.floor(square / 8)) * 4 : 0;
      score += (piece === piece.toUpperCase() ? 1 : -1) * (value + advancement);
    });
    return score;
  }

  function orderedMoves(state,moves){
    return moves.slice().sort((a,b) => {
      const score = move => (state.board[move.to] ? PIECE_VALUES[state.board[move.to].toLowerCase()] : 0) +
        (move.enPassant ? PIECE_VALUES.p : 0) + (move.promotion ? PIECE_VALUES[move.promotion] : 0);
      return score(b) - score(a);
    });
  }

  function search(state,depth,alpha,beta,ply){
    const moves = getLegalMoves(state);
    const check = isInCheck(state,state.turn);
    if(!moves.length) return check ? (state.turn === "w" ? -100000 + ply : 100000 - ply) : 0;
    if(state.halfmove >= 100 || (state.positionKeys || []).filter(key => key === positionKey(state)).length >= 3 ||
      isInsufficientMaterial(state)) return 0;
    if(depth <= 0) return materialScore(state);
    const ordered = orderedMoves(state,moves);
    if(state.turn === "w"){
      let best = -Infinity;
      for(const move of ordered){
        best = Math.max(best,search(applyMove(state,move),depth-1,alpha,beta,ply+1));
        alpha = Math.max(alpha,best);
        if(beta <= alpha) break;
      }
      return best;
    }
    let best = Infinity;
    for(const move of ordered){
      best = Math.min(best,search(applyMove(state,move),depth-1,alpha,beta,ply+1));
      beta = Math.min(beta,best);
      if(beta <= alpha) break;
    }
    return best;
  }

  function chooseBestMove(state,depth){
    const moves = orderedMoves(state,getLegalMoves(state));
    if(!moves.length) return null;
    let best = state.turn === "w" ? -Infinity : Infinity;
    let choices = [];
    for(const move of moves){
      const score = search(applyMove(state,move),Math.max(0,(depth || 2)-1),-Infinity,Infinity,1);
      if((state.turn === "w" && score > best) || (state.turn === "b" && score < best)){
        best = score;
        choices = [move];
      }else if(score === best){
        choices.push(move);
      }
    }
    return choices[Math.floor(Math.random()*choices.length)] || null;
  }

  function toFen(state){
    const rows = [];
    for(let rank = 7; rank >= 0; rank -= 1){
      let row = "", empty = 0;
      for(let file = 0; file < 8; file += 1){
        const piece = state.board[rank*8+file];
        if(!piece) empty += 1;
        else{
          if(empty){row += empty;empty = 0;}
          row += piece;
        }
      }
      if(empty) row += empty;
      rows.push(row);
    }
    return `${rows.join("/")} ${state.turn} ${state.castling || "-"} ${state.enPassant == null ? "-" : squareName(state.enPassant)} ${state.halfmove} ${state.fullmove}`;
  }

  return {
    START_FEN,
    applyMove,
    chooseBestMove,
    cloneState,
    createGame,
    getLegalMoves,
    getStatus,
    isInCheck,
    parseSquare,
    positionKey,
    squareName,
    toFen,
  };
});
