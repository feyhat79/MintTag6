/**
 * Gemeinsame Einlogg-Code-Logik für MINT-Tag Klasse 6.
 * Kodiert Station, Lösungsstatus, Kennzahl (z. B. Wiegungen/Fehler) und Salt
 * in einen kurzen, prüfsummen-geschützten Code für den analogen Laufzettel.
 */
(function (global) {
    "use strict";

    // 32 eindeutige Zeichen (ohne 0, O, 1, I, L)
    const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    const SECRET_KEY = 0x5A3D;
    const SECRET_KEY_20 = 0x5A3D7;

    const STATIONS = [
        {
            id: 1,
            order: 1,
            key: "karten",
            prefix: "K1",
            name: "Kartensortierung",
            defaultRole: "pflicht",
            modeHint: "Analog",
            placeholder: "Durchläufe (z. B. 6) oder Code",
        },
        {
            id: 2,
            order: 2,
            key: "astronom",
            prefix: "A2",
            name: "Entschlüsseln (Astronom)",
            defaultRole: "pflicht",
            modeHint: "Analog + Caesar",
            placeholder: "z. B. 4/0 (Wörter/Fehler) oder Code",
        },
        {
            id: 3,
            order: 3,
            key: "donnerkugeln",
            prefix: "D3",
            name: "Die schwere Kugel",
            defaultRole: "pflicht",
            modeHint: "Digital",
            placeholder: "Code D3-XXXX oder Wiegungen (z. B. 2)",
        },
        {
            id: 4,
            order: 4,
            key: "faesser",
            prefix: "F4",
            name: "Das vergiftete Fass",
            defaultRole: "pflicht",
            modeHint: "Digital",
            placeholder: "Code F4-XXXX oder ok / falsch",
        },
        {
            id: 5,
            order: 7,
            key: "beete",
            prefix: "B5",
            name: "Beete bewässern",
            defaultRole: "zusatz",
            modeHint: "Digital",
            placeholder: "Code B5-XXXX oder Sprenger (z. B. 2)",
        },
        {
            id: 6,
            order: 8,
            key: "quartier",
            prefix: "Q6",
            name: "Farbiges Quartier",
            defaultRole: "zusatz",
            modeHint: "Digital",
            placeholder: "Code Q6-XXXX oder ok / falsch",
        },
        {
            id: 7,
            order: 5,
            key: "geraete",
            prefix: "G7",
            name: "Haushaltsgeräte",
            defaultRole: "pflicht",
            modeHint: "Digital",
            placeholder: "Code G7-XXXX oder Knöpfe (z. B. BCDE)",
        },
        {
            id: 8,
            order: 9,
            key: "viren",
            prefix: "V8",
            name: "Computerviren",
            defaultRole: "zusatz",
            modeHint: "Digital",
            placeholder: "Code V8-XXXX oder 5/4 (Tage/Knoten)",
        },
        {
            id: 9,
            order: 10,
            key: "zauberschule",
            prefix: "Z9",
            name: "Zauberschule",
            defaultRole: "zusatz",
            modeHint: "Digital",
            placeholder: "Code Z9-XXXX oder Zeit in Sek. (18)",
        },
        {
            id: 10,
            order: 11,
            key: "sudoku",
            prefix: "T10",
            name: "Tannen-Sudoku",
            defaultRole: "zusatz",
            modeHint: "Digital",
            placeholder: "Code T10-XXXX oder ok / falsch",
        },
        {
            id: 11,
            order: 6,
            key: "mctest",
            prefix: "M11",
            name: "MC-Test (Informatik)",
            defaultRole: "pflicht",
            modeHint: "Digital · Abzug",
            placeholder: "Code M11-XXXX oder 0–5",
        },
    ];

    const STATION_BY_ID = Object.fromEntries(STATIONS.map((s) => [s.id, s]));
    const STATION_BY_KEY = Object.fromEntries(STATIONS.map((s) => [s.key, s]));
    const STATION_BY_PREFIX = Object.fromEntries(STATIONS.map((s) => [s.prefix, s]));

    function computeCheckChar(payload15) {
        let h = (payload15 ^ SECRET_KEY) >>> 0;
        h = (Math.imul(h, 2654435761) ^ (h >>> 7)) >>> 0;
        return ALPHABET[h % 32];
    }

    function encodePayload(stationId, ok, metric, salt, groupId) {
        const sId = Math.max(1, Math.min(15, stationId | 0));
        const okBit = ok ? 1 : 0;
        const m = Math.max(0, Math.min(63, metric | 0));
        const rnd = (typeof salt === "number" ? salt : Math.floor(Math.random() * 16)) & 0x0f;

        if (typeof groupId === "number" && groupId >= 1 && groupId <= 31) {
            const gId = groupId | 0;
            const raw20 = (gId << 15) | (sId << 11) | (okBit << 10) | (m << 4) | rnd;
            const obfuscated20 = raw20 ^ SECRET_KEY_20;
            const c1 = ALPHABET[(obfuscated20 >> 15) & 31];
            const c2 = ALPHABET[(obfuscated20 >> 10) & 31];
            const c3 = ALPHABET[(obfuscated20 >> 5) & 31];
            const c4 = ALPHABET[obfuscated20 & 31];
            const chk = computeCheckChar(raw20);
            return `${c1}${c2}${c3}${c4}${chk}`;
        }

        const raw15 = (sId << 11) | (okBit << 10) | (m << 4) | rnd;
        const obfuscated = raw15 ^ (SECRET_KEY & 0x7fff);

        const c1 = ALPHABET[(obfuscated >> 10) & 31];
        const c2 = ALPHABET[(obfuscated >> 5) & 31];
        const c3 = ALPHABET[obfuscated & 31];
        const chk = computeCheckChar(raw15);
        return `${c1}${c2}${c3}${chk}`;
    }

    function generateCode(stationIdOrKey, ok, metric = 0, salt, groupId) {
        const st = typeof stationIdOrKey === "number"
            ? STATION_BY_ID[stationIdOrKey]
            : (STATION_BY_KEY[stationIdOrKey] || STATION_BY_PREFIX[String(stationIdOrKey).toUpperCase()]);
        if (!st) {
            throw new Error(`Unbekannte Station: ${stationIdOrKey}`);
        }
        let resolvedGroupId = groupId;
        if (resolvedGroupId === undefined && global.MintLaufzettel && typeof global.MintLaufzettel.getState === "function") {
            const lz = global.MintLaufzettel.getState();
            if (lz && typeof lz.groupId === "number" && lz.groupId >= 1) {
                resolvedGroupId = lz.groupId;
            }
        }
        const body = encodePayload(st.id, ok, metric, salt, resolvedGroupId);
        return `${st.prefix}-${body}`;
    }

    function decodeCode(rawInput, expectedStationId) {
        if (!rawInput || typeof rawInput !== "string") {
            return { valid: false, reason: "Leere Eingabe" };
        }

        const cleaned = rawInput.trim().toUpperCase().replace(/\s+/g, "");
        let prefix = null;
        let body = cleaned;

        if (cleaned.includes("-")) {
            const parts = cleaned.split("-");
            if (parts.length !== 2) {
                return { valid: false, reason: "Ungültiges Code-Format" };
            }
            prefix = parts[0];
            body = parts[1];
        } else {
            // Prüfen ob Prefix direkt vorangestellt wurde (z. B. F4XXXXX oder F4XXXX)
            for (const st of STATIONS) {
                if (cleaned.startsWith(st.prefix) && (cleaned.length === st.prefix.length + 5 || cleaned.length === st.prefix.length + 4)) {
                    prefix = st.prefix;
                    body = cleaned.slice(st.prefix.length);
                    break;
                }
            }
        }

        if (body.length !== 4 && body.length !== 5) {
            return { valid: false, reason: "Code muss 5 Zeichen (bzw. 4 ohne Gruppe) + Präfix haben" };
        }

        const idx = [];
        for (let i = 0; i < body.length; i++) {
            const pos = ALPHABET.indexOf(body[i]);
            if (pos === -1) {
                return { valid: false, reason: `Ungültiges Zeichen '${body[i]}'` };
            }
            idx.push(pos);
        }

        let groupId = null;
        let rawPayload;
        if (body.length === 5) {
            const obfuscated20 = (idx[0] << 15) | (idx[1] << 10) | (idx[2] << 5) | idx[3];
            rawPayload = obfuscated20 ^ SECRET_KEY_20;
            const expectedChk = computeCheckChar(rawPayload);
            if (body[4] !== expectedChk) {
                return { valid: false, reason: "Prüfziffer stimmt nicht (Tippfehler?)" };
            }
            groupId = (rawPayload >> 15) & 0x1f;
        } else {
            const obfuscated = (idx[0] << 10) | (idx[1] << 5) | idx[2];
            rawPayload = obfuscated ^ (SECRET_KEY & 0x7fff);
            const expectedChk = computeCheckChar(rawPayload);
            if (body[3] !== expectedChk) {
                return { valid: false, reason: "Prüfziffer stimmt nicht (Tippfehler?)" };
            }
        }

        const stationId = (rawPayload >> 11) & 0x0f;
        const ok = ((rawPayload >> 10) & 1) === 1;
        const metric = (rawPayload >> 4) & 0x3f;
        const salt = rawPayload & 0x0f;

        const st = STATION_BY_ID[stationId];
        if (!st) {
            return { valid: false, reason: "Unbekannte Stations-ID im Code" };
        }
        if (groupId !== null && groupId < 1) {
            return { valid: false, reason: "Ungültige Gruppen-ID im Code" };
        }
        if (prefix && prefix !== st.prefix) {
            return { valid: false, reason: `Präfix ${prefix} passt nicht zum Code (${st.prefix})` };
        }
        if (expectedStationId && stationId !== expectedStationId) {
            return { valid: false, reason: `Code gehört zu Station ${st.id} (${st.name})` };
        }

        return {
            valid: true,
            groupId,
            stationId,
            stationKey: st.key,
            prefix: st.prefix,
            ok,
            metric,
            salt,
            normalized: `${st.prefix}-${body}`,
        };
    }

    /**
     * Berechnet die Golf-Punkte für eine Station (niedriger = besser; Zusatz gibt Abzug).
     * Akzeptiert entweder einen Einlogg-Code oder eine analoge Direkteingabe.
     */
    function evaluateStationEntry(stationId, rawInput, role) {
        const st = STATION_BY_ID[stationId];
        if (!st || role === "off") {
            return { status: "off", points: 0, label: "Aus" };
        }

        const trimmed = (rawInput || "").trim();
        if (!trimmed) {
            return { status: "empty", points: null, label: "Offen" };
        }

        const isBonus = role === "zusatz";

        // 1. Versuch: Als Einlogg-Code dekodieren
        const upper = trimmed.toUpperCase().replace(/\s+/g, "");
        const hasPrefixBody = STATIONS.some(
            (s) => upper.startsWith(s.prefix) && (upper.length === s.prefix.length + 4 || upper.length === s.prefix.length + 5)
        );
        const isSwitchCombo = stationId === 7 && /^[A-E,\s+]+$/i.test(trimmed) && !upper.startsWith("G7");
        const isPureCode = (upper.length === 4 || upper.length === 5) && !/^\d+$/.test(upper) && !isSwitchCombo;

        if (!isSwitchCombo && (upper.includes("-") || hasPrefixBody || isPureCode)) {
            const decoded = decodeCode(upper, stationId);
            if (!decoded.valid) {
                return { status: "error", points: null, label: decoded.reason };
            }
            const labelDetail = decoded.groupId
                ? `Gr. ${decoded.groupId} · ${decoded.normalized}`
                : `Code ${decoded.normalized}`;
            return scoreDecoded(stationId, decoded.ok, decoded.metric, isBonus, labelDetail);
        }

        // 2. Versuch: Direkte analoge / manuelle Eingabe je Station
        return scoreManualInput(stationId, trimmed, isBonus);
    }

    function scoreDecoded(stationId, ok, metric, isBonus, sourceLabel) {
        switch (stationId) {
            case 1: {
                // Kartensortierung: 6 Durchläufe ideal (4 Pkt.), je 1 Abweichung +2 Pkt. (max. 10 Pkt.)
                if (isBonus) {
                    return ok
                        ? { status: "ok", points: -10, label: "−10 Bonus", detail: sourceLabel }
                        : { status: "wrong", points: 0, label: "0 (falsch)", detail: sourceLabel };
                }
                if (ok) {
                    return { status: "ok", points: 4, label: "4 Pkt.", detail: `${sourceLabel} · 6 Durchläufe` };
                }
                const diff = Math.abs((metric | 0) - 6);
                const pts = Math.min(10, 4 + diff * 2);
                return {
                    status: pts < 10 ? "partial" : "wrong",
                    points: pts,
                    label: `${pts} Pkt.`,
                    detail: `${sourceLabel} · ${metric} Durchläufe (Ideal: 6)`,
                };
            }

            case 2: {
                // Astronom: 4 Pkt. bei 4/4 Wörtern (0 Fehler), sonst +1 je Zeichenfehler (max. 10 Pkt.)
                if (isBonus) {
                    return ok && metric === 0
                        ? { status: "ok", points: -10, label: "−10 Bonus", detail: sourceLabel }
                        : { status: "wrong", points: 0, label: "0 (Fehler)", detail: sourceLabel };
                }
                if (ok && metric === 0) {
                    return { status: "ok", points: 4, label: "4 Pkt.", detail: `${sourceLabel} · 0 Fehler` };
                }
                if (!ok && (metric === 0 || metric >= 60)) {
                    return { status: "wrong", points: 10, label: "10 Pkt.", detail: `${sourceLabel} · nicht geschafft` };
                }
                const pts = Math.min(10, 4 + Math.max(1, metric));
                return {
                    status: pts < 10 ? "partial" : "wrong",
                    points: pts,
                    label: `${pts} Pkt.`,
                    detail: `${sourceLabel} · ${metric} Fehler`,
                };
            }

            case 3: {
                // Donnerkugeln: max. 10 Pkt. | 2 Pkt. nur bei 2 Wiegungen + richtiger Methode
                if (isBonus) {
                    if (ok && metric === 2) return { status: "ok", points: -10, label: "−10 Bonus", detail: `${sourceLabel} · 2 Wieg.` };
                    if (ok && metric === 3) return { status: "partial", points: -5, label: "−5 Bonus", detail: `${sourceLabel} · 3 Wieg.` };
                    return { status: "wrong", points: 0, label: "0", detail: `${sourceLabel}` };
                }
                if (!ok || metric < 2) {
                    const reason = metric === 1 ? "geraten / nicht eindeutig" : "falsche Kugel";
                    return { status: "wrong", points: 10, label: "10 Pkt.", detail: `${sourceLabel} · ${reason}` };
                }
                const pts = Math.min(9, metric);
                return {
                    status: pts === 2 ? "ok" : "partial",
                    points: pts,
                    label: `${pts} Pkt.`,
                    detail: `${sourceLabel} · ${metric} Wiegungen`,
                };
            }

            case 4: {
                // Vergiftetes Fass 8x3:
                // ok=true & metric=0 -> 3 Pkt. (0 Redundanzen + richtiges Fass)
                // ok=true & metric=1 -> 8 Pkt. (0 Redundanzen + Ablesefehler)
                // ok=false & metric 1..7 -> min(10, 3 + 2*r) Pkt. (Glückstreffer bei r Redundanzen)
                // ok=false & metric=0 oder >=10 -> 10 Pkt. (falsches Fass bei redundantem Plan)
                if (isBonus) {
                    return ok && metric === 0
                        ? { status: "ok", points: -10, label: "−10 Bonus", detail: sourceLabel }
                        : { status: "wrong", points: 0, label: "0 (nicht eindeutig)", detail: sourceLabel };
                }
                if (ok) {
                    if (metric === 1) {
                        return { status: "partial", points: 8, label: "8 Pkt.", detail: `${sourceLabel} · Plan eindeutig, Ablesefehler` };
                    }
                    return { status: "ok", points: 3, label: "3 Pkt.", detail: `${sourceLabel} · Plan sicher (0 Redundanzen)` };
                }
                if (metric >= 1 && metric <= 7) {
                    const pts = Math.min(10, 3 + metric * 2);
                    return { status: "wrong", points: pts, label: `${pts} Pkt.`, detail: `${sourceLabel} · ${metric} Redundanz(en)` };
                }
                return { status: "wrong", points: 10, label: "10 Pkt.", detail: `${sourceLabel} · falscher Plan & Fass` };
            }

            case 5: {
                // Beete: metric = Sprengeranzahl (Optimum 2), ok = alle Blumen nass
                if (isBonus) {
                    if (!ok) return { status: "wrong", points: 0, label: "0 (trocken)", detail: sourceLabel };
                    if (metric <= 2) return { status: "ok", points: -10, label: "−10 Bonus", detail: `${sourceLabel} · 2 Sprenger` };
                    if (metric === 3) return { status: "partial", points: -5, label: "−5 Bonus", detail: `${sourceLabel} · 3 Sprenger` };
                    return { status: "wrong", points: 0, label: "0 (>3 Spr.)", detail: sourceLabel };
                }
                if (!ok) {
                    return { status: "wrong", points: 12, label: "12 Pkt.", detail: `${sourceLabel} · unbewässert (+10)` };
                }
                const extra = Math.max(0, metric - 2);
                const pts = 2 + extra * 3;
                return {
                    status: extra === 0 ? "ok" : "partial",
                    points: pts,
                    label: `${pts} Pkt.`,
                    detail: `${sourceLabel} · ${metric} Sprenger`,
                };
            }

            case 6:
            case 10: {
                // Quartier / Tannen-Sudoku: ok = komplett regelkonform
                if (isBonus) {
                    return ok
                        ? { status: "ok", points: -10, label: "−10 Bonus", detail: sourceLabel }
                        : { status: "wrong", points: 0, label: "0 (Fehler)", detail: sourceLabel };
                }
                return ok
                    ? { status: "ok", points: 0, label: "0 Pkt.", detail: `${sourceLabel} · korrekt` }
                    : { status: "wrong", points: 10, label: "10 Pkt.", detail: `${sourceLabel} · Regelverstoß (+10)` };
            }

            case 7: {
                // Haushaltsgeräte: 4 Pkt. bei exakter Schaltung, sonst +2 je falschem Gerät (max. 10 Pkt.)
                if (isBonus) {
                    return ok
                        ? { status: "ok", points: -10, label: "−10 Bonus", detail: sourceLabel }
                        : { status: "wrong", points: 0, label: "0 (falsch)", detail: sourceLabel };
                }
                if (ok) {
                    return { status: "ok", points: 4, label: "4 Pkt.", detail: `${sourceLabel} · Schaltung exakt` };
                }
                const wrong = metric > 0 ? metric : 3;
                const pts = Math.min(10, 4 + wrong * 2);
                return { status: "wrong", points: pts, label: `${pts} Pkt.`, detail: `${sourceLabel} · ${wrong} falsche(s) Gerät(e)` };
            }

            case 8: {
                // Computerviren: ok = 5 Tage richtig, metric = Anzahl richtiger Zielknoten (0..4)
                const nodesOk = Math.max(0, Math.min(4, metric));
                if (isBonus) {
                    if (ok && nodesOk === 4) return { status: "ok", points: -10, label: "−10 Bonus", detail: `${sourceLabel} · 5 Tage & 4/4 Knoten` };
                    if (ok) return { status: "partial", points: -5, label: "−5 Bonus", detail: `${sourceLabel} · 5 Tage (${nodesOk}/4 Knoten)` };
                    return { status: "wrong", points: 0, label: "0", detail: sourceLabel };
                }
                const dayPts = ok ? 5 : 13;
                const wrongNodes = 4 - nodesOk;
                const nodePts = nodesOk * 2 + wrongNodes * 4;
                const pts = dayPts + nodePts;
                return {
                    status: ok && nodesOk === 4 ? "ok" : "wrong",
                    points: pts,
                    label: `${pts} Pkt.`,
                    detail: `${sourceLabel} · Tage ${ok ? "✓" : "✕"}, ${nodesOk}/4 Knoten`,
                };
            }

            case 9: {
                // Zauberschule: ok = 18s exakt, metric = Zeit in Sekunden
                if (isBonus) {
                    return ok || metric === 18
                        ? { status: "ok", points: -10, label: "−10 Bonus", detail: `${sourceLabel} · 18 Sek.` }
                        : { status: "wrong", points: 0, label: "0", detail: `${sourceLabel} · ${metric} Sek.` };
                }
                if (ok || metric === 18) {
                    return { status: "ok", points: 5, label: "5 Pkt.", detail: `${sourceLabel} · 18 Sek.` };
                }
                return { status: "wrong", points: 15, label: "15 Pkt.", detail: `${sourceLabel} · ${metric} Sek. (+10)` };
            }

            case 11: {
                // MC-Test (Informatik): metric = richtige Antworten (0..5), jeweils -2 Pkt. Abzug
                const correct = Math.max(0, Math.min(5, metric | 0));
                const pts = -(correct * 2);
                const status = correct >= 4 ? "ok" : correct >= 2 ? "partial" : "wrong";
                return {
                    status,
                    points: pts,
                    label: pts < 0 ? `${pts} Pkt. (${correct}/5)` : "0 Pkt. (0/5)",
                    detail: `${sourceLabel} · ${correct} von 5 richtig`,
                };
            }

            default:
                return { status: "error", points: null, label: "Unbekannt" };
        }
    }

    function parseBooleanWord(str) {
        const v = str.trim().toLowerCase();
        if (["ok", "ja", "j", "richtig", "r", "1", "true", "✓"].includes(v)) return true;
        if (["falsch", "nein", "n", "f", "0", "false", "x", "✕"].includes(v)) return false;
        return null;
    }

    function scoreManualInput(stationId, raw, isBonus) {
        const lower = raw.trim().toLowerCase();
        const boolVal = parseBooleanWord(lower);

        switch (stationId) {
            case 1: {
                // Durchläufe als Zahl (Ideal 6)
                const n = Number(lower.replace(",", "."));
                if (!Number.isInteger(n) || n < 0 || n > 63) {
                    if (boolVal !== null) return scoreDecoded(1, boolVal, boolVal ? 6 : 0, isBonus, "Manuell");
                    return { status: "error", points: null, label: "Zahl (z. B. 6) eingeben" };
                }
                return scoreDecoded(1, n === 6, n, isBonus, "Manuell");
            }

            case 2: {
                // Format: "4/0" (richtige Wörter / falsche Zeichen) oder "ok" / "falsch" oder "4"
                const slash = lower.match(/^(\d+)\s*\/\s*(\d+)$/);
                if (slash) {
                    const words = parseInt(slash[1], 10);
                    const errChars = parseInt(slash[2], 10);
                    if (words > 4) return { status: "error", points: null, label: "Max. 4 Wörter" };
                    if (isBonus) {
                        return words === 4 && errChars === 0
                            ? { status: "ok", points: -10, label: "−10 Bonus", detail: "4/4 Wörter" }
                            : { status: "wrong", points: 0, label: "0", detail: `${words}/4 Wörter, ${errChars} F.` };
                    }
                    const totalErr = (4 - words) * 3 + errChars;
                    const pts = Math.min(10, 4 + totalErr);
                    return {
                        status: totalErr === 0 ? "ok" : (pts < 10 ? "partial" : "wrong"),
                        points: pts,
                        label: `${pts} Pkt.`,
                        detail: `${words}/4 Wörter, ${errChars} Fehler`,
                    };
                }
                if (/^[0-4]$/.test(lower)) {
                    const words = parseInt(lower, 10);
                    return scoreManualInput(2, `${words}/0`, isBonus);
                }
                if (boolVal !== null) {
                    return scoreDecoded(2, boolVal, boolVal ? 0 : 63, isBonus, "Manuell");
                }
                return { status: "error", points: null, label: "z. B. 4/0 (Wörter/Fehler) oder ok" };
            }

            case 3: {
                // Format: "2" (Wiegungen + Methode) oder "2x" / "2f" (falsche Kugel)
                const m = lower.match(/^(\d+)\s*(f|x|falsch)?$/);
                if (m) {
                    const w = parseInt(m[1], 10);
                    const wrongBall = Boolean(m[2]);
                    if (wrongBall) return scoreDecoded(3, false, 2, isBonus, "Manuell");
                    if (w < 2) return scoreDecoded(3, false, 1, isBonus, "Manuell");
                    return scoreDecoded(3, true, w, isBonus, "Manuell");
                }
                if (boolVal !== null) {
                    return scoreDecoded(3, boolVal, boolVal ? 2 : 2, isBonus, "Manuell");
                }
                return { status: "error", points: null, label: "Wiegungen (z. B. 2) oder Code" };
            }

            case 4:
            case 6:
            case 10: {
                if (boolVal !== null) {
                    return scoreDecoded(stationId, boolVal, 0, isBonus, "Manuell");
                }
                return { status: "error", points: null, label: "Code oder ok / falsch" };
            }

            case 5: {
                const m = lower.match(/^(\d+)\s*(f|x|trocken)?$/);
                if (m) {
                    const spr = parseInt(m[1], 10);
                    const dry = Boolean(m[2]);
                    return scoreDecoded(5, !dry, spr, isBonus, "Manuell");
                }
                if (boolVal !== null) {
                    return scoreDecoded(5, boolVal, 2, isBonus, "Manuell");
                }
                return { status: "error", points: null, label: "Sprengerzahl (2) oder Code" };
            }

            case 7: {
                // Knöpfe (z. B. "BCDE" oder "B, C, D, E")
                if (/^[a-e,\s+]+$/i.test(lower)) {
                    const letters = Array.from(new Set(lower.toUpperCase().replace(/[^A-E]/g, "").split(""))).sort().join("");
                    if (!letters) return { status: "error", points: null, label: "Knöpfe A–E oder Code" };
                    const isExact = letters === "BCDE";
                    return scoreDecoded(7, isExact, 0, isBonus, `Knöpfe ${letters}`);
                }
                if (boolVal !== null) {
                    return scoreDecoded(7, boolVal, boolVal ? 0 : 1, isBonus, "Manuell");
                }
                return { status: "error", points: null, label: "Code oder Knöpfe (BCDE)" };
            }

            case 8: {
                // Format: "5/4" (Tage / richtige Knoten 0..4) oder "ok"
                const m = lower.match(/^(\d+)\s*\/\s*([0-4])$/);
                if (m) {
                    const days = parseInt(m[1], 10);
                    const nodesOk = parseInt(m[2], 10);
                    return scoreDecoded(8, days === 5, nodesOk, isBonus, `Manuell (${days}d, ${nodesOk}/4)`);
                }
                if (boolVal !== null) {
                    return scoreDecoded(8, boolVal, boolVal ? 4 : 0, isBonus, "Manuell");
                }
                return { status: "error", points: null, label: "z. B. 5/4 (Tage/Knoten) oder Code" };
            }

            case 9: {
                const m = lower.match(/^(\d+)\s*s?$/);
                if (m) {
                    const sec = parseInt(m[1], 10);
                    return scoreDecoded(9, sec === 18, sec, isBonus, "Manuell");
                }
                if (boolVal !== null) {
                    return scoreDecoded(9, boolVal, boolVal ? 18 : 0, isBonus, "Manuell");
                }
                return { status: "error", points: null, label: "Sekunden (18) oder Code" };
            }

            case 11: {
                const m = lower.match(/^([0-5])(?:\s*\/\s*5)?$/);
                if (m) {
                    const correct = parseInt(m[1], 10);
                    return scoreDecoded(11, correct > 0, correct, isBonus, "Manuell");
                }
                return { status: "error", points: null, label: "0–5 Richtige oder M11-Code" };
            }

            default:
                return { status: "error", points: null, label: "Ungültige Eingabe" };
        }
    }

    global.MintEinlogg = {
        STATIONS,
        STATION_BY_ID,
        STATION_BY_KEY,
        generateCode,
        decodeCode,
        evaluateStationEntry,
    };
})(typeof window !== "undefined" ? window : globalThis);
