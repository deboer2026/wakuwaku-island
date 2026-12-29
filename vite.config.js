import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import pkg from './package.json'
import { readFileSync } from 'node:fs'

// The no-JS home template is the single source for its extra social tags and FAQ.
const shell = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
const homeSocial = [...shell.matchAll(/<meta (name|property)="((?:og:(?:title|description|url|image))|(?:twitter:(?:title|description)))" content="([^"]*)"/g)]
  .map(([, attr, key, content]) => ({ [attr]: key, content }))
const homeFaq = [...shell.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map(([, json]) => JSON.parse(json)).filter((ld) => ld['@type'] === 'FAQPage')
if (homeSocial.length !== 6 || homeFaq.length !== 1) throw new Error('Home SEO template changed; verify route metadata')


// https://vite.dev/config/
export default defineConfig({
  publicDir: 'public',
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __WW_HOME_SOCIAL__: JSON.stringify(homeSocial),
    __WW_HOME_FAQ__: JSON.stringify(homeFaq[0]),
  },
})
