/**
 * AWS Lambda: consultar-asistente
 * Ruta: POST /api/asistente
 * Flujo:
 * 1. Valida sessionId, pregunta y cultivo opcional.
 * 2. Consulta a Amazon Bedrock (Converse API).
 * 3. Guarda la consulta en Amazon DynamoDB (AgroAyudaConsultas) si está disponible.
 */

import crypto from "node:crypto";
import {
  askAgriculturalAssistant,
  mapAwsServiceError,
} from "../../services/bedrockService.js";
import { saveConsultaRecord } from "../../services/dynamodbService.js";
import {
  extractSessionId,
  jsonResponse,
  parseJsonBody,
} from "../../services/httpResponse.js";
import {
  validateCultivoId,
  validateQuestion,
  validateSessionId,
} from "../../services/validationService.js";

const CULTIVO_NOMBRES = {
  papa: "Papa",
  maiz: "Maíz",
  brocoli: "Brócoli",
};

export async function handler(event) {
  const method = event?.requestContext?.http?.method || event?.httpMethod || "POST";
  if (method === "OPTIONS") {
    return jsonResponse(204, {});
  }

  const parsedBody = parseJsonBody(event);
  if (!parsedBody.ok) {
    return jsonResponse(400, { error: parsedBody.error });
  }

  const body = parsedBody.data;
  const sessionCheck = validateSessionId(extractSessionId(event, body));
  if (!sessionCheck.valid) {
    return jsonResponse(400, { error: sessionCheck.error });
  }

  const questionCheck = validateQuestion(body.pregunta);
  if (!questionCheck.valid) {
    return jsonResponse(400, { error: questionCheck.error });
  }

  const cultivoCheck = validateCultivoId(body.cultivoId, { required: false });
  if (!cultivoCheck.valid) {
    return jsonResponse(400, { error: cultivoCheck.error });
  }

  const cultivoNombre = cultivoCheck.value ? CULTIVO_NOMBRES[cultivoCheck.value] : null;
  const consultaId = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  try {
    const { respuesta, modeloUtilizado } = await askAgriculturalAssistant({
      pregunta: questionCheck.value,
      cultivoNombre,
    });

    // Registro opcional en DynamoDB (no bloquea la respuesta si falla el guardado de auditoría)
    try {
      await saveConsultaRecord({
        sessionId: sessionCheck.value,
        createdAt,
        consultaId,
        cultivoId: cultivoCheck.value || "general",
        pregunta: questionCheck.value,
        respuesta,
        modeloUtilizado,
      });
    } catch (dbError) {
      console.warn("[consultar-asistente] No se pudo guardar consulta en DynamoDB:", dbError.name);
    }

    return jsonResponse(200, {
      consultaId,
      createdAt,
      cultivoId: cultivoCheck.value,
      respuesta,
      modeloUtilizado,
    });
  } catch (error) {
    console.error("[consultar-asistente] Error:", error);
    const mapped = mapAwsServiceError(error);
    return jsonResponse(mapped.statusCode, {
      error: mapped.message,
      code: mapped.code,
    });
  }
}
