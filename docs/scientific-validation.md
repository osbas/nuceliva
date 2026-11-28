# Validación científica reproducible

Las pruebas son vectores de regresión pequeños y deterministas; no descargan datos durante su ejecución.

## Procedencia y licencia de los fixtures

- Los casos de moléculas usan etanol (PubChem CID 702) y aspirina (PubChem CID 2244). Se contrastan solo la fórmula molecular y la masa molecular redondeada, mediante la API PUG REST de PubChem. No se copian descripciones, imágenes ni anotaciones de depositantes. PubChem puede incluir contenido con condiciones de terceros: consulta los registros y sus términos actuales antes de reutilizar estos valores fuera de las pruebas.
- Las secuencias `ATGGCC`, `ATGTAA` y `CCCGGG` son ejemplos sintéticos escritos para Nuceliva; no proceden de una base de datos de secuencias y no representan muestras biológicas. Las traducciones esperadas siguen el código genético estándar, tabla 1.
- Las fuentes del método y los registros están declaradas en `tests/fixtures/scientific-reference-cases.json`. Los fixtures guardan los resultados usados como referencia para que el test no dependa de servicios externos.

## Qué comprueban las pruebas

- Fórmula y masa molecular de dos moléculas contrastadas con PubChem, además de reglas de Lipinski, canonicalización y simetría de similitud Morgan/Tanimoto.
- GC, complemento inverso y traducción estándar; invariantes de complemento, contenido GC y longitud traducida para todas las secuencias A/C/G/T de una a cuatro bases.
- Coordenadas ORF en la hebra negativa, símbolos IUPAC ambiguos y consistencia entre puntuación, gaps y conteos de alineamiento.
- Integración HTTP, límites de entrada y respuestas 422 en `tests/test_api.py`.

Estas pruebas verifican consistencia del software y casos de referencia concretos; no validan predicciones biomédicas, actividad farmacológica ni la relevancia biológica de una secuencia.

## Referencias

- [PubChem PUG REST: etanol (CID 702)](https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/ethanol/property/MolecularFormula,MolecularWeight/JSON)
- [PubChem PUG REST: aspirina (CID 2244)](https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/aspirin/property/MolecularFormula,MolecularWeight/JSON)
- [NCBI: Genetic Codes, código estándar (tabla 1)](https://www.ncbi.nlm.nih.gov/Taxonomy/Utils/wprintgc.cgi#SG1)
- [RDKit: Getting Started in Python](https://www.rdkit.org/docs/GettingStartedInPython.html)
