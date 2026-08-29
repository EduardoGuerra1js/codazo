import type { Problem } from './api'

// Fallback si /problems falla (OmegaUp caído, sin credenciales, etc).
// Mismo catálogo que ai/ragflow/omegaup/problems.json → contest c3-practice.
export const FALLBACK_PROBLEMS: Problem[] = [
  {
    alias: 'sumas',
    title: 'Sumas',
    topic: 'arreglos',
    rag_query: 'arreglos suma acumulada recorrido lineal',
    statement_url: 'https://omegaup.com/arena/problem/sumas/',
  },
  {
    alias: 'palindromo',
    title: 'Palíndromo',
    topic: 'strings',
    rag_query: 'cadenas palíndromo dos punteros caracteres',
    statement_url: 'https://omegaup.com/arena/problem/palindromo/',
  },
  {
    alias: 'El-ABC-de-los-grafos',
    title: 'El ABC de los grafos',
    topic: 'grafos',
    rag_query: 'grafos BFS DFS recorrido cola visitados',
    statement_url: 'https://omegaup.com/arena/problem/El-ABC-de-los-grafos/',
  },
  {
    alias: 'knapsack',
    title: 'Knapsack',
    topic: 'dp',
    rag_query: 'programación dinámica mochila subestructura óptima memoización',
    statement_url: 'https://omegaup.com/arena/problem/knapsack/',
  },
]

export const COURSE = {
  title: 'ICPC Training 2026',
  alias: 'c3-practice',
  teacherName: 'Prof. Silva',
}

export const STARTER_CODE: Record<string, string> = {
  sumas: `n = int(input())\na = list(map(int, input().split()))\ns = 0\nfor x in a:\n    if x > 0:\n        s += x\nprint(s)\n`,
  palindromo: `s = input().strip()\nprint("SI" if s == s[::-1] else "NO")\n`,
  'El-ABC-de-los-grafos': `n, m = map(int, input().split())\nadj = [[] for _ in range(n + 1)]\nfor _ in range(m):\n    u, v = map(int, input().split())\n    adj[u].append(v)\n    adj[v].append(u)\nprint(n, m)\n`,
  knapsack: `n, cap = map(int, input().split())\nitems = [tuple(map(int, input().split())) for _ in range(n)]\ndp = [0] * (cap + 1)\nfor w, v in items:\n    for c in range(cap, w - 1, -1):\n        dp[c] = max(dp[c], dp[c - w] + v)\nprint(dp[cap])\n`,
}
