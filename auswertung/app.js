(() => {
    "use strict";

    const TEACHER_PIN = "2026";
    const STORAGE_KEY = "minttag_auswertung_v2";
    const UNLOCK_KEY = "minttag_teacher_unlocked";

    const { STATIONS, STATION_BY_ID, decodeCode, evaluateStationEntry } = window.MintEinlogg;

    const QUICK_OPTIONS = {
        1: [
            { label: "✓ 6 Durchläufe (4 Pkt.)", value: "6" },
            { label: "5 Durchläufe (6 Pkt.)", value: "5" },
            { label: "7 Durchläufe (6 Pkt.)", value: "7" },
            { label: "4 Durchläufe (8 Pkt.)", value: "4" },
            { label: "✕ ≤3 / ≥9 Durchl. (10 Pkt.)", value: "9" },
        ],
        2: [
            { label: "✓ 4 Wörter · 0 Fehler (4 Pkt.)", value: "4/0" },
            { label: "4 Wörter · 1 Fehler (5 Pkt.)", value: "4/1" },
            { label: "4 Wörter · 2 Fehler (6 Pkt.)", value: "4/2" },
            { label: "3 Wörter · 0 Fehler (7 Pkt.)", value: "3/0" },
            { label: "✕ Nicht geschafft (10 Pkt.)", value: "falsch" },
        ],
        3: [
            { label: "✓ 2 Wiegungen + Methode (2 Pkt.)", value: "2" },
            { label: "3 Wiegungen (3 Pkt.)", value: "3" },
            { label: "4 Wiegungen (4 Pkt.)", value: "4" },
            { label: "✕ Geraten / Fehler (10 Pkt.)", value: "2f" },
        ],
        4: [
            { label: "✓ Plan sicher & Treffer (3 Pkt.)", value: "ok" },
            { label: "✕ Plan fehlerhaft & falsch (10 Pkt.)", value: "falsch" },
        ],
        7: [
            { label: "✓ B, C, D, E (4 Pkt.)", value: "BCDE" },
            { label: "✕ Falsche Schaltung (10 Pkt.)", value: "falsch" },
        ],
        11: [
            { label: "★ 5/5 richtig (−10 Pkt.)", value: "5" },
            { label: "✓ 4/5 richtig (−8 Pkt.)", value: "4" },
            { label: "✓ 3/5 richtig (−6 Pkt.)", value: "3" },
            { label: "2/5 richtig (−4 Pkt.)", value: "2" },
            { label: "1/5 richtig (−2 Pkt.)", value: "1" },
            { label: "0/5 richtig (0 Pkt.)", value: "0" },
        ],
    };

    const ACTIVE_STATIONS = STATIONS
        .filter((st) => st.defaultRole === "pflicht")
        .sort((a, b) => (a.order || a.id) - (b.order || b.id));

    function createDefaultGroups(count = 10) {
        return Array.from({ length: count }, (_, idx) => ({
            id: idx + 1,
            name: `Gruppe ${idx + 1}`,
            entries: {},
        }));
    }

    let state = {
        roundTitle: "Klasse 6 · Durchgang 1",
        groups: createDefaultGroups(10),
    };

    // DOM Elements
    const pinOverlay = document.getElementById("pin-overlay");
    const pinForm = document.getElementById("pin-form");
    const pinInput = document.getElementById("pin-input");
    const pinPad = document.getElementById("pin-pad");
    const pinError = document.getElementById("pin-error");
    const appWrap = document.getElementById("app-wrap");

    const roundTitleInput = document.getElementById("round-title-input");
    const smartCodeForm = document.getElementById("smart-code-form");
    const smartCodeInput = document.getElementById("smart-code-input");
    const smartCodeFeedback = document.getElementById("smart-code-feedback");
    const evalTable = document.getElementById("eval-table");
    const rankingList = document.getElementById("ranking-list");

    const podiumBtn = document.getElementById("podium-btn");
    const podiumModal = document.getElementById("podium-modal");
    const podiumRoundLabel = document.getElementById("podium-round-label");
    const podiumCards = document.getElementById("podium-cards");
    const podiumRest = document.getElementById("podium-rest");

    const csvBtn = document.getElementById("csv-btn");
    const resetBtn = document.getElementById("reset-btn");
    const lockBtn = document.getElementById("lock-btn");
    const quickPopover = document.getElementById("quick-popover");

    // --- Persistence ---
    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (_) {}
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object") {
                if (typeof parsed.roundTitle === "string") state.roundTitle = parsed.roundTitle;
                if (Array.isArray(parsed.groups) && parsed.groups.length > 0) {
                    state.groups = parsed.groups;
                }
            }
        } catch (_) {}
    }

    // --- PIN Gate ---
    function unlockApp() {
        pinOverlay.classList.add("hidden");
        appWrap.classList.remove("hidden");
        try {
            sessionStorage.setItem(UNLOCK_KEY, "1");
        } catch (_) {}
        renderAll();
    }

    function lockApp() {
        try {
            sessionStorage.removeItem(UNLOCK_KEY);
        } catch (_) {}
        pinInput.value = "";
        pinError.classList.add("hidden");
        appWrap.classList.add("hidden");
        pinOverlay.classList.remove("hidden");
        pinInput.focus();
    }

    function checkPin(val) {
        if (val.trim() === TEACHER_PIN) {
            pinError.classList.add("hidden");
            unlockApp();
        } else {
            pinError.classList.remove("hidden");
            pinInput.select();
        }
    }

    pinForm.addEventListener("submit", (e) => {
        e.preventDefault();
        checkPin(pinInput.value);
    });

    pinPad.addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        const digit = btn.dataset.digit;
        const action = btn.dataset.action;
        if (digit !== undefined) {
            pinInput.value += digit;
            pinError.classList.add("hidden");
            if (pinInput.value === TEACHER_PIN) {
                checkPin(pinInput.value);
            }
        } else if (action === "clear") {
            pinInput.value = "";
        } else if (action === "back") {
            pinInput.value = pinInput.value.slice(0, -1);
        }
    });

    // --- Scoring & Helpers ---
    function computeGroupSummary(group) {
        let modulesPts = 0;
        let mcPts = 0;
        let modulesDone = 0;
        let modulesTotal = 0;
        let mcDone = false;
        const cellResults = {};

        ACTIVE_STATIONS.forEach((st) => {
            const raw = group.entries[st.id] || "";
            const res = evaluateStationEntry(st.id, raw, "pflicht");
            cellResults[st.id] = res;

            if (st.id === 11) {
                if (typeof res.points === "number") {
                    mcPts = res.points;
                    mcDone = true;
                }
            } else {
                modulesTotal += 1;
                if (typeof res.points === "number") {
                    modulesPts += res.points;
                    modulesDone += 1;
                }
            }
        });

        const pflichtDone = modulesDone + (mcDone ? 1 : 0);
        const pflichtTotal = modulesTotal + 1;
        const total = pflichtDone > 0 ? modulesPts + mcPts : null;

        return {
            group,
            modulesPts,
            mcPts,
            total,
            modulesDone,
            modulesTotal,
            mcDone,
            pflichtDone,
            pflichtTotal,
            cellResults,
        };
    }

    function getSortedRanking(summaries) {
        return [...summaries]
            .filter((s) => s.total !== null)
            .sort((a, b) => {
                const aComplete = a.pflichtDone === a.pflichtTotal ? 0 : 1;
                const bComplete = b.pflichtDone === b.pflichtTotal ? 0 : 1;
                if (aComplete !== bComplete) return aComplete - bComplete;
                if (a.total !== b.total) return a.total - b.total;
                return b.pflichtDone - a.pflichtDone;
            });
    }

    function formatProgressText(sum) {
        return `Module ${sum.modulesDone}/${sum.modulesTotal} · MC ${sum.mcDone ? `${sum.mcPts} Pkt.` : "offen"}`;
    }

    // --- Render ---
    function renderTable() {
        roundTitleInput.value = state.roundTitle;
        const summaries = state.groups.map(computeGroupSummary);
        evalTable.innerHTML = "";

        const thead = document.createElement("thead");
        const headRow = document.createElement("tr");

        const groupTh = document.createElement("th");
        groupTh.className = "col-group";
        groupTh.textContent = "Gruppe";
        headRow.appendChild(groupTh);

        ACTIVE_STATIONS.forEach((st) => {
            const th = document.createElement("th");
            th.className = "col-station";
            const badgeNum = st.id === 11 ? "MC" : `#${st.order}`;
            th.innerHTML = `
                <div class="th-station-top">
                    <span>${badgeNum} (${st.prefix})</span>
                </div>
                <span class="th-station-name">${st.name}</span>
            `;
            headRow.appendChild(th);
        });

        const modTh = document.createElement("th");
        modTh.className = "col-sub";
        modTh.textContent = "Module";
        headRow.appendChild(modTh);

        const mcTh = document.createElement("th");
        mcTh.className = "col-sub";
        mcTh.textContent = "MC";
        headRow.appendChild(mcTh);

        const totalTh = document.createElement("th");
        totalTh.className = "col-total";
        totalTh.textContent = "Gesamt";
        headRow.appendChild(totalTh);

        thead.appendChild(headRow);
        evalTable.appendChild(thead);

        const tbody = document.createElement("tbody");

        summaries.forEach((sum, gIdx) => {
            const tr = document.createElement("tr");

            const groupTd = document.createElement("td");
            groupTd.className = "col-group";
            const nameWrap = document.createElement("div");
            nameWrap.className = "group-name-wrap";

            const numSpan = document.createElement("span");
            numSpan.className = "group-num";
            numSpan.textContent = String(gIdx + 1);

            const nameInput = document.createElement("input");
            nameInput.type = "text";
            nameInput.className = "group-name-input";
            nameInput.value = sum.group.name;
            nameInput.setAttribute("aria-label", `Name von Gruppe ${gIdx + 1}`);
            nameInput.addEventListener("input", () => {
                sum.group.name = nameInput.value;
                saveState();
                renderRankingOnly();
            });

            nameWrap.appendChild(numSpan);
            nameWrap.appendChild(nameInput);

            const progDiv = document.createElement("div");
            progDiv.className = "group-progress";
            progDiv.textContent = formatProgressText(sum);

            groupTd.appendChild(nameWrap);
            groupTd.appendChild(progDiv);
            tr.appendChild(groupTd);

            ACTIVE_STATIONS.forEach((st) => {
                const td = document.createElement("td");
                const res = sum.cellResults[st.id];
                const rawVal = sum.group.entries[st.id] || "";

                const box = document.createElement("div");
                box.className = "cell-box";

                const inputRow = document.createElement("div");
                inputRow.className = "cell-input-row";

                const input = document.createElement("input");
                input.type = "text";
                input.className = `cell-input status-${res.status}`;
                input.value = rawVal;
                input.placeholder = `${st.prefix}-…`;
                input.setAttribute("aria-label", `${sum.group.name}, ${st.name}`);

                const quickBtn = document.createElement("button");
                quickBtn.type = "button";
                quickBtn.className = "quick-btn";
                quickBtn.textContent = "⚡";
                quickBtn.title = "Schnellauswahl";

                const badge = document.createElement("span");
                badge.className = `cell-badge ${res.status}`;
                badge.textContent = res.label;

                input.addEventListener("input", () => {
                    sum.group.entries[st.id] = input.value;
                    saveState();
                    const updated = computeGroupSummary(sum.group);
                    const cellRes = updated.cellResults[st.id];
                    input.className = `cell-input status-${cellRes.status}`;
                    badge.className = `cell-badge ${cellRes.status}`;
                    badge.textContent = cellRes.label;
                    progDiv.textContent = formatProgressText(updated);
                    updateRowTotals(tr, updated);
                    renderRankingOnly();
                });

                quickBtn.addEventListener("click", (ev) => {
                    ev.stopPropagation();
                    openQuickPopover(quickBtn, st, input);
                });

                inputRow.appendChild(input);
                inputRow.appendChild(quickBtn);
                box.appendChild(inputRow);
                box.appendChild(badge);
                td.appendChild(box);
                tr.appendChild(td);
            });

            const modTd = document.createElement("td");
            modTd.className = "col-sub js-modules-total";
            modTd.textContent = sum.modulesDone === 0 ? "–" : String(sum.modulesPts);
            tr.appendChild(modTd);

            const mcTd = document.createElement("td");
            mcTd.className = "col-sub js-mc-total";
            mcTd.textContent = sum.mcDone ? String(sum.mcPts) : "–";
            tr.appendChild(mcTd);

            const totalTd = document.createElement("td");
            totalTd.className = "col-total js-grand-total";
            totalTd.innerHTML = sum.total === null
                ? '<span class="total-score empty">–</span>'
                : `<span class="total-score">${sum.total}</span>`;
            tr.appendChild(totalTd);

            tbody.appendChild(tr);
        });

        evalTable.appendChild(tbody);
        renderRanking(summaries);
    }

    function updateRowTotals(tr, sum) {
        const modEl = tr.querySelector(".js-modules-total");
        const mcEl = tr.querySelector(".js-mc-total");
        const totEl = tr.querySelector(".js-grand-total");
        if (modEl) modEl.textContent = sum.modulesDone === 0 ? "–" : String(sum.modulesPts);
        if (mcEl) mcEl.textContent = sum.mcDone ? String(sum.mcPts) : "–";
        if (totEl) {
            totEl.innerHTML = sum.total === null
                ? '<span class="total-score empty">–</span>'
                : `<span class="total-score">${sum.total}</span>`;
        }
    }

    function renderRankingOnly() {
        renderRanking(state.groups.map(computeGroupSummary));
    }

    function renderRanking(summaries) {
        const ranked = getSortedRanking(summaries);
        rankingList.innerHTML = "";

        if (ranked.length === 0) {
            rankingList.innerHTML = '<p style="margin:0;color:var(--ink-soft);font-size:0.86rem;">Noch keine Ergebnisse eingetragen.</p>';
            return;
        }

        ranked.forEach((item, idx) => {
            const pos = idx + 1;
            const medal = pos === 1 ? "🥇" : pos === 2 ? "🥈" : pos === 3 ? "🥉" : `${pos}.`;
            const div = document.createElement("div");
            div.className = `rank-item rank-${pos}`;
            div.innerHTML = `
                <div class="rank-left">
                    <span class="rank-pos">${medal}</span>
                    <div>
                        <strong>${escapeHtml(item.group.name || `Gruppe ${item.group.id}`)}</strong>
                        <div class="rank-meta">${formatProgressText(item)}</div>
                    </div>
                </div>
                <span class="rank-pts">${item.total} Pkt.</span>
            `;
            rankingList.appendChild(div);
        });
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    // --- Quick Popover ---
    function closeQuickPopover() {
        quickPopover.classList.add("hidden");
        quickPopover.innerHTML = "";
    }

    function openQuickPopover(anchorBtn, station, inputEl) {
        closeQuickPopover();
        const opts = QUICK_OPTIONS[station.id] || [];
        const title = document.createElement("div");
        title.className = "quick-pop-title";
        const labelNum = station.id === 11 ? "MC" : `#${station.order}`;
        title.textContent = `${labelNum} ${station.name}`;
        quickPopover.appendChild(title);

        opts.forEach((opt) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "quick-pop-btn";
            btn.textContent = opt.label;
            btn.addEventListener("click", () => {
                inputEl.value = opt.value;
                inputEl.dispatchEvent(new Event("input"));
                closeQuickPopover();
            });
            quickPopover.appendChild(btn);
        });

        const clearBtn = document.createElement("button");
        clearBtn.type = "button";
        clearBtn.className = "quick-pop-btn";
        clearBtn.textContent = "↺ Feld leeren";
        clearBtn.addEventListener("click", () => {
            inputEl.value = "";
            inputEl.dispatchEvent(new Event("input"));
            closeQuickPopover();
        });
        quickPopover.appendChild(clearBtn);

        quickPopover.classList.remove("hidden");
        const rect = anchorBtn.getBoundingClientRect();
        const top = Math.min(window.innerHeight - 210, rect.bottom + 4);
        const left = Math.min(window.innerWidth - 220, Math.max(10, rect.left - 140));
        quickPopover.style.top = `${top}px`;
        quickPopover.style.left = `${left}px`;
    }

    document.addEventListener("click", (e) => {
        if (!quickPopover.classList.contains("hidden") && !quickPopover.contains(e.target)) {
            closeQuickPopover();
        }
    });

    // --- Podium Modal ---
    function renderPodiumModal() {
        podiumRoundLabel.textContent = state.roundTitle || "MINT-Tag";
        const ranked = getSortedRanking(state.groups.map(computeGroupSummary));
        podiumCards.innerHTML = "";
        podiumRest.innerHTML = "";

        if (ranked.length === 0) {
            podiumCards.innerHTML = '<p style="margin:0;color:var(--ink-soft);">Noch keine Punkte eingetragen.</p>';
            return;
        }

        const top3 = ranked.slice(0, 3);
        const medals = ["🥇", "🥈", "🥉"];
        top3.forEach((item, i) => {
            const card = document.createElement("div");
            card.className = `podium-card p${i + 1}`;
            card.innerHTML = `
                <div class="podium-medal">${medals[i]}</div>
                <div class="podium-name">${escapeHtml(item.group.name)}</div>
                <div class="podium-score">${item.total} Punkte</div>
                <div class="rank-meta">${formatProgressText(item)}</div>
            `;
            podiumCards.appendChild(card);
        });

        ranked.slice(3).forEach((item, idx) => {
            const row = document.createElement("div");
            row.className = "podium-rest-row";
            row.innerHTML = `
                <span>${idx + 4}. ${escapeHtml(item.group.name)}</span>
                <span>${item.total} Punkte (${formatProgressText(item)})</span>
            `;
            podiumRest.appendChild(row);
        });
    }

    // --- CSV Export ---
    function exportCsv() {
        const summaries = state.groups.map(computeGroupSummary);
        const header = [
            "Gruppe",
            ...ACTIVE_STATIONS.map((s) => `${s.prefix}_${s.name}_Eingabe`),
            ...ACTIVE_STATIONS.map((s) => `${s.prefix}_${s.name}_Punkte`),
            "Module_Punkte",
            "MC_Abzug",
            "Gesamt_Punkte",
        ];

        const lines = [header.join(";")];
        summaries.forEach((sum) => {
            const row = [
                `"${String(sum.group.name).replace(/"/g, '""')}"`,
                ...ACTIVE_STATIONS.map((s) => `"${String(sum.group.entries[s.id] || "").replace(/"/g, '""')}"`),
                ...ACTIVE_STATIONS.map((s) => {
                    const p = sum.cellResults[s.id].points;
                    return p === null ? "" : String(p);
                }),
                sum.modulesDone === 0 ? "" : String(sum.modulesPts),
                sum.mcDone ? String(sum.mcPts) : "",
                sum.total === null ? "" : String(sum.total),
            ];
            lines.push(row.join(";"));
        });

        const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "mint-tag-auswertung.csv";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    }

    // --- Zentrale Smart-Code-Eingabe ---
    function setSmartFeedback(type, msg) {
        if (!smartCodeFeedback) return;
        smartCodeFeedback.className = `smart-code-feedback ${type}`;
        smartCodeFeedback.textContent = msg;
    }

    if (smartCodeForm && smartCodeInput) {
        smartCodeForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const raw = smartCodeInput.value.trim();
            if (!raw) return;

            const decoded = decodeCode(raw);
            if (!decoded.valid) {
                setSmartFeedback("err", `✕ ${decoded.reason}`);
                smartCodeInput.select();
                return;
            }

            if (!decoded.groupId) {
                setSmartFeedback("err", "Dieser Code enthält keine Gruppen-Nr. – bitte direkt in die Gruppen-Zeile eintragen.");
                return;
            }

            while (state.groups.length < decoded.groupId) {
                const nextId = state.groups.length + 1;
                state.groups.push({ id: nextId, name: `Gruppe ${nextId}`, entries: {} });
            }

            const targetGroup = state.groups[decoded.groupId - 1];
            const st = STATION_BY_ID[decoded.stationId];
            if (!targetGroup || !st || st.defaultRole !== "pflicht") {
                setSmartFeedback("err", "Code gehört nicht zu den gewerteten Modulen.");
                return;
            }

            const prevVal = (targetGroup.entries[st.id] || "").trim();
            if (prevVal && prevVal !== decoded.normalized) {
                const okOverwrite = window.confirm(
                    `${targetGroup.name} hat bei „${st.name}“ schon den Code ${prevVal}. Mit ${decoded.normalized} überschreiben?`
                );
                if (!okOverwrite) return;
            }

            targetGroup.entries[st.id] = decoded.normalized;
            saveState();
            renderAll();

            const res = evaluateStationEntry(st.id, decoded.normalized, "pflicht");
            const modNum = st.id === 11 ? "MC-Test" : `Modul ${st.order} (${st.name})`;
            setSmartFeedback(
                "ok",
                `✓ Eingetragen: ${targetGroup.name} · ${modNum} → ${res.label} (${decoded.normalized})`
            );
            smartCodeInput.value = "";
            smartCodeInput.focus();
        });
    }

    // --- Events ---
    roundTitleInput.addEventListener("input", () => {
        state.roundTitle = roundTitleInput.value;
        saveState();
    });

    podiumBtn.addEventListener("click", () => {
        renderPodiumModal();
        podiumModal.classList.remove("hidden");
    });

    csvBtn.addEventListener("click", exportCsv);

    resetBtn.addEventListener("click", () => {
        if (!window.confirm("Alle eingetragenen Ergebnisse dieses Durchgangs löschen?")) return;
        state.groups = createDefaultGroups(10);
        saveState();
        renderAll();
    });

    lockBtn.addEventListener("click", lockApp);

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", () => {
            const id = btn.getAttribute("data-close-modal");
            document.getElementById(id).classList.add("hidden");
        });
    });

    podiumModal.addEventListener("click", (e) => {
        if (e.target === podiumModal) podiumModal.classList.add("hidden");
    });

    function renderAll() {
        renderTable();
    }

    // Init
    loadState();
    try {
        if (sessionStorage.getItem(UNLOCK_KEY) === "1") {
            unlockApp();
        }
    } catch (_) {}
})();
