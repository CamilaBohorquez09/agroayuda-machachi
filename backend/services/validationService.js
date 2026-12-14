/**
 * Validaciones de seguridad para entradas del usuario y fotografías de plantas.
 * Verifica encabezados binarios (magic bytes) para impedir archivos falsificados.
 */

import { awsConfig, CULTIVOS_PERMITIDOS } from "../config/awsConfig.js";

const SESSION_ID_REGEX = /^[a-zA-Z0-9_-]{8,80}$/;

const MIME_TO_BEDROCK_FORMAT = {
  "image/jpeg": { format: "jpeg", extension: "jpg" },
  "image/png": { format: "png", extension: "png" },
  "image/webp": { format: "webp", extension: "webp" },
};

/**
 * Detecta el formato real de imagen a partir de sus bytes iniciales (magic bytes).
 */
export function detectImageMimeFromBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

export function validateSessionId(sessionId) {
  if (!sessionId || typeof sessionId !== "string" || !SESSION_ID_REGEX.test(sessionId.trim())) {
    return {
      valid: false,
      error: "Identificador de sesión inválido. Recarga la página e inténtalo nuevamente.",
    };
  }
  return { valid: true, value: sessionId.trim() };
}

export function validateCultivoId(cultivoId, { required = true } = {}) {
  if (!cultivoId) {
    if (!required) return { valid: true, value: null };
    return { valid: false, error: "Debes seleccionar un cultivo válido (papa, maíz o brócoli)." };
  }

  const normalized = String(cultivoId).trim().toLowerCase();
  if (!CULTIVOS_PERMITIDOS.includes(normalized)) {
    return {
      valid: false,
      error: `Cultivo no soportado. Los cultivos disponibles son: ${CULTIVOS_PERMITIDOS.join(", ")}.`,
    };
  }
  return { valid: true, value: normalized };
}

export function validateImagePayload({ imageBase64, mimeType }) {
  if (!imageBase64 || typeof imageBase64 !== "string") {
    return { valid: false, error: "Debes adjuntar una fotografía en formato base64." };
  }

  const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "").trim();
  if (!cleanBase64) {
    return { valid: false, error: "La fotografía enviada está vacía." };
  }

  // Estimación temprana antes de decodificar grandes payloads
  const estimatedBytes = Math.ceil((cleanBase64.length * 3) / 4);
  if (estimatedBytes > awsConfig.limits.maxImageBytes + 1024) {
    return {
      valid: false,
      error: "La fotografía supera el tamaño máximo permitido de 5 MB.",
    };
  }

  const buffer = Buffer.from(cleanBase64, "base64");
  if (buffer.length === 0) {
    return { valid: false, error: "No se pudo decodificar la fotografía enviada." };
  }

  if (buffer.length > awsConfig.limits.maxImageBytes) {
    return {
      valid: false,
      error: "La fotografía supera el tamaño máximo permitido de 5 MB.",
    };
  }

  const detectedMime = detectImageMimeFromBuffer(buffer);
  if (!detectedMime || !awsConfig.limits.allowedMimeTypes.includes(detectedMime)) {
    return {
      valid: false,
      error: "Formato de imagen no válido. Solo se permiten fotografías reales JPG, PNG o WebP.",
    };
  }

  if (mimeType && mimeType !== detectedMime && !(mimeType === "image/jpg" && detectedMime === "image/jpeg")) {
    return {
      valid: false,
      error: "El tipo de archivo declarado no coincide con el contenido real de la imagen.",
    };
  }

  const meta = MIME_TO_BEDROCK_FORMAT[detectedMime];
  return {
    valid: true,
    buffer,
    mimeType: detectedMime,
    bedrockFormat: meta.format,
    extension: meta.extension,
  };
}

export function validateQuestion(pregunta) {
  if (!pregunta || typeof pregunta !== "string") {
    return { valid: false, error: "Por favor escribe una pregunta agrícola válida." };
  }

  const trimmed = pregunta.trim();
  if (trimmed.length < 3) {
    return { valid: false, error: "La pregunta es demasiado corta. Detalla un poco más tu duda." };
  }

  if (trimmed.length > awsConfig.limits.maxQuestionLength) {
    return {
      valid: false,
      error: `La pregunta no puede superar los ${awsConfig.limits.maxQuestionLength} caracteres.`,
    };
  }

  return { valid: true, value: trimmed };
}
