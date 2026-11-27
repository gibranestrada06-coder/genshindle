const USERS_KEY = "genshindle_users_v1";
const SESSION_USER_KEY = "genshindle_active_user_v1";
const REMEMBER_USER_KEY = "genshindle_remembered_user_v1";
const PROTECTED_USERNAMES = ["admin", "normal"];

// PRUEBA / DATOS BASE: Usuarios 'admin' y 'normal' guardados en localStorage
const DEFAULT_USERS = [
    {
        username: "admin",
        email: "admin@genshindle.com",
        password: "123",
        role: "admin"
    },
    {
        username: "normal",
        email: "normal@genshindle.com",
        password: "123",
        role: "normal"
    }
];

function initUsersStorage() {
    const existing = localStorage.getItem(USERS_KEY);
    if (!existing) {
        localStorage.setItem(USERS_KEY, JSON.stringify(DEFAULT_USERS));
        console.log("Usuarios guardados en localStorage:", DEFAULT_USERS);
        return DEFAULT_USERS;
    }

    try {
        const parsed = JSON.parse(existing);
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_USERS;
    } catch (error) {
        console.warn("Error al leer localStorage de usuarios, restaurando:", error);
        localStorage.setItem(USERS_KEY, JSON.stringify(DEFAULT_USERS));
        return DEFAULT_USERS;
    }
}

function getActiveUserSession() {
    const raw = sessionStorage.getItem(SESSION_USER_KEY);
    if (!raw) return null;

    try {
        return JSON.parse(raw);
    } catch (error) {
        console.warn("Error al leer sessionStorage de usuario:", error);
        return null;
    }
}

function logoutCurrentUser() {
    sessionStorage.removeItem(SESSION_USER_KEY);
    console.log("Sesión eliminada de sessionStorage.");
}

function registerNewUser(username, email, password) {
    const users = initUsersStorage();
    const cleanUser = String(username || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPass = String(password || "").trim();

    if (!cleanUser || !cleanEmail || !cleanPass) {
        return { ok: false, message: "Completa usuario, correo y contraseña." };
    }

    const exists = users.some(
        u => u.username.toLowerCase() === cleanUser.toLowerCase() || u.email.toLowerCase() === cleanEmail
    );

    // PRUEBA DE REGISTRO: Evita usuarios o correos duplicados en localStorage
    if (exists) {
        return { ok: false, message: "Ese usuario o correo ya existe." };
    }

    const newUser = {
        username: cleanUser,
        email: cleanEmail,
        password: cleanPass,
        role: "normal"
    };

    users.push(newUser);
    localStorage.setItem(USERS_KEY, JSON.stringify(users));

    // PRUEBA DE LOCALSTORAGE: Confirma que el nuevo usuario quedó guardado
    console.log("Nuevo usuario agregado en localStorage:", newUser);
    return { ok: true, user: newUser };
}

function deleteUserByAdmin(targetUsername) {
    const activeSession = getActiveUserSession();

    // PRUEBA DE PERMISOS: Solo una sesión con rol 'admin' puede borrar usuarios
    if (!activeSession || activeSession.role !== "admin") {
        return { ok: false, message: "Solo el usuario admin puede borrar cuentas." };
    }

    const cleanTarget = String(targetUsername || "").trim().toLowerCase();
    if (!cleanTarget) {
        return { ok: false, message: "Selecciona un usuario válido." };
    }

    if (PROTECTED_USERNAMES.includes(cleanTarget)) {
        return { ok: false, message: "No se pueden borrar las cuentas base (admin y normal)." };
    }

    const users = initUsersStorage();
    const filtered = users.filter(u => u.username.toLowerCase() !== cleanTarget);

    if (filtered.length === users.length) {
        return { ok: false, message: "El usuario no existe." };
    }

    localStorage.setItem(USERS_KEY, JSON.stringify(filtered));

    // Limpia partida y estadísticas asociadas al usuario eliminado
    sessionStorage.removeItem(`genshindle_session_round_v1_${cleanTarget}`);
    localStorage.removeItem(`genshindle_local_stats_v1_${cleanTarget}`);

    const deletedOwnSession = activeSession.username.toLowerCase() === cleanTarget;
    if (deletedOwnSession) {
        logoutCurrentUser();
    }

    // PRUEBA DE ELIMINACIÓN: Confirma que se borró el usuario y su estado
    console.log(`Usuario "${cleanTarget}" eliminado por admin.`);
    return { ok: true, deletedOwnSession };
}

initUsersStorage();

document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("loginForm");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const rememberCheck = document.getElementById("recordar");
    const loginError = document.getElementById("loginError");

    const registerLink = document.getElementById("toggleRegisterLink");
    const registerBox = document.getElementById("registerBox");
    const registerForm = document.getElementById("registerForm");
    const regUsername = document.getElementById("regUsername");
    const regEmail = document.getElementById("regEmail");
    const regPassword = document.getElementById("regPassword");
    const registerFeedback = document.getElementById("registerFeedback");

    if (loginForm && emailInput && passwordInput) {
        const remembered = localStorage.getItem(REMEMBER_USER_KEY);
        if (remembered) {
            emailInput.value = remembered;
            if (rememberCheck) rememberCheck.checked = true;
        }

        loginForm.addEventListener("submit", (e) => {
            e.preventDefault();

            const users = initUsersStorage();
            const identifier = emailInput.value.trim().toLowerCase();
            const password = passwordInput.value.trim();

            const foundUser = users.find(
                u => (u.username.toLowerCase() === identifier || u.email.toLowerCase() === identifier)
                     && u.password === password
            );

            if (!foundUser) {
                if (loginError) {
                    loginError.textContent = "Usuario o contraseña incorrectos. Usa admin / 123 o normal / 123.";
                    loginError.classList.remove("d-none");
                }
                console.warn("Credenciales inválidas para:", identifier);
                return;
            }

            if (loginError) {
                loginError.classList.add("d-none");
            }

            if (rememberCheck && rememberCheck.checked) {
                localStorage.setItem(REMEMBER_USER_KEY, foundUser.username);
            } else {
                localStorage.removeItem(REMEMBER_USER_KEY);
            }

            const activeSession = {
                username: foundUser.username,
                email: foundUser.email,
                role: foundUser.role
            };
            sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(activeSession));

            console.log("Login exitoso, navegando a html/vistaPrincipal.html:", activeSession);
            window.location.href = "html/vistaPrincipal.html";
        });
    }

    registerLink?.addEventListener("click", (e) => {
        e.preventDefault();
        registerBox?.classList.toggle("d-none");
    });

    registerForm?.addEventListener("submit", (e) => {
        e.preventDefault();

        const res = registerNewUser(regUsername?.value, regEmail?.value, regPassword?.value);
        if (!registerFeedback) return;

        registerFeedback.classList.remove("d-none", "text-danger", "text-success");
        if (!res.ok) {
            registerFeedback.classList.add("text-danger");
            registerFeedback.textContent = res.message;
            return;
        }

        registerFeedback.classList.add("text-success");
        registerFeedback.textContent = `Usuario "${res.user.username}" creado. Ya puedes iniciar sesión.`;
        if (emailInput) emailInput.value = res.user.username;
        registerForm.reset();
    });
});