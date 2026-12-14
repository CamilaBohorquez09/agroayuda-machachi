/**
 * AWS Lambda: analizar-cultivo
 * Ruta: POST /api/analizar
 * Flujo:
 * 1. Valida sessionId, cultivoId e imagen real (magic bytes + máx. 5 MB).
 * 2. Sube la fotografía a Amazon S3 privado (AES256).
 * 3. Analiza la fotografía con Amazon Bedrock (Converse API multimodal).
 * 4. Guarda el resultado en Amazon DynamoDB (AgroAyudaAnalisis).
 * 5. Genera una URL prefirmada temporal y responde al frontend.
 */

import crypto from "node:crypto";
import {
  analyzePlantImage,
  mapAwsServiceError,
} from "../../services/bedrockService.js";
import { saveAnalisisRecord } from "../../services/dynamodbService.js";
import {
  extractSessionId,
  jsonResponse,
  parseJsonBody,
} from "../../services/httpResponse.js";
import {
  buildAnalisisS3Key,
  getPresignedImageUrl,
  uploadAnalisisImage,
} from "../../services/s3Service.js";
import {
  validateCultivoId,
  validateImagePayload,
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

  const cultivoCheck = validateCultivoId(body.cultivoId, { required: true });
  if (!cultivoCheck.valid) {
    return jsonResponse(400, { error: cultivoCheck.error });
  }

  const imageCheck = validateImagePayload({
    imageBase64: body.imageBase64,
    mimeType: body.mimeType,
  });
  if (!imageCheck.valid) {
    return jsonResponse(400, { error: imageCheck.error });
  }

  const analisisId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const cultivoNombre = CULTIVO_NOMBRES[cultivoCheck.value];

  try {
    // 1. Subir fotografía al bucket privado de S3
    const s3Key = buildAnalisisS3Key({
      sessionId: sessionCheck.value,
      analisisId,
      extension: imageCheck.extension,
    });

    await uploadAnalisisImage({
      buffer: imageCheck.buffer,
      mimeType: imageCheck.mimeType,
      key: s3Key,
    });

    // 2. Analizar fotografía con Amazon Bedrock
    const { resultado, modeloUtilizado } = await analyzePlantImage({
      imageBuffer: imageCheck.buffer,
      bedrockFormat: imageCheck.bedrockFormat,
      cultivoNombre,
    });

    // 3. Guardar registro en DynamoDB
    const record = {
      sessionId: sessionCheck.value,
      createdAt,
      analisisId,
      cultivoId: cultivoCheck.value,
      cultivoNombre,
      s3Key,
      mimeType: imageCheck.mimeType,
      resultado,
      modeloUtilizado,
    };

    await saveAnalisisRecord(record);

    // 4. Generar URL temporal segura para visualizar la foto
    const imagenUrl = await getPresignedImageUrl(s3Key);

    return jsonResponse(200, {
      analisisId,
      createdAt,
      cultivoId: cultivoCheck.value,
      cultivoNombre,
      imagenUrl,
      resultado,
      modeloUtilizado,
    });
  } catch (error) {
    console.error("[analizar-cultivo] Error:", error);
    const mapped = mapAwsServiceError(error);
    return jsonResponse(mapped.statusCode, {
      error: mapped.message,
      code: mapped.code,
    });
  }
}
