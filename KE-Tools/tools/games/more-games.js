/* ============================================
   ToolNest — Additional Browser Games
   2048, Snake, Minesweeper, Word Guess, Simon Says
   ============================================ */
(function () {
  // ---------- 1. 2048 ----------
  KE.registerTool("game-2048", function (container) {
    let grid = [];
    let score = 0;
    let gameEnded = false;
    let botMode = false;
    let botTimer = 0;
    let best = Number(localStorage.getItem("tn-2048-best") || 0);

    container.innerHTML = `
      <div class="btn-row" style="align-items:center;justify-content:space-between;margin-bottom:12px;">
        <div class="helper-text" id="g2048-score" style="font-weight:700;font-size:15px;">Score: 0 · Best: ${best}</div>
        <button type="button" class="btn btn-secondary" id="g2048-reset">New game</button>
        <button type="button" class="btn btn-secondary" id="g2048-bot" aria-pressed="false">Bot mode: Off</button>
      </div>
      <div id="g2048-board" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;max-width:340px;margin:0 auto;padding:10px;background:var(--bg-2);border:2.5px solid var(--border);border-radius:14px;touch-action:none;"></div>
      <div style="display:grid;grid-template-columns:repeat(3,56px);gap:6px;justify-content:center;margin-top:14px;">
        <div></div><button type="button" class="btn btn-secondary" data-dir="up">↑</button><div></div>
        <button type="button" class="btn btn-secondary" data-dir="left">←</button>
        <button type="button" class="btn btn-secondary" data-dir="down">↓</button>
        <button type="button" class="btn btn-secondary" data-dir="right">→</button>
      </div>
      <div class="helper-text" id="g2048-status" role="status" aria-live="polite" style="text-align:center;margin-top:10px;">Swipe, use arrow keys, or tap buttons to merge tiles.</div>
    `;

    const boardEl = container.querySelector("#g2048-board");
    const scoreEl = container.querySelector("#g2048-score");
    const statusEl = container.querySelector("#g2048-status");
    const botButton = container.querySelector("#g2048-bot");

    const TILE_COLORS = {
      0: "var(--bg-1)",
      2: "#fffdf7",
      4: "#f4efdf",
      8: "#f3c969",
      16: "#ef7958",
      32: "#df6647",
      64: "#c94f49",
      128: "#73bda8",
      256: "#4e9e89",
      512: "#dba840",
      1024: "#3b392f",
      2048: "#29281f",
    };

    function spawn() {
      const empty = [];
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          if (grid[r][c] === 0) empty.push([r, c]);
        }
      }
      if (!empty.length) return;
      const [r, c] = empty[Math.floor(Math.random() * empty.length)];
      grid[r][c] = Math.random() < 0.9 ? 2 : 4;
    }

    function slideLine(line, updateScore = true) {
      const nums = line.filter((v) => v !== 0);
      const out = [];
      for (let i = 0; i < nums.length; i++) {
        if (i + 1 < nums.length && nums[i] === nums[i + 1]) {
          const merged = nums[i] * 2;
          out.push(merged);
          if (updateScore) score += merged;
          i++;
        } else {
          out.push(nums[i]);
        }
      }
      while (out.length < 4) out.push(0);
      return out;
    }

    function shiftGrid(source, dir, updateScore = false) {
      const next = source.map(row => row.slice());
      if (dir === "left") {
        return source.map(row => slideLine(row, updateScore));
      }
      if (dir === "right") {
        return source.map(row => slideLine([...row].reverse(), updateScore).reverse());
      }
      for (let c = 0; c < 4; c++) {
        const values = dir === "up"
          ? [source[0][c], source[1][c], source[2][c], source[3][c]]
          : [source[3][c], source[2][c], source[1][c], source[0][c]];
        const column = slideLine(values, updateScore);
        for (let r = 0; r < 4; r++) next[dir === "up" ? r : 3 - r][c] = column[r];
      }
      return next;
    }

    function stopBot() {
      clearTimeout(botTimer);
      botTimer = 0;
      botMode = false;
      botButton.textContent = "Bot mode: Off";
      botButton.setAttribute("aria-pressed", "false");
    }

    function chooseBotMove() {
      const currentMax = Math.max(...grid.flat());
      const options = ["up", "right", "down", "left"].map(dir => {
        const next = shiftGrid(grid, dir);
        if (JSON.stringify(next) === JSON.stringify(grid)) return null;
        const empty = next.flat().filter(value => value === 0).length;
        let roughness = 0;
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            if (!next[r][c]) continue;
            if (r < 3 && next[r + 1][c]) roughness += Math.abs(Math.log2(next[r][c]) - Math.log2(next[r + 1][c]));
            if (c < 3 && next[r][c + 1]) roughness += Math.abs(Math.log2(next[r][c]) - Math.log2(next[r][c + 1]));
          }
        }
        const cornerBonus = next[3][0] === currentMax ? 40 : 0;
        return { dir, value: empty * 100 - roughness + cornerBonus };
      }).filter(Boolean);
      if (!options.length) return null;
      const best = Math.max(...options.map(option => option.value));
      const preferred = options.filter(option => option.value === best);
      return preferred[Math.floor(Math.random() * preferred.length)].dir;
    }

    function botStep() {
      if (!botMode || gameEnded) { stopBot(); return; }
      const dir = chooseBotMove();
      if (!dir) {
        gameEnded = true;
        statusEl.textContent = `GAME OVER — No moves left. Final score: ${score}.`;
        statusEl.classList.add("game-end-message");
        stopBot();
        return;
      }
      move(dir, true);
      if (botMode) botTimer = setTimeout(botStep, 300);
    }

    function canMove() {
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          if (grid[r][c] === 0) return true;
          if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
          if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
        }
      }
      return false;
    }

    function move(dir, fromBot = false) {
      if (gameEnded || (botMode && !fromBot)) return;
      const prev = JSON.stringify(grid);
      const next = shiftGrid(grid, dir, true);
      if (JSON.stringify(next) !== prev) {
        grid = next;
        spawn();
        if (score > best) {
          best = score;
          try { localStorage.setItem("tn-2048-best", String(best)); } catch (_) {}
        }
        render();
        if (!canMove()) {
          gameEnded = true;
          statusEl.textContent = `GAME OVER — No moves left. Final score: ${score}.`;
          statusEl.classList.add("game-end-message");
          stopBot();
        }
      }
    }

    function render() {
      boardEl.replaceChildren();
      scoreEl.textContent = `Score: ${score} · Best: ${best}`;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const val = grid[r][c];
          const cell = document.createElement("div");
          cell.style.cssText = `
            aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;
            border-radius:10px;border:2px solid var(--border);font-weight:700;
            font-size:${val >= 1024 ? "18px" : val >= 128 ? "20px" : "24px"};
            background:${TILE_COLORS[val] || "#29281f"};
            color:${val >= 16 ? "#fffdf7" : "#29281f"};
          `;
          cell.textContent = val ? String(val) : "";
          boardEl.appendChild(cell);
        }
      }
    }

    function start() {
      stopBot();
      grid = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
      score = 0;
      gameEnded = false;
      statusEl.textContent = "Swipe, use arrow keys, or tap buttons to merge tiles.";
      statusEl.classList.remove("game-end-message");
      spawn();
      spawn();
      render();
    }

    let touchX = 0, touchY = 0;
    boardEl.addEventListener("touchstart", (e) => {
      if (e.touches[0]) { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }
    }, { passive: true });
    boardEl.addEventListener("touchend", (e) => {
      if (!e.changedTouches[0]) return;
      const dx = e.changedTouches[0].clientX - touchX;
      const dy = e.changedTouches[0].clientY - touchY;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
      else move(dy > 0 ? "down" : "up");
    }, { passive: true });

    const onKey = (e) => {
      const map = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
      if (map[e.key]) { e.preventDefault(); move(map[e.key]); }
    };
    window.addEventListener("keydown", onKey);
    container.querySelectorAll("[data-dir]").forEach((btn) => (btn.onclick = () => move(btn.dataset.dir)));
    container.querySelector("#g2048-reset").onclick = start;
    botButton.onclick = () => {
      if (botMode) { stopBot(); return; }
      botMode = true;
      botButton.textContent = "Stop bot mode";
      botButton.setAttribute("aria-pressed", "true");
      botStep();
    };
    container._cleanup = () => { stopBot(); window.removeEventListener("keydown", onKey); };
    start();
  });

  // ---------- 2. Snake ----------
  KE.registerTool("snake-game", function (container) {
    const SIZE = 15;
    let snake = [{ x: 7, y: 7 }];
    let dir = { x: 1, y: 0 };
    let nextDir = { x: 1, y: 0 };
    let food = { x: 11, y: 7 };
    let score = 0;
    let timer = 0;
    let alive = true;
    let botMode = false;

    container.innerHTML = `
      <div class="btn-row" style="align-items:center;justify-content:space-between;margin-bottom:10px;">
        <div class="helper-text" id="snake-score" style="font-weight:700;font-size:15px;">Score: 0</div>
        <button type="button" class="btn btn-accent" id="snake-reset">Restart</button>
        <button type="button" class="btn btn-secondary" id="snake-bot" aria-pressed="false">Bot mode: Off</button>
      </div>
      <canvas id="snake-canvas" width="300" height="300" style="display:block;margin:0 auto;max-width:100%;background:var(--bg-1);border:3px solid var(--border);border-radius:14px;touch-action:none;"></canvas>
      <div style="display:grid;grid-template-columns:repeat(3,56px);gap:6px;justify-content:center;margin-top:12px;">
        <div></div><button type="button" class="btn btn-secondary" data-sdir="up">↑</button><div></div>
        <button type="button" class="btn btn-secondary" data-sdir="left">←</button>
        <button type="button" class="btn btn-secondary" data-sdir="down">↓</button>
        <button type="button" class="btn btn-secondary" data-sdir="right">→</button>
      </div>
      <div class="helper-text" id="snake-status" role="status" aria-live="polite" style="text-align:center;margin-top:8px;">Use arrow keys, swipe, or D-pad.</div>
    `;

    const canvas = container.querySelector("#snake-canvas");
    const ctx = canvas.getContext("2d");
    const scoreEl = container.querySelector("#snake-score");
    const statusEl = container.querySelector("#snake-status");
    const botButton = container.querySelector("#snake-bot");
    const cell = canvas.width / SIZE;

    function stopBot(){
      botMode = false;
      botButton.textContent = "Bot mode: Off";
      botButton.setAttribute("aria-pressed","false");
      if(alive) statusEl.textContent = "Use arrow keys, swipe, or D-pad.";
    }

    function placeFood() {
      do {
        food = { x: Math.floor(Math.random() * SIZE), y: Math.floor(Math.random() * SIZE) };
      } while (snake.some((s) => s.x === food.x && s.y === food.y));
    }

    function setDirection(name) {
      if (botMode) return;
      const map = {
        up: { x: 0, y: -1 },
        down: { x: 0, y: 1 },
        left: { x: -1, y: 0 },
        right: { x: 1, y: 0 },
      };
      const nd = map[name];
      if (!nd) return;
      if (nd.x + dir.x === 0 && nd.y + dir.y === 0) return;
      nextDir = nd;
    }

    function chooseBotDirection(){
      const head=snake[0];
      const moves=[
        {name:"up",x:0,y:-1},{name:"right",x:1,y:0},
        {name:"down",x:0,y:1},{name:"left",x:-1,y:0},
      ];
      const blocked=new Set(snake.map(segment=>`${segment.x},${segment.y}`));
      const queue=[{x:head.x,y:head.y,first:null}],seen=new Set([`${head.x},${head.y}`]);
      while(queue.length){
        const current=queue.shift();
        if(current.x===food.x&&current.y===food.y)return current.first;
        const availableMoves=current.first
          ? moves
          : moves.filter(move=>move.x+dir.x!==0||move.y+dir.y!==0);
        const nextMoves=availableMoves
          .map(move=>({x:current.x+move.x,y:current.y+move.y,first:current.first||move.name}))
          .sort((a,b)=>Math.abs(a.x-food.x)+Math.abs(a.y-food.y)-Math.abs(b.x-food.x)-Math.abs(b.y-food.y));
        for(const next of nextMoves){
          const key=`${next.x},${next.y}`;
          if(next.x<0||next.y<0||next.x>=SIZE||next.y>=SIZE||seen.has(key))continue;
          if(blocked.has(key))continue;
          seen.add(key);queue.push(next);
        }
      }
      const safe=moves.filter(move=>{
        const x=head.x+move.x,y=head.y+move.y;
        return (move.x+dir.x!==0||move.y+dir.y!==0)&&x>=0&&y>=0&&x<SIZE&&y<SIZE&&
          !blocked.has(`${x},${y}`);
      });
      safe.sort((a,b)=>
        Math.abs(head.x+a.x-food.x)+Math.abs(head.y+a.y-food.y)-
        Math.abs(head.x+b.x-food.x)-Math.abs(head.y+b.y-food.y)
      );
      return safe.length?safe[0].name:null;
    }

    function draw() {
      ctx.fillStyle = "#fffdf7";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#df6647";
      ctx.beginPath();
      ctx.arc(food.x * cell + cell / 2, food.y * cell + cell / 2, cell * 0.36, 0, Math.PI * 2);
      ctx.fill();

      snake.forEach((seg, idx) => {
        ctx.fillStyle = idx === 0 ? "#29281f" : "#4e9e89";
        ctx.fillRect(seg.x * cell + 2, seg.y * cell + 2, cell - 4, cell - 4);
      });
    }

    function tick() {
      if (!alive) return;
      if (botMode) nextDir = chooseBotDirection() || nextDir;
      dir = nextDir;
      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (
        head.x < 0 || head.y < 0 || head.x >= SIZE || head.y >= SIZE ||
        snake.some((s) => s.x === head.x && s.y === head.y)
      ) {
        alive = false;
        clearInterval(timer);
        statusEl.textContent = `GAME OVER — Final score: ${score}.`;
        statusEl.classList.add("game-end-message");
        stopBot();
        return;
      }
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        score++;
        scoreEl.textContent = `Score: ${score}`;
        if(snake.length===SIZE*SIZE){
          alive=false;
          clearInterval(timer);
          statusEl.textContent=`BOARD FILLED! You win. Final score: ${score}.`;
          statusEl.classList.add("game-end-message");
          stopBot();
          draw();
          return;
        }
        placeFood();
      } else {
        snake.pop();
      }
      draw();
    }

    function start() {
      stopBot();
      clearInterval(timer);
      snake = [{ x: 7, y: 7 }];
      dir = { x: 1, y: 0 };
      nextDir = { x: 1, y: 0 };
      score = 0;
      alive = true;
      scoreEl.textContent = "Score: 0";
      statusEl.textContent = "Use arrow keys, swipe, or D-pad.";
      statusEl.classList.remove("game-end-message");
      placeFood();
      draw();
      timer = setInterval(tick, 145);
    }

    let sx = 0, sy = 0;
    canvas.addEventListener("touchstart", (e) => {
      if (e.touches[0]) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }
    }, { passive: true });
    canvas.addEventListener("touchend", (e) => {
      if (!e.changedTouches[0]) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
      if (Math.abs(dx) > Math.abs(dy)) setDirection(dx > 0 ? "right" : "left");
      else setDirection(dy > 0 ? "down" : "up");
    }, { passive: true });

    const onKey = (e) => {
      const m = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
      if (m[e.key]) { e.preventDefault(); setDirection(m[e.key]); }
    };
    window.addEventListener("keydown", onKey);
    container.querySelectorAll("[data-sdir]").forEach((b) => (b.onclick = () => setDirection(b.dataset.sdir)));
    container.querySelector("#snake-reset").onclick = start;
    botButton.onclick = () => {
      if(botMode){stopBot();clearInterval(timer);if(alive)timer=setInterval(tick,145);return;}
      start();
      botMode=true;
      botButton.textContent="Stop bot mode";
      botButton.setAttribute("aria-pressed","true");
      statusEl.textContent="Bot is playing Snake.";
      clearInterval(timer);
      timer=setInterval(tick,190);
    };
    container._cleanup = () => {
      clearInterval(timer);
      stopBot();
      window.removeEventListener("keydown", onKey);
    };
    start();
  });

  // ---------- 3. Minesweeper ----------
  KE.registerTool("minesweeper", function (container) {
    const N = 8, MINES = 10;
    let board = [], flagMode = false, gameOver = false, botMode = false, botTimer = 0;

    container.innerHTML = `
      <div class="btn-row" style="align-items:center;justify-content:space-between;margin-bottom:10px;">
        <button type="button" class="btn btn-secondary" id="ms-flag">Flag mode: OFF</button>
        <button type="button" class="btn btn-accent" id="ms-reset">New board</button>
        <button type="button" class="btn btn-secondary" id="ms-bot" aria-pressed="false">Bot mode: Off</button>
      </div>
      <div id="ms-grid" style="display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px;max-width:340px;margin:0 auto;"></div>
      <div class="helper-text" id="ms-status" role="status" aria-live="polite" style="text-align:center;margin-top:10px;">Tap a tile to reveal. Avoid 10 mines!</div>
    `;

    const gridEl = container.querySelector("#ms-grid");
    const flagBtn = container.querySelector("#ms-flag");
    const statusEl = container.querySelector("#ms-status");
    const botButton = container.querySelector("#ms-bot");

    function stopBot(){
      clearTimeout(botTimer);botTimer=0;botMode=false;
      botButton.textContent="Bot mode: Off";botButton.setAttribute("aria-pressed","false");
      if(!gameOver)statusEl.textContent="Bot stopped. Continue playing or start a new board.";
    }

    function neighbors(r, c) {
      const res = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < N && nc >= 0 && nc < N) res.push([nr, nc]);
        }
      }
      return res;
    }

    function reveal(r, c) {
      const cell = board[r][c];
      if (cell.open || cell.flag || gameOver) return;
      cell.open = true;
      if (cell.mine) {
        gameOver = true;
        board.flat().forEach((x) => { if (x.mine) x.open = true; });
        statusEl.textContent = "BOOM! GAME OVER — You hit a mine.";
        statusEl.classList.add("game-end-message");
        stopBot();
        return;
      }
      if (cell.adj === 0) {
        neighbors(r, c).forEach(([nr, nc]) => reveal(nr, nc));
      }
      if (gameOver) return;
      const safeLeft = board.flat().filter((x) => !x.mine && !x.open).length;
      if (safeLeft === 0) {
        gameOver = true;
        statusEl.textContent = "BOARD CLEARED! You win!";
        statusEl.classList.add("game-end-message");
        stopBot();
      }
    }

    function render() {
      gridEl.replaceChildren();
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const cell = board[r][c];
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn";
          btn.style.cssText = `
            aspect-ratio:1/1;padding:0;min-height:0;font-weight:700;font-size:15px;
            border-radius:8px;
            background:${cell.open ? (cell.mine ? "#ef6f67" : "var(--bg-2)") : "var(--bg-1)"};
          `;
          if (cell.open) {
            btn.textContent = cell.mine ? "💣" : cell.adj > 0 ? String(cell.adj) : "";
          } else if (cell.flag) {
            btn.textContent = "🚩";
          }
          btn.onclick = () => {
            if (gameOver) return;
            if (flagMode) {
              if (!cell.open) cell.flag = !cell.flag;
            } else {
              reveal(r, c);
            }
            render();
          };
          btn.oncontextmenu = (e) => {
            e.preventDefault();
            if (!gameOver && !cell.open) { cell.flag = !cell.flag; render(); }
          };
          gridEl.appendChild(btn);
        }
      }
    }

    function start() {
      stopBot();
      gameOver = false;
      statusEl.classList.remove("game-end-message");
      board = Array.from({ length: N }, () =>
        Array.from({ length: N }, () => ({ mine: false, open: false, flag: false, adj: 0 }))
      );
      let placed = 0;
      while (placed < MINES) {
        const r = Math.floor(Math.random() * N), c = Math.floor(Math.random() * N);
        if (!board[r][c].mine) { board[r][c].mine = true; placed++; }
      }
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          board[r][c].adj = neighbors(r, c).filter(([nr, nc]) => board[nr][nc].mine).length;
        }
      }
      statusEl.textContent = "Tap a tile to reveal. Avoid 10 mines!";
      render();
    }

    function chooseBotMove(){
      const safe=[],knownMines=[];
      for(let r=0;r<N;r++){
        for(let c=0;c<N;c++){
          const cell=board[r][c];
          if(!cell.open||cell.mine)continue;
          const adjacent=neighbors(r,c).map(([nr,nc])=>board[nr][nc]);
          const hidden=adjacent.filter(item=>!item.open&&!item.flag);
          const flagged=adjacent.filter(item=>item.flag).length;
          if(!hidden.length)continue;
          const remaining=cell.adj-flagged;
          if(remaining===0)safe.push(...neighbors(r,c).filter(([nr,nc])=>!board[nr][nc].open&&!board[nr][nc].flag));
          else if(remaining===hidden.length)knownMines.push(...neighbors(r,c).filter(([nr,nc])=>!board[nr][nc].open&&!board[nr][nc].flag));
        }
      }
      if(knownMines.length)return {type:"flag",position:knownMines[0]};
      if(safe.length)return {type:"reveal",position:safe[0]};

      const candidates=[];
      for(let r=0;r<N;r++){
        for(let c=0;c<N;c++){
          const cell=board[r][c];
          if(cell.open||cell.flag)continue;
          let risk=0,clues=0;
          for(const [nr,nc] of neighbors(r,c)){
            const clue=board[nr][nc];
            if(!clue.open||clue.mine)continue;
            const around=neighbors(nr,nc).map(([ar,ac])=>board[ar][ac]);
            const unknown=around.filter(item=>!item.open&&!item.flag).length;
            if(!unknown)continue;
            const flagged=around.filter(item=>item.flag).length;
            risk+=(clue.adj-flagged)/unknown;
            clues++;
          }
          candidates.push({r,c,risk:clues?risk/clues:1});
        }
      }
      if(!candidates.length)return null;
      const lowest=Math.min(...candidates.map(candidate=>candidate.risk));
      const likely=candidates.filter(candidate=>candidate.risk===lowest);
      const pick=likely[Math.floor(Math.random()*likely.length)];
      return {type:"reveal",position:[pick.r,pick.c]};
    }

    function botStep(){
      if(!botMode||gameOver){stopBot();return;}
      const move=chooseBotMove();
      if(!move){stopBot();return;}
      const [r,c]=move.position;
      if(move.type==="flag")board[r][c].flag=true;
      else reveal(r,c);
      render();
      if(botMode)botTimer=setTimeout(botStep,280);
    }

    flagBtn.onclick = () => {
      flagMode = !flagMode;
      flagBtn.textContent = `Flag mode: ${flagMode ? "ON" : "OFF"}`;
    };
    container.querySelector("#ms-reset").onclick = start;
    botButton.onclick=()=>{
      if(botMode){stopBot();return;}
      botMode=true;botButton.textContent="Stop bot mode";botButton.setAttribute("aria-pressed","true");
      statusEl.textContent="Bot is solving the board.";
      botStep();
    };
    container._cleanup=stopBot;
    start();
  });

  // ---------- 4. Word Guess (5-letter puzzle) ----------
  KE.registerTool("word-guess", function (container) {
    const WORDS = ["PAPER", "TOOLS", "SMART", "LIGHT", "FRAME", "CODER", "STACK", "TIMER", "PIXEL", "NOTES", "CHESS", "AUDIO"];
    let target = "", guesses = [], current = "", done = false, botMode = false, botTimer = 0, botCandidates = [];

    container.innerHTML = `
      <div class="btn-row" style="justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div class="helper-text" id="wg-status" role="status" aria-live="polite">Guess the 5-letter word in 6 tries.</div>
        <button type="button" class="btn btn-secondary" id="wg-reset">New word</button>
        <button type="button" class="btn btn-secondary" id="wg-bot" aria-pressed="false">Bot mode: Off</button>
      </div>
      <div id="wg-board" style="display:grid;grid-template-rows:repeat(6,1fr);gap:6px;max-width:290px;margin:0 auto;"></div>
      <div id="wg-keys" style="display:flex;flex-direction:column;gap:6px;margin-top:14px;align-items:center;"></div>
    `;

    const boardEl = container.querySelector("#wg-board");
    const keysEl = container.querySelector("#wg-keys");
    const statusEl = container.querySelector("#wg-status");
    const botButton = container.querySelector("#wg-bot");

    function stopBot(){
      clearTimeout(botTimer);botTimer=0;botMode=false;
      botButton.textContent="Bot mode: Off";botButton.setAttribute("aria-pressed","false");
    }

    function scoreGuess(word, answer = target) {
      const res = Array(5).fill("miss");
      const used = Array(5).fill(false);
      for (let i = 0; i < 5; i++) {
        if (word[i] === answer[i]) { res[i] = "hit"; used[i] = true; }
      }
      for (let i = 0; i < 5; i++) {
        if (res[i] === "hit") continue;
        const j = answer.split("").findIndex((ch, idx) => !used[idx] && ch === word[i]);
        if (j !== -1) { res[i] = "near"; used[j] = true; }
      }
      return res;
    }

    function submit() {
      if (done || current.length !== 5) return;
      const guess=current,feedback=scoreGuess(guess,target);
      guesses.push(guess);
      if (guess === target) {
        done = true;
        statusEl.textContent = `SOLVED! ${target} in ${guesses.length} tries.`;
        statusEl.classList.add("game-end-message");
      } else if (guesses.length >= 6) {
        done = true;
        statusEl.textContent = `GAME OVER — The word was ${target}.`;
        statusEl.classList.add("game-end-message");
      }
      if(botMode&&!done){
        botCandidates=botCandidates.filter(candidate=>
          scoreGuess(guess,candidate).join(",")===feedback.join(",")
        );
      }
      current = "";
      render();
      if(done)stopBot();
      else if(botMode)botTimer=setTimeout(botStep,500);
    }

    function handleKey(k) {
      if (done || botMode) return;
      if (k === "ENTER") submit();
      else if (k === "⌫") { current = current.slice(0, -1); render(); }
      else if (/^[A-Z]$/.test(k) && current.length < 5) { current += k; render(); }
    }

    function render() {
      boardEl.replaceChildren();
      for (let r = 0; r < 6; r++) {
        const row = document.createElement("div");
        row.style.cssText = "display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;";
        const word = guesses[r] || (r === guesses.length ? current : "");
        const scores = guesses[r] ? scoreGuess(guesses[r]) : null;
        for (let c = 0; c < 5; c++) {
          const box = document.createElement("div");
          const st = scores ? scores[c] : "";
          const bg = st === "hit" ? "#4e9e89" : st === "near" ? "#dba840" : st === "miss" ? "#85806e" : "var(--bg-1)";
          box.style.cssText = `
            aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;
            border:2px solid var(--border);border-radius:8px;font-weight:700;font-size:20px;
            background:${bg};color:${st ? "#fffdf7" : "var(--text-1)"};
          `;
          box.textContent = word[c] || "";
          row.appendChild(box);
        }
        boardEl.appendChild(row);
      }

      keysEl.replaceChildren();
      ["QWERTYUIOP", "ASDFGHJKL", "ENTER,Z,X,C,V,B,N,M,⌫"].forEach((line, idx) => {
        const row = document.createElement("div");
        row.style.cssText = "display:flex;gap:4px;flex-wrap:wrap;justify-content:center;";
        const keys = idx === 2 ? line.split(",") : line.split("");
        keys.forEach((k) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn btn-secondary";
          btn.style.cssText = "padding:8px 10px;min-height:36px;font-size:12px;";
          btn.textContent = k;
          btn.onclick = () => handleKey(k);
          row.appendChild(btn);
        });
        keysEl.appendChild(row);
      });
    }

    function start() {
      stopBot();
      target = WORDS[Math.floor(Math.random() * WORDS.length)];
      guesses = [];
      current = "";
      done = false;
      botCandidates = WORDS.slice();
      statusEl.textContent = "Guess the 5-letter word in 6 tries.";
      statusEl.classList.remove("game-end-message");
      render();
    }

    function chooseBotGuess(){
      const candidates=botCandidates.length?botCandidates:WORDS;
      if(candidates.length===1)return candidates[0];
      let bestGuess=candidates[0],bestWorst=Infinity;
      for(const guess of WORDS){
        const groups=new Map();
        for(const candidate of candidates){
          const pattern=scoreGuess(guess,candidate).join(",");
          groups.set(pattern,(groups.get(pattern)||0)+1);
        }
        const worst=Math.max(...groups.values());
        if(worst<bestWorst){bestWorst=worst;bestGuess=guess;}
      }
      return bestGuess;
    }

    function botStep(){
      if(!botMode||done)return;
      current=chooseBotGuess();
      submit();
    }

    const onKeyDown = (e) => {
      if (e.key === "Enter") handleKey("ENTER");
      else if (e.key === "Backspace") handleKey("⌫");
      else if (/^[a-zA-Z]$/.test(e.key)) handleKey(e.key.toUpperCase());
    };
    window.addEventListener("keydown", onKeyDown);
    container.querySelector("#wg-reset").onclick = start;
    botButton.onclick=()=>{if(botMode){stopBot();return;}start();botMode=true;botButton.textContent="Stop bot mode";botButton.setAttribute("aria-pressed","true");botStep();};
    container._cleanup = () => {stopBot();window.removeEventListener("keydown", onKeyDown);};
    start();
  });

  // ---------- 5. Simon Says ----------
  KE.registerTool("simon-says", function (container) {
    const PADS = [
      { id: 0, label: "Orange", color: "#df6647", freq: 329.63 },
      { id: 1, label: "Teal", color: "#4e9e89", freq: 440.0 },
      { id: 2, label: "Gold", color: "#dba840", freq: 554.37 },
      { id: 3, label: "Ink", color: "#3b392f", freq: 659.25 },
    ];
    let seq = [], userIdx = 0, locked = true, round = 0, timers = [], audioCtx = null, botMode = false;

    function clearTimers() {
      timers.forEach((t) => clearTimeout(t));
      timers = [];
    }

    container.innerHTML = `
      <div class="btn-row" style="justify-content:space-between;align-items:center;margin-bottom:12px;">
        <div class="helper-text" id="simon-status" role="status" aria-live="polite" style="font-weight:700;">Tap Start to play!</div>
        <button type="button" class="btn btn-accent" id="simon-start">Start</button>
        <button type="button" class="btn btn-secondary" id="simon-bot" aria-pressed="false">Bot mode: Off</button>
      </div>
      <div id="simon-pads" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;max-width:300px;margin:0 auto;"></div>
    `;

    const padsEl = container.querySelector("#simon-pads");
    const statusEl = container.querySelector("#simon-status");
    const botButton = container.querySelector("#simon-bot");
    const startButton = container.querySelector("#simon-start");
    const padBtns = [];

    function stopBot(){
      clearTimers();botMode=false;locked=false;userIdx=0;
      botButton.textContent="Bot mode: Off";botButton.setAttribute("aria-pressed","false");
      statusEl.textContent=`Bot stopped at round ${round}.`;
    }

    function beep(freq) {
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === "suspended") audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.14, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.26);
      } catch (_) {}
    }

    function flash(id) {
      const btn = padBtns[id];
      if (!btn) return;
      btn.style.filter = "brightness(1.35)";
      btn.style.transform = "scale(0.96)";
      beep(PADS[id].freq);
      timers.push(setTimeout(() => {
        btn.style.filter = "";
        btn.style.transform = "";
      }, 260));
    }

    function playSeq() {
      clearTimers();
      locked = true;
      statusEl.textContent = `Round ${round} · Watch carefully...`;
      seq.forEach((id, i) => {
        timers.push(setTimeout(() => {
          flash(id);
          if (i === seq.length - 1) {
            timers.push(setTimeout(() => {
              if(botMode){
                statusEl.textContent=`Bot is playing round ${round}.`;
                seq.forEach((pad,index)=>{
                  timers.push(setTimeout(()=>{
                    if(!botMode)return;
                    flash(pad);
                    if(index===seq.length-1)timers.push(setTimeout(()=>{if(botMode)nextRound();},360));
                  },(index+1)*360));
                });
              }else{
                locked = false;
                userIdx = 0;
                statusEl.textContent = `Round ${round} · Your turn!`;
              }
            }, 340));
          }
        }, (i + 1) * 520));
      });
    }

    function nextRound() {
      round++;
      seq.push(Math.floor(Math.random() * 4));
      playSeq();
    }

    PADS.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn";
      btn.style.cssText = `height:110px;background:${p.color};color:#fffdf7;font-weight:700;font-size:16px;border-radius:16px;transition:transform .1s ease, filter .1s ease;`;
      btn.textContent = p.label;
      btn.onclick = () => {
        if (locked || botMode) return;
        flash(p.id);
        if (p.id === seq[userIdx]) {
          userIdx++;
          if (userIdx === seq.length) {
            locked = true;
            setTimeout(nextRound, 600);
          }
        } else {
          locked = true;
          statusEl.textContent = `GAME OVER — Wrong pad. You reached round ${round}.`;
          statusEl.classList.add("game-end-message");
        }
      };
      padBtns.push(btn);
      padsEl.appendChild(btn);
    });

    startButton.onclick = () => {
      if(botMode)stopBot();
      clearTimers();
      seq = [];
      round = 0;
      statusEl.classList.remove("game-end-message");
      nextRound();
    };
    botButton.onclick=()=>{
      if(botMode){stopBot();return;}
      clearTimers();seq=[];round=0;botMode=true;locked=true;
      botButton.textContent="Stop bot mode";botButton.setAttribute("aria-pressed","true");
      nextRound();
    };
    container._cleanup = () => {
      if(botMode)stopBot();
      else clearTimers();
      clearTimers();
      if (audioCtx && audioCtx.close) {
        audioCtx.close().catch(() => {});
        audioCtx = null;
      }
    };
  });
})();
