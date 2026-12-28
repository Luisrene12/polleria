import api from './api';

export const sucursalService = {
  getAll: async () => (await api.get('/sucursales')).data,
  create: async (data) => (await api.post('/sucursales', data)).data,
  update: async (id, data) => (await api.put(`/sucursales/${id}`, data)).data,
  remove: async (id) => (await api.delete(`/sucursales/${id}`)).data,
};

export const clienteService = {
  getAll: async (q = '') => (await api.get('/clientes', { params: q ? { q } : {} })).data,
  create: async (data) => (await api.post('/clientes', data)).data,
  update: async (id, data) => (await api.put(`/clientes/${id}`, data)).data,
  remove: async (id) => (await api.delete(`/clientes/${id}`)).data,
};

export const proveedorService = {
  getAll: async () => (await api.get('/proveedores')).data,
  create: async (data) => (await api.post('/proveedores', data)).data,
  update: async (id, data) => (await api.put(`/proveedores/${id}`, data)).data,
  remove: async (id) => (await api.delete(`/proveedores/${id}`)).data,
};

export const compraService = {
  getAll: async () => (await api.get('/compras')).data,
  create: async (data) => (await api.post('/compras', data)).data,
};
