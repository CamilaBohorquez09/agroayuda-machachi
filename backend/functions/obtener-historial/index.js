/**
 * AWS Lambda: obtener-historial
 * Ruta: GET /api/historial?sessionId=...
 * Consulta DynamoDB (AgroAyudaAnalisis) y genera URLs prefirmadas temporales de S3.
 */

import { mapAwsServiceError } from "../../services/bedrockService.js";
import { getHistorialBySession } from "../../services/dynamodbService.js";
import { extractSessionId, jsonResponse } from "../../services/httpResponse.js";
import { getPresignedImageUrl } from "../../services/s3Service.js";
import { validateSessionId } from "../../services/validationService.js";

export async function handler(event) {
  const method = event?.requestContext?.http?.method || event?.httpMethod || "GET";
  if (method === "OPTIONS") {
    return jsonResponse(204, {});
  }

  const sessionCheck = validateSessionId(extractSessionId(event));
  if (!sessionCheck.valid) {
    return jsonResponse(400, { error: sessionCheck.error });
  }

  try {
    const items = await getHistorialBySession(sessionCheck.value);

    const analisis = await Promise.all(
      items.map(async (item) => {
        let imagenUrl = null;
        if (item.s3Key) {
          try {
            imagenUrl = await getPresignedImageUrl(item.s3Key);
          } catch (s3Error) {
            console.warn("[obtener-historial] No se pudo firmar URL S3:", s3Error.name);
          }
        }

        return {
          analisisId: item.analisisId,
          createdAt: item.createdAt,
          cultivoId: item.cultivoId,
          cultivoNombre: item.cultivoNombre,
          imagenUrl,
          resultado: item.resultado,
          modeloUtilizado: item.modeloUtilizado,
        };
      })
    );

    return jsonResponse(200, { analisis });
  } catch (error) {
    console.error("[obtener-historial] Error:", error);
    const mapped = mapAwsServiceError(error);
    return jsonResponse(mapped.statusCode, {
      error: mapped.message,
      code: mapped.code,
    });
  }
}
