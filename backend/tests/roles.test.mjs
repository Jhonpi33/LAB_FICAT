import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { readFile, readdir } from 'node:fs/promises';
import { requireRole, requireWritePermission, requireAdminWrite } from '../src/middlewares/roles.js';

// Exercise HTTP authorization without connecting to or modifying a database.
test('matriz de permisos por HTTP', async () => {
  const app = express();
  const perfiles = {
    admin: { rol: 'admin', permiso_editar: false },
    editor: { rol: 'encargado', permiso_editar: true, permiso_eliminar: true },
    lector: { rol: 'encargado', permiso_editar: false },
    antiguo: { rol: 'encargado' },
    cliente: { rol: 'usuario', permiso_editar: true },
  };
  app.use((req, res, next) => { req.usuario = perfiles[req.headers.perfil]; next(); });
  app.use(requireRole('admin', 'encargado'), requireWritePermission);
  app.use('/administracion', requireAdminWrite);
  app.use((req, res) => res.sendStatus(204));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    for (const perfil of Object.keys(perfiles)) {
      for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
        for (const path of ['/operacion', '/administracion']) {
          const allowed = perfil === 'admin' || (perfil !== 'cliente' && (method === 'GET' || (perfil === 'editor' && method !== 'DELETE' && path === '/operacion')));
          const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method, headers: { perfil } });
          assert.equal(response.status, allowed ? 204 : 403, `${perfil} ${method} ${path}`);
        }
      }
    }
    const response = await fetch(`http://127.0.0.1:${server.address().port}/operacion`);
    assert.equal(response.status, 403);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

test('todos los routers de personal aplican permiso de escritura', async () => {
  const base = new URL('../src/routes/', import.meta.url);
  for (const name of await readdir(base)) {
    const source = await readFile(new URL(name, base), 'utf8');
    if (/requireRole\('admin',\s*'encargado'\)/.test(source)) {
      assert.match(source, /requireRole\('admin',\s*'encargado'\), requireWritePermission/, name);
    }
    if (['parametros.routes.js', 'facturas.routes.js'].includes(name)) {
      assert.match(source, /requireWritePermission, requireAdminWrite\)/, name);
    }
  }
});
