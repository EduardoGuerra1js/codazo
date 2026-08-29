/**
 * OmegaUp acepta un conjunto de lenguajes por problema. Mandar uno que no está
 * en la lista devuelve 502, así que el Front solo ofrece los permitidos.
 * "cat" no es un lenguaje: significa que el problema se responde escribiendo
 * la salida literal (sin ejecutar código).
 */
export interface LanguageOption {
  /** Código que espera OmegaUp. */
  id: string
  label: string
  /** Identificador de lenguaje para Monaco. */
  monaco: string
}

const CATALOG: LanguageOption[] = [
  { id: 'py3', label: 'Python 3', monaco: 'python' },
  { id: 'cpp17-gcc', label: 'C++ 17', monaco: 'cpp' },
  { id: 'cpp20-gcc', label: 'C++ 20', monaco: 'cpp' },
  { id: 'cpp11-gcc', label: 'C++ 11', monaco: 'cpp' },
  { id: 'c11-gcc', label: 'C 11', monaco: 'c' },
  { id: 'java', label: 'Java', monaco: 'java' },
  { id: 'js', label: 'JavaScript', monaco: 'javascript' },
  { id: 'cat', label: 'Salida literal', monaco: 'plaintext' },
]

/** Preferencia para el curso: Python primero, luego C++/C. */
export function languageOptions(allowed?: string[]): LanguageOption[] {
  if (!allowed?.length) return [CATALOG[0]]
  const set = new Set(allowed)
  const options = CATALOG.filter((l) => set.has(l.id))
  return options.length ? options : [{ id: allowed[0], label: allowed[0], monaco: 'plaintext' }]
}

export function languageInfo(id: string): LanguageOption {
  return CATALOG.find((l) => l.id === id) ?? { id, label: id, monaco: 'plaintext' }
}

export function isLiteralOutput(id: string): boolean {
  return id === 'cat'
}

const GENERIC_STARTERS: Record<string, string> = {
  python: '# Lee la entrada con input() e imprime el resultado con print().\n',
  cpp: `#include <iostream>
using namespace std;

int main() {
    // Lee la entrada con cin y escribe el resultado con cout.
    return 0;
}
`,
  c: `#include <stdio.h>

int main() {
    /* Lee la entrada con scanf e imprime con printf. */
    return 0;
}
`,
  java: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        // Lee la entrada con sc y escribe con System.out.println.
    }
}
`,
  javascript: `const datos = require('fs').readFileSync(0, 'utf8').split('\\n');
// Usa 'datos' para leer la entrada y console.log para imprimir.
`,
  plaintext: '',
}

/** Andamio inicial: el de la lista por alias aplica a Python y a salida literal. */
export function starterFor(language: string, aliasStarter?: string): string {
  const info = languageInfo(language)
  if (aliasStarter && (info.monaco === 'python' || isLiteralOutput(language))) return aliasStarter
  return GENERIC_STARTERS[info.monaco] ?? ''
}

export function formatMemory(bytes?: number): string | null {
  if (!bytes) return null
  const mb = bytes / (1024 * 1024)
  return `${mb >= 1024 ? `${(mb / 1024).toFixed(0)} GB` : `${Math.round(mb)} MB`}`
}
