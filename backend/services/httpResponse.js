/**
 * Utilidades estándar para construir respuestas HTTP compatibles con API Gateway HTTP API v2.
 */

import { awsConfig } from "../config/awsConfig.js";

export function buildCorsHeaders() {
  return {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": awsConfig.cors.allowedOrigin,
    "Access-Control-Allow-Headers": "Content-Type, x-session-id",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  };
}

export function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: buildCorsHeaders(),
    body: JSON.stringify(body),
  };
}

export function parseJsonBody(event) {
  if (!event || !event.body) {
    return { ok: false, error: "El cuerpo de la solicitud está vacío." };
  }

  try {
    const rawBody = event.isBase64Encoded
      ? Buffer.from(event.body, "base64").toString("utf-8")
      : event.body;
    const parsed = typeof rawBody === "string" ? JSON.parse(rawBody) : rawBody;
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, error: "El cuerpo de la solicitud no es un JSON válido." };
  }
}

export function extractSessionId(event, body = null) {
  const headers = event?.headers || {};
  const headerId = headers["x-session-id"] || headers["X-Session-Id"];
  const queryId = event?.queryStringParameters?.sessionId;
  const bodyId = body?.sessionId;
  return (headerId || queryId || bodyId || "").trim();
}
