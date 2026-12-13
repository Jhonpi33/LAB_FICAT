import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { quasar, transformAssetUrls } from '@quasar/vite-plugin'

// Carpeta raíz del proyecto (donde está este archivo).
const raizProyecto = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, raizProyecto, '')
  return {
  server: {
    host: '0.0.0.0',
    port: 5174, // el mismo puerto que el backend permite en CORS (FRONTEND_URL)
    strictPort: true,
    // Los enlaces temporales de Cloudflare cambian en cada túnel. El sufijo
    // permite que compañeros abran la vista de desarrollo sin bloquear Vite.
    allowedHosts: ['.trycloudflare.com', 'browsing-fred-accompanied-stage.trycloudflare.com'],
    proxy: {
      '/api': { target: env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:4000', changeOrigin: true },
    },
  },
  plugins: [
    // transformAssetUrls permite que componentes de Quasar (q-img, q-avatar...)
    // resuelvan rutas de /src/assets igual que las etiquetas <img> normales.
    vue({ template: { transformAssetUrls } }),

    // sassVariables: archivo donde se sobreescriben los colores de marca de Quasar.
    quasar({ sassVariables: 'src/styles/variables.scss' }),
  ],
  resolve: {
    alias: {
      // "@" apunta siempre a /src -> se acaban los "../../../components/..."
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  css: {
    preprocessorOptions: {
      // El plugin de Quasar inyecta un @import de variables.scss en cada hoja;
      // con loadPaths Sass sabe resolverlo desde la raíz.
      scss: { loadPaths: [raizProyecto] },
      sass: { loadPaths: [raizProyecto] },
    },
  },
  test: {
    // Vitest: tests unitarios de componentes Vue en jsdom.
    environment: 'jsdom',
    include: ['tests/**/*.spec.js'],
    setupFiles: ['tests/setup.js'],
  },
  }
})
