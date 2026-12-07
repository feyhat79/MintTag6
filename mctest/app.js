(() => {
    "use strict";

    const QUESTIONS = [
        {
            id: "q1",
            stationLabel: "Modul 1 · Kartensortierung",
            topic: "Sortieralgorithmen & Teile-und-herrsche",
            prompt: "Bei der Kartensortierung habt ihr immer eine Pivot-Karte gewählt und die übrigen Karten in ‚kleiner‘ und ‚größer‘ aufgeteilt. Was steckt als Informatik-Idee dahinter?",
            options: [
                "Das Prinzip ‚Zufalls-Mischen‘ – damit erzeugt ein Computer Würfelzahlen für Spiele.",
                "Das Prinzip ‚Teile und herrsche‘ (Quicksort) – große Datenmengen werden in kleinere Teilprobleme zerlegt, wie z. B. beim schnellen Sortieren von Preisen in Online-Shops.",
                "Das Prinzip ‚Pixel-Komprimierung‘ – damit werden Fotos auf dem Smartphone kleiner gespeichert.",
                "Das Prinzip ‚Endlosschleife‘ – damit wird eine Playlist unendlich oft wiederholt."
            ],
            correctIndex: 1
        },
        {
            id: "q2",
            stationLabel: "Modul 2 · Entschlüsseln",
            topic: "Kryptografie & zweistufige Verschlüsselung",
            prompt: "Beim Entschlüsseln wurden Buchstaben zuerst mit der Caesar-Scheibe verschoben und dann in Gitter-Zeichen verwandelt. Wofür nutzt die Informatik solche Verschlüsselung heute vor allem?",
            options: [
                "Damit Chats (z. B. Messenger) und Webseiten (HTTPS) vor neugierigen Mitlesern geschützt sind.",
                "Damit gelöschte Dateien im Papierkorb wiederhergestellt werden können.",
                "Damit der Bildschirm des Tablets automatisch dunkler oder heller wird.",
                "Damit ein Drucker im Schulnetzwerk schneller druckt."
            ],
            correctIndex: 0
        },
        {
            id: "q3",
            stationLabel: "Modul 3 · Die schwere Kugel",
            topic: "Entscheidungsbäume & Informationsgewinn",
            prompt: "Warum reicht es bei 9 Kugeln (eine schwerer) aus, genau 2-mal auf einer Balkenwaage zu wiegen, um die schwere Kugel ganz sicher zu finden?",
            options: [
                "Weil man die schwerste Kugel immer schon an einem kleinen Kratzer erkennt.",
                "Weil man bei 9 Kugeln heimlich raten darf und immer Glück hat.",
                "Weil die Waage 3 Ausgänge hat (links schwerer, rechts schwerer, gleich) und die Möglichkeiten so mit jedem Wiegen gedrittelt werden (9 → 3 → 1).",
                "Weil man beim zweiten Wiegen einfach alle 9 Kugeln gleichzeitig auf eine Schale legt."
            ],
            correctIndex: 2
        },
        {
            id: "q4",
            stationLabel: "Modul 4 · Das vergiftete Fass",
            topic: "Binärsystem & Dualcodierung",
            prompt: "Jeder der 3 Diener liefert nach 4 Tagen genau eine Ja/Nein-Information (Ausschlag oder gesund). Warum genügen genau 3 Diener, um 8 Fässer eindeutig zu unterscheiden?",
            options: [
                "Weil ein Diener nach dem Trinken drei Tage lang wach bleibt und die Fässer zählt.",
                "Weil die Zahl 8 durch 3 ohne Rest teilbar ist.",
                "Weil Computer intern gar nicht mit 0 und 1 rechnen, sondern mit den Zahlen 1 bis 8.",
                "Weil 3 Ja/Nein-Stellen (3 Bits) genau 2 × 2 × 2 = 8 verschiedene 0/1-Muster ergeben – genau wie im Binärsystem des Computers."
            ],
            correctIndex: 3
        },
        {
            id: "q5",
            stationLabel: "Modul 5 · Haushaltsgeräte",
            topic: "Schaltlogik & XOR-Prinzip",
            prompt: "Ein Gerät änderte bei jedem Druck auf einen verbundenen Knopf seinen Zustand (Aus ↔ Ein). Wovon hängt es am Ende ab, ob das Gerät wirklich eingeschaltet ist?",
            options: [
                "Nur davon, welcher Knopf als allerletzter gedrückt wurde.",
                "Davon, ob eine ungerade Anzahl der mit dem Gerät verbundenen Knöpfe gedrückt wurde (wie bei einem XOR-Logikgatter im Prozessor).",
                "Davon, dass mindestens 4 von 5 Knöpfen gleichzeitig leuchten.",
                "Davon, dass man jeden Knopf genau zweimal drückt, damit mehr Strom fließt."
            ],
            correctIndex: 1
        }
    ];

    const LETTERS = ["A", "B", "C", "D"];
    const QUIZ_STORAGE_KEY = "minttag_mctest_answers_v2";

    const themeBtn = document.getElementById("theme-btn");
    const mcForm = document.getElementById("mc-form");
    const progressBadge = document.getElementById("progress-badge");
    const lockQuizBtn = document.getElementById("lock-quiz-btn");
    const submitTitle = document.getElementById("submit-title");
    const submitDesc = document.getElementById("submit-desc");

    let answers = {};
    let locked = false;
    let laufzettelCtrl = null;

    function applyTheme(theme) {
        if (theme === "light") {
            document.documentElement.setAttribute("data-theme", "light");
            themeBtn.innerHTML = '<span aria-hidden="true">🌙</span> Dunkel';
        } else {
            document.documentElement.removeAttribute("data-theme");
            themeBtn.innerHTML = '<span aria-hidden="true">☀️</span> Hell';
        }
        try {
            localStorage.setItem("donnerkugeln-theme", theme === "light" ? "light" : "dark");
        } catch (_) {}
    }

    function loadSaved() {
        try {
            const raw = localStorage.getItem(QUIZ_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === "object") {
                    answers = parsed.answers || {};
                }
            }
        } catch (_) {}

        if (window.MintLaufzettel) {
            const st = window.MintLaufzettel.getState();
            if (st.entries && st.entries[11] && st.entries[11].code) {
                locked = true;
            }
        }
    }

    function saveAnswers() {
        try {
            localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify({ answers }));
        } catch (_) {}
    }

    function renderQuestions() {
        mcForm.innerHTML = "";
        QUESTIONS.forEach((q, idx) => {
            const card = document.createElement("article");
            const chosen = answers[q.id];
            card.className = "q-card" + (chosen !== undefined ? " is-answered" : "");

            const optionsHtml = q.options.map((optText, oIdx) => {
                const isSelected = chosen === oIdx;
                return `
                    <label class="option-label ${isSelected ? "selected" : ""} ${locked ? "is-locked" : ""}">
                        <input
                            type="radio"
                            name="${q.id}"
                            value="${oIdx}"
                            ${isSelected ? "checked" : ""}
                            ${locked ? "disabled" : ""}
                        >
                        <span class="option-letter">${LETTERS[oIdx]})</span>
                        <span>${optText}</span>
                    </label>
                `;
            }).join("");

            card.innerHTML = `
                <div class="q-meta">
                    <span class="q-num">Frage ${idx + 1} · ${q.stationLabel}</span>
                    <span class="q-topic">${q.topic}</span>
                </div>
                <p class="q-prompt">${q.prompt}</p>
                <div class="options-grid">${optionsHtml}</div>
            `;

            if (!locked) {
                card.querySelectorAll("input[type='radio']").forEach((radio) => {
                    radio.addEventListener("change", () => {
                        answers[q.id] = parseInt(radio.value, 10);
                        saveAnswers();
                        renderQuestions();
                        updateStatus();
                    });
                });
            }

            mcForm.appendChild(card);
        });
    }

    function updateStatus() {
        const answeredCount = QUESTIONS.filter((q) => answers[q.id] !== undefined).length;
        progressBadge.textContent = `${answeredCount} / ${QUESTIONS.length} beantwortet`;

        if (locked) {
            lockQuizBtn.disabled = true;
            lockQuizBtn.textContent = "✓ Antworten eingeloggt";
            submitTitle.textContent = "MC-Test abgeschlossen!";
            submitDesc.textContent = "Euer Code wurde unten auf dem digitalen Laufzettel gespeichert. Zeigt ihn jetzt der Lehrkraft für die Auswertung!";
        } else {
            lockQuizBtn.disabled = answeredCount < QUESTIONS.length;
            if (answeredCount < QUESTIONS.length) {
                submitTitle.textContent = `Noch ${QUESTIONS.length - answeredCount} Frage(n) offen`;
                submitDesc.textContent = "Beantwortet zuerst alle 5 Fragen, um euren Einlogg-Code zu erhalten.";
            } else {
                submitTitle.textContent = "Alle 5 Fragen beantwortet!";
                submitDesc.textContent = "Klickt jetzt auf ‚Antworten einloggen‘, um euren M11-Einlogg-Code zu erzeugen.";
            }
        }
    }

    lockQuizBtn.addEventListener("click", () => {
        if (locked) return;
        const answeredCount = QUESTIONS.filter((q) => answers[q.id] !== undefined).length;
        if (answeredCount < QUESTIONS.length) return;

        let correctCount = 0;
        QUESTIONS.forEach((q) => {
            if (answers[q.id] === q.correctIndex) correctCount += 1;
        });

        const code = window.MintEinlogg.generateCode(11, correctCount > 0, correctCount);
        locked = true;
        if (window.MintLaufzettel) {
            window.MintLaufzettel.recordResult(11, {
                code,
                summary: "5 Fragen eingeloggt"
            });
            if (laufzettelCtrl) laufzettelCtrl.refresh();
        }
        renderQuestions();
        updateStatus();
    });

    themeBtn.addEventListener("click", () => {
        const isLight = document.documentElement.getAttribute("data-theme") === "light";
        applyTheme(isLight ? "dark" : "light");
    });

    try {
        applyTheme(localStorage.getItem("donnerkugeln-theme") || "dark");
    } catch (_) {
        applyTheme("dark");
    }

    if (window.MintLaufzettel) {
        window.MintLaufzettel.enforceStepGuard(6, { homeHref: "../index.html" });
    }

    loadSaved();
    renderQuestions();
    updateStatus();

    if (window.MintLaufzettel) {
        laufzettelCtrl = window.MintLaufzettel.mountStationBar({
            stepNumber: 6,
            mountInsideSelector: "#laufzettel-anchor",
            homeHref: "../index.html",
            nextHref: "../index.html#zusatzmodule",
        });
    }
})();
