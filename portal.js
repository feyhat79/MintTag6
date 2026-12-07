(() => {
    "use strict";

    const lzTableEl = document.getElementById("laufzettel-table");
    const groupSelectEl = document.getElementById("group-id-select");
    const groupWarningEl = document.getElementById("lz-group-warning");
    const teamInputEl = document.getElementById("team-name-input");
    const progressPillEl = document.getElementById("lz-progress-pill");
    const teacherToggleBtn = document.getElementById("lz-teacher-btn");
    const teacherPanelEl = document.getElementById("lz-teacher-panel");
    const unlockAllBtn = document.getElementById("lz-unlock-all-btn");
    const resetAllBtn = document.getElementById("lz-reset-all-btn");
    const quickResetBtn = document.getElementById("lz-quick-reset-btn");
    const footerTeacherResetBtn = document.getElementById("footer-teacher-reset-btn");

    const zusatzBannerEl = document.getElementById("zusatz-lock-banner");

    function renderPortal() {
        if (!window.MintLaufzettel) return;
        const { STEPS, getState, hasGroupSelected, isStepUnlocked, confirmHandover } = window.MintLaufzettel;
        const st = getState();
        const groupReady = st.teacherOverride || hasGroupSelected();
        const hasAnyCode = Object.values(st.entries || {}).some((e) => e && e.code);

        if (groupSelectEl) {
            groupSelectEl.value = st.groupId ? String(st.groupId) : "";
            groupSelectEl.disabled = hasAnyCode && !st.teacherOverride;
        }
        if (groupWarningEl) {
            groupWarningEl.style.display = groupReady ? "none" : "block";
        }

        if (teamInputEl && document.activeElement !== teamInputEl) {
            teamInputEl.value = st.teamName || "";
        }

        const doneCount = STEPS.slice(0, 6).filter((s) => {
            const entry = s.stationId ? st.entries[s.stationId] : null;
            return Boolean(entry && entry.handedOver) || st.unlockedStep > s.step;
        }).length;

        if (progressPillEl) {
            progressPillEl.textContent = st.teacherOverride
                ? "🔓 Lehrer-Freigabe aktiv"
                : (st.unlockedStep >= 7 ? "🎉 Pflichtprogramm & Auswertung abgeschlossen!" : `Fortschritt: ${doneCount} / 6 erledigt`);
        }

        // Laufzettel-Zeilen rendern
        if (lzTableEl) {
            lzTableEl.innerHTML = "";
            STEPS.forEach((stepDef) => {
                const entry = stepDef.stationId ? st.entries[stepDef.stationId] : null;
                const isDone = stepDef.step === 7
                    ? st.unlockedStep >= 7 && st.entries[11] && st.entries[11].handedOver
                    : (Boolean(entry && entry.handedOver) || st.unlockedStep > stepDef.step);
                const unlocked = groupReady && isStepUnlocked(stepDef.step);
                const isCurrent = groupReady && !isDone && stepDef.step === st.unlockedStep;
                const hasCode = Boolean(entry && entry.code);

                const row = document.createElement("div");
                row.className = "lz-row" + (isDone ? " is-done" : isCurrent ? " is-current" : !unlocked ? " is-locked" : "");

                let badgeContent = String(stepDef.step);
                if (isDone) badgeContent = "✓";
                else if (!unlocked) badgeContent = "🔒";

                let rightHtml = "";
                if (stepDef.step === 7) {
                    rightHtml = unlocked
                        ? '<a class="lz-action-btn" href="#zusatzmodule">Zu den Zusatzmodulen ↓</a>'
                        : '<span class="lz-row-mode">Nach dem MC-Test &amp; Auswertung</span>';
                } else if (isDone) {
                    rightHtml = `
                        ${hasCode ? `<span class="lz-code-chip">${entry.code}</span>` : ""}
                        <a class="lz-action-btn secondary" href="${stepDef.href}">Noch einmal öffnen</a>
                    `;
                } else if (unlocked) {
                    const canConfirm = hasCode;
                    const confirmLabel = stepDef.step === 6
                        ? "✓ Code übergeben → Zusatzmodule frei"
                        : "✓ Abgegeben → Weiter";
                    rightHtml = `
                        ${hasCode ? `<span class="lz-code-chip">${entry.code}</span>` : ""}
                        ${canConfirm ? `<button type="button" class="lz-action-btn" data-confirm-step="${stepDef.step}">${confirmLabel}</button>` : ""}
                        <a class="lz-action-btn secondary" href="${stepDef.href}">${hasCode ? "Ansehen" : "Starten →"}</a>
                    `;
                } else if (!groupReady && stepDef.step === 1) {
                    rightHtml = `<span class="lz-row-mode">Zuerst oben Gruppen-Nr. wählen</span>`;
                } else {
                    rightHtml = `<span class="lz-row-mode">Gesperrt bis Schritt ${stepDef.step - 1} abgegeben</span>`;
                }

                row.innerHTML = `
                    <div class="lz-row-left">
                        <span class="lz-badge">${badgeContent}</span>
                        <div>
                            <div class="lz-row-title">${stepDef.shortTitle}</div>
                            <div class="lz-row-mode">${stepDef.mode}</div>
                        </div>
                    </div>
                    <div class="lz-row-right">${rightHtml}</div>
                `;

                const confirmBtn = row.querySelector(`[data-confirm-step="${stepDef.step}"]`);
                if (confirmBtn) {
                    confirmBtn.addEventListener("click", () => {
                        confirmHandover(stepDef.step);
                        renderPortal();
                    });
                }

                lzTableEl.appendChild(row);
            });
        }

        // Alle Stations-Karten auf der Seite aktualisieren
        document.querySelectorAll(".station-card[data-required-step]").forEach((card) => {
            const reqStep = parseInt(card.dataset.requiredStep, 10);
            const stationId = card.dataset.stationId ? parseInt(card.dataset.stationId, 10) : null;
            const entry = stationId ? st.entries[stationId] : null;
            const unlocked = groupReady && isStepUnlocked(reqStep);
            const isDone = reqStep < 7
                ? (Boolean(entry && entry.handedOver) || st.unlockedStep > reqStep)
                : false;
            const isCurrent = groupReady && reqStep < 7 && !isDone && reqStep === st.unlockedStep;

            card.classList.toggle("is-locked", !unlocked);
            card.classList.toggle("is-done", isDone);
            card.classList.toggle("is-current", isCurrent);

            const linkEl = card.querySelector(".open-link");
            if (linkEl) {
                if (!groupReady) {
                    linkEl.textContent = "🔒 Erst Gruppe wählen";
                } else if (!unlocked) {
                    linkEl.textContent = reqStep === 7 ? "🔒 Nach Auswertung" : `🔒 Ab Schritt ${reqStep}`;
                } else if (isDone) {
                    linkEl.textContent = entry && entry.code ? `✓ ${entry.code} · Öffnen` : "✓ Erledigt · Öffnen";
                } else if (isCurrent) {
                    linkEl.textContent = "▶ Jetzt öffnen →";
                } else {
                    linkEl.textContent = "Öffnen →";
                }
            }
        });

        if (zusatzBannerEl) {
            zusatzBannerEl.style.display = groupReady && isStepUnlocked(7) ? "none" : "block";
        }
    }

    // Gesperrte Kacheln am Öffnen hindern
    document.addEventListener("click", (e) => {
        const card = e.target.closest(".station-card[data-required-step]");
        if (!card || !window.MintLaufzettel) return;
        const st = window.MintLaufzettel.getState();
        if (!st.teacherOverride && !window.MintLaufzettel.hasGroupSelected()) {
            e.preventDefault();
            window.alert("Bitte wählt zuerst oben eure Gruppen-Nummer (1–15) im Digitalen Laufzettel aus!");
            if (groupSelectEl) groupSelectEl.focus();
            return;
        }
        const reqStep = parseInt(card.dataset.requiredStep, 10);
        if (!window.MintLaufzettel.isStepUnlocked(reqStep)) {
            e.preventDefault();
            const current = window.MintLaufzettel.getStepByNumber(st.unlockedStep);
            const msg = reqStep === 7
                ? "Die Zusatzmodule werden erst nach dem MC-Test und der Auswertung freigeschaltet!"
                : `Bitte arbeitet in der festen Reihenfolge! Aktuell ist zuerst „${current ? current.shortTitle : "Schritt " + st.unlockedStep}“ dran.`;
            window.alert(msg);
        }
    });

    if (groupSelectEl) {
        groupSelectEl.addEventListener("change", () => {
            if (window.MintLaufzettel) {
                window.MintLaufzettel.setGroupId(groupSelectEl.value);
                renderPortal();
            }
        });
    }

    if (teamInputEl) {
        teamInputEl.addEventListener("input", () => {
            if (window.MintLaufzettel) {
                window.MintLaufzettel.setTeamName(teamInputEl.value);
            }
        });
    }

    if (teacherToggleBtn && teacherPanelEl) {
        teacherToggleBtn.addEventListener("click", () => {
            const visible = teacherPanelEl.style.display !== "none";
            if (visible) {
                teacherPanelEl.style.display = "none";
                return;
            }
            const pin = window.prompt("Lehrer-PIN eingeben (Standard: 2026):");
            if (pin !== null && pin.trim() === window.MintLaufzettel.TEACHER_PIN) {
                teacherPanelEl.style.display = "flex";
            } else if (pin !== null) {
                window.alert("PIN stimmt nicht.");
            }
        });
    }

    if (unlockAllBtn) {
        unlockAllBtn.addEventListener("click", () => {
            const st = window.MintLaufzettel.getState();
            window.MintLaufzettel.setTeacherOverride(!st.teacherOverride);
            unlockAllBtn.textContent = !st.teacherOverride ? "🔒 Sperrlogik wieder aktivieren" : "🔓 Alle Module freischalten";
            renderPortal();
        });
    }

    if (resetAllBtn) {
        resetAllBtn.addEventListener("click", () => {
            if (!window.confirm("Digitalen Laufzettel für eine neue Gruppe komplett zurücksetzen?")) return;
            window.MintLaufzettel.resetAll();
            renderPortal();
        });
    }

    if (footerTeacherResetBtn) {
        footerTeacherResetBtn.addEventListener("click", () => {
            const pin = window.prompt("Lehrer-PIN eingeben, um dieses iPad für eine neue Klasse zurückzusetzen:");
            if (pin === null) return;
            if (pin.trim() === window.MintLaufzettel.TEACHER_PIN) {
                window.MintLaufzettel.resetAll();
                renderPortal();
                window.scrollTo({ top: 0, behavior: "smooth" });
            } else {
                window.alert("PIN stimmt nicht.");
            }
        });
    }

    if (quickResetBtn) {
        if (!window.MintLaufzettel || !window.MintLaufzettel.ENABLE_TEST_RESET) {
            quickResetBtn.style.display = "none";
        } else {
            quickResetBtn.addEventListener("click", () => {
                window.MintLaufzettel.resetAll();
                renderPortal();
            });
        }
    }

    window.addEventListener("storage", renderPortal);
    renderPortal();
})();
