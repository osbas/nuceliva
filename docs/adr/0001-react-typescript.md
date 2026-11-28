# ADR 0001: Frontend con React, TypeScript y Vite

## Estado

Aceptada.

## Contexto

Nuceliva debe pasar de una página estática con formularios a laboratorios interactivos y una ruta de aprendizaje modular. La interfaz necesita contratos explícitos con la API, pruebas de componentes y una compilación reproducible para Cloud Run.

## Decisión

Usar React y TypeScript para la interfaz, Vite para desarrollo/build y pnpm para instalar dependencias. El build genera los archivos estáticos que sirve FastAPI; el contenedor compila el frontend en una etapa Node separada y ejecuta la API en Python 3.12 slim.

## Consecuencias

- Los componentes, estados y respuestas de API pueden probarse y tiparse antes de desplegar.
- El entorno añade Node y pnpm para desarrollo/build, pero no requiere Node en la imagen runtime.
- El servidor sigue siendo una aplicación de una sola imagen; la interfaz no necesita un servicio web separado.
- Las dependencias se fijan en `frontend/package.json` y `frontend/pnpm-lock.yaml`; CI instala con modo frozen.
