/* sitemap の更新日を、変更の記録（git）から作る。ゲームやページを直したら `npm run lastmod` を実行する。
   公開先のビルドには変更の記録がそろっていないことがあるので、結果をファイルに残して使う。 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import GAME_META from '../src/seo/gameMeta.js'

const dateOf = (files) => execFileSync('git', ['log', '-1', '--format=%cs', '--', ...files], { encoding: 'utf8' }).trim()
const app = fs.readFileSync('src/App.jsx', 'utf8')
// 住所 → 画面の部品 → 部品のファイル を App.jsx からたどる
const wrapperOf = (route) => {
  const name = app.match(new RegExp(`path="${route}"\\s+element=\\{<GameWithSEO route="${route}"><(\\w+)`))?.[1]
  const file = name && app.match(new RegExp(`const ${name} = lazy\\(\\(\\) => import\\('\\./(games/\\w+)'\\)`))?.[1]
  return file ? `src/${file}.jsx` : null
}
const out = {}
for (const route of Object.keys(GAME_META).sort()) {
  const file = wrapperOf(route)
  if (!file) throw new Error(`ゲームの部品が見つかりません: ${route}`)
  const html = [...fs.readFileSync(file, 'utf8').matchAll(/\/games\/([a-z0-9_]+\.html)/g)].map((m) => `public/games/${m[1]}`).filter((f) => fs.existsSync(f))
  out[route] = dateOf([file, ...html])
}
for (const [route, file] of [['/parents', 'ParentsPage'], ['/privacy', 'PrivacyPage'], ['/terms', 'TermsPage']]) out[route] = dateOf([`src/pages/${file}.jsx`])
out['/'] = Object.values(out).sort().at(-1)
fs.writeFileSync('src/data/lastmod.json', `${JSON.stringify(out, null, 2)}\n`)
console.log(`src/data/lastmod.json: ${Object.keys(out).length} ページ`)
