import { animate } from 'animejs'

const activas = new WeakMap()

// Solo anima el montaje. Buscar, ordenar o escribir conserva el foco y la posición.
export const aparecer = {
  mounted(elemento, { value: demora = 0 }) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const entrada = animate(elemento, {
      opacity: [0.55, 1],
      translateY: [7, 0],
      delay: demora,
      duration: 260,
      ease: 'outCubic',
      onComplete(animacion) {
        animacion.revert()
        activas.delete(elemento)
      },
    })
    activas.set(elemento, entrada)
  },
  beforeUnmount(elemento) {
    activas.get(elemento)?.revert()
    activas.delete(elemento)
  },
}
