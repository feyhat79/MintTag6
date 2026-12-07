(() => {
    "use strict";

    const DEVICES = [
        { id: "laptop", name: "Computer" },
        { id: "washer", name: "Waschmaschine" },
        { id: "tv", name: "Fernseher" },
        { id: "coffee", name: "Kaffeemaschine" },
        { id: "vacuum", name: "Staubsauger" }
    ];

    // Übungs-Verkabelung (absichtlich anders als in der Prüfung!)
    const PRACTICE_SWITCHES = {
        A: { id: "A", color: "#f97316", targets: ["laptop", "washer"] },
        B: { id: "B", color: "#3b82f6", targets: ["washer", "tv", "vacuum"] },
        C: { id: "C", color: "#16a34a", targets: ["laptop", "coffee"] },
        D: { id: "D", color: "#eab308", targets: ["coffee", "vacuum"] },
        E: { id: "E", color: "#dc2626", targets: ["washer", "tv", "coffee"] }
    };

    // Prüfungs-Verkabelung (exakte Original-Aufgabe)
    const EXAM_SWITCHES = {
        A: { id: "A", color: "#f97316", targets: ["tv", "coffee", "vacuum"] },
        B: { id: "B", color: "#3b82f6", targets: ["laptop", "washer", "coffee"] },
        C: { id: "C", color: "#16a34a", targets: ["laptop", "tv", "vacuum"] },
        D: { id: "D", color: "#eab308", targets: ["washer", "tv"] },
        E: { id: "E", color: "#dc2626", targets: ["tv", "vacuum"] }
    };

    const EXAM_STORAGE_KEY = "minttag_geraete_exam_v1";

    const PRESETS = {
        intro: {
            id: "intro",
            title: "Übung: Nur den Fernseher einschalten",
            goalText: "Ziel: Am Ende soll <strong>nur der Fernseher</strong> eingeschaltet sein (Übung mit eigener Verkabelung).",
            targets: { laptop: false, washer: false, tv: true, coffee: false, vacuum: false }
        },
        random: {
            id: "random",
            title: "Übung: Zufälliges Ziel",
            goalText: "",
            targets: { laptop: false, washer: false, tv: false, coffee: false, vacuum: false }
        },
        main: {
            id: "main",
            title: "Prüfung (Blind · 1 Versuch): Fernseher & Kaffeemaschine",
            goalText: "Ziel: Am Ende sollen <strong>nur der Fernseher und die Kaffeemaschine</strong> eingeschaltet sein (ohne Live-Licht!).",
            targets: { laptop: false, washer: false, tv: true, coffee: true, vacuum: false }
        }
    };

    const state = {
        currentMode: "intro", // "intro" | "random" | "main"
        presses: { A: 0, B: 0, C: 0, D: 0, E: 0 },
        hoverSwitch: null,
        pulseSwitch: null,
        pulseTimer: null,
        examLocked: false
    };
    let laufzettelCtrl = null;

    const storyBtn = document.getElementById("story-btn");
    const storyModal = document.getElementById("story-modal");

    const modeButtons = document.querySelectorAll(".mode-pill");
    const switchButtons = document.querySelectorAll(".switch-btn");
    const newRandomBtn = document.getElementById("new-random-btn");
    const resetBtn = document.getElementById("reset-btn");

    const circuitTitleEl = document.getElementById("circuit-title");
    const circuitGoalTextEl = document.getElementById("circuit-goal-text");
    const circuitBoardEl = document.getElementById("circuit-board");
    const wiringSvgEl = document.getElementById("wiring-svg");
    const devicesRowEl = document.getElementById("devices-row");

    const resultBannerEl = document.getElementById("result-banner");
    const resultIconEl = document.getElementById("result-icon");
    const resultTitleEl = document.getElementById("result-title");
    const resultDescEl = document.getElementById("result-desc");
    const lockCircuitBtn = document.getElementById("lock-circuit-btn");

    function getActiveSwitches() {
        return state.currentMode === "main" ? EXAM_SWITCHES : PRACTICE_SWITCHES;
    }

    function getLevel() {
        return PRESETS[state.currentMode];
    }

    function hasLockedLaufzettelCode() {
        if (!window.MintLaufzettel) return false;
        const st = window.MintLaufzettel.getState();
        return Boolean(st.entries && st.entries[7] && st.entries[7].code);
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
                presses: state.presses,
                examLocked: state.examLocked
            }));
        } catch (_) {}
    }

    function getDeviceState() {
        const switches = getActiveSwitches();
        const result = { laptop: false, washer: false, tv: false, coffee: false, vacuum: false };
        Object.keys(switches).forEach((swKey) => {
            if (state.presses[swKey] % 2 === 1) {
                switches[swKey].targets.forEach((devId) => {
                    result[devId] = !result[devId];
                });
            }
        });
        return result;
    }

    function generateRandomChallenge() {
        const keys = ["A", "B", "C", "D", "E"];
        let targets = null;
        let onNames = [];

        while (!targets || onNames.length === 0 || onNames.length === 5) {
            const combo = {};
            keys.forEach((k) => {
                combo[k] = Math.random() < 0.5;
            });
            targets = { laptop: false, washer: false, tv: false, coffee: false, vacuum: false };
            keys.forEach((k) => {
                if (combo[k]) {
                    PRACTICE_SWITCHES[k].targets.forEach((d) => {
                        targets[d] = !targets[d];
                    });
                }
            });
            onNames = DEVICES.filter((d) => targets[d.id]).map((d) => d.name);
        }

        PRESETS.random.targets = targets;
        const formatted = onNames.length === 1
            ? onNames[0]
            : `${onNames.slice(0, -1).join(", ")} und ${onNames[onNames.length - 1]}`;
        PRESETS.random.goalText = `Ziel: Am Ende sollen nur <strong>${formatted}</strong> eingeschaltet sein.`;
    }

    function createDeviceSvg(devId, isOn) {
        const screenFill = isOn ? "#22d3ee" : "#334155";
        const screenGlow = isOn ? 'stroke="#67e8f9" stroke-width="2"' : 'stroke="#0f172a" stroke-width="2"';

        if (devId === "laptop") {
            return `<svg class="device-svg" viewBox="0 0 84 70" aria-hidden="true">
                <rect x="16" y="12" width="52" height="34" rx="4" fill="#475569" stroke="#0f172a" stroke-width="2"/>
                <rect x="21" y="17" width="42" height="24" rx="2" fill="${screenFill}" ${screenGlow}/>
                <polygon points="10,48 74,48 80,60 4,60" fill="#cbd5e1" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/>
                <line x1="18" y1="53" x2="66" y2="53" stroke="#64748b" stroke-width="2" stroke-dasharray="4 3"/>
            </svg>`;
        }

        if (devId === "washer") {
            const ledColor = isOn ? "#22c55e" : "#475569";
            return `<svg class="device-svg" viewBox="0 0 84 70" aria-hidden="true">
                <rect x="18" y="8" width="48" height="56" rx="5" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/>
                <line x1="18" y1="20" x2="66" y2="20" stroke="#475569" stroke-width="1.6"/>
                <circle cx="28" cy="14" r="2.5" fill="${ledColor}"/>
                <circle cx="54" cy="14" r="2.5" fill="#475569"/>
                <circle cx="42" cy="40" r="14" fill="#94a3b8" stroke="#0f172a" stroke-width="2"/>
                <g class="washer-drum">
                    <circle cx="42" cy="40" r="10" fill="${isOn ? "#38bdf8" : "#64748b"}"/>
                    <path d="M35 37 Q42 33 49 39" fill="none" stroke="#e0f2fe" stroke-width="2.2" stroke-linecap="round"/>
                </g>
            </svg>`;
        }

        if (devId === "tv") {
            return `<svg class="device-svg" viewBox="0 0 84 70" aria-hidden="true">
                <rect x="10" y="10" width="64" height="42" rx="4" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
                <rect x="15" y="15" width="54" height="32" rx="2" fill="${screenFill}" ${screenGlow}/>
                <rect x="36" y="52" width="12" height="7" fill="#334155"/>
                <rect x="26" y="58" width="32" height="5" rx="2.5" fill="#0f172a"/>
            </svg>`;
        }

        if (devId === "coffee") {
            const led = isOn ? "#ef4444" : "#475569";
            const steam = isOn
                ? `<g class="coffee-steam" stroke="#e2e8f0" stroke-width="2" fill="none" stroke-linecap="round">
                       <path d="M38 42 Q35 37 38 33"/>
                       <path d="M46 42 Q49 37 46 33"/>
                   </g>`
                : "";
            return `<svg class="device-svg" viewBox="0 0 84 70" aria-hidden="true">
                <rect x="20" y="12" width="44" height="50" rx="5" fill="#334155" stroke="#0f172a" stroke-width="2"/>
                <rect x="24" y="16" width="36" height="12" rx="2" fill="#1e293b"/>
                <circle cx="54" cy="22" r="2.8" fill="${led}"/>
                <rect x="28" y="32" width="28" height="24" rx="2" fill="#0f172a"/>
                ${steam}
                <path d="M34 45 H50 L48 54 H36 Z" fill="#ffffff" stroke="#475569" stroke-width="1.4"/>
            </svg>`;
        }

        const wind = isOn
            ? `<path d="M12 48 H20 M10 53 H18" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>`
            : "";
        return `<svg class="device-svg" viewBox="0 0 84 70" aria-hidden="true">
            <g class="vacuum-body">
                <path d="M34 48 C34 32 54 32 54 48 L50 56 H38 Z" fill="#dc2626" stroke="#0f172a" stroke-width="2"/>
                <circle cx="48" cy="54" r="6" fill="#475569" stroke="#0f172a" stroke-width="2"/>
                <path d="M42 36 C40 18 28 16 24 30 L18 52" fill="none" stroke="#94a3b8" stroke-width="3.5" stroke-linecap="round"/>
                <polygon points="10,54 24,49 26,57 12,58" fill="#334155" stroke="#0f172a" stroke-width="1.6"/>
                ${wind}
            </g>
        </svg>`;
    }

    function setBanner(variant, icon, title, desc) {
        resultBannerEl.className = `result-banner ${variant}`;
        resultIconEl.textContent = icon;
        resultTitleEl.textContent = title;
        resultDescEl.textContent = desc;
    }

    function renderDevices() {
        const current = getDeviceState();
        const isBlind = state.currentMode === "main";

        devicesRowEl.innerHTML = "";

        DEVICES.forEach((dev) => {
            const isOn = isBlind ? false : current[dev.id];

            const card = document.createElement("div");
            card.className = "device-card";
            card.dataset.device = dev.id;
            if (isOn) card.classList.add("is-on");

            card.innerHTML = `
                ${createDeviceSvg(dev.id, isOn)}
                <span class="device-name">${dev.name}</span>
                <span class="state-pill ${isBlind ? "off" : (isOn ? "on" : "off")}">${isBlind ? "Verdeckt (?)" : (isOn ? "EIN" : "AUS")}</span>
            `;

            devicesRowEl.appendChild(card);
        });

        requestAnimationFrame(drawWires);
    }

    function drawWires() {
        const SVG_NS = "http://www.w3.org/2000/svg";
        const switches = getActiveSwitches();
        const boardRect = circuitBoardEl.getBoundingClientRect();
        wiringSvgEl.setAttribute("viewBox", `0 0 ${boardRect.width} ${boardRect.height}`);
        wiringSvgEl.innerHTML = "";

        Object.values(switches).forEach((sw) => {
            const swEl = circuitBoardEl.querySelector(`.switch-btn[data-switch="${sw.id}"]`);
            if (!swEl) return;
            const swRect = swEl.getBoundingClientRect();
            const isTop = sw.id === "A" || sw.id === "B" || sw.id === "C";
            const isActive = state.presses[sw.id] % 2 === 1;

            const x1 = swRect.left - boardRect.left + swRect.width / 2;
            const y1 = isTop
                ? swRect.bottom - boardRect.top - 4
                : swRect.top - boardRect.top + 4;

            const group = document.createElementNS(SVG_NS, "g");
            group.setAttribute("data-switch", sw.id);
            group.style.color = sw.color;

            sw.targets.forEach((devId) => {
                const devEl = circuitBoardEl.querySelector(`.device-card[data-device="${devId}"]`);
                if (!devEl) return;
                const devRect = devEl.getBoundingClientRect();
                const x2 = devRect.left - boardRect.left + devRect.width / 2;
                const y2 = isTop
                    ? devRect.top - boardRect.top + 4
                    : devRect.bottom - boardRect.top - 4;

                const pathData = `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`;

                const wirePath = document.createElementNS(SVG_NS, "path");
                wirePath.setAttribute("d", pathData);
                wirePath.setAttribute("stroke", sw.color);
                wirePath.setAttribute("class", "wire-line");
                group.appendChild(wirePath);

                if (isActive && state.currentMode !== "main") {
                    const corePath = document.createElementNS(SVG_NS, "path");
                    corePath.setAttribute("d", pathData);
                    corePath.setAttribute("class", "wire-core");
                    group.appendChild(corePath);

                    const duration = "3.3s";
                    const offsets = ["0s", "-1.1s", "-2.2s"];
                    offsets.forEach((beginOffset) => {
                        const particleGroup = document.createElementNS(SVG_NS, "g");

                        const glow = document.createElementNS(SVG_NS, "circle");
                        glow.setAttribute("r", "2.4");
                        glow.setAttribute("class", "wire-particle-glow");

                        const dot = document.createElementNS(SVG_NS, "circle");
                        dot.setAttribute("r", "1.45");
                        dot.setAttribute("class", "wire-particle");

                        const motion = document.createElementNS(SVG_NS, "animateMotion");
                        motion.setAttribute("dur", duration);
                        motion.setAttribute("repeatCount", "indefinite");
                        motion.setAttribute("begin", beginOffset);
                        motion.setAttribute("path", pathData);

                        const fade = document.createElementNS(SVG_NS, "animate");
                        fade.setAttribute("attributeName", "opacity");
                        fade.setAttribute("values", "0;1;1;0");
                        fade.setAttribute("keyTimes", "0;0.14;0.86;1");
                        fade.setAttribute("dur", duration);
                        fade.setAttribute("repeatCount", "indefinite");
                        fade.setAttribute("begin", beginOffset);

                        particleGroup.appendChild(glow);
                        particleGroup.appendChild(dot);
                        particleGroup.appendChild(motion);
                        particleGroup.appendChild(fade);
                        group.appendChild(particleGroup);
                    });
                }
            });

            wiringSvgEl.appendChild(group);
        });

        updateWireHighlights();
    }

    function updateWireHighlights() {
        const focusSwitch = state.hoverSwitch || state.pulseSwitch;
        wiringSvgEl.querySelectorAll(".wire-group, g[data-switch]").forEach((group) => {
            const id = group.getAttribute("data-switch");
            const isActive = state.presses[id] % 2 === 1;
            const classes = ["wire-group"];
            if (isActive && state.currentMode !== "main") classes.push("is-active");
            if (state.pulseSwitch === id && state.currentMode !== "main") classes.push("is-pulse");
            if (focusSwitch) {
                if (focusSwitch === id) {
                    classes.push("is-highlighted");
                } else if (!isActive || state.currentMode === "main") {
                    classes.push("is-dimmed");
                }
            }
            group.setAttribute("class", classes.join(" "));
        });
    }

    function renderSwitches() {
        const isLockedExam = state.currentMode === "main" && state.examLocked;
        switchButtons.forEach((btn) => {
            const id = btn.dataset.switch;
            const count = state.presses[id];
            const isOdd = count % 2 === 1;
            const countEl = document.getElementById(`count-${id}`);
            countEl.textContent = isOdd ? "EIN" : "AUS";
            btn.classList.toggle("is-odd", isOdd);
            btn.disabled = isLockedExam;
            btn.setAttribute("aria-pressed", String(isOdd));
        });
    }

    function updateStatusAndBanner() {
        const level = getLevel();
        const switches = getActiveSwitches();
        const current = getDeviceState();
        const activeKeys = Object.keys(switches).filter((k) => state.presses[k] % 2 === 1);
        const totalPresses = Object.values(state.presses).reduce((a, b) => a + b, 0);
        const onDevices = DEVICES.filter((d) => current[d.id]).map((d) => d.name);
        const isBlind = state.currentMode === "main";

        if (lockCircuitBtn) {
            lockCircuitBtn.classList.toggle("hidden", !isBlind || state.examLocked);
        }
        resetBtn.classList.toggle("hidden", isBlind && state.examLocked);
        resetBtn.disabled = isBlind && state.examLocked;

        if (isBlind) {
            if (state.examLocked) {
                const code = hasLockedLaufzettelCode()
                    ? window.MintLaufzettel.getState().entries[7].code
                    : "–";
                setBanner(
                    "info",
                    "🔒",
                    `Prüfung abgeschlossen! Code: ${code}`,
                    `Eingeloggte Knöpfe: ${activeKeys.length > 0 ? activeKeys.join(", ") : "Keine"}. Zeige den Code unten auf dem Laufzettel der Lehrkraft!`
                );
            } else {
                setBanner(
                    "neutral",
                    "🎯",
                    activeKeys.length > 0
                        ? `Ausgewählte Knöpfe: ${activeKeys.join(" + ")}`
                        : "Prüfungs-Modus (Blind · 1 Versuch)",
                    "Zähle anhand der farbigen Kabel selbst mit und logge deine Schaltung danach fest ein."
                );
            }
            return;
        }

        const solved = DEVICES.every((d) => current[d.id] === level.targets[d.id]);
        if (solved) {
            setBanner(
                "success",
                "🎉",
                `Geschafft! Mit ${activeKeys.join(" + ")} stimmt die Übungs-Schaltung!`,
                "Probiere noch ein neues Übungsziel oder wechsle in die Prüfung (Blind), wenn du bereit bist."
            );
            return;
        }

        if (totalPresses === 0) {
            setBanner(
                "neutral",
                "🔌",
                "Zu Beginn sind alle 5 Geräte ausgeschaltet!",
                "Tippe auf die Knöpfe A–E und beobachte die Übungs-Verkabelung. (Achtung: In der Prüfung liegen andere Kabel!)"
            );
            return;
        }

        setBanner(
            "info",
            "⚡",
            `Aktuell eingeschaltet: ${onDevices.length > 0 ? onDevices.join(", ") : "Kein Gerät"}`,
            `Aktive Knöpfe: ${activeKeys.length > 0 ? activeKeys.join(", ") : "Keine"}.`
        );
    }

    function renderModeControls() {
        const level = getLevel();
        circuitTitleEl.textContent = level.title;
        circuitGoalTextEl.innerHTML = level.goalText;
        newRandomBtn.classList.toggle("hidden", state.currentMode === "main");

        modeButtons.forEach((btn) => {
            const isPracticeBtn = btn.dataset.mode === "intro";
            const active = isPracticeBtn ? state.currentMode !== "main" : state.currentMode === "main";
            btn.classList.toggle("active", active);
        });
    }

    function renderAll() {
        renderModeControls();
        renderSwitches();
        renderDevices();
        updateStatusAndBanner();
    }

    function resetPresses() {
        if (state.currentMode === "main" && state.examLocked) return;
        Object.keys(state.presses).forEach((k) => {
            state.presses[k] = 0;
        });
        state.pulseSwitch = null;
        if (state.currentMode === "main") saveExamData();
        renderAll();
    }

    function switchMode(modeId, fromSaved = false) {
        if (modeId === "main") {
            const saved = loadExamData();
            if (!fromSaved && !saved) {
                const ok = window.confirm(
                    "Prüfungs-Modus (Blind · 1 Versuch) starten?\n\nIn der Prüfung liegen andere Kabel als in der Übung und die Geräte bleiben verdeckt. Nach dem Einloggen steht dein Ergebnis fest."
                );
                if (!ok) return;
            }
            state.currentMode = "main";
            if (saved && saved.presses) {
                state.presses = { A: 0, B: 0, C: 0, D: 0, E: 0, ...saved.presses };
                state.examLocked = Boolean(saved.examLocked);
            } else {
                state.presses = { A: 0, B: 0, C: 0, D: 0, E: 0 };
                state.examLocked = false;
                saveExamData();
            }
            state.pulseSwitch = null;
            renderAll();
            return;
        }

        if (state.currentMode === "main" && !state.examLocked) {
            // Während ungeloggter Prüfung darf man zurück? Lieber sperren oder nur mit Warnung, damit man nicht in die Prüfung spickt (allerdings sind Übungs-Kabel eh anders!)
        }

        state.currentMode = modeId === "random" ? "random" : "intro";
        if (state.currentMode === "random" && !PRESETS.random.goalText) {
            generateRandomChallenge();
        }
        state.presses = { A: 0, B: 0, C: 0, D: 0, E: 0 };
        state.pulseSwitch = null;
        renderAll();
    }

    switchButtons.forEach((btn) => {
        const id = btn.dataset.switch;
        btn.addEventListener("click", () => {
            if (state.currentMode === "main" && state.examLocked) return;
            state.presses[id] += 1;
            state.pulseSwitch = id;
            if (state.pulseTimer) clearTimeout(state.pulseTimer);
            state.pulseTimer = setTimeout(() => {
                state.pulseSwitch = null;
                updateWireHighlights();
            }, 460);
            if (state.currentMode === "main") saveExamData();
            renderAll();
        });

        btn.addEventListener("mouseenter", () => {
            state.hoverSwitch = id;
            updateWireHighlights();
        });
        btn.addEventListener("mouseleave", () => {
            if (state.hoverSwitch === id) {
                state.hoverSwitch = null;
                updateWireHighlights();
            }
        });
    });

    modeButtons.forEach((btn) => {
        btn.addEventListener("click", () => switchMode(btn.dataset.mode, false));
    });

    newRandomBtn.addEventListener("click", () => {
        if (state.currentMode === "main") return;
        generateRandomChallenge();
        state.currentMode = "random";
        resetPresses();
    });

    if (lockCircuitBtn) {
        lockCircuitBtn.addEventListener("click", () => {
            if (state.currentMode !== "main" || state.examLocked) return;
            if (!window.MintEinlogg || !window.MintLaufzettel) return;

            const activeCount = Object.values(state.presses).filter((c) => c % 2 === 1).length;
            if (activeCount === 0) {
                const okEmpty = window.confirm("Du hast noch keinen Knopf ausgewählt. Wirklich einloggen?");
                if (!okEmpty) return;
            }

            const current = getDeviceState();
            const targets = PRESETS.main.targets;
            const wrongCount = DEVICES.filter((d) => current[d.id] !== targets[d.id]).length;
            const exact = wrongCount === 0;
            const code = window.MintEinlogg.generateCode(7, exact, wrongCount);

            state.examLocked = true;
            saveExamData();
            window.MintLaufzettel.recordResult(7, {
                code,
                summary: "Schaltung eingeloggt",
            });
            renderAll();
            if (laufzettelCtrl) laufzettelCtrl.refresh();
        });
    }

    resetBtn.addEventListener("click", resetPresses);
    window.addEventListener("resize", drawWires);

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
        window.MintLaufzettel.enforceStepGuard(5, { homeHref: "../index.html" });
    }

    if (loadExamData()) {
        switchMode("main", true);
    } else {
        renderAll();
    }

    if (window.MintLaufzettel) {
        laufzettelCtrl = window.MintLaufzettel.mountStationBar({
            stepNumber: 5,
            mountInsideSelector: ".app-shell",
            homeHref: "../index.html",
        });
    }
})();
