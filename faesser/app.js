(() => {
    "use strict";

    const MODES = {
        simple: { id: "simple", label: "Übung", barrels: 4, servants: 2 },
        main: { id: "main", label: "Prüfung", barrels: 8, servants: 3 }
    };
    const EXAM_STORAGE_KEY = "minttag_faesser_exam_v1";

    function createEmptyPlan(servants, barrels) {
        return Array.from({ length: servants }, () => Array(barrels).fill(false));
    }

    const state = {
        currentMode: "simple",
        plans: {
            simple: createEmptyPlan(MODES.simple.servants, MODES.simple.barrels),
            main: createEmptyPlan(MODES.main.servants, MODES.main.barrels)
        },
        isSimulating: false,
        simActive: false,
        simSolvedGuess: false,
        poisonedBarrel: null,
        pickedBarrel: null
    };
    let laufzettelCtrl = null;

    // DOM-Elemente
    const storyBtn = document.getElementById("story-btn");
    const storyModal = document.getElementById("story-modal");

    const modeButtons = document.querySelectorAll(".mode-pill");
    const matrixTitleEl = document.getElementById("matrix-title");
    const planTableEl = document.getElementById("plan-table");
    const clearPlanBtn = document.getElementById("clear-plan-btn");
    const simulateBtn = document.getElementById("simulate-btn");

    const resultBannerEl = document.getElementById("result-banner");
    const resultIconEl = document.getElementById("result-icon");
    const resultTitleEl = document.getElementById("result-title");
    const resultDescEl = document.getElementById("result-desc");

    const guessAreaEl = document.getElementById("guess-area");
    const dayCounterEl = document.getElementById("day-counter");
    const servantResultsEl = document.getElementById("servant-results");
    const barrelPickGridEl = document.getElementById("barrel-pick-grid");

    function getMode() {
        return MODES[state.currentMode];
    }

    function getPlan() {
        return state.plans[state.currentMode];
    }

    function hasLockedLaufzettelCode() {
        if (!window.MintLaufzettel) return false;
        const st = window.MintLaufzettel.getState();
        return Boolean(st.entries && st.entries[4] && st.entries[4].code);
    }

    function loadExamData() {
        try {
            const raw = localStorage.getItem(EXAM_STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (_) {
            return null;
        }
    }

    function saveExamData() {
        if (state.currentMode !== "main") return;
        try {
            localStorage.setItem(EXAM_STORAGE_KEY, JSON.stringify({
                plan: state.plans.main,
                poisonedBarrel: state.poisonedBarrel,
                simActive: state.simActive,
                simSolvedGuess: state.simSolvedGuess,
                pickedBarrel: state.pickedBarrel
            }));
        } catch (_) {}
    }

    function setBanner(variant, icon, title, desc) {
        resultBannerEl.className = `result-banner ${variant}`;
        resultIconEl.textContent = icon;
        resultTitleEl.textContent = title;
        resultDescEl.textContent = desc;
    }

    function getBarrelCode(barrelIndex) {
        const { servants } = getMode();
        const plan = getPlan();
        let code = "";
        for (let s = 0; s < servants; s++) {
            code += plan[s][barrelIndex] ? "1" : "0";
        }
        return code;
    }

    function countUniqueColumns() {
        const { barrels } = getMode();
        const seen = new Set();
        for (let b = 0; b < barrels; b++) {
            seen.add(getBarrelCode(b));
        }
        return seen.size;
    }

    function createBarrelSvg(num) {
        return `<svg class="barrel-svg" viewBox="0 0 38 42" width="34" height="38" aria-hidden="true">
            <path d="M9 5 H29 C33 14 33 28 29 37 H9 C5 28 5 14 9 5 Z" fill="#7c4a21" stroke="#c8862b" stroke-width="1.8"/>
            <path d="M7.2 12 H30.8 M6.8 30 H31.2" stroke="#d9a441" stroke-width="2.4" stroke-linecap="round"/>
            <circle cx="19" cy="21" r="9.5" fill="#2c190a" fill-opacity="0.72" stroke="#e5b34c" stroke-width="1.2"/>
            <text x="19" y="25" text-anchor="middle" fill="#fef08a" font-size="12" font-weight="800">${num}</text>
        </svg>`;
    }

    function isExamFrozen() {
        return state.currentMode === "main" && (state.simActive || state.simSolvedGuess);
    }

    function renderModeControls() {
        const { barrels, servants } = getMode();
        const isMain = state.currentMode === "main";
        const frozen = isExamFrozen();

        matrixTitleEl.textContent = isMain
            ? `Prüfung: ${barrels} Fässer & ${servants} Diener (1 Versuch)`
            : `Übung: ${barrels} Fässer & ${servants} Diener`;

        modeButtons.forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.mode === state.currentMode);
        });

        clearPlanBtn.classList.toggle("hidden", isMain && frozen);
        clearPlanBtn.disabled = state.isSimulating || (isMain && frozen);
        simulateBtn.disabled = state.isSimulating || (isMain && frozen);
        simulateBtn.innerHTML = isMain && frozen
            ? '<span aria-hidden="true">🔒</span> Plan festgelegt'
            : '<span aria-hidden="true">⏳</span> 4 Tage vorspulen';
    }

    function renderMatrix() {
        const { barrels, servants } = getMode();
        const plan = getPlan();
        const frozen = isExamFrozen();

        planTableEl.innerHTML = "";

        const thead = document.createElement("thead");
        const groupRow = document.createElement("tr");
        const cornerTop = document.createElement("th");
        cornerTop.className = "corner-top-cell";
        cornerTop.innerHTML = '<span class="corner-emblem" aria-hidden="true">👑</span><span>Trinkplan</span>';
        groupRow.appendChild(cornerTop);

        const barrelsGroupTh = document.createElement("th");
        barrelsGroupTh.className = "barrels-group-head";
        barrelsGroupTh.colSpan = barrels;
        barrelsGroupTh.innerHTML = `<span>Fässer (Nr. 1 bis ${barrels})</span> <span class="axis-arrow" aria-hidden="true">→</span>`;
        groupRow.appendChild(barrelsGroupTh);
        thead.appendChild(groupRow);

        const headRow = document.createElement("tr");
        const servantHeadTh = document.createElement("th");
        servantHeadTh.className = "servant-col-head";
        servantHeadTh.innerHTML = '<span>Diener</span> <span class="axis-arrow" aria-hidden="true">↓</span>';
        headRow.appendChild(servantHeadTh);

        for (let b = 0; b < barrels; b++) {
            const th = document.createElement("th");
            th.className = "barrel-head";
            th.innerHTML = `${createBarrelSvg(b + 1)}<span class="barrel-sub">Fass ${b + 1}</span>`;
            headRow.appendChild(th);
        }
        thead.appendChild(headRow);
        planTableEl.appendChild(thead);

        const tbody = document.createElement("tbody");
        for (let s = 0; s < servants; s++) {
            const tr = document.createElement("tr");
            const th = document.createElement("th");
            th.className = "servant-row-head";

            const drankCount = plan[s].filter(Boolean).length;
            const labelWrap = document.createElement("div");
            labelWrap.className = "servant-label";
            labelWrap.innerHTML =
                `<span class="servant-avatar" aria-hidden="true">${s + 1}</span>` +
                `<div class="servant-meta">` +
                `<span class="servant-name">Diener ${s + 1}</span>` +
                `<span class="servant-count">${drankCount} ${drankCount === 1 ? "Fass" : "Fässer"}</span>` +
                `</div>`;
            th.appendChild(labelWrap);
            tr.appendChild(th);

            for (let b = 0; b < barrels; b++) {
                const td = document.createElement("td");
                const checked = plan[s][b];
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "cell-btn" + (checked ? " checked" : "");
                btn.disabled = frozen;
                btn.innerHTML = checked
                    ? '<span class="cup-icon" aria-hidden="true">🍷</span>'
                    : '<span class="empty-dot" aria-hidden="true">+</span>';
                btn.setAttribute(
                    "aria-label",
                    `Diener ${s + 1}, Fass ${b + 1}: ${checked ? "probiert" : "probiert nicht"}`
                );
                btn.setAttribute("aria-pressed", String(checked));
                btn.addEventListener("click", () => toggleCell(s, b));

                td.appendChild(btn);
                tr.appendChild(td);
            }
            tbody.appendChild(tr);
        }

        planTableEl.appendChild(tbody);
    }

    function renderSimulationArea() {
        if (!state.simActive) {
            guessAreaEl.classList.add("hidden");
            return;
        }

        guessAreaEl.classList.remove("hidden");
        const { barrels, servants } = getMode();
        const plan = getPlan();
        const isPractice = state.currentMode === "simple";

        servantResultsEl.innerHTML = "";
        for (let s = 0; s < servants; s++) {
            const isSick = plan[s][state.poisonedBarrel];
            const pill = document.createElement("div");
            pill.className = `servant-result-pill ${isSick ? "sick" : "healthy"}`;
            pill.textContent = isSick
                ? `Diener ${s + 1}: 🤢 Ausschlag!`
                : `Diener ${s + 1}: 😊 Gesund`;
            servantResultsEl.appendChild(pill);
        }

        barrelPickGridEl.innerHTML = "";
        for (let b = 0; b < barrels; b++) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "barrel-pick-btn";
            btn.textContent = `Fass ${b + 1}`;
            btn.disabled = state.simSolvedGuess;

            if (state.simSolvedGuess) {
                if (isPractice) {
                    if (b === state.poisonedBarrel) {
                        btn.classList.add("correct");
                    } else if (b === state.pickedBarrel) {
                        btn.classList.add("wrong");
                    }
                } else if (b === state.pickedBarrel) {
                    btn.classList.add("correct");
                }
            }

            btn.addEventListener("click", () => submitBarrelGuess(b));
            barrelPickGridEl.appendChild(btn);
        }
    }

    function renderAll() {
        renderModeControls();
        renderMatrix();
        renderSimulationArea();
    }

    // --- Aktionen ---
    function toggleCell(servantIndex, barrelIndex) {
        if (state.isSimulating || isExamFrozen()) return;
        const plan = getPlan();
        plan[servantIndex][barrelIndex] = !plan[servantIndex][barrelIndex];
        state.simActive = false;
        state.simSolvedGuess = false;
        if (state.currentMode === "main") saveExamData();
        renderAll();
    }

    function clearCurrentPlan() {
        if (state.isSimulating || isExamFrozen()) return;
        const { servants, barrels } = getMode();
        state.plans[state.currentMode] = createEmptyPlan(servants, barrels);
        state.simActive = false;
        state.simSolvedGuess = false;
        if (state.currentMode === "main") saveExamData();
        setBanner(
            "neutral",
            "🍷",
            "Plan geleert!",
            "Tippe auf die Felder, um deinen neuen Trink-Plan anzulegen."
        );
        renderAll();
    }

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    async function startSimulation() {
        if (state.isSimulating || isExamFrozen()) return;
        state.isSimulating = true;

        const { barrels } = getMode();
        if (state.currentMode === "simple") {
            state.poisonedBarrel = Math.floor(Math.random() * barrels);
        } else if (state.poisonedBarrel === null) {
            state.poisonedBarrel = Math.floor(Math.random() * barrels);
        }
        state.pickedBarrel = null;
        state.simSolvedGuess = false;
        state.simActive = false;
        if (state.currentMode === "main") {
            saveExamData();
        }
        renderAll();

        setBanner("info", "⏳", "Tag 1: Alle Diener probieren …", "Dein Trink-Plan wird ausgeführt.");
        await sleep(260);
        setBanner("info", "⏳", "Tag 2: Wir spulen vor …", "Noch zeigt das Gift keine Wirkung.");
        await sleep(260);
        setBanner("info", "⏳", "Tag 3: Fast geschafft …", "Morgen ist das große Fest!");
        await sleep(260);

        state.isSimulating = false;
        state.simActive = true;
        if (state.currentMode === "main") {
            saveExamData();
        }
        dayCounterEl.textContent = "Tag 4: Auswertung!";

        setBanner(
            "info",
            "🔍",
            "Tag 4 ist da! Schau dir die Diener an:",
            "Welches Fass passt genau zu den kranken und gesunden Dienern?"
        );
        renderAll();
    }

    function submitBarrelGuess(barrelIndex) {
        if (!state.simActive || state.simSolvedGuess) return;
        state.pickedBarrel = barrelIndex;
        state.simSolvedGuess = true;

        const { barrels } = getMode();
        const uniqueCols = countUniqueColumns();
        const redundancies = barrels - uniqueCols;
        const won = barrelIndex === state.poisonedBarrel;

        if (state.currentMode === "main") {
            saveExamData();
            let code = "";
            if (window.MintEinlogg && window.MintLaufzettel) {
                if (redundancies === 0 && won) {
                    code = window.MintEinlogg.generateCode(4, true, 0);
                } else if (redundancies === 0 && !won) {
                    code = window.MintEinlogg.generateCode(4, true, 1);
                } else if (won) {
                    code = window.MintEinlogg.generateCode(4, false, Math.min(7, redundancies));
                } else {
                    code = window.MintEinlogg.generateCode(4, false, 10);
                }
                window.MintLaufzettel.recordResult(4, {
                    code,
                    summary: `Fass ${barrelIndex + 1} gewählt`,
                });
            }

            setBanner(
                "info",
                "🔒",
                `Prüfung abgeschlossen! Code: ${code}`,
                "Euer Ergebnis wurde unten im Laufzettel gespeichert. Zeigt den Code der Lehrkraft!"
            );
            renderAll();
            if (laufzettelCtrl) laufzettelCtrl.refresh();
            return;
        }

        // Übungs-Modus (4x2): sofortiges pädagogisches Feedback
        const isPlanUnique = redundancies === 0;
        if (won) {
            if (isPlanUnique) {
                setBanner(
                    "success",
                    "🎉",
                    `Richtig! Fass ${barrelIndex + 1} war vergiftet – und dein Plan ist zu 100 % sicher!`,
                    "Wenn du dich sicher fühlst, wechsle oben auf „Prüfung (8×3 · 1 Versuch)“."
                );
            } else {
                setBanner(
                    "info",
                    "🍀",
                    `Treffer! Fass ${barrelIndex + 1} war vergiftet – aber es gibt noch ${redundancies} doppelte Spalte(n).`,
                    "Versuche in der Übung einen Plan ohne doppelte Spalten zu bauen!"
                );
            }
        } else {
            const pickedCode = getBarrelCode(barrelIndex);
            const realCode = getBarrelCode(state.poisonedBarrel);
            if (pickedCode === realCode) {
                setBanner(
                    "error",
                    "❌",
                    `Verwechselt! Es war Fass ${state.poisonedBarrel + 1} (nicht Fass ${barrelIndex + 1}).`,
                    "Beide Fässer hatten genau dasselbe Muster in deinem Plan!"
                );
            } else {
                setBanner(
                    "error",
                    "❌",
                    `Knapp daneben: Vergiftet war Fass ${state.poisonedBarrel + 1}.`,
                    `Vergleiche die kranken/gesunden Diener noch einmal mit der Spalte von Fass ${state.poisonedBarrel + 1}.`
                );
            }
        }

        renderAll();
    }

    function switchMode(modeId, fromSaved = false) {
        if (state.isSimulating || !MODES[modeId]) return;
        if (modeId === state.currentMode && !fromSaved) return;

        if (state.currentMode === "main" && modeId === "simple" && (state.simActive || state.simSolvedGuess) && !state.simSolvedGuess) {
            setBanner("error", "⏳", "Bitte erst Fass auswählen!", "Schließe die laufende Auswertung in der Prüfung zuerst ab.");
            return;
        }

        if (modeId === "main" && !fromSaved) {
            const saved = loadExamData();
            if (!saved) {
                const ok = window.confirm(
                    "Prüfungs-Modus (8×3) starten?\n\nIm Prüfungs-Modus habt ihr genau 1 Versuch (nach ‚4 Tage vorspulen‘ steht euer Trinkplan fest)."
                );
                if (!ok) return;
                state.poisonedBarrel = Math.floor(Math.random() * MODES.main.barrels);
                state.currentMode = "main";
                state.simActive = false;
                state.simSolvedGuess = false;
                state.pickedBarrel = null;
                saveExamData();
            } else {
                loadSavedExamState(saved);
            }
        } else if (modeId === "main" && fromSaved) {
            const saved = loadExamData();
            if (saved) loadSavedExamState(saved);
        } else {
            state.currentMode = "simple";
            state.simActive = false;
            state.simSolvedGuess = false;
            state.pickedBarrel = null;
        }

        if (state.currentMode === "main") {
            if (state.simSolvedGuess && hasLockedLaufzettelCode()) {
                const code = window.MintLaufzettel.getState().entries[4].code;
                setBanner(
                    "info",
                    "🔒",
                    `Prüfung abgeschlossen! Code: ${code}`,
                    "Euer Ergebnis wurde unten im Laufzettel gespeichert. Zeigt den Code der Lehrkraft!"
                );
            } else if (state.simActive) {
                setBanner(
                    "info",
                    "🔍",
                    "Tag 4 ist da! Schau dir die Diener an:",
                    "Welches Fass passt genau zu den kranken und gesunden Dienern?"
                );
            } else {
                setBanner(
                    "neutral",
                    "🎯",
                    "Prüfungs-Modus (8 Fässer · 3 Diener · 1 Versuch)",
                    "Erstelle deinen Trinkplan und spule dann 4 Tage vor."
                );
            }
        } else {
            setBanner(
                "neutral",
                "🍷",
                "Übung gewählt (4 Fässer, 2 Diener)",
                "Lege fest, welcher Diener aus welchen Fässern probiert, und spule dann 4 Tage vor."
            );
        }

        renderAll();
    }

    function loadSavedExamState(saved) {
        state.currentMode = "main";
        if (Array.isArray(saved.plan) && saved.plan.length === MODES.main.servants) {
            state.plans.main = saved.plan;
        }
        state.poisonedBarrel = typeof saved.poisonedBarrel === "number"
            ? saved.poisonedBarrel
            : Math.floor(Math.random() * MODES.main.barrels);
        state.simActive = Boolean(saved.simActive);
        state.simSolvedGuess = Boolean(saved.simSolvedGuess);
        state.pickedBarrel = typeof saved.pickedBarrel === "number" ? saved.pickedBarrel : null;
    }

    // --- Event Listener ---
    modeButtons.forEach((btn) => {
        btn.addEventListener("click", () => switchMode(btn.dataset.mode, false));
    });

    clearPlanBtn.addEventListener("click", clearCurrentPlan);
    simulateBtn.addEventListener("click", startSimulation);

    storyBtn.addEventListener("click", () => storyModal.classList.remove("hidden"));
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const id = btn.getAttribute("data-close-modal");
            document.getElementById(id).classList.add("hidden");
        });
    });
    storyModal.addEventListener("click", (e) => {
        if (e.target === storyModal) storyModal.classList.add("hidden");
    });

    // Start
    document.documentElement.setAttribute("data-theme", "light");
    if (window.MintLaufzettel) {
        window.MintLaufzettel.enforceStepGuard(4, { homeHref: "../index.html" });
    }
    if (loadExamData()) {
        switchMode("main", true);
    } else {
        renderAll();
    }
    if (window.MintLaufzettel) {
        laufzettelCtrl = window.MintLaufzettel.mountStationBar({
            stepNumber: 4,
            mountInsideSelector: ".app-shell",
            homeHref: "../index.html",
        });
    }
})();
