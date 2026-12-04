function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.usuario || !roles.includes(req.usuario.rol)) {
      return res.status(403).json({ ok: false, mensaje: 'No tiene permisos para realizar esta accion' });
    }
    next();
  };
}

export { requireRole };

// RF-049: la consulta no concede permisos para modificar datos.
function requireWritePermission(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const usuario = req.usuario;
  if (usuario?.rol === 'admin') return next();
  if (usuario?.rol === 'encargado' && usuario.permiso_editar === true && req.method !== 'DELETE') return next();
  return res.status(403).json({ ok: false, mensaje: 'No tiene permiso para modificar estos registros.' });
}

function requireAdminWrite(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  return requireRole('admin')(req, res, next);
}

export { requireWritePermission, requireAdminWrite };
