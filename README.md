# Nuceliva

Nuceliva es una plataforma educativa en español para explorar química molecular y bioinformática paso a paso. Usa Python 3.12, FastAPI, RDKit, Biopython y una interfaz React/TypeScript compilada con Vite y administrada exclusivamente con pnpm.

## Funciones

- `POST /molecule`: recibe `{"smiles":"CCO"}` y devuelve peso molecular, logP, donadores/aceptores de enlaces de hidrógeno, evaluación de la regla de Lipinski e imagen SVG 2D. La entrada se limita a 500 caracteres.
- `POST /sequence`: recibe ADN o un registro FASTA con `sequence` y devuelve porcentaje GC, complemento inverso, traducción con el código genético estándar y `warning`. FASTA debe contener un solo registro; se aceptan A/C/G/T en mayúsculas o minúsculas. Los codones de terminación se representan con `*`. Si sobran una o dos bases al final, se omiten y `warning` informa cuántas; si no, `warning` es `null`. El ADN se limita a 10 000 bases y la descripción FASTA a 500 caracteres.
- `POST /molecule/compare`: compara dos SMILES con fingerprints Morgan y similitud de Tanimoto; cada entrada se limita a 500 caracteres.
- `POST /molecule/substructure`: busca un patrón SMARTS (máximo 200 caracteres) dentro de un SMILES (máximo 500); devuelve hasta 100 coincidencias con índices de átomos desde 1.
- `POST /sequence/features`: traduce los seis marcos de lectura y detecta ORFs completos. Las coordenadas son 1-based e inclusivas; se devuelven como máximo 100 ORFs.
- `POST /sequence/explore`: calcula GC en ventanas configurables e identifica motivos IUPAC en ambas hebras. `N` representa cualquier base; las ventanas finales parciales se indican; las respuestas se limitan a 1 000 ventanas y 1 000 coincidencias.
- `POST /sequence/align`: alinea globalmente dos secuencias con puntuaciones fijas (coincidencia +1, diferencia −1, gap −1) e informa identidad y conteos; cada secuencia admite hasta 1 000 bases.
- `GET /health`: confirma que el servicio está activo.

Las entradas malformadas o fuera de los límites devuelven HTTP 422. La interfaz en `/` permite pegar ADN o FASTA, ver la traducción agrupada en codones y explorar GC por ventanas y motivos. También incluye mini-lecciones con autoevaluaciones formativas locales, proyectos locales y un tutor de IA opcional.

Los proyectos se validan con un esquema JSON versionado y se guardan en `localStorage` o se importan/exportan como archivos. Conservan los análisis básicos de moléculas y secuencias, comparación molecular, búsqueda SMARTS, traducción en seis marcos y ORFs, exploración de GC/motivos y alineamientos, junto con sus entradas y parámetros. No se crean cuentas ni se guardan proyectos en el servidor. Trata los archivos importados como datos no confiables.

El tutor usa Groq solo si `GROQ_API_KEY` está configurada en el servidor. La pregunta se envía al proveedor al consultar; una muestra biomolecular solo se adjunta cuando la persona marca consentimiento para esa acción. Las llamadas están limitadas por instancia (5 por minuto por defecto), no por una cuota global ni un tope de facturación. Los análisis con RDKit y Biopython funcionan sin el tutor.

Los fixtures de referencia, sus fuentes y el alcance de las pruebas científicas se documentan en [Validación científica reproducible](docs/scientific-validation.md). Los casos de secuencia son sintéticos; las comprobaciones no sustituyen validación biológica independiente.

Guías: [ruta para principiantes](docs/guia-principiantes.md), [despliegue en Cloud Run](docs/despliegue-cloud-run.md) y [evaluación, seguridad y operación](docs/evaluacion-y-operaciones.md).

## Licencia y cita

El código fuente se distribuye bajo la licencia MIT (`LICENSE`). La documentación y el contenido educativo originales © 2026 Nuceliva contributors se comparten bajo CC BY 4.0 (`LICENSE-DOCS`), salvo donde se indique otra licencia. Las fuentes Atkinson Hyperlegible conservan su licencia OFL en `frontend/public/fonts/OFL.txt`. Para citar el proyecto, consulta `CITATION.cff`.

## Contribuir

Se aceptan contribuciones educativas y técnicas. Consulta [CONTRIBUTING.md](CONTRIBUTING.md) para reproducir las comprobaciones y documentar cambios científicos. Usa ejemplos sintéticos y no publiques credenciales, secuencias sensibles ni datos personales. Para reportar una vulnerabilidad, sigue [SECURITY.md](SECURITY.md), no abras un issue público con detalles explotables.

## Desarrollo local

Se requiere Python 3.12, Node.js 24 y pnpm 12.

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend build
PORT=8080 python -m app.main
```

Abre `http://localhost:8080`. Para desarrollo con recarga rápida, ejecuta la API en una terminal y Vite en otra:

```bash
PORT=8080 python -m app.main
pnpm --dir frontend dev
```

Vite muestra la interfaz en `http://localhost:5173` y reenvía las peticiones API a `localhost:8080`.

Para habilitar el tutor localmente, configura `GROQ_API_KEY` en el entorno del proceso de FastAPI. No la pongas en archivos versionados ni en el frontend. El modelo predeterminado es `openai/gpt-oss-120b`; se puede cambiar con `GROQ_MODEL`. `GROQ_MAX_CALLS_PER_MINUTE` ajusta el límite por instancia.

### Comprobaciones

```bash
pnpm --dir frontend lint
pnpm --dir frontend typecheck
pnpm --dir frontend test
pnpm --dir frontend audit --audit-level moderate
pnpm --dir frontend build
ruff check app tests
ruff format --check app tests
pip-audit -r requirements-dev.txt
mypy app
python -m pytest --cov=app --cov-report=term-missing
```

## Docker y Cloud Run

Construye y ejecuta localmente:

```bash
docker build -t nuceliva .
docker run --rm -p 8080:8080 -e PORT=8080 nuceliva
```

El build compila la interfaz con pnpm en una etapa Node separada; la imagen de runtime contiene solo Python y los archivos estáticos. Para ejecutar las pruebas dentro de Python 3.12:

```bash
docker build --target test -t nuceliva-test .
docker run --rm nuceliva-test
```

La publicación rápida siguiente permite acceso público y debe mantenerse **sin `GROQ_API_KEY`**. El endpoint de tutoría no tiene autenticación de usuario; consulta la [guía de despliegue y costos](docs/despliegue-cloud-run.md) antes de activar el tutor.

Para desplegar desde el código fuente con el `Dockerfile` incluido, configura `gcloud` para el proyecto correcto y ejecuta:

```bash
gcloud run deploy nuceliva \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --min 0 \
  --max 1 \
  --cpu 1 \
  --memory 512Mi \
  --concurrency 10
```

Cloud Run inyecta `PORT`. Ajusta la región a la ubicación del taller y revisa autenticación antes de publicar datos sensibles. Para reducir costos, conserva instancias mínimas en cero, limita el máximo de instancias y selecciona recursos modestos. No configures instancias mínimas ni recursos superiores a los necesarios.

El nivel gratuito y el costo efectivo dependen de la región, el uso, la cuenta y los servicios auxiliares (por ejemplo, compilación e imágenes de contenedor). Un presupuesto con alertas ayuda a vigilar el gasto, pero no es un límite duro de facturación. Verifica los precios y la elegibilidad actuales en Google Cloud antes de desplegar; no se puede garantizar un costo de USD 0 ni un tope de USD 10 solo desde la configuración de esta aplicación.

Si habilitas el tutor en Cloud Run, guarda la credencial en Secret Manager y permite que la cuenta de servicio de Cloud Run la lea; no pases el valor del secreto en argumentos de shell, archivos del repositorio o variables del frontend. Limitar instancias y solicitudes ayuda a controlar uso, pero el límite local del tutor se aplica por instancia.
