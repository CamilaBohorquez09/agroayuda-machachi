import test from "node:test";
import assert from "node:assert/strict";
import {
  detectImageMimeFromBuffer,
  validateCultivoId,
  validateImagePayload,
  validateQuestion,
  validateSessionId,
} from "../services/validationService.js";
import { handler as obtenerCultivosHandler } from "../functions/obtener-cultivos/index.js";

test("detectImageMimeFromBuffer identifica JPEG, PNG y WebP por magic bytes", () => {
  const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webpBuf = Buffer.from("RIFF0000WEBPextra", "ascii");
  const fakeBuf = Buffer.from("esto no es una imagen valida", "utf-8");

  assert.equal(detectImageMimeFromBuffer(jpegBuf), "image/jpeg");
  assert.equal(detectImageMimeFromBuffer(pngBuf), "image/png");
  assert.equal(detectImageMimeFromBuffer(webpBuf), "image/webp");
  assert.equal(detectImageMimeFromBuffer(fakeBuf), null);
});

test("validateImagePayload rechaza archivo falsificado y acepta PNG valido", () => {
  const fakeBase64 = Buffer.from("<script>alert(1)</script>").toString("base64");
  const badResult = validateImagePayload({ imageBase64: fakeBase64, mimeType: "image/png" });
  assert.equal(badResult.valid, false);

  const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const okResult = validateImagePayload({
    imageBase64: validPng.toString("base64"),
    mimeType: "image/png",
  });
  assert.equal(okResult.valid, true);
  assert.equal(okResult.bedrockFormat, "png");
  assert.equal(okResult.extension, "png");
});

test("validateCultivoId acepta papa, maiz y brocoli y rechaza otros", () => {
  assert.equal(validateCultivoId("papa").valid, true);
  assert.equal(validateCultivoId("MAIZ").value, "maiz");
  assert.equal(validateCultivoId("brocoli").valid, true);
  assert.equal(validateCultivoId("tomate").valid, false);
});

test("validateQuestion y validateSessionId aplican limites correctamente", () => {
  assert.equal(validateQuestion("¿Cómo cuidar la papa?").valid, true);
  assert.equal(validateQuestion("hi").valid, false);
  assert.equal(validateQuestion("a".repeat(501)).valid, false);

  assert.equal(validateSessionId("ses-12345678").valid, true);
  assert.equal(validateSessionId("abc").valid, false);
});

test("Lambda obtener-cultivos retorna los 3 cultivos y la ficha de papa", async () => {
  const listRes = await obtenerCultivosHandler({
    requestContext: { http: { method: "GET" } },
  });
  assert.equal(listRes.statusCode, 200);
  const listData = JSON.parse(listRes.body);
  assert.equal(listData.cultivos.length, 3);

  const papaRes = await obtenerCultivosHandler({
    requestContext: { http: { method: "GET" } },
    pathParameters: { id: "papa" },
  });
  assert.equal(papaRes.statusCode, 200);
  const papaData = JSON.parse(papaRes.body);
  assert.equal(papaData.cultivo.cultivoId, "papa");
  assert.ok(papaData.cultivo.enfermedadesYPlagas.length > 0);
});
