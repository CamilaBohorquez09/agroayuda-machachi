/**
 * AgroAyuda Machachi — Cliente HTTP (Fetch API) para comunicarse con Amazon API Gateway
 * No almacena credenciales de AWS. Usa únicamente un identificador de sesión anónimo local.
 */

const DEFAULT_API_BASE_URL = "http://localhost:3001";
const SESSION_STORAGE_KEY = "agroayuda_session_id";
const API_URL_STORAGE_KEY = "agroayuda_api_base_url";

/**
 * Obtiene la URL base del backend.
 * Prioridad: window.AGROAYUDA_API_URL -> localStorage -> valor local por defecto.
 */
export function getApiBaseUrl() {
  if (typeof window !== "undefined" && window.AGROAYUDA_API_URL) {
    return window.AGROAYUDA_API_URL.replace(/\/+$/, "");
  }
  const savedUrl = localStorage.getItem(API_URL_STORAGE_KEY);
  if (savedUrl && savedUrl.trim()) {
    return savedUrl.trim().replace(/\/+$/, "");
  }
  return DEFAULT_API_BASE_URL;
}

/**
 * Obtiene o crea un identificador de sesión anónimo (UUID) sin requerir registro.
 */
export function getSessionId() {
  let sessionId = localStorage.getItem(SESSION_STORAGE_KEY);
  if (!sessionId) {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      sessionId = crypto.randomUUID();
    } else {
      sessionId = `ses-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }
    localStorage.setItem(SESSION_STORAGE_KEY, sessionId);
  }
  return sessionId;
}

/**
 * Ejecuta una petición JSON al backend con manejo claro de errores de red y HTTP.
 */
async function apiRequest(path, options = {}) {
  const url = `${getApiBaseUrl()}${path}`;
  const headers = {
    "Content-Type": "application/json",
    "x-session-id": getSessionId(),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    const networkError = new Error(
      "No se pudo conectar con el servidor de AgroAyuda. Verifica que el backend esté activo o revisa tu conexión a internet."
    );
    networkError.code = "NETWORK_ERROR";
    throw networkError;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      (data && (data.error || data.message)) ||
      `El servidor respondió con un error (código ${response.status}).`;
    const httpError = new Error(message);
    httpError.status = response.status;
    httpError.details = data;
    throw httpError;
  }

  return data;
}

export async function obtenerCultivos() {
  return apiRequest("/api/cultivos", { method: "GET" });
}

export async function obtenerCultivoPorId(cultivoId) {
  return apiRequest(`/api/cultivos/${encodeURIComponent(cultivoId)}`, {
    method: "GET",
  });
}

export async function analizarCultivo({ cultivoId, imageBase64, mimeType, fileName }) {
  return apiRequest("/api/analizar", {
    method: "POST",
    body: JSON.stringify({
      sessionId: getSessionId(),
      cultivoId,
      imageBase64,
      mimeType,
      fileName,
    }),
  });
}

export async function consultarAsistente({ pregunta, cultivoId }) {
  return apiRequest("/api/asistente", {
    method: "POST",
    body: JSON.stringify({
      sessionId: getSessionId(),
      pregunta,
      cultivoId: cultivoId || null,
    }),
  });
}

export async function obtenerHistorial() {
  const sessionId = encodeURIComponent(getSessionId());
  return apiRequest(`/api/historial?sessionId=${sessionId}`, {
    method: "GET",
  });
}
