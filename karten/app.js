(() => {
    "use strict";

    const themeBtn = document.getElementById("theme-btn");
    const storyBtn = document.getElementById("story-btn");
    const storyModal = document.getElementById("story-modal");

    const examPassesInputEl = document.getElementById("exam-passes-input");
    const examLockBtnEl = document.getElementById("exam-lock-btn");
    const examSubmitFeedbackEl = document.getElementById("exam-submit-feedback");
    let laufzettelCtrl = null;
    let currentTheme = "dark";

    function applyTheme(theme) {
        currentTheme = theme === "light" ? "light" : "dark";
        if (currentTheme === "light") {
            document.documentElement.setAttribute("data-theme", "light");
            themeBtn.innerHTML = '<span aria-hidden="true">🌙</span> Dunkel';
        } else {
            document.documentElement.removeAttribute("data-theme");
            themeBtn.innerHTML = '<span aria-hidden="true">☀️</span> Hell';
        }
        try {
            localStorage.setItem("donnerkugeln-theme", currentTheme);
        } catch (_) {}
    }

    function refreshExamBox() {
        if (!window.MintLaufzettel || !examLockBtnEl || !examPassesInputEl) return;
        const st = window.MintLaufzettel.getState();
        const existing = st.entries && st.entries[1];
        if (existing && existing.code) {
            examPassesInputEl.disabled = true;
            examLockBtnEl.disabled = true;
            examLockBtnEl.textContent = "✓ Ergebnis eingeloggt";
            if (examSubmitFeedbackEl) {
                examSubmitFeedbackEl.textContent = `Eingeloggt (${existing.summary || "gespeichert"}). Code: ${existing.code}`;
            }
        }
    }

    if (examLockBtnEl && examPassesInputEl) {
        examLockBtnEl.addEventListener("click", () => {
            if (!window.MintEinlogg || !window.MintLaufzettel) return;
            const st = window.MintLaufzettel.getState();
            if (st.entries && st.entries[1] && st.entries[1].code) return;

            const val = parseInt(examPassesInputEl.value, 10);
            if (!Number.isInteger(val) || val < 1 || val > 63) {
                if (examSubmitFeedbackEl) {
                    examSubmitFeedbackEl.textContent = "Bitte eine gültige Anzahl an Durchläufen (1–63) eingeben.";
                }
                return;
            }

            const code = window.MintEinlogg.generateCode(1, val === 6, val);
            window.MintLaufzettel.recordResult(1, {
                code,
                summary: `${val} Durchläufe`,
            });
            refreshExamBox();
            if (laufzettelCtrl) laufzettelCtrl.refresh();
        });
    }

    themeBtn.addEventListener("click", () => {
        applyTheme(currentTheme === "dark" ? "light" : "dark");
    });

    storyBtn.addEventListener("click", () => storyModal.classList.remove("hidden"));
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.getElementById(btn.dataset.closeModal).classList.add("hidden");
        });
    });
    storyModal.addEventListener("click", (e) => {
        if (e.target === storyModal) storyModal.classList.add("hidden");
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") storyModal.classList.add("hidden");
    });

    try {
        applyTheme(localStorage.getItem("donnerkugeln-theme") || "dark");
    } catch (_) {
        applyTheme("dark");
    }

    if (window.MintLaufzettel) {
        window.MintLaufzettel.enforceStepGuard(1, { homeHref: "../index.html" });
        laufzettelCtrl = window.MintLaufzettel.mountStationBar({
            stepNumber: 1,
            mountInsideSelector: ".app-shell",
            homeHref: "../index.html",
        });
        refreshExamBox();
    }
})();
