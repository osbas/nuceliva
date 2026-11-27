import { useState } from "react";

const lessons = [
  {
    step: "01",
    title: "Moléculas y SMILES",
    description: "Aprende a representar estructuras y leer descriptores sin asumir que una métrica predice un medicamento.",
    href: "#molecule-lab",
    objective: "Reconocer que SMILES codifica una estructura y que los descriptores resumen propiedades concretas.",
    experiment: "Analiza CCO, una representación del etanol.",
    expected: "La fórmula es C2H6O y el peso molecular es aproximadamente 46.069 g/mol.",
    reflection: "¿Por qué conocer el peso molecular no demuestra que una molécula sea segura o eficaz?",
    glossary: [
      ["SMILES", "Notación de texto para representar estructuras moleculares."],
      ["Descriptor", "Valor calculado que resume una propiedad de la estructura."],
    ],
    quiz: {
      prompt: "¿Cuál de estos resultados calcula RDKit directamente a partir de CCO?",
      options: [
        { id: "weight", label: "El peso molecular." },
        { id: "safety", label: "Si la molécula es segura para una persona." },
        { id: "effect", label: "Si tendrá un efecto terapéutico." },
      ],
      answer: "weight",
      explanation:
        "RDKit puede calcular descriptores estructurales; seguridad y eficacia requieren evidencia adicional.",
    },
  },
  {
    step: "02",
    title: "ADN, codones y marcos",
    description: "Relaciona bases, codones, traducción y ORFs; observa cómo cambia el resultado al cambiar el marco.",
    href: "#sequence-lab",
    objective: "Agrupar el ADN en codones y entender por qué la traducción depende del marco de lectura.",
    experiment: "Analiza ATGGCC y luego prueba ATGGCCA, que termina con una base incompleta.",
    expected: "ATGGCC se traduce a MA; ATGGCCA conserva MA e informa que se omitió una base final.",
    reflection: "¿Qué información se pierde si una secuencia se lee desde una posición distinta?",
    glossary: [
      ["Codón", "Grupo de tres bases que codifica un aminoácido o una señal de parada."],
      ["ORF", "Región que puede traducirse desde un inicio hasta un codón de terminación."],
    ],
    quiz: {
      prompt: "¿Por qué ATGGCCA deja una base final sin traducir?",
      options: [
        { id: "partial", label: "Porque siete bases no forman un número entero de codones." },
        { id: "stop", label: "Porque la última A siempre es un codón de parada." },
        { id: "gc", label: "Porque la secuencia contiene demasiadas bases GC." },
      ],
      answer: "partial",
      explanation:
        "La traducción agrupa bases de tres en tres; se informa la base sobrante en lugar de inventar un codón.",
    },
  },
  {
    step: "03",
    title: "Similitud molecular",
    description: "Compara fingerprints y discute qué informa Tanimoto y qué no permite concluir.",
    href: "#molecule-compare",
    objective: "Interpretar una puntuación de similitud como comparación estructural, no como prueba de actividad.",
    experiment: "Compara CCO consigo misma y después con CCN.",
    expected: "Una molécula comparada consigo misma obtiene similitud 100%; la comparación con CCN es menor.",
    reflection: "¿Qué evidencia adicional haría falta para afirmar que dos moléculas tienen el mismo efecto?",
    glossary: [
      ["Fingerprint", "Representación compacta de patrones estructurales de una molécula."],
      ["Tanimoto", "Medida de similitud entre conjuntos de bits; no predice por sí sola actividad biológica."],
    ],
    quiz: {
      prompt: "Si Tanimoto vale 100%, ¿qué conclusión es segura?",
      options: [
        { id: "structure", label: "Los fingerprints comparados son iguales." },
        { id: "activity", label: "Las moléculas tienen la misma actividad biológica." },
        { id: "medicine", label: "Ambas moléculas serán medicamentos eficaces." },
      ],
      answer: "structure",
      explanation:
        "La puntuación describe similitud de fingerprints, no actividad, seguridad ni eficacia.",
    },
  },
  {
    step: "04",
    title: "GC y motivos",
    description: "Explora cambios locales de GC y aprende a leer patrones IUPAC en ambas hebras.",
    href: "#sequence-lab",
    objective: "Distinguir el porcentaje GC de una ventana de una propiedad global de la secuencia.",
    experiment: "Explora ATGATGCAT con ventanas de 4 bases y busca ATG.",
    expected: "Las primeras ventanas contienen 25% y 50% GC; la última es parcial y ATG aparece en ambas hebras.",
    reflection: "¿Por qué las ventanas pequeñas pueden ocultar el contexto de la secuencia completa?",
    glossary: [
      ["Ventana", "Intervalo local usado para resumir una secuencia por partes."],
      ["Código IUPAC", "Símbolos que representan una base concreta o un conjunto de bases posibles."],
    ],
    quiz: {
      prompt: "¿Qué representa una ventana con 50% GC?",
      options: [
        { id: "local", label: "La mitad de las bases de ese intervalo son G o C." },
        { id: "whole", label: "La secuencia completa tiene necesariamente 50% GC." },
        { id: "gene", label: "El intervalo es un gen funcional." },
      ],
      answer: "local",
      explanation:
        "El valor describe solo el intervalo mostrado; no identifica por sí mismo genes ni funciones.",
    },
  },
  {
    step: "05",
    title: "Alineamientos",
    description: "Lee coincidencias, diferencias y gaps sin confundir una puntuación con evidencia funcional.",
    href: "#sequence-lab",
    objective: "Relacionar el score global con las reglas de puntuación y los caracteres alineados.",
    experiment: "Alinea ATGCC con ATGACC usando coincidencia +1, diferencia −1 y gap −1.",
    expected: "La alineación tiene cinco coincidencias, un gap y score 4 con estos parámetros.",
    reflection: "¿Qué parámetros o evidencia biológica adicional podrían cambiar la interpretación?",
    glossary: [
      ["Alineamiento", "Disposición de secuencias para comparar posiciones."],
      ["Gap", "Espacio insertado para representar una posible inserción o deleción."],
    ],
    quiz: {
      prompt: "¿Qué indica el score 4 en el ejemplo?",
      options: [
        { id: "settings", label: "El resultado de las reglas de puntuación elegidas." },
        { id: "homology", label: "Que las secuencias tienen una función idéntica." },
        { id: "certainty", label: "Que la relación biológica está demostrada." },
      ],
      answer: "settings",
      explanation:
        "El score depende de coincidencias, diferencias, gaps y parámetros; no demuestra función.",
    },
  },
  {
    step: "06",
    title: "IA y evidencia",
    description: "Usa el tutor como apoyo explicativo y verifica cada afirmación con las fuentes.",
    href: "#tutor-title",
    objective: "Reconocer que una respuesta generada puede equivocarse aunque incluya referencias.",
    experiment: "Pregunta al tutor por un concepto y contrasta la respuesta con el enlace de la lección.",
    expected: "La fuente sirve para verificar conceptos; el modelo no sustituye los cálculos de RDKit o Biopython.",
    reflection: "¿Qué harías si una respuesta contradice el resultado calculado o la fuente?",
    glossary: [
      ["Modelo generativo", "Sistema que produce texto y puede cometer errores."],
      ["Verificación", "Contraste de una afirmación con un cálculo reproducible o una fuente confiable."],
    ],
    quiz: {
      prompt: "¿Cómo se debe tratar una explicación del tutor?",
      options: [
        { id: "verify", label: "Como una explicación que se contrasta con cálculos y fuentes." },
        { id: "truth", label: "Como un resultado científico garantizado." },
        { id: "replace", label: "Como reemplazo de los análisis deterministas." },
      ],
      answer: "verify",
      explanation:
        "El tutor es opcional; RDKit y Biopython realizan los cálculos y las respuestas de IA deben verificarse.",
    },
  },
];

export function LearningPath() {
  const [answers, setAnswers] = useState<Record<string, string>>({});

  return (
    <section className="learning-path" aria-labelledby="learning-path-title">
      <div>
        <p className="eyebrow">Ruta guiada</p>
        <h2 id="learning-path-title">Aprende haciendo</h2>
        <p className="learning-intro">
          Recorre los temas en orden. Cada herramienta muestra tanto el resultado como sus límites.
        </p>
      </div>
      <ol className="lesson-grid">
        {lessons.map((lesson) => (
          <li className="lesson-card" key={lesson.step}>
            <span className="lesson-step">{lesson.step}</span>
            <h3>{lesson.title}</h3>
            <p>{lesson.description}</p>
            <a href={lesson.href}>Ir al laboratorio <span aria-hidden="true">→</span></a>
            <details className="lesson-details">
              <summary>Ver mini-lección</summary>
              <p><strong>Objetivo:</strong> {lesson.objective}</p>
              <p><strong>Experimento:</strong> {lesson.experiment}</p>
              <p><strong>Resultado esperado:</strong> {lesson.expected}</p>
              <p><strong>Reflexiona:</strong> {lesson.reflection}</p>
              <dl>
                {lesson.glossary.map(([term, definition]) => (
                  <div key={term}>
                    <dt>{term}</dt>
                    <dd>{definition}</dd>
                  </div>
                ))}
              </dl>
              <fieldset className="knowledge-check">
                <legend>Comprueba lo que entendiste</legend>
                <p>{lesson.quiz.prompt}</p>
                {lesson.quiz.options.map((option) => (
                  <label className="quiz-option" key={option.id}>
                    <input
                      checked={answers[lesson.step] === option.id}
                      name={`lesson-${lesson.step}`}
                      onChange={() =>
                        setAnswers((current) => ({ ...current, [lesson.step]: option.id }))
                      }
                      type="radio"
                      value={option.id}
                    />
                    {option.label}
                  </label>
                ))}
                {answers[lesson.step] && (
                  <p
                    className={
                      answers[lesson.step] === lesson.quiz.answer
                        ? "quiz-feedback quiz-correct"
                        : "quiz-feedback quiz-incorrect"
                    }
                    role="status"
                  >
                    {answers[lesson.step] === lesson.quiz.answer
                      ? "¡Correcto!"
                      : "Aún no. Revisa la explicación:"}{" "}
                    {lesson.quiz.explanation}
                  </p>
                )}
              </fieldset>
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}
