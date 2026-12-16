window.KE = window.KE || {};

(function(){
  const Chess = window.ToolNestChess;
  const FILES = "abcdefgh";
  const PIECES = {
    K:{symbol:"♔",name:"White king"}, Q:{symbol:"♕",name:"White queen"},
    R:{symbol:"♖",name:"White rook"}, B:{symbol:"♗",name:"White bishop"},
    N:{symbol:"♘",name:"White knight"}, P:{symbol:"♙",name:"White pawn"},
    k:{symbol:"♚",name:"Black king"}, q:{symbol:"♛",name:"Black queen"},
    r:{symbol:"♜",name:"Black rook"}, b:{symbol:"♝",name:"Black bishop"},
    n:{symbol:"♞",name:"Black knight"}, p:{symbol:"♟",name:"Black pawn"},
  };

  KE.registerTool("chess",function(container){
    container.innerHTML = `
      <div class="chess-game">
        <div class="chess-settings">
          <div class="form-group">
            <label for="chess-mode">Game mode</label>
            <select id="chess-mode">
              <option value="two-player">Two players</option>
              <option value="bot">Play against the bot</option>
            </select>
          </div>
          <div class="form-group">
            <label for="chess-difficulty">Bot strength</label>
            <select id="chess-difficulty" disabled>
              <option value="easy">Easy</option>
              <option value="smart">Smart</option>
            </select>
          </div>
        </div>
        <div class="chess-status" id="chess-status" role="status" aria-live="polite"></div>
        <div class="chess-layout">
          <div class="chess-board-wrap">
            <div class="chess-board" id="chess-board" role="grid" aria-label="Chess board"></div>
          </div>
          <aside class="chess-side-panel">
            <div class="form-group">
              <label for="chess-promotion">Pawn promotion</label>
              <select id="chess-promotion">
                <option value="q">Queen</option>
                <option value="r">Rook</option>
                <option value="b">Bishop</option>
                <option value="n">Knight</option>
              </select>
            </div>
            <div class="chess-actions">
              <button type="button" class="btn btn-accent" id="chess-new">New game</button>
              <button type="button" class="btn btn-secondary" id="chess-undo">Undo move</button>
            </div>
            <h3>Moves</h3>
            <ol class="chess-move-list" id="chess-moves" aria-label="Move history"></ol>
          </aside>
        </div>
      </div>`;

    const board = container.querySelector("#chess-board");
    const statusLine = container.querySelector("#chess-status");
    const movesList = container.querySelector("#chess-moves");
    const modeSelect = container.querySelector("#chess-mode");
    const difficultySelect = container.querySelector("#chess-difficulty");
    const promotionSelect = container.querySelector("#chess-promotion");
    const undoButton = container.querySelector("#chess-undo");
    const squareUi = Array(64);
    let mode = modeSelect.value;
    let state = Chess.createGame();
    let selected = null;
    let thinking = false;
    let botTimer = 0;
    let history = [state];
    let moveHistory = [];
    let cachedGame = null;
    let movesDirty = true;

    function pieceName(piece){
      return piece ? PIECES[piece].name : "empty square";
    }

    function getMoveNotation(move){
      if(move.castle) return move.castle === "king" ? "O-O" : "O-O-O";
      const capture = state.board[move.to] || move.enPassant;
      const promotion = move.promotion ? `=${move.promotion.toUpperCase()}` : "";
      return `${Chess.squareName(move.from)}${capture ? "x" : "-"}${Chess.squareName(move.to)}${promotion}`;
    }

    function gameStatus(){
      if(!cachedGame) cachedGame = Chess.getStatus(state);
      return cachedGame;
    }

    function statusText(game){
      if(game.type === "checkmate"){
        const winner = state.turn === "w" ? "Black" : "White";
        return `Checkmate. ${winner} wins.`;
      }
      if(game.type === "stalemate") return "Stalemate. The game is a draw.";
      if(game.type === "draw") return `Draw. ${game.drawReason}.`;
      if(thinking) return "ToolNest is thinking...";
      const side = state.turn === "w" ? "White" : (mode === "bot" ? "ToolNest (Black)" : "Black");
      return `${game.check ? "Check! " : ""}${side} to move.`;
    }

    function renderBoard(game){
      const targets = selected == null ? [] : game.legalMoves.filter(move => move.from === selected);
      const targetSquares = new Set(targets.map(move => move.to));
      const captureTargets = new Set(targets
        .filter(move => state.board[move.to] || move.enPassant)
        .map(move => move.to));
      for(let rank = 7; rank >= 0; rank -= 1){
        for(let file = 0; file < 8; file += 1){
          const square = rank * 8 + file;
          const ui = squareUi[square];
          const piece = state.board[square];
          const className = `chess-square ${(file+rank)%2 ? "is-light" : "is-dark"}` +
            `${selected === square ? " is-selected" : ""}` +
            `${targetSquares.has(square)
              ? captureTargets.has(square) ? " is-capture-target" : " is-move-target"
              : ""}`;
          if(ui.button.className !== className) ui.button.className = className;
          if(ui.piece !== piece){
            ui.piece = piece;
            ui.glyph.textContent = piece ? PIECES[piece].symbol : "";
            ui.glyph.hidden = !piece;
            ui.glyph.className = `chess-piece ${piece
              ? piece === piece.toUpperCase() ? "is-white-piece" : "is-black-piece"
              : ""}`;
          }
          const label = `${ui.name}, ${pieceName(piece)}${selected === square ? ", selected" : ""}`;
          if(ui.button.getAttribute("aria-label") !== label) ui.button.setAttribute("aria-label",label);
          const disabled = game.over || thinking;
          if(ui.button.disabled !== disabled) ui.button.disabled = disabled;
        }
      }
    }

    function renderMoves(){
      if(!movesDirty) return;
      movesList.replaceChildren();
      for(let index = 0; index < moveHistory.length; index += 2){
        const item = document.createElement("li");
        const number = Math.floor(index / 2) + 1;
        item.textContent = `${number}. ${moveHistory[index]}${moveHistory[index+1] ? `   ${moveHistory[index+1]}` : ""}`;
        movesList.appendChild(item);
      }
      if(moveHistory.length) movesList.scrollTop = movesList.scrollHeight;
      movesDirty = false;
    }

    function render(){
      const game = gameStatus();
      statusLine.textContent = statusText(game);
      statusLine.classList.toggle("is-check",game.check);
      statusLine.classList.toggle("is-finished",game.over);
      renderBoard(game);
      renderMoves();
      undoButton.disabled = history.length <= 1 || thinking;
      difficultySelect.disabled = mode !== "bot";
    }

    function scheduleBotMove(){
      const game = gameStatus();
      if(mode !== "bot" || state.turn !== "b" || game.over) return;
      thinking = true;
      render();
      botTimer = setTimeout(() => {
        botTimer = 0;
        const move = difficultySelect.value === "smart"
          ? Chess.chooseBestMove(state,2)
          : gameStatus().legalMoves[Math.floor(Math.random()*gameStatus().legalMoves.length)];
        thinking = false;
        if(move) playMove(move);
        else render();
      },120);
    }

    function playMove(move){
      moveHistory.push(getMoveNotation(move));
      state = Chess.applyMove(state,move);
      cachedGame = null;
      movesDirty = true;
      history.push(state);
      selected = null;
      render();
      scheduleBotMove();
    }

    board.addEventListener("click",event => {
      const squareButton = event.target.closest("[data-square]");
      if(!squareButton || thinking) return;
      const square = Number(squareButton.dataset.square);
      const game = gameStatus();
      if(game.over) return;
      if(selected != null){
        const move = game.legalMoves.find(candidate =>
          candidate.from === selected && candidate.to === square &&
          (!candidate.promotion || candidate.promotion === promotionSelect.value)
        );
        if(move){
          playMove(move);
          return;
        }
      }
      const piece = state.board[square];
      if(piece && (piece === piece.toUpperCase() ? "w" : "b") === state.turn &&
        !(mode === "bot" && state.turn === "b")){
        selected = selected === square ? null : square;
      }else{
        selected = null;
      }
      render();
    });

    function resetGame(){
      clearTimeout(botTimer);
      botTimer = 0;
      state = Chess.createGame();
      cachedGame = null;
      history = [state];
      moveHistory = [];
      movesDirty = true;
      selected = null;
      thinking = false;
      render();
    }

    modeSelect.addEventListener("change",() => {
      mode = modeSelect.value;
      resetGame();
    });
    container.querySelector("#chess-new").addEventListener("click",resetGame);
    undoButton.addEventListener("click",() => {
      const count = mode === "bot" ? Math.min(2,history.length-1) : 1;
      if(count < 1) return;
      history.splice(history.length-count,count);
      moveHistory.splice(moveHistory.length-count,count);
      state = history[history.length-1];
      cachedGame = null;
      movesDirty = true;
      selected = null;
      render();
    });
    for(let rank = 7; rank >= 0; rank -= 1){
      for(let file = 0; file < 8; file += 1){
        const square = rank * 8 + file;
        const button = document.createElement("button");
        button.type = "button";
        button.className = `chess-square ${(file+rank)%2 ? "is-light" : "is-dark"}`;
        button.dataset.square = String(square);
        button.setAttribute("role","gridcell");
        const glyph = document.createElement("span");
        glyph.className = "chess-piece";
        glyph.setAttribute("aria-hidden","true");
        glyph.hidden = true;
        button.appendChild(glyph);
        const name = `${FILES[file]}${rank+1}`;
        if(file === 0 || rank === 0){
          const coordinate = document.createElement("span");
          coordinate.className = "chess-coordinate";
          coordinate.textContent = file === 0 ? String(rank+1) : FILES[file];
          coordinate.setAttribute("aria-hidden","true");
          button.appendChild(coordinate);
        }
        squareUi[square] = {button,glyph,name,piece:undefined};
        board.appendChild(button);
      }
    }
    render();
    container._cleanup = () => clearTimeout(botTimer);
  });
})();
