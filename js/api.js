const API_URL = "https://gsi.fly.dev/characters?limit=150";

/**
 * Obtiene y normaliza la lista de personajes desde la API.
 * Devuelve un arreglo de personajes listos para usar en el juego.
 */
async function obtenerPersonajesDesdeAPI() {
    // PRUEBA DE RENDIMIENTO / RED: Cancela la petición si tarda más de 5 segundos
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
        const response = await fetch(API_URL, { signal: controller.signal });
        clearTimeout(timeoutId);

        // PRUEBA DE CONEXIÓN: Verifica que el servidor haya respondido con éxito (status 200-299)
        if (!response.ok) {
            throw new Error(`Error HTTP ${response.status}`);
        }

        const rawData = await response.json();

        // PRUEBA DE DATOS EN CONSOLA: Permite ver en F12 la estructura exacta devuelta por la API
        console.log("JSON recibido:", rawData);

        let list = [];
        if (Array.isArray(rawData)) {
            list = rawData;
        } else if (rawData && typeof rawData === "object") {
            list =
                rawData.data ||
                rawData.characters ||
                rawData.results ||
                rawData.items ||
                [];

            if (!Array.isArray(list) || list.length === 0) {
                const arrayProp = Object.values(rawData).find(val => Array.isArray(val));
                if (arrayProp) list = arrayProp;
            }
        }

        const personajes = list
            .map(normalizarPersonaje)
            .filter(c => c.name && c.name !== "Desconocido");

        // PRUEBA DE CONTENIDO: Confirma que realmente se extrajeron personajes útiles
        if (personajes.length === 0) {
            throw new Error("No se encontraron personajes en la respuesta");
        }

        return personajes;
    } catch (error) {
        clearTimeout(timeoutId);

        // PRUEBA DE FALLOS: Registra el error real de red o formato para depurar en consola
        console.error("Error en la conexión con la API:", error);
        throw error;
    }
}

/**
 * Estandariza las propiedades de un personaje para que el juego use siempre los mismos nombres.
 */
function normalizarPersonaje(item) {
    const rarezaLimpia = item.rarity
        ? `${String(item.rarity).replace("_star", "")} ★`
        : "N/A";

    return {
        name: item.name || item.character_name || item.title || "Desconocido",
        vision: item.vision || item.element || "Sin elemento",
        weapon: item.weapon || item.weapon_type || "Desconocida",
        rarity: rarezaLimpia,
        icon:
            item.icon ||
            item.image ||
            item.icon_url ||
            (item.images && (item.images.icon || item.images.cover)) ||
            ""
    };
}