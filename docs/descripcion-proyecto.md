# Descripción del Proyecto — AgroAyuda Machachi

## 1. Identidad del proyecto

- **Nombre:** AgroAyuda Machachi
- **Eslogan:** *Tecnología que protege tus cultivos y fortalece tu producción.*
- **Categoría:** Impacto Social
- **Ubicación geográfica:** Machachi, cantón Mejía, provincia de Pichincha, Ecuador (región Sierra, ~2.900 m s. n. m., clima andino fresco y húmedo).
- **Público objetivo:** Pequeños agricultores de Machachi y comunidades rurales aledañas.

## 2. Problema que resolvemos

Los pequeños agricultores del cantón Mejía dependen económicamente de cultivos de clima andino como la **papa**, el **maíz** y el **brócoli**. Sin embargo, enfrentan tres barreras críticas:

1. **Detección tardía de problemas fitosanitarios:** Enfermedades fúngicas (como la lancha o tizón tardío en papa, mildiu en brócoli), bacterias y plagas pueden propagarse rápidamente cuando no se identifican los síntomas a tiempo.
2. **Acceso limitado a orientación técnica confiable:** La asistencia agronómica presencial no siempre está disponible de forma inmediata, lo que lleva a decisiones reactivas o uso inadecuado de insumos.
3. **Brecha de usabilidad tecnológica:** Muchas herramientas agrícolas están en inglés, saturadas de términos técnicos o no están adaptadas a teléfonos celulares de gama media/baja con conectividad rural.

## 3. Propuesta de solución

**AgroAyuda Machachi** es una aplicación web ligera, responsive y completamente en español, impulsada por servicios serverless de **Amazon Web Services (AWS)** e inteligencia artificial generativa (**Amazon Bedrock**), que ofrece:

1. **Catálogo técnico de cultivos locales:** Fichas claras y verificables para **Papa**, **Maíz** y **Brócoli** (condiciones de cultivo, riego, cuidados básicos, prevención y principales plagas/enfermedades).
2. **Analizador orientativo de fotografías con IA:** Permite subir una foto de la planta desde el celular o computador, validarla y recibir un análisis preliminar con síntomas visibles, posibles problemas, nivel de incertidumbre, medidas preventivas y advertencias de cuándo acudir a un técnico agrónomo o al MAG/INIAP.
3. **Asistente agrícola inteligente:** Chat en lenguaje sencillo y en español que responde dudas prácticas sobre el cuidado de los cultivos.
4. **Guía de recomendaciones y buenas prácticas agrícolas:** Prevención, riego responsable y manejo integrado de cultivos.
5. **Historial de análisis sin registro obligatorio:** Permite revisar análisis previos usando un identificador de sesión anónimo local, reduciendo la fricción de acceso.

## 4. Principios de responsabilidad técnica y ética

- **Orientación, no diagnóstico definitivo:** Ninguna respuesta de la IA sustituye la evaluación en campo de un ingeniero agrónomo certificado.
- **Transparencia ante incertidumbre:** Si una fotografía es borrosa, oscura o insuficiente, el sistema lo indica explícitamente en lugar de inventar un problema.
- **Seguridad fitosanitaria:** No se recomiendan pesticidas específicos, moléculas químicas ni dosis sin respaldo técnico validado; se priorizan buenas prácticas agrícolas, manejo preventivo y derivación profesional.
- **Privacidad mínima:** No se recopilan datos personales sensibles ni se exige creación de cuentas en esta primera versión (MVP).

## 5. Alcance del MVP (Hackathon)

- 3 cultivos priorizados para Machachi: **Papa**, **Maíz** y **Brócoli**.
- Interfaz web 100% responsive en HTML5, CSS3 y Vanilla JavaScript.
- Backend serverless en Node.js con AWS Lambda, API Gateway, S3, DynamoDB y Amazon Bedrock.
- Infraestructura como código con AWS SAM (`infraestructura/template.yaml`).
- Publicación pública mediante AWS Amplify Hosting.
