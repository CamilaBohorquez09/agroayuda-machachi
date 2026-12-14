/**
 * Servicio de Amazon S3 (AWS SDK v3).
 * Almacena fotografías de cultivos en un bucket privado y genera URLs prefirmadas temporales.
 */

import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { awsConfig } from "../config/awsConfig.js";

const s3Client = new S3Client({ region: awsConfig.region });

function ensureBucketConfigured() {
  if (!awsConfig.s3.bucketName) {
    const err = new Error(
      "El bucket de Amazon S3 (S3_BUCKET_NAME) aún no está configurado en las variables de entorno."
    );
    err.code = "S3_NOT_CONFIGURED";
    throw err;
  }
}

/**
 * Construye una clave ordenada y segura en S3 sin información personal.
 */
export function buildAnalisisS3Key({ sessionId, analisisId, extension }) {
  const today = new Date().toISOString().slice(0, 10);
  return `analisis/${sessionId}/${today}/${analisisId}.${extension}`;
}

/**
 * Sube la fotografía binaria validada al bucket privado con cifrado SSE-S3 (AES256).
 */
export async function uploadAnalisisImage({ buffer, mimeType, key }) {
  ensureBucketConfigured();

  await s3Client.send(
    new PutObjectCommand({
      Bucket: awsConfig.s3.bucketName,
      Key: key,
      Body: buffer,
      ContentType: mimeType,
      ServerSideEncryption: "AES256",
    })
  );

  return { bucket: awsConfig.s3.bucketName, key };
}

/**
 * Genera una URL prefirmada temporal de lectura (por defecto 15 minutos).
 */
export async function getPresignedImageUrl(key, expiresIn = awsConfig.s3.presignedUrlExpiresIn) {
  ensureBucketConfigured();

  const command = new GetObjectCommand({
    Bucket: awsConfig.s3.bucketName,
    Key: key,
  });

  return getSignedUrl(s3Client, command, { expiresIn });
}
