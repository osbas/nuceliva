# Guía para empezar en Nuceliva

Nuceliva es un laboratorio educativo: RDKit y Biopython hacen los cálculos deterministas; el tutor de IA es opcional y no sustituye esos resultados. Puedes completar la ruta sin una cuenta ni enviar datos a un proveedor externo.

## 1. Explora una molécula

1. En **Explora una molécula**, analiza `CCO`, una representación SMILES del etanol.
2. Revisa fórmula, peso molecular, logP, donadores/aceptores de hidrógeno y la regla de Lipinski.
3. Abre la procedencia para identificar la herramienta, método y referencias.
4. En **Compara moléculas**, compara `CCO` consigo misma y luego con `CCN`.
5. En **Busca una subestructura**, prueba el patrón SMARTS `O`.

Los descriptores describen aspectos de la estructura. La regla de Lipinski y la similitud no demuestran seguridad, eficacia ni actividad biológica.

## 2. Explora ADN y traducción

1. Analiza `ATGGCC`: el código genético estándar lo traduce a `MA`.
2. Prueba `ATGTAA`: el codón `TAA` se muestra como parada (`*`).
3. Prueba `ATGGCCA`: la tabla agrupa los codones y señala la base final incompleta.
4. Pega un registro FASTA de una sola secuencia para conservar su identificador y descripción.
5. Explora marcos de lectura, ORFs, GC por ventanas y motivos IUPAC; después alinea dos secuencias cortas.

El laboratorio acepta ADN A/C/G/T. Los ORFs y alineamientos son análisis computacionales, no evidencia de función. Las coordenadas de ORFs y motivos empiezan en 1; revisa los parámetros y límites junto a cada herramienta.

## 3. Guarda el trabajo

Completa un análisis y usa **Guardar en este navegador**. Puedes exportar el proyecto JSON, importarlo en otro navegador y continuar con los resultados y parámetros guardados. Los proyectos contienen las entradas biomoleculares y se almacenan localmente; no importes archivos desconocidos ni compartas un proyecto sin revisar su contenido.

## 4. Tutor opcional

El tutor puede explicar conceptos, pero sus respuestas son generadas por IA y deben contrastarse con los enlaces de referencia. La pregunta se envía al proveedor al consultar. Una muestra molecular o de secuencia solo se adjunta si das consentimiento explícito para esa consulta. No envíes datos personales o sensibles.

## Glosario breve

- **SMILES:** representación textual de una estructura molecular.
- **Descriptor:** valor calculado que resume una propiedad concreta.
- **Codón:** grupo de tres bases leído durante la traducción.
- **ORF:** región potencial entre un codón de inicio y uno de parada.
- **Motivo IUPAC:** patrón de bases que puede incluir símbolos ambiguos.
- **Alineamiento:** disposición de secuencias para comparar posiciones bajo reglas de puntuación explícitas.

Los casos sintéticos y límites científicos se describen en [Validación científica reproducible](scientific-validation.md).
