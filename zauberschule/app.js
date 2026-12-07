(() => {
    "use strict";

    function createEmptyWalls(size) {
        return {
            h: [
                Array.from({ length: size - 1 }, () => Array(size).fill(false)),
                Array.from({ length: size - 1 }, () => Array(size).fill(false))
            ],
            v: [
                Array.from({ length: size }, () => Array(size - 1).fill(false)),
                Array.from({ length: size }, () => Array(size - 1).fill(false))
            ]
        };
    }

    function applyWallList(walls, floor, hList, vList) {
        hList.forEach(([r, c]) => { walls.h[floor][r][c] = true; });
        vList.forEach(([r, c]) => { walls.v[floor][r][c] = true; });
    }

    // Einstiegs-Labyrinth (4x4): Stockwerk 1 ist stark versperrt, über Stockwerk 2 geht es schneller
    function buildIntroMaze() {
        const size = 4;
        const walls = createEmptyWalls(size);
        applyWallList(
            walls,
            0,
            [[0, 2], [1, 0], [1, 1], [2, 2], [2, 3]],
            [[0, 1], [1, 1], [2, 0], [2, 2]]
        );
        applyWallList(
            walls,
            1,
            [[0, 0], [2, 1]],
            [[1, 1], [2, 2]]
        );
        return {
            id: "intro",
            title: "Einstieg-Schloss (4 × 4 Felder, 2 Stockwerke)",
            size,
            start: { f: 0, r: 0, c: 0 },
            goal: { f: 0, r: 3, c: 3 },
            walls
        };
    }

    // Original-Labyrinth (6x6) exakt nach dem Aufgaben-PDF
    function buildMainMaze() {
        const size = 6;
        const walls = createEmptyWalls(size);
        // Stockwerk 1 (links)
        applyWallList(
            walls,
            0,
            [
                [0, 1], [0, 4],
                [1, 0], [1, 3],
                [2, 1], [2, 2], [2, 3], [2, 4],
                [3, 0], [3, 1], [3, 4],
                [4, 1], [4, 2], [4, 3], [4, 4]
            ],
            [
                [1, 1], [2, 1],
                [0, 2], [1, 2], [3, 2], [4, 2],
                [1, 4], [2, 4], [4, 4]
            ]
        );
        // Stockwerk 2 (rechts)
        applyWallList(
            walls,
            1,
            [
                [1, 1], [1, 5],
                [2, 0], [2, 1], [2, 3],
                [3, 1], [3, 2], [3, 3], [3, 4],
                [4, 4]
            ],
            [
                [5, 0],
                [1, 1], [4, 1],
                [1, 2], [2, 2], [3, 2], [5, 2],
                [0, 3], [2, 3],
                [5, 4]
            ]
        );
        return {
            id: "main",
            title: "Original-Schloss (6 × 6 Felder, 2 Stockwerke)",
            size,
            start: { f: 0, r: 1, c: 1 },
            goal: { f: 0, r: 4, c: 4 },
            walls
        };
    }

    function shortestTime(maze, allowWarp) {
        const { size, start, goal, walls } = maze;
        const key = (f, r, c) => `${f},${r},${c}`;
        const dist = new Map([[key(start.f, start.r, start.c), 0]]);
        const queue = [{ f: start.f, r: start.r, c: start.c, d: 0 }];

        while (queue.length > 0) {
            queue.sort((a, b) => a.d - b.d);
            const cur = queue.shift();
            const ck = key(cur.f, cur.r, cur.c);
            if (cur.d !== dist.get(ck)) continue;
            if (cur.f === goal.f && cur.r === goal.r && cur.c === goal.c) {
                return cur.d;
            }

            const neighbors = [];
            if (cur.r > 0 && !walls.h[cur.f][cur.r - 1][cur.c]) {
                neighbors.push({ f: cur.f, r: cur.r - 1, c: cur.c, cost: 1 });
            }
            if (cur.r < size - 1 && !walls.h[cur.f][cur.r][cur.c]) {
                neighbors.push({ f: cur.f, r: cur.r + 1, c: cur.c, cost: 1 });
            }
            if (cur.c > 0 && !walls.v[cur.f][cur.r][cur.c - 1]) {
                neighbors.push({ f: cur.f, r: cur.r, c: cur.c - 1, cost: 1 });
            }
            if (cur.c < size - 1 && !walls.v[cur.f][cur.r][cur.c]) {
                neighbors.push({ f: cur.f, r: cur.r, c: cur.c + 1, cost: 1 });
            }
            if (allowWarp) {
                neighbors.push({ f: 1 - cur.f, r: cur.r, c: cur.c, cost: 5 });
            }

            for (const nb of neighbors) {
                const nk = key(nb.f, nb.r, nb.c);
                const nd = cur.d + nb.cost;
                if (nd < (dist.get(nk) ?? Infinity)) {
                    dist.set(nk, nd);
                    queue.push({ f: nb.f, r: nb.r, c: nb.c, d: nd });
                }
            }
        }
        return Infinity;
    }

    function buildRandomMaze() {
        const size = 6;
        for (let attempt = 0; attempt < 80; attempt++) {
            const walls = createEmptyWalls(size);
            for (let f = 0; f < 2; f++) {
                const hProb = f === 0 ? 0.42 : 0.3;
                const vProb = f === 0 ? 0.42 : 0.3;
                for (let r = 0; r < size - 1; r++) {
                    for (let c = 0; c < size; c++) {
                        walls.h[f][r][c] = Math.random() < hProb;
                    }
                }
                for (let r = 0; r < size; r++) {
                    for (let c = 0; c < size - 1; c++) {
                        walls.v[f][r][c] = Math.random() < vProb;
                    }
                }
            }
            const maze = {
                id: "random",
                title: "Zufalls-Schloss (6 × 6 Felder, 2 Stockwerke)",
                size,
                start: { f: 0, r: 1, c: 1 },
                goal: { f: 0, r: 4, c: 4 },
                walls
            };
            const withWarp = shortestTime(maze, true);
            const withoutWarp = shortestTime(maze, false);
            if (Number.isFinite(withWarp) && withWarp >= 12 && withWarp + 2 <= withoutWarp) {
                return maze;
            }
        }
        return { ...buildMainMaze(), id: "random", title: "Zufalls-Schloss (6 × 6 Felder, 2 Stockwerke)" };
    }

    const state = {
        mode: "main",
        maze: null,
        optimalTime: 18,
        path: [], // [{ f, r, c, cost, type: "start"|"walk"|"warp" }]
        bestByMode: {},
        theme: "dark"
    };

    const themeBtn = document.getElementById("theme-btn");
    const storyBtn = document.getElementById("story-btn");
    const storyModal = document.getElementById("story-modal");

    const modeButtons = document.querySelectorAll(".mode-pill");
    const newRandomBtn = document.getElementById("new-random-btn");
    const undoBtn = document.getElementById("undo-btn");
    const resetBtn = document.getElementById("reset-btn");
    const warpBtn = document.getElementById("warp-btn");

    const mazeTitleEl = document.getElementById("maze-title");
    const floorCards = [document.getElementById("floor-card-0"), document.getElementById("floor-card-1")];
    const activeTags = [document.getElementById("active-tag-0"), document.getElementById("active-tag-1")];
    const boards = [document.getElementById("board-0"), document.getElementById("board-1")];

    const resultBannerEl = document.getElementById("result-banner");
    const resultIconEl = document.getElementById("result-icon");
    const resultTitleEl = document.getElementById("result-title");
    const resultDescEl = document.getElementById("result-desc");

    const pathChipsEl = document.getElementById("path-chips");
    const statTimeEl = document.getElementById("stat-time");
    const statStepsEl = document.getElementById("stat-steps");
    const statWarpsEl = document.getElementById("stat-warps");
    const statBestEl = document.getElementById("stat-best");

    function applyTheme(theme) {
        state.theme = theme === "light" ? "light" : "dark";
        if (state.theme === "light") {
            document.documentElement.setAttribute("data-theme", "light");
            themeBtn.innerHTML = '<span aria-hidden="true">🌙</span> Dunkel';
        } else {
            document.documentElement.removeAttribute("data-theme");
            themeBtn.innerHTML = '<span aria-hidden="true">☀️</span> Hell';
        }
        try {
            localStorage.setItem("donnerkugeln-theme", state.theme);
        } catch (_) { /* ignore */ }
    }

    function loadTheme() {
        let saved = "dark";
        try {
            saved = localStorage.getItem("donnerkugeln-theme") || "dark";
        } catch (_) { /* ignore */ }
        applyTheme(saved);
    }

    function loadMaze(mode, forceNewRandom = false) {
        state.mode = mode;
        if (mode === "intro") {
            state.maze = buildIntroMaze();
        } else if (mode === "main") {
            state.maze = buildMainMaze();
        } else {
            if (forceNewRandom || !state.maze || state.maze.id !== "random") {
                state.maze = buildRandomMaze();
                delete state.bestByMode.random;
            }
        }
        state.optimalTime = shortestTime(state.maze, true);
        modeButtons.forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
        newRandomBtn.classList.toggle("hidden", mode !== "random");
        mazeTitleEl.textContent = state.maze.title;
        resetRun();
    }

    function resetRun() {
        const { start } = state.maze;
        state.path = [{ f: start.f, r: start.r, c: start.c, cost: 0, type: "start" }];
        render();
    }

    function currentPos() {
        return state.path[state.path.length - 1];
    }

    function totalTime() {
        return state.path.reduce((sum, step) => sum + step.cost, 0);
    }

    function isAtGoal() {
        const cur = currentPos();
        const { goal } = state.maze;
        return cur.f === goal.f && cur.r === goal.r && cur.c === goal.c;
    }

    function canWalkTo(f, r, c) {
        if (isAtGoal()) return false;
        const cur = currentPos();
        if (f !== cur.f) return false;
        const dr = r - cur.r;
        const dc = c - cur.c;
        if (Math.abs(dr) + Math.abs(dc) !== 1) return false;
        const { walls } = state.maze;
        if (dr === -1) return !walls.h[f][r][c];
        if (dr === 1) return !walls.h[f][cur.r][cur.c];
        if (dc === -1) return !walls.v[f][r][c];
        if (dc === 1) return !walls.v[f][cur.r][cur.c];
        return false;
    }

    function canWarpTo(f, r, c) {
        if (isAtGoal()) return false;
        const cur = currentPos();
        return f === 1 - cur.f && r === cur.r && c === cur.c;
    }

    function stepWalk(r, c) {
        const cur = currentPos();
        if (!canWalkTo(cur.f, r, c)) return;
        state.path.push({ f: cur.f, r, c, cost: 1, type: "walk" });
        checkCompletion();
        render();
    }

    function stepWarp() {
        if (isAtGoal()) return;
        const cur = currentPos();
        state.path.push({ f: 1 - cur.f, r: cur.r, c: cur.c, cost: 5, type: "warp" });
        checkCompletion();
        render();
    }

    function stepUndo() {
        if (state.path.length <= 1) return;
        state.path.pop();
        render();
    }

    function checkCompletion() {
        if (!isAtGoal()) return;
        const t = totalTime();
        const prevBest = state.bestByMode[state.mode];
        if (prevBest === undefined || t < prevBest) {
            state.bestByMode[state.mode] = t;
        }
    }

    function renderBoards() {
        const { size, start, goal, walls } = state.maze;
        const cur = currentPos();

        const visitedWalk = new Set();
        const visitedWarp = new Set();
        state.path.forEach((p) => {
            const k = `${p.f},${p.r},${p.c}`;
            if (p.type === "warp") visitedWarp.add(k);
            else visitedWalk.add(k);
        });

        for (let f = 0; f < 2; f++) {
            const board = boards[f];
            board.innerHTML = "";
            board.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
            board.style.gridTemplateRows = `repeat(${size}, 1fr)`;

            floorCards[f].classList.toggle("is-active", cur.f === f);
            activeTags[f].classList.toggle("hidden", cur.f !== f);

            for (let r = 0; r < size; r++) {
                for (let c = 0; c < size; c++) {
                    const cell = document.createElement("button");
                    cell.type = "button";
                    cell.className = "maze-cell";

                    if (r > 0 && walls.h[f][r - 1][c]) cell.classList.add("wall-top");
                    if (r < size - 1 && walls.h[f][r][c]) cell.classList.add("wall-bottom");
                    if (c > 0 && walls.v[f][r][c - 1]) cell.classList.add("wall-left");
                    if (c < size - 1 && walls.v[f][r][c]) cell.classList.add("wall-right");

                    const k = `${f},${r},${c}`;
                    const isHere = cur.f === f && cur.r === r && cur.c === c;
                    const isOtherFloorSame = cur.f === 1 - f && cur.r === r && cur.c === c;
                    const walkable = canWalkTo(f, r, c);
                    const warpable = canWarpTo(f, r, c);

                    if (visitedWalk.has(k) || visitedWarp.has(k)) cell.classList.add("visited");
                    if (goal.f === f && goal.r === r && goal.c === c) cell.classList.add("is-goal");
                    if (walkable) cell.classList.add("reachable");
                    if (warpable) cell.classList.add("warp-target");

                    if (start.f === f && start.r === r && start.c === c) {
                        const lbl = document.createElement("span");
                        lbl.className = "cell-letter";
                        lbl.textContent = "A";
                        cell.appendChild(lbl);
                    } else if (goal.f === f && goal.r === r && goal.c === c) {
                        const lbl = document.createElement("span");
                        lbl.className = "cell-letter";
                        lbl.textContent = "B";
                        cell.appendChild(lbl);
                    }

                    if (!isHere && (visitedWalk.has(k) || visitedWarp.has(k))) {
                        const dot = document.createElement("span");
                        dot.className = "cell-dot" + (visitedWarp.has(k) ? " warp-dot" : "");
                        cell.appendChild(dot);
                    }

                    if (walkable) {
                        const hint = document.createElement("span");
                        hint.className = "step-hint-dot";
                        cell.appendChild(hint);
                    }

                    if (isOtherFloorSame && !isAtGoal()) {
                        const ghost = document.createElement("span");
                        ghost.className = "ghost-ring";
                        ghost.textContent = "5s";
                        cell.appendChild(ghost);
                    }

                    if (isHere) {
                        const ron = document.createElement("span");
                        ron.className = "ron-token";
                        ron.textContent = "🧙";
                        cell.appendChild(ron);
                    }

                    cell.setAttribute("aria-label", `Stockwerk ${f + 1}, Zeile ${r + 1}, Spalte ${c + 1}`);
                    cell.addEventListener("click", () => {
                        if (walkable) stepWalk(r, c);
                        else if (warpable) stepWarp();
                    });

                    board.appendChild(cell);
                }
            }
        }
    }

    function renderStatus() {
        const t = totalTime();
        const steps = state.path.filter((p) => p.type === "walk").length;
        const warps = state.path.filter((p) => p.type === "warp").length;
        const best = state.bestByMode[state.mode];

        statTimeEl.textContent = `${t} s`;
        statStepsEl.textContent = String(steps);
        statWarpsEl.textContent = String(warps);
        statBestEl.textContent = best !== undefined ? `${best} s` : "–";

        undoBtn.disabled = state.path.length <= 1;
        warpBtn.disabled = isAtGoal();

        if (isAtGoal()) {
            const isOpt = t <= state.optimalTime;
            resultBannerEl.className = "result-banner success";
            resultIconEl.textContent = isOpt ? "🏆" : "🎯";
            resultTitleEl.textContent = `Feld B erreicht in ${t} Sekunden!`;
            resultDescEl.textContent = isOpt
                ? "Stark! Du hast tatsächlich den allerschnellsten Weg gefunden."
                : "Geschafft! Aber geht es vielleicht noch ein paar Sekunden schneller? Probiere eine andere Route!";
        } else {
            resultBannerEl.className = "result-banner neutral";
            resultIconEl.textContent = "🪄";
            resultTitleEl.textContent = t === 0 ? "Starte bei Feld A!" : `Unterwegs · bisher ${t} Sekunden`;
            resultDescEl.textContent =
                "Tippe auf ein weiß markiertes Nachbarfeld (+1 s) oder wechsle das Stockwerk (+5 s), um bis zu Feld B zu gelangen.";
        }

        pathChipsEl.innerHTML = "";
        state.path.forEach((p, idx) => {
            const chip = document.createElement("span");
            chip.className = "path-chip" + (p.type === "warp" ? " warp" : "");
            if (idx === 0) {
                chip.textContent = "Start A";
            } else if (p.type === "warp") {
                chip.textContent = `↕ Stock ${p.f + 1} (+5s)`;
            } else {
                chip.textContent = `(${p.r + 1},${p.c + 1}) +1s`;
            }
            pathChipsEl.appendChild(chip);
        });
    }

    function render() {
        renderBoards();
        renderStatus();
    }

    // Tastatursteuerung (Pfeiltasten / WASD + Leertaste für Stockwerkwechsel)
    document.addEventListener("keydown", (e) => {
        if (!storyModal.classList.contains("hidden")) return;
        const cur = currentPos();
        if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
            e.preventDefault();
            stepWalk(cur.r - 1, cur.c);
        } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
            e.preventDefault();
            stepWalk(cur.r + 1, cur.c);
        } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
            e.preventDefault();
            stepWalk(cur.r, cur.c - 1);
        } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
            e.preventDefault();
            stepWalk(cur.r, cur.c + 1);
        } else if (e.key === " ") {
            e.preventDefault();
            stepWarp();
        } else if (e.key === "Backspace") {
            e.preventDefault();
            stepUndo();
        }
    });

    themeBtn.addEventListener("click", () => {
        applyTheme(state.theme === "dark" ? "light" : "dark");
    });

    storyBtn.addEventListener("click", () => {
        storyModal.classList.remove("hidden");
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.getElementById(btn.dataset.closeModal).classList.add("hidden");
        });
    });

    storyModal.addEventListener("click", (e) => {
        if (e.target === storyModal) storyModal.classList.add("hidden");
    });

    modeButtons.forEach((btn) => {
        btn.addEventListener("click", () => loadMaze(btn.dataset.mode));
    });

    newRandomBtn.addEventListener("click", () => loadMaze("random", true));
    undoBtn.addEventListener("click", stepUndo);
    resetBtn.addEventListener("click", resetRun);
    warpBtn.addEventListener("click", stepWarp);

    loadTheme();
    loadMaze("main");
    if (window.MintLaufzettel) {
        window.MintLaufzettel.enforceStepGuard(7, { homeHref: "../index.html" });
    }
})();
