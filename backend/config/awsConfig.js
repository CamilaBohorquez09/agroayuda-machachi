/**
 * Configuración centralizada de servicios AWS y límites de validación.
 * Todas las credenciales deben provenir de roles IAM en AWS Lambda
 * o del perfil local de AWS CLI; nunca se almacenan claves en el código.
 */

export const awsConfig = {
  region: process.env.AWS_REGION || "us-east-1",

  bedrock: {
    region: process.env.BEDROCK_REGION || process.env.AWS_REGION || "us-east-1",
    modelId: process.env.BEDROCK_MODEL_ID || "us.amazon.nova-lite-v1:0",
    maxTokensAnalisis: Number(process.env.BEDROCK_MAX_TOKENS_ANALISIS || 900),
    maxTokensAsistente: Number(process.env.BEDROCK_MAX_TOKENS_ASISTENTE || 700),
    temperature: Number(process.env.BEDROCK_TEMPERATURE || 0.2),
  },

  s3: {
    bucketName: process.env.S3_BUCKET_NAME || "",
    presignedUrlExpiresIn: Number(process.env.S3_PRESIGNED_EXPIRES_IN || 900),
  },

  dynamodb: {
    cultivosTable: process.env.DYNAMODB_CULTIVOS_TABLE || "AgroAyudaCultivos",
    analisisTable: process.env.DYNAMODB_ANALISIS_TABLE || "AgroAyudaAnalisis",
    consultasTable: process.env.DYNAMODB_CONSULTAS_TABLE || "AgroAyudaConsultas",
  },

  limits: {
    maxImageBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    maxQuestionLength: 500,
    maxHistoryItems: 25,
  },

  cors: {
    allowedOrigin: process.env.ALLOWED_ORIGIN || "*",
  },
};

export const CULTIVOS_PERMITIDOS = ["papa", "maiz", "brocoli"];
