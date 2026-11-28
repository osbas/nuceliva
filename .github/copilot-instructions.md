# Instrucciones de Copilot para Nuceliva

## Stack y estructura

- Usa Python 3.12, FastAPI, RDKit, Biopython, pytest, React, TypeScript, Vite, pnpm y Docker.
- Conserva la estructura de la app: `app/main.py` para endpoints, `app/chem.py` para lógica molecular y `app/seq.py` para lógica de secuencias.
- Mantén la interfaz y sus pruebas en `frontend/`; Vite compila los recursos a `static/`, que FastAPI sirve.
- Usa exclusivamente pnpm para administrar dependencias y lockfiles JavaScript; instala en CI con `pnpm install --frozen-lockfile`.
- Mantén al día `requirements.txt`, `requirements-dev.txt`, `frontend/package.json`, sus lockfiles, `README.md` y `docs/copilot-log.md`.
- Usa `frontend/src/projects.ts` como contrato versionado para proyectos locales y valida todos los archivos importados antes de cargarlos.
- Integra los laboratorios en `frontend/src/App.tsx`; mantén estilos accesibles y responsivos en `frontend/src/App.css` e `index.css`.

## Contratos de la API

- `POST /molecule` recibe JSON con `smiles` (máximo 500 caracteres) y devuelve peso molecular, logP, donadores/aceptores de enlaces de hidrógeno, evaluación de la regla de Lipinski e imagen 2D SVG.
- Un SMILES inválido debe producir HTTP 422.
- `POST /sequence` recibe ADN o un registro FASTA en `sequence`; acepta A/C/G/T en ambas mayúsculas y minúsculas, normaliza a mayúsculas y devuelve contenido GC, complemento inverso, traducción a proteína y `warning`. FASTA debe tener exactamente un registro; el ADN se limita a 10 000 bases y la descripción a 500 caracteres.
- La traducción usa el código genético estándar e incluye `*` para codones de terminación. Las bases finales que no completan un codón se omiten; `warning` informa cuántas, o vale `null` si no se omitió ninguna. Una entrada con otros símbolos debe producir HTTP 422.
- `GET /health` debe responder para comprobar que el servicio está vivo.
- `POST /molecule/compare` compara fingerprints Morgan con similitud Tanimoto; explica que similitud estructural no demuestra actividad biológica.
- `POST /molecule/substructure` busca SMARTS en una estructura RDKit, limita el número de coincidencias e informa los índices de átomos con base 1.
- `POST /sequence/features` traduce los seis marcos y limita la respuesta a 100 ORFs completos.
- `POST /sequence/explore` calcula GC por ventanas y busca motivos IUPAC en ambas hebras (`N` representa cualquier base); limita cada tipo de resultado a 1 000 elementos y señala truncamiento.
- `POST /sequence/align` hace alineamiento global con puntuaciones explícitas y limita cada secuencia a 1 000 bases para acotar tiempo y memoria.
- `POST /tutor` es opcional; requiere una pregunta y una lección permitida. El contexto biomolecular solo se puede adjuntar con consentimiento explícito para esa solicitud.
- Los proyectos exportados/importados deben incluir versión de esquema, fechas, entradas, resultados y procedencia (versión de Nuceliva, herramientas, método, parámetros y referencias); el almacenamiento inicial es local al navegador, nunca en el servidor.
- Las mini-lecciones deben incluir autoevaluaciones formativas con explicación inmediata; estas respuestas no se envían a la API ni se guardan en el servidor.

## Calidad y seguridad

- Añade type hints y docstrings breves; mantén la lógica científica separada de los endpoints.
- Valida límites y contenido de entrada en el servidor; no dependas de la validación del navegador.
- Nunca escribas credenciales, llaves ni secretos en el código, pruebas, documentación o configuración.
- No envíes entradas biomoleculares a proveedores externos sin consentimiento informado por acción.
- No habilites al tutor como dependencia de los cálculos deterministas; maneja proveedor no configurado, límites e indisponibilidad con errores HTTP explícitos.
- Mantén límites del tutor por solicitud y deja claro que la cuota en memoria es por instancia, no una cuota global ni un límite de gasto.
- No registres SMILES, secuencias, secretos ni contenido privado en logs.
- Silencia los diagnósticos del parser RDKit para entradas inválidas: pueden incluir el SMILES o SMARTS enviado por el usuario.
- No despliegues `GROQ_API_KEY` en un servicio público sin autenticación; la cuota del tutor es local a la instancia.
- Los resultados científicos deben ser deterministas, trazables a métodos y parámetros, y contrastados con casos de referencia.
- La app debe enlazarse a `0.0.0.0` y escuchar el puerto indicado por la variable de entorno `PORT` (usa `8080` localmente si no está definida).
- Ejecuta lint, typecheck y pruebas de frontend y backend; añade pruebas enfocadas cuando cambie el comportamiento.
- Para cambios en tutoría, simula el cliente externo en pruebas y comprueba que las muestras solo se incluyen en el mensaje con consentimiento.
- Mantén evaluaciones del tutor offline en CI; las evaluaciones en vivo requieren autorización para usar cuota del proveedor y deben usar preguntas sintéticas.
