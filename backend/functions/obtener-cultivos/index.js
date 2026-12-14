/**
 * AWS Lambda: obtener-cultivos
 * Rutas:
 * - GET /api/cultivos
 * - GET /api/cultivos/{id}
 */

import { getAllCultivos, getCultivoById } from "../../services/dynamodbService.js";
import { jsonResponse } from "../../services/httpResponse.js";
import { validateCultivoId } from "../../services/validationService.js";

export async function handler(event) {
  const method = event?.requestContext?.http?.method || event?.httpMethod || "GET";
  if (method === "OPTIONS") {
    return jsonResponse(204, {});
  }

  try {
    const cultivoIdParam = event?.pathParameters?.id;

    if (cultivoIdParam) {
      const validation = validateCultivoId(cultivoIdParam, { required: true });
      if (!validation.valid) {
        return jsonResponse(404, { error: validation.error });
      }

      const { cultivo, source } = await getCultivoById(validation.value);
      if (!cultivo) {
        return jsonResponse(404, { error: "Cultivo no encontrado." });
      }

      return jsonResponse(200, { cultivo, source });
    }

    const { cultivos, source } = await getAllCultivos();
    return jsonResponse(200, { cultivos, source });
  } catch (error) {
    console.error("[obtener-cultivos] Error:", error);
    return jsonResponse(500, {
      error: "No se pudo consultar la información de cultivos.",
    });
  }
}
