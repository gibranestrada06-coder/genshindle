const MAX_ATTEMPTS = 5;

let allCharacters = [];
let secretCharacter = null;
let guessedNames = [];
let remainingLives = MAX_ATTEMPTS;
let roundFinished = false;

const guessForm = document.getElementById("guess-form");
const characterInput = document.getElementById("character-input");
const suggestionsBox = document.getElementById("suggestions-box");
const submitBtn = document.getElementById("submit-btn");
const statusMessage = document.getElementById("status-message");
const guessesBody = document.getElementById("guesses-body");
const restartContainer = document.getElementById("restart-container");
const restartBtn = document.getElementById("restart-btn");
const livesText = document.getElementById("lives-text");
const livesIndicator = document.getElementById("lives-indicator");

const logoutBtn = document.getElementById("logout-btn");
const activeUserLabel = document.getElementById("active-user-label");
const activeRoleBadge = document.getElementById("active-role-badge");
const adminUsersPanel = document.getElementById("admin-users-panel");
const adminUsersTbody = document.getElementById("admin-users-tbody");
const adminUserFeedback = document.getElementById("admin-user-feedback");
const statPlayed = document.getElementById("stat-played");
const statWins = document.getElementById("stat-wins");
const statLosses = document.getElementById("stat-losses");
const statStreak = document.getElementById("stat-streak");

document.addEventListener("DOMContentLoaded", function () {
    showActiveUser();
    showStats();
    initGame();
});

async function initGame() {
    statusMessage.className = "form-text text-info mt-2";
    characterInput.disabled = true;
    submitBtn.disabled = true;

    try {
        allCharacters = await obtenerPersonajesDesdeAPI();
        loadUserRound();

        if (!roundFinished) {
            characterInput.disabled = false;
            submitBtn.disabled = false;
        }

        statusMessage.className = "form-text text-info mt-2";
    } catch (error) {
        console.error(error);
        characterInput.disabled = true;
        submitBtn.disabled = true;
        statusMessage.className = "form-text text-danger mt-2";
        statusMessage.textContent = "No se pudieron cargar los personajes.";
    }
}

// --- USUARIO Y CLAVES ---

function getCurrentUser() {
    if (typeof getActiveUserSession === "function") {
        return getActiveUserSession();
    }
    return null;
}

function getUsernameKey() {
    const user = getCurrentUser();
    if (user && user.username) {
        return user.username.trim().toLowerCase();
    }
    return "invitado";
}

function getRoundStorageKey() {
    return "genshindle_round_" + getUsernameKey();
}

function getStatsStorageKey() {
    return "genshindle_stats_" + getUsernameKey();
}

function showActiveUser() {
    const user = getCurrentUser();
    const name = user ? user.username : "Invitado";
    const role = user && user.role ? user.role.toUpperCase() : "NORMAL";

    if (activeUserLabel) {
        activeUserLabel.textContent = name;
    }

    if (activeRoleBadge) {
        activeRoleBadge.textContent = role;
        activeRoleBadge.className = role === "ADMIN"
            ? "badge bg-warning text-dark ms-1"
            : "badge bg-info text-dark ms-1";
    }

    renderAdminTable();
}

// --- TABLA DE ADMIN ---

function renderAdminTable() {
    const user = getCurrentUser();
    if (!adminUsersPanel || !adminUsersTbody) return;

    if (!user || user.role !== "admin") {
        adminUsersPanel.classList.add("d-none");
        return;
    }

    adminUsersPanel.classList.remove("d-none");
    adminUsersTbody.innerHTML = "";

    const users = typeof initUsersStorage === "function" ? initUsersStorage() : [];

    for (let i = 0; i < users.length; i++) {
        const u = users[i];
        const uKey = u.username.trim().toLowerCase();
        const isProtected = uKey === "admin" || uKey === "normal";

        const rawStats = localStorage.getItem("genshindle_stats_" + uKey);
        const stats = rawStats ? JSON.parse(rawStats) : { played: 0, wins: 0, losses: 0, streak: 0 };

        const rawRound = sessionStorage.getItem("genshindle_round_" + uKey);
        let roundText = "Sin ronda";
        if (rawRound) {
            const r = JSON.parse(rawRound);
            const tries = r.guessedNames ? r.guessedNames.length : 0;
            roundText = r.roundFinished ? "Finalizada (" + tries + "/5)" : "Activa (" + tries + "/5)";
        }

        const badgeClass = u.role === "admin" ? "bg-warning text-dark" : "bg-info text-dark";
        const actionHtml = isProtected
            ? '<span class="badge bg-secondary">Protegido</span>'
            : '<button type="button" class="btn btn-sm btn-danger py-0 px-2 delete-user-btn" data-user="' + u.username + '">Borrar</button>';

        const tr = document.createElement("tr");
        tr.innerHTML =
            '<td class="fw-semibold">' + u.username + "</td>" +
            "<td>" + (u.email || "-") + "</td>" +
            '<td><span class="badge ' + badgeClass + '">' + String(u.role || "normal").toUpperCase() + "</span></td>" +
            "<td>" + stats.played + "</td>" +
            '<td class="text-success fw-bold">' + stats.wins + "</td>" +
            '<td class="text-danger fw-bold">' + stats.losses + "</td>" +
            '<td class="text-warning fw-bold">' + stats.streak + "</td>" +
            "<td>" + roundText + "</td>" +
            "<td>" + actionHtml + "</td>";

        adminUsersTbody.appendChild(tr);
    }
}

if (adminUsersTbody) {
    adminUsersTbody.addEventListener("click", function (event) {
        const btn = event.target.closest(".delete-user-btn");
        if (!btn || typeof deleteUserByAdmin !== "function") return;

        const targetUser = btn.getAttribute("data-user");
        const result = deleteUserByAdmin(targetUser);

        if (adminUserFeedback) {
            adminUserFeedback.classList.remove("d-none", "text-danger", "text-success");
            adminUserFeedback.classList.add(result.ok ? "text-success" : "text-danger");
            adminUserFeedback.textContent = result.ok ? 'Usuario "' + targetUser + '" eliminado.' : result.message;
        }

        if (result.ok) {
            if (result.deletedOwnSession) {
                window.location.href = "../index.html";
                return;
            }
            renderAdminTable();
        }
    });
}

// --- RONDA EN SESSIONSTORAGE ---

function clearBoard() {
    secretCharacter = null;
    guessedNames = [];
    remainingLives = MAX_ATTEMPTS;
    roundFinished = false;
    guessesBody.innerHTML = "";
    suggestionsBox.classList.add("d-none");
    restartContainer.classList.add("d-none");
    characterInput.value = "";
}

function saveRound() {
    const data = {
        secretName: secretCharacter ? secretCharacter.name : null,
        guessedNames: guessedNames,
        remainingLives: remainingLives,
        roundFinished: roundFinished
    };
    sessionStorage.setItem(getRoundStorageKey(), JSON.stringify(data));
}

function loadUserRound() {
    showActiveUser();
    showStats();
    clearBoard();

    const saved = sessionStorage.getItem(getRoundStorageKey());
    if (!saved) {
        startNewRound();
        return;
    }

    const data = JSON.parse(saved);
    const found = allCharacters.find(function (c) {
        return c.name === data.secretName;
    });

    if (!found) {
        startNewRound();
        return;
    }

    secretCharacter = found;
    guessedNames = data.guessedNames || [];
    remainingLives = typeof data.remainingLives === "number" ? data.remainingLives : MAX_ATTEMPTS;
    roundFinished = Boolean(data.roundFinished);

    for (let i = 0; i < guessedNames.length; i++) {
        const charObj = allCharacters.find(function (c) {
            return c.name === guessedNames[i];
        });
        if (charObj) {
            renderGuessRow(charObj);
        }
    }

    updateLivesDisplay();

    if (roundFinished) {
        applyEndGameUI(guessedNames.includes(secretCharacter.name));
    } else {
        characterInput.disabled = false;
        submitBtn.disabled = false;
    }
}

function startNewRound() {
    clearBoard();
    const randomIndex = Math.floor(Math.random() * allCharacters.length);
    secretCharacter = allCharacters[randomIndex];
    characterInput.disabled = false;
    submitBtn.disabled = false;

    updateLivesDisplay();
    saveRound();
    renderAdminTable();
}

// --- ESTADÍSTICAS EN LOCALSTORAGE ---

function getStats() {
    const saved = localStorage.getItem(getStatsStorageKey());
    if (!saved) {
        return { played: 0, wins: 0, losses: 0, streak: 0 };
    }
    return JSON.parse(saved);
}

function saveStatsResult(won) {
    const stats = getStats();
    stats.played += 1;

    if (won) {
        stats.wins += 1;
        stats.streak += 1;
    } else {
        stats.losses += 1;
        stats.streak = 0;
    }

    localStorage.setItem(getStatsStorageKey(), JSON.stringify(stats));
    showStats();
}

function showStats() {
    const stats = getStats();
    if (statPlayed) statPlayed.textContent = stats.played;
    if (statWins) statWins.textContent = stats.wins;
    if (statLosses) statLosses.textContent = stats.losses;
    if (statStreak) statStreak.textContent = stats.streak;
}

// --- AUTOCOMPLETADO Y JUEGO ---

characterInput.addEventListener("input", function () {
    const query = characterInput.value.trim().toLowerCase();
    suggestionsBox.innerHTML = "";

    if (!query) {
        suggestionsBox.classList.add("d-none");
        return;
    }

    const matches = allCharacters.filter(function (char) {
        return char.name.toLowerCase().includes(query);
    });

    if (matches.length === 0) {
        suggestionsBox.classList.add("d-none");
        return;
    }

    for (let i = 0; i < matches.length && i < 8; i++) {
        const char = matches[i];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "list-group-item list-group-item-action text-start";
        btn.textContent = char.name;

        btn.addEventListener("click", function () {
            characterInput.value = char.name;
            suggestionsBox.classList.add("d-none");
            characterInput.focus();
        });

        suggestionsBox.appendChild(btn);
    }

    suggestionsBox.classList.remove("d-none");
});

document.addEventListener("click", function (event) {
    if (!characterInput.contains(event.target) && !suggestionsBox.contains(event.target)) {
        suggestionsBox.classList.add("d-none");
    }
});

function updateLivesDisplay() {
    if (livesText) {
        livesText.textContent = "Intentos restantes: " + remainingLives + " / " + MAX_ATTEMPTS;
    }

    if (livesIndicator) {
        let html = "";
        for (let i = 1; i <= MAX_ATTEMPTS; i++) {
            const lostClass = i > remainingLives ? "life-lost" : "";
            html += '<span class="text-danger mx-1 ' + lostClass + '">♥</span>';
        }
        livesIndicator.innerHTML = html;
    }
}

guessForm.addEventListener("submit", function (event) {
    event.preventDefault();
    if (roundFinished) return;

    suggestionsBox.classList.add("d-none");
    const userInput = characterInput.value.trim();
    if (!userInput) return;

    const selectedChar = allCharacters.find(function (c) {
        return c.name.toLowerCase() === userInput.toLowerCase();
    });

    if (!selectedChar) {
        alert("Personaje no encontrado. Selecciona uno válido de la lista.");
        return;
    }

    if (guessedNames.includes(selectedChar.name)) {
        alert("Ya intentaste con ese personaje.");
        characterInput.value = "";
        return;
    }

    guessedNames.push(selectedChar.name);
    remainingLives -= 1;
    updateLivesDisplay();
    renderGuessRow(selectedChar);
    characterInput.value = "";

    if (selectedChar.name === secretCharacter.name) {
        finishRound(true);
        return;
    }

    if (remainingLives <= 0) {
        finishRound(false);
        return;
    }

    saveRound();
    renderAdminTable();
});

function renderGuessRow(guess) {
    const row = document.createElement("tr");

    const visionClass = guess.vision === secretCharacter.vision ? "match-correct" : "match-wrong";
    const weaponClass = guess.weapon === secretCharacter.weapon ? "match-correct" : "match-wrong";
    const rarityClass = guess.rarity === secretCharacter.rarity ? "match-correct" : "match-wrong";

    const avatarHtml = guess.icon
        ? '<img src="' + guess.icon + '" alt="' + guess.name + '" class="character-avatar" onerror="this.style.display=\'none\'">'
        : "";

    row.innerHTML =
        '<td class="text-start">' + avatarHtml + "<strong>" + guess.name + "</strong></td>" +
        '<td class="' + visionClass + '">' + guess.vision + "</td>" +
        '<td class="' + weaponClass + '">' + guess.weapon + "</td>" +
        '<td class="' + rarityClass + '">' + guess.rarity + "</td>";

    guessesBody.prepend(row);
}

function finishRound(won) {
    roundFinished = true;
    saveStatsResult(won);
    saveRound();
    applyEndGameUI(won);
    renderAdminTable();
}

function applyEndGameUI(won) {
    characterInput.disabled = true;
    submitBtn.disabled = true;
    suggestionsBox.classList.add("d-none");
    restartContainer.classList.remove("d-none");

    if (won) {
        statusMessage.className = "form-text text-success fw-bold mt-2";
        statusMessage.textContent = "¡Felicidades! Adivinaste a " + secretCharacter.name + " en " + guessedNames.length + " intento(s).";
    } else {
        statusMessage.className = "form-text text-danger fw-bold mt-2";
        statusMessage.textContent = "¡Sin vidas! Se acabaron los " + MAX_ATTEMPTS + " intentos. El personaje secreto era " + secretCharacter.name + ".";
    }
}

restartBtn.addEventListener("click", function () {
    statusMessage.className = "form-text text-info mt-2";
    statusMessage.textContent = "Nueva partida iniciada. ¡Suerte!";
    startNewRound();
});

if (logoutBtn) {
    logoutBtn.addEventListener("click", function () {
        if (typeof logoutCurrentUser === "function") {
            logoutCurrentUser();
        }
        window.location.href = "../index.html";
    });
}