/**
 * Servicio de Amazon Bedrock (AWS SDK v3 — Converse API).
 * Implementa:
 * 1) Análisis multimodal orientativo de fotografías de plantas.
 * 2) Asistente agrícola inteligente en español sencillo.
 *
 * IMPORTANTE: Nunca simula respuestas ni inventa diagnósticos.
 */

import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { awsConfig } from "../config/awsConfig.js";

const bedrockClient = new BedrockRuntimeClient({
  region: awsConfig.bedrock.region,
});

const ANALISIS_SYSTEM_PROMPT = `Eres un orientador agrícola técnico y responsable para pequeños agricultores de Machachi, cantón Mejía, Pichincha, Ecuador (clima andino, ~2.900 m s. n. m.).
Tu tarea es examinar fotografías de cultivos (papa, maíz o brócoli) y ofrecer una orientación preliminar en español sencillo.

REGLAS OBLIGATORIAS:
1. NUNCA presentes la respuesta como un diagnóstico definitivo.
2. Si la imagen es borrosa, oscura, está muy lejos, no muestra claramente la planta o no corresponde al cultivo indicado, establece "imagenSuficiente": false y explícalo con honestidad sin inventar enfermedades.
3. NUNCA inventes enfermedades inexistentes ni recomiendes pesticidas, marcas comerciales, moléculas químicas ni dosis sin respaldo técnico validado.
4. Prioriza síntomas observables, prevención, manejo cultural/integrado y deriva a un técnico agrónomo o al MAG/INIAP cuando exista riesgo de propagación o incertidumbre.
5. Responde ÚNICAMENTE con un objeto JSON válido (sin markdown ni texto fuera del JSON) con esta estructura exacta:
{
  "imagenSuficiente": true,
  "motivoIncertidumbre": "",
  "cultivo": "Nombre del cultivo",
  "posiblesProblemas": ["Posible problema orientativo 1"],
  "sintomasVisibles": ["Síntoma observable 1"],
  "descripcion": "Explicación sencilla en 2 a 4 oraciones.",
  "nivelConfianza": "Bajo | Medio | Alto",
  "recomendacionesPreventivas": ["Medida preventiva 1", "Medida preventiva 2"],
  "medidasManejo": ["Medida de manejo responsable 1"],
  "advertenciaEspecialista": "Cuándo y por qué acudir a un técnico agrónomo o al MAG/INIAP."
}`;

const ASISTENTE_SYSTEM_PROMPT = `Eres el asistente agrícola educativo de AgroAyuda Machachi, diseñado para ayudar a pequeños agricultores de Machachi (cantón Mejía, Pichincha, Ecuador, clima andino fresco y húmedo).

REGLAS OBLIGATORIAS:
1. Responde siempre en español claro, respetuoso, organizado y fácil de entender (usa viñetas breves cuando ayuden).
2. Enfócate en prácticas agrícolas responsables y verificables para cultivos de la Sierra (especialmente papa, maíz y brócoli).
3. NO inventes información ni recetes pesticidas específicos, agroquímicos ni dosis.
4. Si una pregunta requiere inspección en campo o no dispones de datos suficientes (por ejemplo, análisis de suelo o síntomas complejos), reconócelo claramente y sugiere consultar con un técnico agrónomo local o el MAG/INIAP.
5. Mantén respuestas concisas y prácticas (máximo ~220 palabras).`;

/**
 * Extrae el texto consolidado de la respuesta de ConverseCommand.
 */
function extractTextFromConverseResponse(response) {
  const blocks = response?.output?.message?.content || [];
  return blocks
    .filter((block) => typeof block.text === "string")
    .map((block) => block.text)
    .join("\n")
    .trim();
}

/**
 * Parsea de forma segura el JSON devuelto por el modelo multimodal.
 */
function parseStructuredAnalysis(rawText, cultivoNombre) {
  const cleaned = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) {
    return {
      imagenSuficiente: false,
      motivoIncertidumbre:
        "El modelo no devolvió una estructura legible. Intenta nuevamente con una fotografía más clara.",
      cultivo: cultivoNombre,
      posiblesProblemas: ["No concluyente"],
      sintomasVisibles: [],
      descripcion: cleaned || "No fue posible interpretar la fotografía.",
      nivelConfianza: "Bajo",
      recomendacionesPreventivas: [
        "Toma una fotografía enfocada y con luz natural de las hojas o partes afectadas.",
      ],
      medidasManejo: [
        "Consulta con un técnico agrónomo local si observas avance de síntomas en tu parcela.",
      ],
      advertenciaEspecialista:
        "Se recomienda revisión presencial por un ingeniero agrónomo o técnico del MAG/INIAP.",
    };
  }

  const parsed = JSON.parse(cleaned.slice(start, end + 1));
  return {
    imagenSuficiente: Boolean(parsed.imagenSuficiente),
    motivoIncertidumbre: String(parsed.motivoIncertidumbre || ""),
    cultivo: String(parsed.cultivo || cultivoNombre),
    posiblesProblemas: Array.isArray(parsed.posiblesProblemas) ? parsed.posiblesProblemas : [],
    sintomasVisibles: Array.isArray(parsed.sintomasVisibles) ? parsed.sintomasVisibles : [],
    descripcion: String(parsed.descripcion || ""),
    nivelConfianza: String(parsed.nivelConfianza || "Bajo"),
    recomendacionesPreventivas: Array.isArray(parsed.recomendacionesPreventivas)
      ? parsed.recomendacionesPreventivas
      : [],
    medidasManejo: Array.isArray(parsed.medidasManejo) ? parsed.medidasManejo : [],
    advertenciaEspecialista: String(
      parsed.advertenciaEspecialista ||
        "Acude a un técnico agrónomo o al MAG/INIAP si el problema persiste o se extiende."
    ),
  };
}

/**
 * Convierte errores técnicos de AWS SDK / Bedrock en mensajes claros y honestos para el usuario.
 */
export function mapAwsServiceError(error) {
  const name = error?.name || "";
  const message = error?.message || "";

  if (
    name === "CredentialsProviderError" ||
    message.includes("Could not load credentials") ||
    error?.code === "S3_NOT_CONFIGURED"
  ) {
    return {
      statusCode: 503,
      message:
        "Los servicios de AWS aún no están configurados en este entorno. Configura tus credenciales AWS (aws configure) y las variables de entorno del backend.",
      code: "AWS_NOT_CONFIGURED",
    };
  }

  if (name === "AccessDeniedException") {
    return {
      statusCode: 403,
      message:
        "Tu cuenta o rol IAM no tiene permisos habilitados para invocar el modelo configurado en Amazon Bedrock (o falta habilitar acceso al modelo en esta región).",
      code: "BEDROCK_ACCESS_DENIED",
    };
  }

  if (name === "ThrottlingException" || name === "ServiceQuotaExceededException") {
    return {
      statusCode: 429,
      message:
        "El servicio de inteligencia artificial recibió demasiadas solicitudes en este momento. Espera unos segundos e inténtalo nuevamente.",
      code: "BEDROCK_THROTTLED",
    };
  }

  if (name === "ValidationException") {
    return {
      statusCode: 400,
      message:
        "El modelo configurado en Amazon Bedrock no aceptó la solicitud (verifica BEDROCK_MODEL_ID y la región).",
      code: "BEDROCK_VALIDATION_ERROR",
    };
  }

  if (name === "ResourceNotFoundException") {
    return {
      statusCode: 503,
      message:
        "Un recurso requerido de AWS (tabla DynamoDB, bucket S3 o modelo Bedrock) aún no existe en la región configurada.",
      code: "AWS_RESOURCE_NOT_FOUND",
    };
  }

  return {
    statusCode: 500,
    message: "Ocurrió un error interno al procesar la solicitud con los servicios de AWS.",
    code: "INTERNAL_AWS_ERROR",
  };
}

/**
 * Analiza una fotografía de planta usando Amazon Bedrock Converse API (multimodal).
 */
export async function analyzePlantImage({ imageBuffer, bedrockFormat, cultivoNombre }) {
  const command = new ConverseCommand({
    modelId: awsConfig.bedrock.modelId,
    system: [{ text: ANALISIS_SYSTEM_PROMPT }],
    messages: [
      {
        role: "user",
        content: [
          {
            text: `Analiza esta fotografía del cultivo de ${cultivoNombre} en Machachi, Ecuador. Indica síntomas visibles, posibles problemas orientativos, nivel de confianza, prevención y cuándo acudir a un especialista. Responde solo en JSON válido.`,
          },
          {
            image: {
              format: bedrockFormat,
              source: {
                bytes: new Uint8Array(imageBuffer),
              },
            },
          },
        ],
      },
    ],
    inferenceConfig: {
      maxTokens: awsConfig.bedrock.maxTokensAnalisis,
      temperature: awsConfig.bedrock.temperature,
    },
  });

  const response = await bedrockClient.send(command);
  const rawText = extractTextFromConverseResponse(response);
  const resultado = parseStructuredAnalysis(rawText, cultivoNombre);

  return {
    resultado,
    modeloUtilizado: awsConfig.bedrock.modelId,
  };
}

/**
 * Consulta al asistente agrícola inteligente mediante Amazon Bedrock Converse API.
 */
export async function askAgriculturalAssistant({ pregunta, cultivoNombre }) {
  const userText = cultivoNombre
    ? `Cultivo seleccionado: ${cultivoNombre}.\nPregunta del agricultor: ${pregunta}`
    : `Pregunta del agricultor: ${pregunta}`;

  const command = new ConverseCommand({
    modelId: awsConfig.bedrock.modelId,
    system: [{ text: ASISTENTE_SYSTEM_PROMPT }],
    messages: [
      {
        role: "user",
        content: [{ text: userText }],
      },
    ],
    inferenceConfig: {
      maxTokens: awsConfig.bedrock.maxTokensAsistente,
      temperature: awsConfig.bedrock.temperature,
    },
  });

  const response = await bedrockClient.send(command);
  const respuesta = extractTextFromConverseResponse(response);

  return {
    respuesta:
      respuesta ||
      "No dispongo de información suficiente para responder en este momento. Consulta con un técnico agrónomo local.",
    modeloUtilizado: awsConfig.bedrock.modelId,
  };
}
