(() => {
    "use strict";

    // Original-Rätsel aus Bild.png (3x3)
    const MAIN_PUZZLE = {
        id: "main",
        title: "Original-Aufgabe (3 × 3 Felder)",
        size: 3,
        clues: {
            top: [3, null, null],
            bottom: [1, null, null],
            left: [3, null, null],
            right: [null, 2, null]
        }
    };

    const state = {
        mode: "main",
        puzzle: MAIN_PUZZLE,
        grid: [],
        selectedTool: 1,       // 1..size oder 0 für Entfernen
        selectedView: { dir: "top", idx: 0 }, // Für Biber-Sichtcheck
        latinCache: {},
        theme: "dark"
    };

    const themeBtn = document.getElementById("theme-btn");
    const storyBtn = document.getElementById("story-btn");
    const storyModal = document.getElementById("story-modal");

    const modeButtons = document.querySelectorAll(".mode-pill");
    const newRandomBtn = document.getElementById("new-random-btn");
    const clearBtn = document.getElementById("clear-btn");

    const boardTitleEl = document.getElementById("board-title");
    const treePaletteEl = document.getElementById("tree-palette");
    const clueBoardEl = document.getElementById("clue-board");

    const sightBadgeEl = document.getElementById("sight-badge");
    const sightDescEl = document.getElementById("sight-desc");
    const sightStageEl = document.getElementById("sight-stage");

    const resultBannerEl = document.getElementById("result-banner");
    const resultIconEl = document.getElementById("result-icon");
    const resultTitleEl = document.getElementById("result-title");
    const resultDescEl = document.getElementById("result-desc");

    const statFilledEl = document.getElementById("stat-filled");
    const statLatinEl = document.getElementById("stat-latin");
    const statCluesEl = document.getElementById("stat-clues");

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

    function countVisible(arr) {
        let max = 0;
        let vis = 0;
        for (const h of arr) {
            if (h > max) {
                max = h;
                vis += 1;
            }
        }
        return vis;
    }

    function getLineValues(grid, dir, idx) {
        const n = grid.length;
        const vals = [];
        for (let k = 0; k < n; k++) {
            if (dir === "top") vals.push(grid[k][idx]);
            else if (dir === "bottom") vals.push(grid[n - 1 - k][idx]);
            else if (dir === "left") vals.push(grid[idx][k]);
            else if (dir === "right") vals.push(grid[idx][n - 1 - k]);
        }
        return vals;
    }

    function computeAllClues(grid) {
        const n = grid.length;
        const clues = { top: [], bottom: [], left: [], right: [] };
        for (let i = 0; i < n; i++) {
            clues.top.push(countVisible(getLineValues(grid, "top", i)));
            clues.bottom.push(countVisible(getLineValues(grid, "bottom", i)));
            clues.left.push(countVisible(getLineValues(grid, "left", i)));
            clues.right.push(countVisible(getLineValues(grid, "right", i)));
        }
        return clues;
    }

    function getAllLatinSquares(n) {
        if (state.latinCache[n]) return state.latinCache[n];
        const squares = [];
        const grid = Array.from({ length: n }, () => Array(n).fill(0));
        const rowUsed = Array.from({ length: n }, () => Array(n + 1).fill(false));
        const colUsed = Array.from({ length: n }, () => Array(n + 1).fill(false));

        function backtrack(pos) {
            if (pos === n * n) {
                squares.push(grid.map((row) => row.slice()));
                return;
            }
            const r = Math.floor(pos / n);
            const c = pos % n;
            for (let v = 1; v <= n; v++) {
                if (!rowUsed[r][v] && !colUsed[c][v]) {
                    grid[r][c] = v;
                    rowUsed[r][v] = true;
                    colUsed[c][v] = true;
                    backtrack(pos + 1);
                    grid[r][c] = 0;
                    rowUsed[r][v] = false;
                    colUsed[c][v] = false;
                }
            }
        }
        backtrack(0);
        state.latinCache[n] = squares;
        return squares;
    }

    function countSolutionsForClues(n, clues, limit = 2) {
        const all = getAllLatinSquares(n);
        let hits = 0;
        for (const sq of all) {
            let ok = true;
            for (let i = 0; i < n && ok; i++) {
                if (clues.top[i] !== null && countVisible(getLineValues(sq, "top", i)) !== clues.top[i]) ok = false;
                if (clues.bottom[i] !== null && countVisible(getLineValues(sq, "bottom", i)) !== clues.bottom[i]) ok = false;
                if (clues.left[i] !== null && countVisible(getLineValues(sq, "left", i)) !== clues.left[i]) ok = false;
                if (clues.right[i] !== null && countVisible(getLineValues(sq, "right", i)) !== clues.right[i]) ok = false;
            }
            if (ok) {
                hits += 1;
                if (hits >= limit) return hits;
            }
        }
        return hits;
    }

    function generateUniquePuzzle(n) {
        const all = getAllLatinSquares(n);
        const sol = all[Math.floor(Math.random() * all.length)];
        const full = computeAllClues(sol);

        const clues = {
            top: full.top.slice(),
            bottom: full.bottom.slice(),
            left: full.left.slice(),
            right: full.right.slice()
        };

        // Schilder in zufälliger Reihenfolge entfernen, solange die Lösung eindeutig bleibt
        const positions = [];
        for (const dir of ["top", "bottom", "left", "right"]) {
            for (let i = 0; i < n; i++) positions.push([dir, i]);
        }
        for (let i = positions.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [positions[i], positions[j]] = [positions[j], positions[i]];
        }

        const targetMin = n === 3 ? 4 : 6;
        let remaining = 4 * n;
        for (const [dir, i] of positions) {
            if (remaining <= targetMin) break;
            const backup = clues[dir][i];
            clues[dir][i] = null;
            if (countSolutionsForClues(n, clues, 2) !== 1) {
                clues[dir][i] = backup;
            } else {
                remaining -= 1;
            }
        }

        return {
            id: `random${n}`,
            title: n === 3 ? "Zufalls-Rätsel (3 × 3 Felder)" : "Profi-Rätsel (4 × 4 Felder)",
            size: n,
            clues
        };
    }

    function loadMode(mode, forceNew = false) {
        state.mode = mode;
        if (mode === "main") {
            state.puzzle = MAIN_PUZZLE;
        } else if (mode === "random3") {
            if (forceNew || state.puzzle.id !== "random3") {
                state.puzzle = generateUniquePuzzle(3);
            }
        } else {
            if (forceNew || state.puzzle.id !== "random4") {
                state.puzzle = generateUniquePuzzle(4);
            }
        }

        const n = state.puzzle.size;
        state.grid = Array.from({ length: n }, () => Array(n).fill(0));
        if (state.selectedTool > n) state.selectedTool = 1;

        // Erstes vorhandenes Schild vorauswählen
        state.selectedView = findFirstClue();

        modeButtons.forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
        newRandomBtn.classList.toggle("hidden", mode === "main");
        boardTitleEl.textContent = state.puzzle.title;

        render();
    }

    function findFirstClue() {
        const { clues, size } = state.puzzle;
        for (const dir of ["top", "left", "right", "bottom"]) {
            for (let i = 0; i < size; i++) {
                if (clues[dir][i] !== null) return { dir, idx: i };
            }
        }
        return { dir: "top", idx: 0 };
    }

    function createTreeSvg(height, maxH, pxSize) {
        const ratio = 0.56 + (height / maxH) * 0.44;
        const w = Math.round(pxSize * ratio);
        const h = Math.round(pxSize * ratio);
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 40 44");
        svg.setAttribute("width", String(w));
        svg.setAttribute("height", String(h));
        svg.setAttribute("aria-hidden", "true");

        const colors = {
            1: ["#84cc16", "#65a30d"],
            2: ["#4ade80", "#22c55e"],
            3: ["#22c55e", "#15803d"],
            4: ["#10b981", "#047857"]
        };
        const [fillTop, fillBot] = colors[height] || colors[2];

        svg.innerHTML = `
            <rect x="17" y="34" width="6" height="8" rx="1" fill="#78350f"/>
            <polygon points="20,4 8,21 32,21" fill="${fillTop}" stroke="#14532d" stroke-width="1.5" stroke-linejoin="round"/>
            <polygon points="20,13 5,34 35,34" fill="${fillBot}" stroke="#14532d" stroke-width="1.5" stroke-linejoin="round"/>
        `;
        return svg;
    }

    function renderPalette() {
        const n = state.puzzle.size;
        treePaletteEl.innerHTML = "";
        const labels = ["", "Klein (1)", "Mittel (2)", "Groß (3)", "Riesig (4)"];

        for (let h = 1; h <= n; h++) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "tree-tool-btn" + (state.selectedTool === h ? " active" : "");
            btn.appendChild(createTreeSvg(h, n, 24));
            const txt = document.createElement("span");
            txt.textContent = labels[h];
            btn.appendChild(txt);
            btn.addEventListener("click", () => {
                state.selectedTool = h;
                renderPalette();
            });
            treePaletteEl.appendChild(btn);
        }

        const eraseBtn = document.createElement("button");
        eraseBtn.type = "button";
        eraseBtn.className = "tree-tool-btn" + (state.selectedTool === 0 ? " active" : "");
        eraseBtn.innerHTML = '<span>🧹 Entfernen</span>';
        eraseBtn.addEventListener("click", () => {
            state.selectedTool = 0;
            renderPalette();
        });
        treePaletteEl.appendChild(eraseBtn);
    }

    function findConflicts() {
        const n = state.puzzle.size;
        const conflicts = new Set();

        for (let r = 0; r < n; r++) {
            const seen = {};
            for (let c = 0; c < n; c++) {
                const v = state.grid[r][c];
                if (v === 0) continue;
                if (seen[v] !== undefined) {
                    conflicts.add(`${r},${c}`);
                    conflicts.add(`${r},${seen[v]}`);
                } else {
                    seen[v] = c;
                }
            }
        }

        for (let c = 0; c < n; c++) {
            const seen = {};
            for (let r = 0; r < n; r++) {
                const v = state.grid[r][c];
                if (v === 0) continue;
                if (seen[v] !== undefined) {
                    conflicts.add(`${r},${c}`);
                    conflicts.add(`${seen[v]},${c}`);
                } else {
                    seen[v] = r;
                }
            }
        }
        return conflicts;
    }

    function isLineSelected(r, c) {
        if (!state.selectedView) return false;
        const { dir, idx } = state.selectedView;
        return (dir === "top" || dir === "bottom") ? c === idx : r === idx;
    }

    function makeClueCell(dir, idx) {
        const slot = document.createElement("div");
        slot.className = "clue-slot";
        const val = state.puzzle.clues[dir][idx];
        const isSel = state.selectedView && state.selectedView.dir === dir && state.selectedView.idx === idx;

        if (val !== null) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "clue-sign" + (isSel ? " selected" : "");
            btn.textContent = String(val);

            const line = getLineValues(state.grid, dir, idx);
            if (line.every((x) => x > 0)) {
                btn.classList.add(countVisible(line) === val ? "ok" : "bad");
            }
            btn.setAttribute("aria-label", `Schild ${val}, Biber-Blick testen`);
            btn.addEventListener("click", () => {
                state.selectedView = { dir, idx };
                render();
            });
            slot.appendChild(btn);
        } else {
            const peek = document.createElement("button");
            peek.type = "button";
            peek.className = "clue-peek-btn" + (isSel ? " selected" : "");
            peek.textContent = "👁";
            peek.title = "Biber-Blick von hier testen";
            peek.setAttribute("aria-label", "Biber-Blick von hier testen");
            peek.addEventListener("click", () => {
                state.selectedView = { dir, idx };
                render();
            });
            slot.appendChild(peek);
        }
        return slot;
    }

    function renderBoard() {
        const n = state.puzzle.size;
        const conflicts = findConflicts();
        clueBoardEl.innerHTML = "";
        clueBoardEl.style.gridTemplateColumns = `auto repeat(${n}, auto) auto`;

        // Obere Schilderzeile
        clueBoardEl.appendChild(document.createElement("div"));
        for (let c = 0; c < n; c++) clueBoardEl.appendChild(makeClueCell("top", c));
        clueBoardEl.appendChild(document.createElement("div"));

        // Spielfeldzeilen mit linken & rechten Schildern
        for (let r = 0; r < n; r++) {
            clueBoardEl.appendChild(makeClueCell("left", r));
            for (let c = 0; c < n; c++) {
                const cell = document.createElement("button");
                cell.type = "button";
                cell.className = "soil-cell";
                if (conflicts.has(`${r},${c}`)) cell.classList.add("conflict");
                if (isLineSelected(r, c)) cell.classList.add("in-line");

                const h = state.grid[r][c];
                if (h > 0) {
                    cell.appendChild(createTreeSvg(h, n, n === 3 ? 52 : 46));
                    const badge = document.createElement("span");
                    badge.className = "cell-size-badge";
                    badge.textContent = String(h);
                    cell.appendChild(badge);
                }

                cell.setAttribute("aria-label", `Zeile ${r + 1}, Spalte ${c + 1}`);
                cell.addEventListener("click", () => {
                    // Wenn schon exakt dieses Werkzeug drin liegt, beim erneuten Klick leeren
                    state.grid[r][c] = state.grid[r][c] === state.selectedTool ? 0 : state.selectedTool;
                    render();
                });
                clueBoardEl.appendChild(cell);
            }
            clueBoardEl.appendChild(makeClueCell("right", r));
        }

        // Untere Schilderzeile
        clueBoardEl.appendChild(document.createElement("div"));
        for (let c = 0; c < n; c++) clueBoardEl.appendChild(makeClueCell("bottom", c));
        clueBoardEl.appendChild(document.createElement("div"));
    }

    function renderSightCheck() {
        const { dir, idx } = state.selectedView;
        const n = state.puzzle.size;
        const vals = getLineValues(state.grid, dir, idx);
        const clue = state.puzzle.clues[dir][idx];

        const dirNames = {
            top: `Spalte ${idx + 1} von oben`,
            bottom: `Spalte ${idx + 1} von unten`,
            left: `Zeile ${idx + 1} von links`,
            right: `Zeile ${idx + 1} von rechts`
        };

        sightBadgeEl.textContent = clue !== null ? `${dirNames[dir]} · Ziel: ${clue}` : dirNames[dir];
        sightDescEl.textContent = "Der Biber schaut von links nach rechts entlang der Reihe:";

        sightStageEl.innerHTML = "";
        const row = document.createElement("div");
        row.className = "sight-row";

        const beaver = document.createElement("div");
        beaver.className = "sight-beaver";
        beaver.innerHTML = `🦫<span>${clue !== null ? `Schild ${clue}` : "Blick"}</span>`;
        row.appendChild(beaver);

        let maxSeen = 0;
        let visibleCount = 0;
        vals.forEach((h) => {
            const col = document.createElement("div");
            col.className = "sight-tree-col";
            if (h === 0) {
                const empty = document.createElement("div");
                empty.className = "sight-empty-slot";
                empty.textContent = "?";
                col.appendChild(empty);
                const tag = document.createElement("span");
                tag.className = "sight-tag hid";
                tag.textContent = "leer";
                col.appendChild(tag);
            } else {
                const isVis = h > maxSeen;
                if (isVis) {
                    maxSeen = h;
                    visibleCount += 1;
                } else {
                    col.classList.add("hidden-tree");
                }
                col.appendChild(createTreeSvg(h, n, 46));
                const tag = document.createElement("span");
                tag.className = "sight-tag " + (isVis ? "vis" : "hid");
                tag.textContent = isVis ? `👁️ ${h}` : `verdeckt (${h})`;
                col.appendChild(tag);
            }
            row.appendChild(col);
        });
        sightStageEl.appendChild(row);

        const summary = document.createElement("div");
        summary.className = "sight-summary";
        const complete = vals.every((x) => x > 0);
        if (!complete) {
            summary.textContent = `Bisher sichtbar (ohne leere Felder): ${visibleCount} Tanne(n).`;
        } else if (clue === null) {
            summary.textContent = `In dieser Reihe sieht der Biber ${visibleCount} Tanne(n).`;
        } else if (visibleCount === clue) {
            summary.textContent = `Perfekt! Der Biber sieht genau ${visibleCount} Tanne(n) – das passt zum Schild (${clue})!`;
        } else {
            summary.textContent = `Der Biber sieht ${visibleCount} Tanne(n), aber das Schild verlangt ${clue}.`;
        }
        sightStageEl.appendChild(summary);
    }

    function renderStatus() {
        const n = state.puzzle.size;
        const totalCells = n * n;
        let filled = 0;
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                if (state.grid[r][c] > 0) filled += 1;
            }
        }

        const conflicts = findConflicts();
        const latinValid = filled === totalCells && conflicts.size === 0;

        let totalClues = 0;
        let okClues = 0;
        let wrongClues = 0;
        for (const dir of ["top", "bottom", "left", "right"]) {
            for (let i = 0; i < n; i++) {
                const target = state.puzzle.clues[dir][i];
                if (target === null) continue;
                totalClues += 1;
                const vals = getLineValues(state.grid, dir, i);
                if (vals.every((x) => x > 0)) {
                    if (countVisible(vals) === target) okClues += 1;
                    else wrongClues += 1;
                }
            }
        }

        statFilledEl.textContent = `${filled} / ${totalCells}`;
        statLatinEl.textContent = conflicts.size > 0
            ? "Doppelte Höhe!"
            : (filled === totalCells ? "Gültig ✓" : "Noch offen");
        statCluesEl.textContent = `${okClues} / ${totalClues}`;

        if (latinValid && okClues === totalClues) {
            resultBannerEl.className = "result-banner success";
            resultIconEl.textContent = "🎉";
            resultTitleEl.textContent = "Alle Tannen stehen richtig!";
            resultDescEl.textContent = "Jede Zeile und Spalte hat alle Größen genau einmal, und alle Biber-Schilder stimmen.";
        } else if (conflicts.size > 0) {
            resultBannerEl.className = "result-banner error";
            resultIconEl.textContent = "⚠️";
            resultTitleEl.textContent = "Doppelte Tannengröße in einer Reihe!";
            resultDescEl.textContent = "In den rot markierten Feldern kommt eine Höhe zweimal in derselben Zeile oder Spalte vor.";
        } else if (wrongClues > 0) {
            resultBannerEl.className = "result-banner error";
            resultIconEl.textContent = "🪵";
            resultTitleEl.textContent = "Ein Schild stimmt noch nicht";
            resultDescEl.textContent = "Klicke auf ein rot gefärbtes Holzschild, um im Biber-Sichtcheck zu sehen, warum!";
        } else {
            resultBannerEl.className = "result-banner neutral";
            resultIconEl.textContent = "🌲";
            resultTitleEl.textContent = filled === 0 ? "Pflanze deine ersten Tannen!" : "Guter Anfang – weiter so!";
            resultDescEl.textContent = `In jeder Zeile und Spalte kommt jede Höhe (1 bis ${n}) genau einmal vor.`;
        }
    }

    function render() {
        renderPalette();
        renderBoard();
        renderSightCheck();
        renderStatus();
    }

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
        btn.addEventListener("click", () => loadMode(btn.dataset.mode));
    });

    newRandomBtn.addEventListener("click", () => loadMode(state.mode, true));
    clearBtn.addEventListener("click", () => {
        const n = state.puzzle.size;
        state.grid = Array.from({ length: n }, () => Array(n).fill(0));
        render();
    });

    loadTheme();
    loadMode("main");
    if (window.MintLaufzettel) {
        window.MintLaufzettel.enforceStepGuard(7, { homeHref: "../index.html" });
    }
})();
