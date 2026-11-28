# Despliegue educativo en Cloud Run

Esta guía despliega Nuceliva como servicio público para los laboratorios deterministas. No se garantiza costo cero ni un límite rígido de USD 10: los presupuestos de Google Cloud generan alertas, no apagan automáticamente todos los recursos.

## Requisitos

- Proyecto de Google Cloud propio con facturación habilitada.
- `gcloud` autenticado con permisos para Cloud Run, Cloud Build y Artifact Registry.
- Docker para probar la imagen localmente.
- Región elegida por el equipo después de revisar disponibilidad y precios.

Desde la carpeta `atom/`, define el proyecto y la región:

```bash
PROJECT_ID="tu-id-de-proyecto"
REGION="us-central1"
SERVICE="nuceliva"
gcloud config set project "$PROJECT_ID"
```

Construye y prueba antes de publicar:

```bash
docker build -t nuceliva .
docker run --rm -p 8080:8080 -e PORT=8080 nuceliva
```

En otra terminal, comprueba `http://localhost:8080/health` y abre `http://localhost:8080/`.

## Publicación sin tutor

Para un taller público, deja `GROQ_API_KEY` sin configurar y despliega:

```bash
gcloud run deploy "$SERVICE" \
  --source . \
  --region "$REGION" \
  --project "$PROJECT_ID" \
  --allow-unauthenticated \
  --min 0 \
  --max 1 \
  --cpu 1 \
  --memory 512Mi \
  --concurrency 10
```

Cloud Run compila la imagen desde el `Dockerfile` y proporciona `PORT`. Obtén la URL y comprueba la salud:

```bash
SERVICE_URL="$(gcloud run services describe "$SERVICE" \
  --region "$REGION" \
  --project "$PROJECT_ID" \
  --format='value(status.url)')"
curl --fail "$SERVICE_URL/health"
```

La respuesta esperada es `{"status":"ok"}`. Comprueba también un análisis de ejemplo y revisa los logs de inicio sin habilitar el registro de cuerpos de solicitud.

## Tutor y acceso

El endpoint del tutor no implementa autenticación de usuarios. **No configures `GROQ_API_KEY` en un servicio público sin proteger el acceso al servicio**: el límite de cinco solicitudes por minuto es por instancia/proceso, no una cuota global ni un tope de facturación. Para un entorno autenticado, quita `--allow-unauthenticated` y usa IAM de Cloud Run; eso protege toda la aplicación, no solo el tutor.

Si habilitas el tutor:

1. Crea el secreto en Secret Manager sin incluir su valor en comandos, archivos ni logs.
2. Concede a la identidad de servicio de Cloud Run únicamente permiso de lectura de ese secreto.
3. Inyecta `GROQ_API_KEY` desde Secret Manager en la configuración del servicio y conserva `GROQ_MAX_CALLS_PER_MINUTE` en un valor bajo.
4. Confirma la autenticación y prueba cuotas con datos sintéticos. No uses muestras reales durante la evaluación.

## Costos y limpieza

- Conserva `--min 0`, `--max 1`, una CPU, 512 MiB y concurrencia 10 salvo que una medición justifique otro valor.
- En Cloud Billing, crea un presupuesto mensual de USD 10 para el proyecto y alertas, por ejemplo, al 50%, 80% y 100%. Las alertas no son un límite duro y pueden llegar después del consumo.
- Revisa cargos de Cloud Build, almacenamiento de imágenes, transferencia de datos y Cloud Run; revisa por separado cuota/crédito y consumo de Groq.
- El límite del tutor es local a cada instancia. Una revisión o varias instancias pueden multiplicar el uso total.
- Al terminar el taller, elimina el servicio y revisa/elimina imágenes y recursos que ya no uses.

La elegibilidad de nivel gratuito y los precios dependen de la región, la cuenta y el uso. Verifica los precios vigentes antes de desplegar; no publiques datos sensibles.
