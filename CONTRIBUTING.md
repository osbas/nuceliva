# Contribuir a Nuceliva

Se agradecen mejoras de código, documentación y material didáctico. Para cambios grandes, abre primero una conversación en Issues para acordar el alcance.

## Criterios para cambios científicos

- Explica el método, parámetros, unidades, supuestos y limitaciones.
- Incluye referencias verificables cuando cambie un cálculo o una explicación científica.
- Usa casos sintéticos o públicos con procedencia y licencia claras; no subas muestras privadas, clínicas ni datos personales.
- Distingue resultados calculados de interpretaciones educativas o predicciones.

## Desarrollo y comprobaciones

Revisa los requisitos de Python, Node.js y pnpm en el README. Antes de abrir un pull request, ejecuta las comprobaciones aplicables:

```bash
pnpm --dir frontend lint
pnpm --dir frontend typecheck
pnpm --dir frontend test
pnpm --dir frontend build
ruff check app tests
ruff format --check app tests
mypy app
python -m pytest
```

Describe el propósito del cambio, las pruebas ejecutadas y cualquier limitación o referencia relevante. No incluyas llaves, tokens ni secretos en commits o capturas.
