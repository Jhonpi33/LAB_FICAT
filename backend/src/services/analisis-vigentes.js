// Cada parámetro aporta únicamente su última ejecución al cierre y al informe.
export function analisisVigentes(registros) {
  const ultimos = new Map();
  for (const registro of registros) {
    const clave = String(registro.parametro_id?._id || registro.parametro_id);
    if (!ultimos.has(clave) || registro.numero_ejecucion > ultimos.get(clave).numero_ejecucion)
      ultimos.set(clave, registro);
  }
  return [...ultimos.values()];
}
