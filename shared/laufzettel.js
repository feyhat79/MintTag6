/**
 * Gemeinsamer Digitaler Laufzettel & Ablauf-Steuerung für MINT-Tag Klasse 6.
 * Speichert Gruppenfortschritt, Einlogg-Codes und Freischaltungen in localStorage.
 */
(function (global) {
    "use strict";

    const STORAGE_KEY = "minttag_laufzettel_v2";
    const TEACHER_PIN = "2026";
    // Für Testzwecke vor dem MINT-Tag auf true; am MINT-Tag auf false setzen
    const ENABLE_TEST_RESET = true;

    const STEPS = [
        {
            step: 1,
            stationId: 1,
            key: "karten",
            prefix: "K1",
            title: "Kartensortierung",
            shortTitle: "1. Kartensortierung",
            mode: "Analog · K1-Code",
            kind: "digital",
            href: "karten/index.html",
            handoverHint: "Sortiert den echten Kartenstapel auf dem Tisch und tragt eure gezählten Durchläufe unten ein, um den K1-Code zu erzeugen.",
        },
        {
            step: 2,
            stationId: 2,
            key: "astronom",
            prefix: "A2",
            title: "Entschlüsseln (Notiz des Astronomen)",
            shortTitle: "2. Entschlüsseln",
            mode: "Analog + Caesarscheibe · A2-Code",
            kind: "digital",
            href: "astronom/index.html",
            handoverHint: "Entschlüsselt das Blatt mithilfe der 3 Gitter & digitalen Caesarscheibe und tragt eure 4 Lösungswörter unten ein, um den A2-Code zu erzeugen.",
        },
        {
            step: 3,
            stationId: 3,
            key: "donnerkugeln",
            prefix: "D3",
            title: "Die schwere Kugel (Donnerkugeln)",
            shortTitle: "3. Die schwere Kugel",
            mode: "Digital",
            kind: "digital",
            href: "donnerkugeln/index.html",
            handoverHint: "Spielt eine Runde zu Ende und loggt euer Ergebnis ein. Zeigt den erzeugten D3-Code anschließend der Lehrkraft.",
        },
        {
            step: 4,
            stationId: 4,
            key: "faesser",
            prefix: "F4",
            title: "Das vergiftete Fass",
            shortTitle: "4. Das vergiftete Fass",
            mode: "Digital",
            kind: "digital",
            href: "faesser/index.html",
            handoverHint: "Übt bei 4×2 und loggt dann euren 8×3-Trinkplan ein. Zeigt den erzeugten F4-Code anschließend der Lehrkraft.",
        },
        {
            step: 5,
            stationId: 7,
            key: "geraete",
            prefix: "G7",
            title: "Haushaltsgeräte",
            shortTitle: "5. Haushaltsgeräte",
            mode: "Digital",
            kind: "digital",
            href: "geraete/index.html",
            handoverHint: "Übt im Einstieg und loggt dann eure Schaltung für Fernseher & Kaffeemaschine ein. Zeigt den G7-Code der Lehrkraft.",
        },
        {
            step: 6,
            stationId: 11,
            key: "mctest",
            prefix: "M11",
            title: "MC-Test: Wie denken Computer?",
            shortTitle: "6. MC-Test (Informatik)",
            mode: "Digital · Punktabzug",
            kind: "digital",
            href: "mctest/index.html",
            handoverHint: "Beantwortet alle 5 Informatik-Fragen und zeigt den erzeugten M11-Code der Lehrkraft für die Auswertung.",
        },
        {
            step: 7,
            stationId: null,
            key: "zusatz",
            prefix: "ZUSATZ",
            title: "Auswertung & Zusatzmodule",
            shortTitle: "7. Zusatzmodule",
            mode: "Digital · Abschluss",
            kind: "zusatz",
            href: "index.html#zusatzmodule",
            handoverHint: "Nach der Auswertung dürft ihr alle digitalen Zusatzmodule frei ausprobieren!",
        },
    ];

    function defaultState() {
        return {
            groupId: null,
            teamName: "",
            unlockedStep: 1,
            teacherOverride: false,
            entries: {},
        };
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return defaultState();
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== "object") return defaultState();
            const gid = typeof parsed.groupId === "number" && parsed.groupId >= 1 && parsed.groupId <= 31
                ? (parsed.groupId | 0)
                : null;
            return {
                groupId: gid,
                teamName: typeof parsed.teamName === "string" ? parsed.teamName : "",
                unlockedStep: typeof parsed.unlockedStep === "number"
                    ? Math.max(1, Math.min(7, parsed.unlockedStep))
                    : 1,
                teacherOverride: Boolean(parsed.teacherOverride),
                entries: parsed.entries && typeof parsed.entries === "object" ? parsed.entries : {},
            };
        } catch (_) {
            return defaultState();
        }
    }

    function saveState(st) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
        } catch (_) {
            // ignorieren
        }
        return st;
    }

    function getState() {
        return loadState();
    }

    function setGroupId(groupId) {
        const st = loadState();
        const num = parseInt(groupId, 10);
        st.groupId = Number.isInteger(num) && num >= 1 && num <= 31 ? num : null;
        return saveState(st);
    }

    function hasGroupSelected() {
        const st = loadState();
        return Boolean(st.groupId && st.groupId >= 1 && st.groupId <= 31);
    }

    function setTeamName(name) {
        const st = loadState();
        st.teamName = String(name || "").slice(0, 40);
        return saveState(st);
    }

    function setTeacherOverride(enabled) {
        const st = loadState();
        st.teacherOverride = Boolean(enabled);
        return saveState(st);
    }

    function resetAll() {
        const fresh = defaultState();
        try {
            localStorage.removeItem("minttag_laufzettel_v1");
            localStorage.removeItem("minttag_mctest_answers_v1");
            localStorage.removeItem("minttag_mctest_answers_v2");
            localStorage.removeItem("minttag_donnerkugeln_exam_v1");
            localStorage.removeItem("minttag_faesser_exam_v1");
            localStorage.removeItem("minttag_geraete_exam_v1");
        } catch (_) {}
        return saveState(fresh);
    }

    // URL-Reset: ?reset=1 nur in der Testphase; ?reset=<TEACHER_PIN> immer für Klassenwechsel
    try {
        if (typeof window !== "undefined" && window.location && window.location.search) {
            const params = new URLSearchParams(window.location.search);
            const resetParam = params.get("reset");
            if ((ENABLE_TEST_RESET && resetParam === "1") || resetParam === TEACHER_PIN) {
                resetAll();
                if (window.history && typeof window.history.replaceState === "function") {
                    const cleanUrl = window.location.pathname + window.location.hash;
                    window.history.replaceState(null, "", cleanUrl);
                }
            }
        }
    } catch (_) {}

    function isStepUnlocked(stepNumber) {
        const st = loadState();
        return st.teacherOverride || stepNumber <= st.unlockedStep;
    }

    function isZusatzUnlocked() {
        return isStepUnlocked(7);
    }

    function getStepByNumber(stepNumber) {
        return STEPS.find((s) => s.step === stepNumber) || null;
    }

    function getStepByStationId(stationId) {
        return STEPS.find((s) => s.stationId === stationId) || null;
    }

    function recordResult(stationId, data) {
        const st = loadState();
        const prev = st.entries[stationId] || {};
        st.entries[stationId] = {
            ...prev,
            code: data.code || prev.code || "",
            summary: data.summary || prev.summary || "",
            handedOver: Boolean(prev.handedOver),
            ts: Date.now(),
        };
        return saveState(st);
    }

    function confirmHandover(stepNumber) {
        const st = loadState();
        const stepDef = getStepByNumber(stepNumber);
        if (stepDef && stepDef.stationId) {
            const prev = st.entries[stepDef.stationId] || {};
            st.entries[stepDef.stationId] = {
                ...prev,
                handedOver: true,
                ts: prev.ts || Date.now(),
            };
        }
        if (st.unlockedStep < stepNumber + 1) {
            st.unlockedStep = Math.min(7, stepNumber + 1);
        }
        return saveState(st);
    }

    function injectStyles() {
        if (document.getElementById("mint-laufzettel-styles")) return;
        const style = document.createElement("style");
        style.id = "mint-laufzettel-styles";
        style.textContent = `
            .mlz-guard-overlay {
                position: fixed;
                inset: 0;
                z-index: 9999;
                background: rgba(10, 15, 28, 0.88);
                backdrop-filter: blur(8px);
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 20px;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            }
            .mlz-guard-card {
                max-width: 470px;
                width: 100%;
                background: #172033;
                color: #f8fafc;
                border: 2px solid #f7c454;
                border-radius: 18px;
                padding: 24px;
                box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
                text-align: center;
            }
            .mlz-guard-icon {
                font-size: 2.5rem;
                margin-bottom: 8px;
            }
            .mlz-guard-card h2 {
                margin: 0 0 10px;
                font-size: 1.35rem;
                color: #fde68a;
            }
            .mlz-guard-card p {
                margin: 0 0 18px;
                line-height: 1.5;
                color: #cbd5e1;
                font-size: 0.96rem;
            }
            .mlz-guard-actions {
                display: flex;
                flex-wrap: wrap;
                gap: 10px;
                justify-content: center;
            }
            .mlz-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                padding: 10px 18px;
                border-radius: 11px;
                font-weight: 700;
                font-size: 0.95rem;
                cursor: pointer;
                border: none;
                text-decoration: none;
                transition: transform 0.12s ease, opacity 0.15s ease;
            }
            .mlz-btn:active { transform: scale(0.98); }
            .mlz-btn-primary {
                background: linear-gradient(135deg, #f59e0b, #fbbf24);
                color: #1e1b18;
            }
            .mlz-btn-success {
                background: linear-gradient(135deg, #16a34a, #22c55e);
                color: #ffffff;
            }
            .mlz-btn-secondary {
                background: #27344d;
                color: #e2e8f0;
                border: 1px solid #475569;
            }
            .mlz-btn:disabled {
                opacity: 0.48;
                cursor: not-allowed;
            }
            .mlz-teacher-link {
                margin-top: 14px;
                background: none;
                border: none;
                color: #94a3b8;
                font-size: 0.82rem;
                cursor: pointer;
                text-decoration: underline;
            }
            .mlz-pin-row {
                margin-top: 12px;
                display: flex;
                gap: 8px;
                justify-content: center;
            }
            .mlz-pin-row input {
                width: 110px;
                padding: 7px 10px;
                border-radius: 8px;
                border: 1px solid #475569;
                background: #0f172a;
                color: #f8fafc;
                text-align: center;
                font-weight: 700;
            }

            /* Laufzettel-Übergabe-Box im Modul */
            .mlz-handoff-box {
                margin-top: 22px;
                padding: 18px 20px;
                border-radius: 16px;
                border: 2px solid #f59e0b;
                background: linear-gradient(135deg, rgba(245, 158, 11, 0.13), rgba(59, 130, 246, 0.10));
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.18);
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            }
            [data-theme="light"] .mlz-handoff-box {
                background: linear-gradient(135deg, #fffbeb, #eff6ff);
                color: #1e293b;
            }
            .mlz-handoff-head {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-bottom: 10px;
            }
            .mlz-handoff-title {
                font-size: 1.05rem;
                font-weight: 800;
                display: flex;
                align-items: center;
                gap: 8px;
            }
            .mlz-status-pill {
                font-size: 0.78rem;
                font-weight: 800;
                padding: 4px 10px;
                border-radius: 999px;
                background: rgba(245, 158, 11, 0.22);
                color: #fbbf24;
                border: 1px solid rgba(245, 158, 11, 0.45);
            }
            [data-theme="light"] .mlz-status-pill {
                color: #92400e;
            }
            .mlz-status-pill.done {
                background: rgba(34, 197, 94, 0.2);
                color: #4ade80;
                border-color: rgba(34, 197, 94, 0.45);
            }
            [data-theme="light"] .mlz-status-pill.done {
                color: #166534;
            }
            .mlz-handoff-desc {
                margin: 0 0 12px;
                font-size: 0.93rem;
                line-height: 1.5;
                opacity: 0.92;
            }
            .mlz-code-display {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 12px;
                padding: 12px 16px;
                border-radius: 12px;
                background: rgba(15, 23, 42, 0.72);
                border: 1.5px dashed #fbbf24;
                margin-bottom: 14px;
            }
            [data-theme="light"] .mlz-code-display {
                background: #ffffff;
            }
            .mlz-code-label {
                font-size: 0.85rem;
                font-weight: 700;
                opacity: 0.85;
            }
            .mlz-code-value {
                font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
                font-size: 1.45rem;
                font-weight: 900;
                letter-spacing: 0.08em;
                color: #fde047;
                background: rgba(250, 204, 21, 0.14);
                padding: 4px 12px;
                border-radius: 8px;
            }
            [data-theme="light"] .mlz-code-value {
                color: #b45309;
                background: #fef3c7;
            }
            .mlz-handoff-actions {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 10px;
            }
            .mlz-warn-note {
                font-size: 0.84rem;
                font-weight: 600;
                opacity: 0.9;
            }
        `;
        document.head.appendChild(style);
    }

    function enforceStepGuard(requiredStep, opts = {}) {
        injectStyles();
        const st = loadState();
        const missingGroup = !st.teacherOverride && !hasGroupSelected();
        if (!missingGroup && isStepUnlocked(requiredStep)) return true;

        const currentDef = getStepByNumber(st.unlockedStep);
        const targetDef = getStepByNumber(requiredStep);
        const homeHref = opts.homeHref || "../index.html";

        const overlay = document.createElement("div");
        overlay.className = "mlz-guard-overlay";
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-modal", "true");

        const targetTitle = requiredStep === 7
            ? "Zusatzmodule"
            : (targetDef ? targetDef.title : `Modul ${requiredStep}`);
        const currentTitle = currentDef ? currentDef.shortTitle : `Schritt ${st.unlockedStep}`;

        if (missingGroup) {
            overlay.innerHTML = `
                <div class="mlz-guard-card">
                    <div class="mlz-guard-icon">👥</div>
                    <h2>Erst Gruppen-Nummer wählen!</h2>
                    <p>Bitte wählt zuerst eure <strong>Gruppen-Nummer</strong> (1–15), damit jeder Einlogg-Code eindeutig zu eurer Gruppe gehört.</p>
                    <div class="mlz-guard-actions" style="margin-bottom:14px;">
                        <select id="mlz-guard-group-select" style="padding:10px 14px;border-radius:10px;border:1.5px solid #f7c454;background:#0f172a;color:#f8fafc;font-weight:800;font-size:0.98rem;">
                            <option value="">Gruppe wählen…</option>
                            ${Array.from({ length: 15 }, (_, i) => `<option value="${i + 1}">Gruppe ${i + 1}</option>`).join("")}
                        </select>
                        <button type="button" class="mlz-btn mlz-btn-primary" id="mlz-guard-group-ok">Bestätigen</button>
                    </div>
                    <div class="mlz-guard-actions">
                        <a class="mlz-btn mlz-btn-secondary" href="${homeHref}">← Zum digitalen Laufzettel</a>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);
            const sel = overlay.querySelector("#mlz-guard-group-select");
            const okBtn = overlay.querySelector("#mlz-guard-group-ok");
            okBtn.addEventListener("click", () => {
                const v = parseInt(sel.value, 10);
                if (!v) {
                    sel.style.borderColor = "#ef4444";
                    return;
                }
                setGroupId(v);
                overlay.remove();
                if (!isStepUnlocked(requiredStep)) {
                    enforceStepGuard(requiredStep, opts);
                } else {
                    window.location.reload();
                }
            });
            return false;
        }

        overlay.innerHTML = `
            <div class="mlz-guard-card">
                <div class="mlz-guard-icon">🔒</div>
                <h2>Noch gesperrt: ${targetTitle}</h2>
                <p>
                    ${requiredStep === 7
                        ? "Die Zusatzmodule werden erst freigeschaltet, wenn alle 5 Pflichtmodule, der MC-Test und die Auswertung abgeschlossen sind."
                        : `Bitte bearbeitet die Stationen der Reihe nach! Euer nächster offener Schritt ist aktuell: <strong>${currentTitle}</strong>.`
                    }
                </p>
                <div class="mlz-guard-actions">
                    <a class="mlz-btn mlz-btn-primary" href="${homeHref}">← Zum digitalen Laufzettel</a>
                </div>
                <button type="button" class="mlz-teacher-link" id="mlz-guard-teacher-btn">Lehrkraft: Mit PIN freischalten</button>
                <div class="mlz-pin-row" id="mlz-guard-pin-row" style="display:none;">
                    <input type="password" inputmode="numeric" id="mlz-guard-pin-input" placeholder="PIN">
                    <button type="button" class="mlz-btn mlz-btn-secondary" id="mlz-guard-pin-ok">Freigeben</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        const teacherBtn = overlay.querySelector("#mlz-guard-teacher-btn");
        const pinRow = overlay.querySelector("#mlz-guard-pin-row");
        const pinInput = overlay.querySelector("#mlz-guard-pin-input");
        const pinOk = overlay.querySelector("#mlz-guard-pin-ok");

        teacherBtn.addEventListener("click", () => {
            pinRow.style.display = "flex";
            pinInput.focus();
        });

        const tryPin = () => {
            if (pinInput.value.trim() === TEACHER_PIN) {
                setTeacherOverride(true);
                overlay.remove();
            } else {
                pinInput.style.borderColor = "#ef4444";
                pinInput.select();
            }
        };

        pinOk.addEventListener("click", tryPin);
        pinInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") tryPin();
        });

        return false;
    }

    /**
     * Hängt eine einheitliche Übergabe-Box für den Digitalen Laufzettel ein
     * und liefert ein Controller-Objekt `{ refresh }` zurück.
     */
    function mountStationBar(options) {
        injectStyles();
        const {
            stepNumber,
            mountAfterSelector,
            mountInsideSelector,
            homeHref = "../index.html",
            nextHref = null,
        } = options;

        const stepDef = getStepByNumber(stepNumber);
        const nextDef = getStepByNumber(stepNumber + 1);
        if (!stepDef) return { refresh: () => {} };

        const box = document.createElement("section");
        box.className = "mlz-handoff-box";
        box.setAttribute("aria-label", "Digitaler Laufzettel und Weiter-Freischaltung");

        const containerInside = mountInsideSelector ? document.querySelector(mountInsideSelector) : null;
        const anchorAfter = mountAfterSelector ? document.querySelector(mountAfterSelector) : null;
        if (containerInside) {
            containerInside.appendChild(box);
        } else if (anchorAfter && anchorAfter.parentNode) {
            anchorAfter.parentNode.insertBefore(box, anchorAfter.nextSibling);
        } else {
            document.body.appendChild(box);
        }

        function render() {
            const st = loadState();
            const entry = stepDef.stationId ? st.entries[stepDef.stationId] : null;
            const hasCode = Boolean(entry && entry.code);
            const isHandedOver = Boolean(entry && entry.handedOver) || st.unlockedStep > stepNumber;
            const isDigital = stepDef.kind === "digital";
            const canHandOver = !isDigital || hasCode;

            const nextLabel = nextDef
                ? (stepNumber === 6 ? "Zusatzmodule freischalten" : `Weiter zu: ${nextDef.shortTitle}`)
                : "Zurück zur Übersicht";
            const targetUrl = nextHref || (nextDef ? `../${nextDef.href}` : homeHref);

            let bodyHtml = `
                <div class="mlz-handoff-head">
                    <div class="mlz-handoff-title">
                        <span aria-hidden="true">📋</span>
                        <span>Digitaler Laufzettel${st.groupId ? ` · Gruppe ${st.groupId}` : ""} · ${stepDef.shortTitle}</span>
                    </div>
                    <span class="mlz-status-pill ${isHandedOver ? "done" : ""}">
                        ${isHandedOver ? "✓ Abgegeben & weiter freigeschaltet" : (hasCode ? "Code bereit zur Abgabe" : (isDigital ? "Noch nicht eingeloggt" : "Analoge Abgabe"))}
                    </span>
                </div>
            `;

            if (isDigital) {
                if (hasCode) {
                    bodyHtml += `
                        <div class="mlz-code-display">
                            <span class="mlz-code-label">Euer Einlogg-Code:</span>
                            <span class="mlz-code-value">${entry.code}</span>
                            ${entry.summary ? `<span class="mlz-warn-note">(${entry.summary})</span>` : ""}
                        </div>
                        <p class="mlz-handoff-desc">
                            <strong>Wichtig:</strong> Zeigt diesen Einlogg-Code zuerst der <strong>Lehrkraft</strong>, damit sie ihn für eure Gruppe eintragen kann.
                            ${stepNumber === 6
                                ? " Erst wenn die Auswertung fertig ist, schaltet ihr hier die Zusatzmodule frei!"
                                : " Erst wenn der Code übergeben wurde, schaltet ihr selbst das nächste Modul frei."}
                        </p>
                    `;
                } else {
                    bodyHtml += `
                        <p class="mlz-handoff-desc">
                            ${stepDef.handoverHint}
                        </p>
                    `;
                }
            } else {
                bodyHtml += `
                    <p class="mlz-handoff-desc">
                        ${stepDef.handoverHint} Erst wenn die Lehrkraft euer Ergebnis eingetragen hat, klickt ihr unten auf den Knopf.
                    </p>
                `;
            }

            if (isHandedOver) {
                bodyHtml += `
                    <div class="mlz-handoff-actions">
                        <a class="mlz-btn mlz-btn-success" href="${targetUrl}">
                            ${stepNumber === 6 ? "🎉 Zu den Zusatzmodulen →" : `${nextLabel} →`}
                        </a>
                        <a class="mlz-btn mlz-btn-secondary" href="${homeHref}">Zum Laufzettel</a>
                        ${ENABLE_TEST_RESET ? '<button type="button" class="mlz-btn mlz-btn-secondary" id="mlz-test-reset-btn">🔄 Test: Von vorne</button>' : ""}
                    </div>
                `;
            } else {
                bodyHtml += `
                    <div class="mlz-handoff-actions">
                        <button type="button" class="mlz-btn mlz-btn-primary" id="mlz-confirm-btn" ${canHandOver ? "" : "disabled"}>
                            ✓ ${isDigital ? "Code bei Lehrkraft abgegeben →" : "Ergebnis abgegeben →"} ${nextLabel}
                        </button>
                        <a class="mlz-btn mlz-btn-secondary" href="${homeHref}">← Zur Übersicht</a>
                        ${ENABLE_TEST_RESET ? '<button type="button" class="mlz-btn mlz-btn-secondary" id="mlz-test-reset-btn">🔄 Test: Von vorne</button>' : ""}
                    </div>
                `;
            }

            box.innerHTML = bodyHtml;

            const confirmBtn = box.querySelector("#mlz-confirm-btn");
            if (confirmBtn) {
                confirmBtn.addEventListener("click", () => {
                    confirmHandover(stepNumber);
                    render();
                });
            }

            const testResetBtn = box.querySelector("#mlz-test-reset-btn");
            if (testResetBtn) {
                testResetBtn.addEventListener("click", () => {
                    resetAll();
                    window.location.href = homeHref;
                });
            }
        }

        render();
        return { refresh: render };
    }

    global.MintLaufzettel = {
        STEPS,
        TEACHER_PIN,
        ENABLE_TEST_RESET,
        getState,
        setGroupId,
        hasGroupSelected,
        setTeamName,
        setTeacherOverride,
        resetAll,
        isStepUnlocked,
        isZusatzUnlocked,
        getStepByNumber,
        getStepByStationId,
        recordResult,
        confirmHandover,
        enforceStepGuard,
        mountStationBar,
    };
})(typeof window !== "undefined" ? window : globalThis);
