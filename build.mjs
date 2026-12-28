import { readFileSync, writeFileSync } from 'node:fs'
function read(file) {
  return readFileSync(new URL(file, import.meta.url), 'utf8').trim()
}
export function assemble() {
  const data = JSON.parse(read('input.json'))
  const embed = JSON.stringify(data, null, 2).replace(/</g, '\\u003c')
  return (
    read('page.html')
      .replace('/* STYLE */', () => read('style.css'))
      .replace('/* INPUT */', () => embed + ';')
      .replace('/* PHYSICS */', () =>
        read('physics.mjs').replace('export function flightModel', 'function flightModel'),
      )
      .replace('/* SCENE */', () => read('scene.js'))
      .replace('/* APP */', () => read('app.js')) + '\n'
  )
}
if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  writeFileSync(new URL('index.html', import.meta.url), assemble())
  console.log('已生成 index.html')
}
