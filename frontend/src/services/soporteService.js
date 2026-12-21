import api from './api';

export const getMisTicketsSoporte = async () => {
  const res = await api.get('/soporte-cliente');
  return res.data;
};

export const crearTicketSoporteCliente = async (payload) => {
  const res = await api.post('/soporte-cliente', payload);
  return res.data;
};

export const getDetalleTicketSoporte = async (id) => {
  const res = await api.get(`/soporte-cliente/${id}`);
  return res.data;
};

export const responderTicketSoporteCliente = async (id, mensaje) => {
  const res = await api.post(`/soporte-cliente/${id}/responder`, { mensaje });
  return res.data;
};
