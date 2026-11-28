# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Estudiantes y personas que aprenden química molecular y bioinformática en español. La entrada principal es principiante y el uso previsto es educativo, autónomo y paso a paso.

## Product Purpose

Nuceliva permite explorar moléculas y secuencias, comprender los resultados de análisis deterministas y guardar el trabajo localmente. El éxito significa que una persona puede completar un recorrido de aprendizaje, ejecutar herramientas científicas y relacionar cada resultado con su método y sus límites sin crear una cuenta.

## Positioning

Nuceliva combina laboratorios educativos de química y secuencias con resultados reproducibles, procedencia visible y almacenamiento local. Los cálculos principales usan RDKit y Biopython y no dependen del tutor de IA.

## Operating Context

La aplicación se usa en el navegador de escritorio o móvil. Incluye laboratorios de moléculas, comparación molecular, búsqueda de subestructuras, ADN/FASTA, marcos de lectura, ORFs, GC, motivos IUPAC y alineamientos, además de mini-lecciones, proyectos locales y un tutor opcional.

## Capabilities and Constraints

- La interfaz y la experiencia educativa están en español.
- Los proyectos se validan con un esquema versionado y pueden guardarse en `localStorage` o importarse/exportarse como JSON.
- Los archivos importados se tratan como datos no confiables.
- Los análisis biomoleculares deterministas funcionan sin el tutor.
- Las entradas se validan en el servidor y respetan límites explícitos.
- El tutor de Groq solo se activa con configuración del servidor y exige consentimiento explícito para adjuntar una muestra biomolecular a una consulta.
- No se crean cuentas ni se almacenan proyectos biomoleculares en el servidor.

## Brand Commitments

El nombre del producto es Nuceliva. La identidad debe conservar la claridad técnica y científica, el español como idioma principal y el carácter educativo de la interfaz.

## Evidence on Hand

- README del proyecto y documentación técnica en `README.md`.
- Guía para principiantes en `docs/guia-principiantes.md`.
- Validación científica reproducible y alcance de las pruebas en `docs/scientific-validation.md`.
- Evaluación, seguridad y operación en `docs/evaluacion-y-operaciones.md`.
- Resultados sintéticos y fixtures de referencia utilizados por las pruebas automatizadas.

El trabajo futuro no debe inventar clientes, testimonios, resultados comparativos, afirmaciones de eficacia ni validación biológica independiente.

## Product Principles

1. Mantener los cálculos deterministas independientes del proveedor de IA.
2. Mostrar método, parámetros y límites junto a los resultados científicos.
3. Exponer consentimiento e impacto de privacidad antes de enviar información biomolecular al tutor.
4. Preservar el trabajo local sin exigir cuentas ni almacenamiento central.
5. Diseñar para principiantes sin convertir advertencias científicas en texto secundario.

## Accessibility & Inclusion

La aplicación debe mantener navegación por teclado, nombres accesibles y contraste suficiente. Las rutas científicas deben informar claramente los límites de interpretación y no presentar similitud, ORFs ni alineamientos como evidencia biológica.
