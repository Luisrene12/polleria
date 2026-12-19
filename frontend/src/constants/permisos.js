// Catálogo de permisos granulares del sistema POS (3 columnas estilo roles)
export const PERMISOS_CATALOGO = [
  { key: 'ventas.view',     label: 'ventas.view',     desc: 'Ver Ventas / POS' },
  { key: 'ventas.create',   label: 'ventas.create',   desc: 'Registrar Ventas' },
  { key: 'ventas.edit',     label: 'ventas.edit',     desc: 'Editar Ventas' },
  { key: 'ventas.delete',   label: 'ventas.delete',   desc: 'Eliminar / Anular Ventas' },

  { key: 'caja.view',       label: 'caja.view',       desc: 'Ver Caja y Arqueo' },
  { key: 'caja.movimiento', label: 'caja.movimiento', desc: 'Meter / Sacar Dinero' },

  { key: 'productos.view',   label: 'productos.view',   desc: 'Ver Productos' },
  { key: 'productos.create', label: 'productos.create', desc: 'Crear Productos' },
  { key: 'productos.edit',   label: 'productos.edit',   desc: 'Editar Productos' },
  { key: 'productos.delete', label: 'productos.delete', desc: 'Eliminar Productos' },

  { key: 'categorias.view',   label: 'categorias.view',   desc: 'Ver Categorías' },
  { key: 'categorias.create', label: 'categorias.create', desc: 'Crear Categorías' },
  { key: 'categorias.edit',   label: 'categorias.edit',   desc: 'Editar Categorías' },
  { key: 'categorias.delete', label: 'categorias.delete', desc: 'Eliminar Categorías' },

  { key: 'reportes.view',  label: 'reportes.view',  desc: 'Ver Dashboard y Reportes' },
  { key: 'whatsapp.view',  label: 'whatsapp.view',  desc: 'Ver WhatsApp' },
  { key: 'whatsapp.edit',  label: 'whatsapp.edit',  desc: 'Configurar WhatsApp' },

  { key: 'usuarios.view',   label: 'usuarios.view',   desc: 'Ver Usuarios' },
  { key: 'usuarios.create', label: 'usuarios.create', desc: 'Crear Usuarios' },
  { key: 'usuarios.edit',   label: 'usuarios.edit',   desc: 'Editar Usuarios' },
  { key: 'usuarios.delete', label: 'usuarios.delete', desc: 'Eliminar Usuarios' },

  { key: 'ajustes.view', label: 'ajustes.view', desc: 'Ver Ajustes' },
  { key: 'ajustes.edit', label: 'ajustes.edit', desc: 'Editar Ajustes y Permisos' },
];

export const getDefaultPermisosPorRol = (rol) => {
  const result = {};
  const isSeller = rol === 'seller';
  for (const p of PERMISOS_CATALOGO) {
    result[p.key] = isSeller
      ? ['ventas.view', 'ventas.create', 'caja.view', 'caja.movimiento', 'reportes.view'].includes(p.key)
      : true;
  }
  return result;
};

export const normalizarPermisosUsuario = (usuario) => {
  const defaults = getDefaultPermisosPorRol(usuario?.rol);
  const saved = usuario?.permisos && typeof usuario.permisos === 'object' ? usuario.permisos : {};
  const out = {};
  for (const p of PERMISOS_CATALOGO) {
    out[p.key] = p.key in saved ? Boolean(saved[p.key]) : defaults[p.key];
  }
  return out;
};
