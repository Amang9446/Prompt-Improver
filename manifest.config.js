import { defineManifest } from '@crxjs/vite-plugin'
import pkg from './package.json'

export default defineManifest({
  manifest_version: 3,
  name: pkg.name,
  version: pkg.version,
  description: 'Improve your prompts using Google Gemini API',
  icons: {
    16: 'src/icons/icon-16.png',
    48: 'src/icons/icon-48.png',
    128: 'src/icons/icon-128.png',
  },
  action: {
    default_icon: {
      16: 'src/icons/icon-16.png',
      48: 'src/icons/icon-48.png',
      128: 'src/icons/icon-128.png',
    },
    default_popup: 'src/popup/index.html',
  },
  permissions: ['storage'],
  content_security_policy: {
    extension_pages: "script-src 'self'; object-src 'self'; connect-src 'self' https://generativelanguage.googleapis.com; font-src 'self' https://fonts.gstatic.com; style-src 'self' https://fonts.googleapis.com 'unsafe-inline';",
  },
})

