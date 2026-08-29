import Editor, { type BeforeMount } from '@monaco-editor/react'

const beforeMount: BeforeMount = (monaco) => {
  monaco.editor.defineTheme('tokyo-night', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '565f89' },
      { token: 'keyword', foreground: 'bb9af7' },
      { token: 'string', foreground: '9ece6a' },
      { token: 'number', foreground: 'ff9e64' },
      { token: 'identifier', foreground: 'c0caf5' },
    ],
    colors: {
      'editor.background': '#24283b',
      'editor.foreground': '#c0caf5',
      'editorLineNumber.foreground': '#414868',
      'editorLineNumber.activeForeground': '#7dcfff',
      'editor.selectionBackground': '#414868',
      'editorCursor.foreground': '#c0caf5',
      'editorGutter.background': '#24283b',
    },
  })
}

export function CodeEditor({
  value,
  onChange,
  language = 'python',
}: {
  value: string
  onChange: (v: string) => void
  language?: string
}) {
  return (
    <Editor
      height="100%"
      language={language}
      theme="tokyo-night"
      value={value}
      beforeMount={beforeMount}
      onChange={(v) => onChange(v ?? '')}
      options={{
        fontSize: 13,
        fontFamily: 'JetBrains Mono, monospace',
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        padding: { top: 12 },
        lineNumbersMinChars: 3,
      }}
    />
  )
}
