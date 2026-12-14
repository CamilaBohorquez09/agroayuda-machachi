/**
 * Servidor HTTP local sin dependencias externas para probar localmente
 * exactamente las mismas 4 funciones AWS Lambda antes o en paralelo al despliegue en AWS.
 *
 * Uso: npm start (desde la carpeta backend/)
 */

import http from "node:http";
import { URL } from "node:url";
import { handler as obtenerCultivosHandler } from "./functions/obtener-cultivos/index.js";
import { handler as analizarCultivoHandler } from "./functions/analizar-cultivo/index.js";
import { handler as consultarAsistenteHandler } from "./functions/consultar-asistente/index.js";
import { handler as obtenerHistorialHandler } from "./functions/obtener-historial/index.js";
import { buildCorsHeaders } from "./services/httpResponse.js";

const PORT = Number(process.env.PORT || 3001);
const MAX_BODY_BYTES = 8 * 1024 * 1024; // ~8 MB para JSON con base64 de imagen de hasta 5 MB

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;

    req.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error("PAYLOAD_TOO_LARGE"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
    req.on("error", reject);
  });
}

function buildLambdaEvent(req, urlObj, body, pathParameters = {}) {
  const queryStringParameters = {};
  for (const [key, value] of urlObj.searchParams.entries()) {
    queryStringParameters[key] = value;
  }

  return {
    requestContext: {
      http: {
        method: req.method,
        path: urlObj.pathname,
      },
    },
    headers: req.headers,
    pathParameters,
    queryStringParameters,
    body,
    isBase64Encoded: false,
  };
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const { pathname } = urlObj;
  const method = req.method || "GET";

  if (method === "OPTIONS") {
    res.writeHead(204, buildCorsHeaders());
    res.end();
    return;
  }

  let body = "";
  if (method === "POST" || method === "PUT") {
    try {
      body = await readRequestBody(req);
    } catch (err) {
      const status = err.message === "PAYLOAD_TOO_LARGE" ? 413 : 400;
      res.writeHead(status, buildCorsHeaders());
      res.end(JSON.stringify({ error: "El tamaño de la solicitud excede el límite permitido." }));
      return;
    }
  }

  let lambdaResponse;
  try {
    if (method === "GET" && pathname === "/api/health") {
      lambdaResponse = {
        statusCode: 200,
        headers: buildCorsHeaders(),
        body: JSON.stringify({
          status: "ok",
          service: "AgroAyuda Machachi Backend",
          region: process.env.AWS_REGION || "us-east-1",
          bedrockModel: process.env.BEDROCK_MODEL_ID || "us.amazon.nova-lite-v1:0",
          s3Configured: Boolean(process.env.S3_BUCKET_NAME),
        }),
      };
    } else if (method === "GET" && pathname === "/api/cultivos") {
      lambdaResponse = await obtenerCultivosHandler(buildLambdaEvent(req, urlObj, body));
    } else if (method === "GET" && pathname.startsWith("/api/cultivos/")) {
      const id = decodeURIComponent(pathname.replace("/api/cultivos/", "").replace(/\/+$/, ""));
      lambdaResponse = await obtenerCultivosHandler(buildLambdaEvent(req, urlObj, body, { id }));
    } else if (method === "POST" && pathname === "/api/analizar") {
      lambdaResponse = await analizarCultivoHandler(buildLambdaEvent(req, urlObj, body));
    } else if (method === "POST" && pathname === "/api/asistente") {
      lambdaResponse = await consultarAsistenteHandler(buildLambdaEvent(req, urlObj, body));
    } else if (method === "GET" && pathname === "/api/historial") {
      lambdaResponse = await obtenerHistorialHandler(buildLambdaEvent(req, urlObj, body));
    } else {
      lambdaResponse = {
        statusCode: 404,
        headers: buildCorsHeaders(),
        body: JSON.stringify({ error: `Ruta no encontrada: ${method} ${pathname}` }),
      };
    }
  } catch (error) {
    console.error("[local-server] Error inesperado:", error);
    lambdaResponse = {
      statusCode: 500,
      headers: buildCorsHeaders(),
      body: JSON.stringify({ error: "Error interno del servidor local." }),
    };
  }

  res.writeHead(lambdaResponse.statusCode || 200, lambdaResponse.headers || buildCorsHeaders());
  res.end(lambdaResponse.body || "");
});

server.listen(PORT, () => {
  console.log(`AgroAyuda Machachi Backend escuchando en http://localhost:${PORT}`);
  console.log("Endpoints disponibles:");
  console.log("  GET  /api/health");
  console.log("  GET  /api/cultivos");
  console.log("  GET  /api/cultivos/:id");
  console.log("  POST /api/analizar");
  console.log("  POST /api/asistente");
  console.log("  GET  /api/historial?sessionId=...");
});
