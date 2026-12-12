/**
 * @fileoverview tests/setup.js
 * Parches de jsdom para Quasar. Se ejecuta antes de cada archivo de test
 * (vitest `test.setupFiles`).
 *
 * - window.screen.orientation: jsdom no implementa la Screen Orientation API
 *   y el plugin Screen de Quasar hace `const { orientation } = window.screen`
 *   al instalarse (quasar.client.js -> updateOrientation).
 * - window.matchMedia: jsdom no lo trae; Quasar y las media queries de la UI
 *   lo usan en tiempo de montaje.
 */
if (typeof window !== 'undefined') {
  if (!window.screen.orientation) {
    Object.defineProperty(window.screen, 'orientation', {
      configurable: true,
      value: {
        type: 'landscape-primary',
        angle: 0,
        onchange: null,
        addEventListener() {},
        removeEventListener() {},
        dispatchEvent() {
          return false
        },
      },
    })
  }

  if (!window.matchMedia) {
    window.matchMedia = (consulta) => ({
      matches: false,
      media: consulta,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return false
      },
    })
  }
}
