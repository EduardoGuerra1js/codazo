import type { Problem } from './api'

// Fallback si /problems falla (OmegaUp caído, sin credenciales, etc).
// Espejo del concurso activo en OmegaUp: OMEGAUP_CONTEST_ALIAS=codazo-demo2.
export const FALLBACK_PROBLEMS: Problem[] = [
  {
    alias: 'Suma-de-numeros-elevados',
    title: 'Suma de números elevados por sí mismos',
    topic: 'ciclos',
    rag_query: 'ciclos while for dígitos de un número potencias suma acumulada',
    statement_url: 'https://omegaup.com/arena/problem/Suma-de-numeros-elevados/',
  },
  {
    alias: 'derivando_polinomios',
    title: 'Derivando polinomios',
    topic: 'arreglos',
    rag_query: 'arreglos memoria dinámica coeficientes recorrido de arreglo evaluación de polinomios',
    statement_url: 'https://omegaup.com/arena/problem/derivando_polinomios/',
  },
  {
    alias: 'bubble-sort-median',
    title: 'Ordenamiento Burbuja',
    topic: 'ordenamiento',
    rag_query: 'ordenamiento burbuja intercambio de elementos arreglos mediana comparaciones',
    statement_url: 'https://omegaup.com/arena/problem/bubble-sort-median/',
  },
  {
    alias: 'Cambiando-de-Color',
    title: 'Cambiando de Color',
    topic: 'grafos',
    rag_query: 'grafos árboles nodos adyacentes recorrido DFS suma de valores',
    statement_url: 'https://omegaup.com/arena/problem/Cambiando-de-Color/',
  },
]

export const COURSE = {
  title: 'ICPC Training 2026',
  alias: 'codazo-demo2',
  teacherName: 'Prof. Silva',
}

/**
 * Andamio inicial: deja resuelta la lectura de datos (lo tedioso) y marca con
 * TODO la parte que el alumno tiene que pensar.
 */
export const STARTER_CODE: Record<string, string> = {
  'Suma-de-numeros-elevados': `# Este ejercicio es de SALIDA LITERAL: no se ejecuta código.
# Escribe SOLO el número que responde la pregunta (sin print, sin comentarios).
#
# Pista: ¿cuál es el primer número igual a la suma de sus dígitos
# elevados a sí mismos? Ejemplo: para 145 sería 1^1 + 4^4 + 5^5.
`,
  derivando_polinomios: `x = float(input())          # punto donde se evalua
n = int(input())            # grado del polinomio
coef = [float(input()) for _ in range(n + 1)]   # coef[i] acompana a x**i

original = 0.0              # TODO: evaluar el polinomio original en x
derivada_coef = []          # TODO: coeficientes de la derivada
derivada = 0.0              # TODO: evaluar la derivada en x

print(f"{original:.4f}")
print(f"{derivada:.4f}")
for c in derivada_coef:
    print(f"{c:.4f}")
`,
  'bubble-sort-median': `n, k = map(int, input().split())
datos = list(map(float, input().split()))

# TODO: ordenar 'datos' con el algoritmo de burbuja (sin usar sort())

mediana = 0.0               # TODO: si n es impar, el elemento central;
                            #       si es par, el promedio de los dos centrales

print(f"{mediana:.2f}")
print(" ".join(f"{v:.2f}" for v in datos[:k]))
`,
  'Cambiando-de-Color': `import sys
datos = sys.stdin.read().split()

n = int(datos[0])
# TODO: leer las n-1 aristas del arbol y los n valores de los nodos

respuesta = [0] * n         # TODO: mayor suma alcanzable empezando en cada nodo
print(" ".join(map(str, respuesta)))
`,
}

export const DEFAULT_STARTER = `# Escribe tu solucion aqui.
# Lee la entrada con input() e imprime el resultado con print().
`
