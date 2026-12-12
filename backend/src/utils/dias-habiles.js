const dia = fecha => fecha.toISOString().slice(0, 10);
const sumar = (fecha, n) => new Date(fecha.getTime() + n * 86400000);
const lunes = fecha => sumar(fecha, (8 - fecha.getUTCDay()) % 7);

// Calendario colombiano: Ley 51/1983 y Ley 2578/2026.
// https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=4954
// https://www.banrep.gov.co/sites/default/files/reglamentacion/archivos/0203-2026-GE.pdf
export function festivosColombia(anio) {
  const fecha = (mes, d) => new Date(Date.UTC(anio, mes - 1, d));
  const f = new Set([[1,1],[5,1],[7,20],[8,7],[12,8],[12,25]].map(([m,d]) => dia(fecha(m,d))));
  for (const [m,d] of [[1,6],[3,19],[6,29],[8,15],[10,12],[11,1],[11,11], ...(anio >= 2026 ? [[7,9]] : [])]) f.add(dia(lunes(fecha(m,d))));
  // Algoritmo gregoriano de Meeus para el domingo de Pascua.
  const a=anio%19,b=Math.floor(anio/100),c=anio%100,d=Math.floor(b/4),e=b%4;
  const h=(19*a+b-d-Math.floor((b-Math.floor((b+8)/25)+1)/3)+15)%30;
  const l=(32+2*e+2*Math.floor(c/4)-h-c%4)%7;
  const m=Math.floor((a+11*h+22*l)/451), n=h+l-7*m+114;
  const pascua=fecha(Math.floor(n/31),n%31+1);
  for (const offset of [-3,-2,43,64,71]) f.add(dia(sumar(pascua,offset)));
  return f;
}

export function limiteConservacion(inicio, dias = 7) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio)) throw new Error('Fecha no válida');
  let fecha = new Date(inicio + 'T00:00:00Z');
  if (!Number.isFinite(+fecha) || dia(fecha) !== inicio) throw new Error('Fecha no válida');
  let restantes = dias;
  while (restantes > 0) {
    fecha = sumar(fecha,1);
    if (![0,6].includes(fecha.getUTCDay()) && !festivosColombia(fecha.getUTCFullYear()).has(dia(fecha))) restantes--;
  }
  // Conserva hasta el final del séptimo día hábil, hora de Bogotá.
  return new Date(dia(fecha) + 'T23:59:59.999-05:00');
}
