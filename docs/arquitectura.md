# Arquitectura del Sistema — AgroAyuda Machachi

## 1. Visión general

AgroAyuda Machachi sigue una arquitectura **serverless basada en eventos en AWS**, diseñada para minimizar costos operativos, escalar automáticamente y mantener una estricta separación de responsabilidades entre presentación, lógica de negocio, almacenamiento, base de datos e inteligencia artificial.

```mermaid
flowchart LR
    U["Agricultor (Celular / PC)"] --> AMP["AWS Amplify Hosting (HTML5 / CSS3 / Vanilla JS)"]
    AMP -- "HTTPS + Fetch API (JSON)" --> APIGW["Amazon API Gateway (HTTP API)"]

    APIGW --> L1["Lambda: obtener-cultivos"]
    APIGW --> L2["Lambda: analizar-cultivo"]
    APIGW --> L3["Lambda: consultar-asistente"]
    APIGW --> L4["Lambda: obtener-historial"]

    L1 --> DDB_C[("DynamoDB: AgroAyudaCultivos")]
    L2 --> S3[("Amazon S3: Imágenes Privadas")]
    L2 --> BR["Amazon Bedrock (Converse API Multimodal)"]
    L2 --> DDB_A[("DynamoDB: AgroAyudaAnalisis")]
    L3 --> BR
    L3 --> DDB_Q[("DynamoDB: AgroAyudaConsultas")]
    L4 --> DDB_A
    L4 -. "URLs prefirmadas (GET temporal)" .-> S3
```

## 2. Componentes y responsabilidades

| Capa | Servicio AWS | Responsabilidad |
|---|---|---|
| **Frontend** | AWS Amplify Hosting | Sirve la aplicación web estática (`frontend/`) por HTTPS con despliegue continuo desde GitHub. No almacena credenciales de AWS. |
| **API / Entrada** | Amazon API Gateway (HTTP API v2) | Expone los endpoints REST, aplica CORS restringido, valida rutas y aplica límites de tasa (*throttling*) contra abusos. |
| **Cómputo** | AWS Lambda (Node.js 22.x) | Ejecuta la lógica de cada caso de uso de forma aislada, con un rol IAM de mínimos privilegios por función. |
| **IA Generativa** | Amazon Bedrock (`ConverseCommand`) | Analiza fotografías de plantas (visión multimodal) y responde preguntas del asistente agrícola con *system prompts* responsables. |
| **Almacenamiento de objetos** | Amazon S3 | Almacena las fotografías subidas en un bucket **100% privado** (Block Public Access + cifrado SSE-S3). El acceso de lectura al frontend se entrega mediante **URLs prefirmadas temporales** (15 minutos). |
| **Base de datos** | Amazon DynamoDB | Persiste fichas técnicas de cultivos, historial de análisis por sesión anónima y registro opcional de consultas en modo *On-Demand* (`PAY_PER_REQUEST`). |
| **IaC** | AWS SAM (`infraestructura/template.yaml`) | Define y despliega de manera reproducible todos los recursos, tablas, bucket, funciones Lambda, API y políticas IAM. |

## 3. Contratos de API (Endpoints)

| Método | Ruta | Función Lambda | Descripción |
|---|---|---|---|
| `GET` | `/api/cultivos` | `obtener-cultivos` | Lista los cultivos disponibles (`papa`, `maiz`, `brocoli`). |
| `GET` | `/api/cultivos/{id}` | `obtener-cultivos` | Retorna la ficha técnica completa de un cultivo específico. |
| `POST` | `/api/analizar` | `analizar-cultivo` | Recibe cultivo, `sessionId` e imagen en base64 (<= 5 MB), valida formato real (*magic bytes*), guarda en S3, analiza con Bedrock, guarda resultado en DynamoDB y retorna el análisis con URL temporal. |
| `POST` | `/api/asistente` | `consultar-asistente` | Recibe pregunta, cultivo opcional y `sessionId`; consulta Bedrock con contexto agrícola local de Machachi y guarda la consulta en DynamoDB. |
| `GET` | `/api/historial` | `obtener-historial` | Consulta en DynamoDB los análisis del `sessionId` indicado (ordenados del más reciente al más antiguo) y genera URLs prefirmadas temporales para visualizar las fotografías. |

## 4. Diseño de datos

### 4.1 Amazon DynamoDB

1. **Tabla `AgroAyudaCultivos`**
   - **Partition Key (PK):** `cultivoId` (`String`) — valores: `papa`, `maiz`, `brocoli`.
   - **Atributos:** `nombre`, `nombreCientifico`, `imagen`, `descripcion`, `condicionesCrecimiento`, `cuidadosBasicos`, `riego`, `prevencion`, `enfermedadesYPlagas`, `fuentesTecnicas`.

2. **Tabla `AgroAyudaAnalisis`**
   - **Partition Key (PK):** `sessionId` (`String`) — identificador anónimo UUID generado en `localStorage` del navegador.
   - **Sort Key (SK):** `createdAt` (`String`) — marca temporal ISO-8601 (`2026-12-14T22:15:00.000Z`), permite consultas rápidas ordenadas descendentemente sin realizar *Scans*.
   - **Atributos:** `analisisId`, `cultivoId`, `cultivoNombre`, `s3Key`, `mimeType`, `resultado` (objeto estructurado devuelto por Bedrock), `modeloUtilizado`.

3. **Tabla `AgroAyudaConsultas`**
   - **Partition Key (PK):** `sessionId` (`String`).
   - **Sort Key (SK):** `createdAt` (`String`).
   - **Atributos:** `consultaId`, `cultivoId`, `pregunta`, `respuesta`, `modeloUtilizado`.

### 4.2 Amazon S3

- **Prefijo de objetos:** `analisis/{sessionId}/{YYYY-MM-DD}/{analisisId}.{ext}`
- **Política de acceso:** Público completamente bloqueado (`BlockPublicAcls`, `IgnorePublicAcls`, `BlockPublicPolicy`, `RestrictPublicBuckets`).
- **Cifrado:** `AES256` (SSE-S3).
- **Ciclo de vida:** Expiración automática a los 90 días para mantener costos mínimos en entorno hackathon.

## 5. Estrategia para Amazon Bedrock

Se utilizará la **Bedrock Converse API** (`@aws-sdk/client-bedrock-runtime` -> `ConverseCommand`), ya que ofrece una interfaz unificada para texto e imágenes compatible con múltiples modelos fundacionales sin reescribir código.

- **Región recomendada:** `us-east-1` (mayor disponibilidad de modelos multimodales y menor costo).
- **Modelo multimodal principal sugerido:** `us.amazon.nova-lite-v1:0` (Amazon Nova Lite — modelo propio de AWS, rápido, económico, soporta imágenes JPEG/PNG/WebP y español).
- **Alternativa configurable:** Cualquier modelo compatible con Converse API multimodal (por ejemplo `us.amazon.nova-pro-v1:0` o modelos Anthropic Claude habilitados en la cuenta), configurable mediante la variable de entorno `BEDROCK_MODEL_ID` sin tocar el código fuente.
- **Verificación obligatoria (Etapa 4 y 5):** Antes del despliegue final se verificará en la cuenta AWS real del equipo la disponibilidad del modelo en la región elegida, permisos IAM (`bedrock:InvokeModel`) y cuota activa. Nunca se simularán respuestas de IA.

## 6. Seguridad y principio de mínimo privilegio (IAM)

- **Cero credenciales en el frontend** ni en el repositorio Git.
- **Permisos IAM granulares por función Lambda:**
  - `obtener-cultivos`: solo `dynamodb:GetItem` y `dynamodb:Scan` sobre `AgroAyudaCultivos`.
  - `analizar-cultivo`: `s3:PutObject` y `s3:GetObject` sobre el prefijo `analisis/*` del bucket; `bedrock:InvokeModel` solo sobre el ARN del modelo configurado; `dynamodb:PutItem` sobre `AgroAyudaAnalisis`.
  - `consultar-asistente`: `bedrock:InvokeModel` sobre el modelo configurado; `dynamodb:PutItem` sobre `AgroAyudaConsultas`.
  - `obtener-historial`: `dynamodb:Query` sobre `AgroAyudaAnalisis`; `s3:GetObject` sobre `analisis/*` (para firmar URLs temporales).
- **Validaciones estrictas en backend:**
  - Formatos de imagen permitidos: `image/jpeg`, `image/png`, `image/webp` verificados por encabezado binario (*magic bytes*), no solo por extensión.
  - Tamaño máximo de imagen: **5 MB**.
  - Longitud máxima de preguntas en el asistente: **500 caracteres**.
  - Throttling en API Gateway para evitar consumo excesivo de Bedrock.

## 7. Estructura de carpetas del repositorio

```text
agroayuda-machachi/
├── frontend/
│   ├── index.html
│   ├── pages/
│   │   ├── cultivos.html
│   │   ├── analizador.html
│   │   ├── recomendaciones.html
│   │   ├── asistente.html
│   │   └── historial.html
│   ├── css/
│   │   ├── styles.css
│   │   ├── components.css
│   │   └── responsive.css
│   ├── js/
│   │   ├── api.js
│   │   ├── main.js
│   │   ├── cultivos.js
│   │   ├── analizador.js
│   │   ├── recomendaciones.js
│   │   ├── asistente.js
│   │   └── historial.js
│   └── assets/
│       ├── images/
│       ├── icons/
│       └── logo/
├── backend/
│   ├── config/
│   │   └── awsConfig.js
│   ├── data/
│   │   ├── papa.json
│   │   ├── maiz.json
│   │   └── brocoli.json
│   ├── services/
│   │   ├── bedrockService.js
│   │   ├── s3Service.js
│   │   └── dynamodbService.js
│   ├── functions/
│   │   ├── obtener-cultivos/
│   │   ├── analizar-cultivo/
│   │   ├── consultar-asistente/
│   │   └── obtener-historial/
│   └── package.json
├── infraestructura/
│   └── template.yaml
├── docs/
│   ├── descripcion-proyecto.md
│   ├── arquitectura.md
│   ├── manual-instalacion.md
│   └── manual-usuario.md
├── .gitignore
├── LICENSE
└── README.md
```

> **Nota sobre organización:** Cada archivo de los módulos `frontend/`, `backend/data/`, `backend/services/`, `backend/functions/` e `infraestructura/` se creará en su etapa correspondiente para evitar archivos vacíos y mantener commits pequeños, claros y funcionales.
