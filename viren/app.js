(() => {
    "use strict";

    const GRAPHS = {
        intro: {
            id: "intro",
            title: "Einstieg-Netz (8 Knoten) · Schritt-Simulator",
            hint: "Klicke auf „Nächster Tag ▶“, um zu beobachten, wie sich BlueBug und RedRaptor ausbreiten und abschalten.",
            nodes: [
                { id: 1, x: 110, y: 205 },
                { id: 2, x: 250, y: 115 },
                { id: 3, x: 250, y: 295 },
                { id: 4, x: 410, y: 205 },
                { id: 5, x: 560, y: 115 },
                { id: 6, x: 560, y: 295 },
                { id: 7, x: 700, y: 115 },
                { id: 8, x: 700, y: 295 }
            ],
            edges: [
                [1, 2], [1, 3],
                [2, 4], [3, 4],
                [4, 5], [4, 6],
                [5, 7], [6, 8],
                [5, 6]
            ],
            initial: { 1: "blue", 8: "red" },
            targets: []
        },
        main: {
            id: "main",
            title: "Original-Netz (17 Knoten) · Plättchen legen",
            hint: "Wähle ein Plättchen und lege die Ausbreitung für den nächsten Tag selbst auf die Knoten. Klicke dann auf „Tag prüfen“.",
            nodes: [
                { id: 1, x: 85, y: 170 },
                { id: 2, x: 195, y: 75 },
                { id: 3, x: 345, y: 75 },
                { id: 4, x: 480, y: 75 },
                { id: 5, x: 615, y: 75 },
                { id: 6, x: 195, y: 215 },
                { id: 7, x: 325, y: 205 },
                { id: 8, x: 410, y: 145 },
                { id: 9, x: 540, y: 145 },
                { id: 10, x: 670, y: 145 },
                { id: 11, x: 115, y: 290 },
                { id: 12, x: 270, y: 280 },
                { id: 13, x: 590, y: 215 },
                { id: 14, x: 730, y: 215 },
                { id: 15, x: 185, y: 360 },
                { id: 16, x: 365, y: 360 },
                { id: 17, x: 505, y: 310 }
            ],
            edges: [
                [1, 2], [1, 6], [1, 11],
                [2, 3],
                [3, 4], [3, 8],
                [4, 5], [4, 9],
                [6, 7],
                [7, 8], [7, 12], [7, 17],
                [8, 9],
                [9, 10], [9, 13],
                [10, 13], [10, 14],
                [11, 15],
                [12, 16],
                [13, 17],
                [15, 16],
                [16, 17]
            ],
            initial: { 1: "blue", 2: "red" },
            targets: [6, 13, 14, 16]
        },
        lab: {
            id: "lab",
            title: "Eigenes Labor (17 Knoten) · Freier Simulator",
            hint: "Setze an Tag 0 beliebige Startknoten mit BlueBug / RedRaptor und starte dann „Nächster Tag ▶“.",
            nodes: null, // teilt sich die Struktur von main
            edges: null,
            initial: { 1: "blue", 14: "red" },
            targets: []
        }
    };

    GRAPHS.lab.nodes = GRAPHS.main.nodes;
    GRAPHS.lab.edges = GRAPHS.main.edges;

    const state = {
        mode: "main",
        tool: "blue",
        day: 0,
        history: [],         // Liste der bestätigten Tageszustände (Map nodeId -> "none"|"blue"|"red"|"off")
        draft: {},           // Aktuell angezeigter / bearbeitbarer Zustand
        newlyChanged: new Set(),
        solved: false,
        theme: "dark"
    };

    const themeBtn = document.getElementById("theme-btn");
    const storyBtn = document.getElementById("story-btn");
    const storyModal = document.getElementById("story-modal");

    const modeButtons = document.querySelectorAll(".mode-pill");
    const resetBtn = document.getElementById("reset-btn");
    const tokenPalette = document.getElementById("token-palette");
    const tokenButtons = document.querySelectorAll(".token-btn");

    const dayPillEl = document.getElementById("day-pill");
    const prevDayBtn = document.getElementById("prev-day-btn");
    const nextDayBtn = document.getElementById("next-day-btn");
    const checkDayBtn = document.getElementById("check-day-btn");

    const netTitleEl = document.getElementById("net-title");
    const netHintEl = document.getElementById("net-hint");
    const graphEdgesEl = document.getElementById("graph-edges");
    const graphNodesEl = document.getElementById("graph-nodes");

    const resultBannerEl = document.getElementById("result-banner");
    const resultIconEl = document.getElementById("result-icon");
    const resultTitleEl = document.getElementById("result-title");
    const resultDescEl = document.getElementById("result-desc");

    const statDayEl = document.getElementById("stat-day");
    const statVirusesEl = document.getElementById("stat-viruses");
    const statOffEl = document.getElementById("stat-off");
    const statTotalEl = document.getElementById("stat-total");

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

    function getGraph() {
        return GRAPHS[state.mode];
    }

    function buildAdjacency(graph) {
        const adj = {};
        graph.nodes.forEach((n) => { adj[n.id] = []; });
        graph.edges.forEach(([a, b]) => {
            adj[a].push(b);
            adj[b].push(a);
        });
        return adj;
    }

    function cloneMap(obj) {
        return { ...obj };
    }

    function makeInitialState(graph) {
        const s = {};
        graph.nodes.forEach((n) => {
            s[n.id] = graph.initial[n.id] || "none";
        });
        return s;
    }

    /**
     * Berechnet exakt einen Tages-Schritt aus dem aktuellen Zustand:
     * - Bereits abgeschaltete ("off") Knoten breiten sich nicht aus.
     * - Aktive "blue"-Knoten schicken BlueBug an alle Nachbarn.
     * - Aktive "red"-Knoten schicken RedRaptor an alle Nachbarn.
     * - Knoten, die danach (durch Vorzustand + neue Infektionen) beide Viren haben, schalten auf "off".
     */
    function simulateStep(prevState, graph) {
        const adj = buildAdjacency(graph);
        const hasBlue = {};
        const hasRed = {};
        const wasOff = {};

        graph.nodes.forEach((n) => {
            const st = prevState[n.id];
            hasBlue[n.id] = st === "blue";
            hasRed[n.id] = st === "red";
            wasOff[n.id] = st === "off";
        });

        graph.nodes.forEach((n) => {
            const st = prevState[n.id];
            if (st === "blue") {
                adj[n.id].forEach((nb) => {
                    if (!wasOff[nb]) hasBlue[nb] = true;
                });
            } else if (st === "red") {
                adj[n.id].forEach((nb) => {
                    if (!wasOff[nb]) hasRed[nb] = true;
                });
            }
        });

        const nextState = {};
        const changed = new Set();
        graph.nodes.forEach((n) => {
            let next = "none";
            if (wasOff[n.id] || (hasBlue[n.id] && hasRed[n.id])) {
                next = "off";
            } else if (hasBlue[n.id]) {
                next = "blue";
            } else if (hasRed[n.id]) {
                next = "red";
            }
            nextState[n.id] = next;
            if (next !== prevState[n.id]) {
                changed.add(n.id);
            }
        });

        return { nextState, changed };
    }

    function isFinished(nodeMap, graph) {
        return graph.nodes.every((n) => nodeMap[n.id] !== "none");
    }

    function statesEqual(a, b, graph) {
        return graph.nodes.every((n) => a[n.id] === b[n.id]);
    }

    function setBanner(type, icon, title, desc) {
        resultBannerEl.className = `result-banner ${type}`;
        resultIconEl.textContent = icon;
        resultTitleEl.textContent = title;
        resultDescEl.textContent = desc;
    }

    function initMode(mode) {
        state.mode = mode;
        const graph = getGraph();
        const start = makeInitialState(graph);
        state.day = 0;
        state.history = [cloneMap(start)];
        state.draft = cloneMap(start);
        state.newlyChanged = new Set();
        state.solved = false;

        modeButtons.forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.mode === mode);
        });

        netTitleEl.textContent = graph.title;
        netHintEl.textContent = graph.hint;

        updateControlsVisibility();
        updateBannerForCurrentState();
        render();
    }

    function updateControlsVisibility() {
        const isMain = state.mode === "main";
        const isIntro = state.mode === "intro";
        const isLab = state.mode === "lab";

        // Palette im Original-Modus sichtbar, im Labor an Tag 0 sichtbar
        const showPalette = isMain || (isLab && state.day === 0);
        tokenPalette.classList.toggle("hidden", !showPalette);

        checkDayBtn.classList.toggle("hidden", !isMain || state.solved);
        nextDayBtn.classList.toggle("hidden", !(isIntro || isLab));
        prevDayBtn.classList.toggle("hidden", !(isIntro || isLab));

        if (isMain && !state.solved) {
            checkDayBtn.textContent = `✓ Tag ${state.day + 1} prüfen`;
        }

        const graph = getGraph();
        const currentFinished = isFinished(state.draft, graph);
        if (isIntro || isLab) {
            prevDayBtn.disabled = state.day === 0;
            const { changed } = simulateStep(state.draft, graph);
            nextDayBtn.disabled = currentFinished && changed.size === 0;
        }
    }

    function updateBannerForCurrentState() {
        const graph = getGraph();
        if (state.mode === "main") {
            if (state.solved) {
                const summary = graph.targets
                    .map((id) => {
                        const s = state.draft[id];
                        const label = s === "blue" ? "BlueBug" : s === "red" ? "RedRaptor" : "Abgeschaltet (⊗)";
                        return `Knoten ${id}: ${label}`;
                    })
                    .join(" · ");
                setBanner(
                    "success",
                    "🎉",
                    `Geschafft! Alle 17 Knoten sind nach ${state.day} Tagen erreicht.`,
                    `Notiere für dein Blatt: ${summary}.`
                );
            } else {
                setBanner(
                    "neutral",
                    "🦠",
                    `Plane Tag ${state.day + 1} im Computernetz!`,
                    state.day === 0
                        ? "Tag 0 steht fest (1 = BlueBug, 2 = RedRaptor). Setze die Plättchen für den Morgen von Tag 1 und klicke auf „Tag 1 prüfen“."
                        : `Tag ${state.day} stimmt! Lege jetzt die Veränderungen für Tag ${state.day + 1} und prüfe wieder.`
                );
            }
        } else if (state.mode === "intro") {
            if (isFinished(state.draft, graph)) {
                setBanner(
                    "success",
                    "✅",
                    `Alle 8 Knoten nach ${state.day} Tagen erreicht!`,
                    "Siehst du, wie sich die beiden Viren an Knoten 4 und 5/6 verhalten haben? Wechsle jetzt in den Modus „Original (Legen)“."
                );
            } else {
                setBanner(
                    "neutral",
                    "🔬",
                    `Einstieg · Stand an Tag ${state.day}`,
                    "Klicke auf „Nächster Tag ▶“, um die gleichzeitige Ausbreitung und das Abschalten bei Überlastung zu beobachten."
                );
            }
        } else {
            const hasBlue = Object.values(state.draft).some((v) => v === "blue");
            const hasRed = Object.values(state.draft).some((v) => v === "red");
            if (state.day === 0) {
                setBanner(
                    "neutral",
                    "🧪",
                    "Labor · Startknoten wählen (Tag 0)",
                    hasBlue || hasRed
                        ? "Tippe auf Knoten, um eigene Startviren zu setzen, und klicke dann auf „Nächster Tag ▶“."
                        : "Setze zuerst mindestens einen BlueBug- oder RedRaptor-Knoten."
                );
            } else if (isFinished(state.draft, graph)) {
                setBanner(
                    "success",
                    "🏁",
                    `Simulation nach ${state.day} Tagen beendet!`,
                    "Alle Knoten sind infiziert oder abgeschaltet. Mit „↺ Zurücksetzen“ kannst du ein neues Experiment starten."
                );
            } else {
                setBanner(
                    "neutral",
                    "🧪",
                    `Labor-Simulation · Tag ${state.day}`,
                    "Beobachte mit „Nächster Tag ▶“ oder „◀ Vorheriger Tag“ die Ausbreitung Schritt für Schritt."
                );
            }
        }
    }

    function handleNodeClick(nodeId) {
        const graph = getGraph();
        if (state.mode === "intro") return;
        if (state.mode === "lab" && state.day > 0) return;
        if (state.mode === "main" && state.solved) return;

        // Im Original-Modus bleiben bereits bestätigte Knoten vom Vortag erhalten (außer wenn man versehentlich drauf klickt: darf man bestehende Blue/Red auf Off ändern, falls beide drauftreffen!)
        if (state.mode === "main") {
            const confirmed = state.history[state.day][nodeId];
            if (confirmed === "off") {
                setBanner(
                    "error",
                    "⛔",
                    `Knoten ${nodeId} ist bereits abgeschaltet!`,
                    "Ein einmal wegen Überlastung abgeschalteter Knoten bleibt für alle Folgetage abgeschaltet (⊗)."
                );
                return;
            }
            if ((confirmed === "blue" || confirmed === "red") && state.tool === "none") {
                setBanner(
                    "error",
                    "🔒",
                    `Knoten ${nodeId} war schon an Tag ${state.day} infiziert!`,
                    "Bestehende Infektionen verschwinden nicht mehr – sie können höchstens durch das zweite Virus auf Überlastet (⊗) wechseln."
                );
                return;
            }
        }

        state.draft[nodeId] = state.tool;
        renderNodesAndStats();
    }

    function checkMainDay() {
        const graph = getGraph();
        const prev = state.history[state.day];
        const { nextState, changed } = simulateStep(prev, graph);

        if (statesEqual(state.draft, nextState, graph)) {
            state.day += 1;
            state.history.push(cloneMap(nextState));
            state.draft = cloneMap(nextState);
            state.newlyChanged = changed;
            if (isFinished(nextState, graph)) {
                state.solved = true;
            }
            updateControlsVisibility();
            updateBannerForCurrentState();
            render();
            return;
        }

        // Hilfreiches, nicht-spoilerndes Feedback geben
        let missingCount = 0;
        let wrongCount = 0;
        let prematureCount = 0;

        graph.nodes.forEach((n) => {
            const u = state.draft[n.id];
            const e = nextState[n.id];
            const p = prev[n.id];
            if (u !== e) {
                if (u === p) {
                    missingCount += 1;
                } else if (e === p) {
                    prematureCount += 1;
                } else {
                    wrongCount += 1;
                }
            }
        });

        let hint = "Vergleiche deine gelegten Plättchen genau mit den Nachbarknoten von Tag " + state.day + ".";
        if (missingCount > 0 && wrongCount === 0 && prematureCount === 0) {
            hint = `Es fehlen noch ${missingCount} Veränderung(en) an Tag ${state.day + 1}. Prüfe alle direkten Nachbarn der aktiven Viren!`;
        } else if (prematureCount > 0 && missingCount === 0 && wrongCount === 0) {
            hint = `Mindestens ${prematureCount} Knoten ist an Tag ${state.day + 1} noch gar nicht erreichbar (oder durch ein ⊗ blockiert).`;
        } else if (wrongCount > 0) {
            hint = "Bei mindestens einem Knoten stimmt die Farbe bzw. Überlastung (⊗) noch nicht – treffen dort vielleicht beide Viren gleichzeitig ein?";
        }

        setBanner("error", "⚠️", `Tag ${state.day + 1} stimmt noch nicht ganz`, hint);
    }

    function stepForward() {
        const graph = getGraph();
        const { nextState, changed } = simulateStep(state.draft, graph);
        state.day += 1;
        state.history[state.day] = cloneMap(nextState);
        state.draft = cloneMap(nextState);
        state.newlyChanged = changed;
        updateControlsVisibility();
        updateBannerForCurrentState();
        render();
    }

    function stepBackward() {
        if (state.day === 0) return;
        state.day -= 1;
        state.draft = cloneMap(state.history[state.day]);
        state.newlyChanged = new Set();
        updateControlsVisibility();
        updateBannerForCurrentState();
        render();
    }

    function renderEdges(graph) {
        graphEdgesEl.setAttribute("viewBox", "0 0 820 410");
        graphEdgesEl.innerHTML = "";

        const byId = {};
        graph.nodes.forEach((n) => { byId[n.id] = n; });

        graph.edges.forEach(([a, b]) => {
            const na = byId[a];
            const nb = byId[b];
            const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
            line.setAttribute("x1", na.x);
            line.setAttribute("y1", na.y);
            line.setAttribute("x2", nb.x);
            line.setAttribute("y2", nb.y);

            const sa = state.draft[a];
            const sb = state.draft[b];
            let cls = "edge-line";
            if (sa === "off" || sb === "off") {
                cls += " blocked";
            } else if (sa === "blue" && sb === "blue") {
                cls += " active-blue";
            } else if (sa === "red" && sb === "red") {
                cls += " active-red";
            }
            line.setAttribute("class", cls);
            graphEdgesEl.appendChild(line);
        });
    }

    function renderNodesAndStats() {
        const graph = getGraph();
        renderEdges(graph);

        graphNodesEl.innerHTML = "";
        const editable = state.mode === "main"
            ? !state.solved
            : (state.mode === "lab" && state.day === 0);

        let blueCount = 0;
        let redCount = 0;
        let offCount = 0;

        graph.nodes.forEach((n) => {
            const st = state.draft[n.id];
            if (st === "blue") blueCount += 1;
            else if (st === "red") redCount += 1;
            else if (st === "off") offCount += 1;

            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `net-node state-${st}`;
            if (!editable) btn.classList.add("locked");
            if (state.newlyChanged.has(n.id)) btn.classList.add("newly-changed");
            if (state.mode === "main" && state.solved && graph.targets.includes(n.id)) {
                btn.classList.add("highlight-target");
            }

            btn.style.left = `${(n.x / 820) * 100}%`;
            btn.style.top = `${(n.y / 410) * 100}%`;
            btn.setAttribute("aria-label", `Knoten ${n.id}`);

            const idSpan = document.createElement("span");
            idSpan.className = "node-id";
            idSpan.textContent = String(n.id);

            const markSpan = document.createElement("span");
            markSpan.className = "node-mark";
            markSpan.textContent = "⊗";

            btn.appendChild(idSpan);
            btn.appendChild(markSpan);
            btn.addEventListener("click", () => handleNodeClick(n.id));
            graphNodesEl.appendChild(btn);
        });

        dayPillEl.textContent = `Tag ${state.day}`;
        statDayEl.textContent = `Tag ${state.day}`;
        statVirusesEl.textContent = `${blueCount} / ${redCount}`;
        statOffEl.textContent = String(offCount);
        statTotalEl.textContent = `${blueCount + redCount + offCount} / ${graph.nodes.length}`;
    }

    function render() {
        renderNodesAndStats();
    }

    // Events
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
        btn.addEventListener("click", () => initMode(btn.dataset.mode));
    });

    tokenButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            state.tool = btn.dataset.tool;
            tokenButtons.forEach((b) => b.classList.toggle("active", b === btn));
        });
    });

    resetBtn.addEventListener("click", () => initMode(state.mode));
    checkDayBtn.addEventListener("click", checkMainDay);
    nextDayBtn.addEventListener("click", stepForward);
    prevDayBtn.addEventListener("click", stepBackward);

    loadTheme();
    initMode("main");
    if (window.MintLaufzettel) {
        window.MintLaufzettel.enforceStepGuard(7, { homeHref: "../index.html" });
    }
})();
