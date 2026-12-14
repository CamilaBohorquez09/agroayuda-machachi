/**
 * Servicio de Amazon DynamoDB (AWS SDK v3).
 * Gestiona fichas de cultivos, historial de análisis y consultas del asistente.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
} from "@aws-sdk/lib-dynamodb";
import { awsConfig, CULTIVOS_PERMITIDOS } from "../config/awsConfig.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../data");

const rawClient = new DynamoDBClient({ region: awsConfig.region });
const docClient = DynamoDBDocumentClient.from(rawClient, {
  marshallOptions: { removeUndefinedValues: true },
});

/**
 * Lee las fichas técnicas verificables desde backend/data/*.json (fuente local de referencia y semilla).
 */
export async function loadLocalCultivos() {
  const results = [];
  for (const id of CULTIVOS_PERMITIDOS) {
    const filePath = path.join(DATA_DIR, `${id}.json`);
    const content = await fs.readFile(filePath, "utf-8");
    results.push(JSON.parse(content));
  }
  return results;
}

export async function loadLocalCultivoById(cultivoId) {
  if (!CULTIVOS_PERMITIDOS.includes(cultivoId)) return null;
  const filePath = path.join(DATA_DIR, `${cultivoId}.json`);
  const content = await fs.readFile(filePath, "utf-8");
  return JSON.parse(content);
}

/**
 * Obtiene la lista de cultivos desde DynamoDB.
 * Si la tabla aún no ha sido creada o poblada en entorno local, usa las fichas JSON locales
 * e indica explícitamente la fuente ("local-json" vs "dynamodb").
 */
export async function getAllCultivos() {
  try {
    const response = await docClient.send(
      new ScanCommand({
        TableName: awsConfig.dynamodb.cultivosTable,
      })
    );

    if (Array.isArray(response.Items) && response.Items.length > 0) {
      const ordered = CULTIVOS_PERMITIDOS.map((id) =>
        response.Items.find((item) => item.cultivoId === id)
      ).filter(Boolean);
      return {
        cultivos: ordered.length > 0 ? ordered : response.Items,
        source: "dynamodb",
      };
    }
  } catch (error) {
    console.warn("[DynamoDB] No se pudo leer tabla de cultivos, usando fichas JSON locales:", error.name);
  }

  const localItems = await loadLocalCultivos();
  return { cultivos: localItems, source: "local-json" };
}

export async function getCultivoById(cultivoId) {
  try {
    const response = await docClient.send(
      new GetCommand({
        TableName: awsConfig.dynamodb.cultivosTable,
        Key: { cultivoId },
      })
    );

    if (response.Item) {
      return { cultivo: response.Item, source: "dynamodb" };
    }
  } catch (error) {
    console.warn("[DynamoDB] Fallback a ficha JSON local para cultivo:", cultivoId, error.name);
  }

  const localItem = await loadLocalCultivoById(cultivoId);
  return { cultivo: localItem, source: "local-json" };
}

export async function saveCultivo(cultivoData) {
  await docClient.send(
    new PutCommand({
      TableName: awsConfig.dynamodb.cultivosTable,
      Item: cultivoData,
    })
  );
}

export async function saveAnalisisRecord(record) {
  await docClient.send(
    new PutCommand({
      TableName: awsConfig.dynamodb.analisisTable,
      Item: record,
    })
  );
  return record;
}

export async function getHistorialBySession(sessionId, limit = awsConfig.limits.maxHistoryItems) {
  const response = await docClient.send(
    new QueryCommand({
      TableName: awsConfig.dynamodb.analisisTable,
      KeyConditionExpression: "sessionId = :sid",
      ExpressionAttributeValues: {
        ":sid": sessionId,
      },
      ScanIndexForward: false, // Más recientes primero
      Limit: limit,
    })
  );

  return response.Items || [];
}

export async function saveConsultaRecord(record) {
  await docClient.send(
    new PutCommand({
      TableName: awsConfig.dynamodb.consultasTable,
      Item: record,
    })
  );
  return record;
}
