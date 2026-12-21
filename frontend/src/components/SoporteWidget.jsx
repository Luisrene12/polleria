import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getMisTicketsSoporte,
  crearTicketSoporteCliente,
  getDetalleTicketSoporte,
  responderTicketSoporteCliente,
} from '../services/soporteService';
import { toast } from 'react-hot-toast';

const ESTADO_BADGE = {
  abierto: { label: 'Abierto', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  en_proceso: { label: 'En Atención', cls: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
  esperando_respuesta: { label: 'Esperando Respuesta', cls: 'bg-purple-500/15 text-purple-300 border-purple-500/30' },
  resuelto: { label: 'Resuelto', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  cerrado: { label: 'Cerrado', cls: 'bg-zinc-700/40 text-zinc-400 border-zinc-600/40' },
};

export default function SoporteWidget() {
  const { user } = useAuth();
  const tema = user?.negocio?.color_tema || '#f97316';

  const [open, setOpen] = useState(false);
  const [vista, setVista] = useState('lista'); // 'lista' | 'nuevo' | 'chat'
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(false);

  // Nuevo ticket
  const [form, setForm] = useState({
    asunto: '',
    categoria: 'tecnico',
    prioridad: 'media',
    mensaje: '',
  });
  const [enviando, setEnviando] = useState(false);

  // Chat de ticket
  const [ticketActivo, setTicketActivo] = useState(null);
  const [respuesta, setRespuesta] = useState('');
  const [enviandoResp, setEnviandoResp] = useState(false);

  const cargarTickets = async () => {
    setLoading(true);
    try {
      const data = await getMisTicketsSoporte();
      setTickets(Array.isArray(data) ? data : []);
    } catch {
      // Silenciar si no hay sesión
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const handleOpen = () => setOpen(true);
    window.addEventListener('open-soporte-modal', handleOpen);
    return () => window.removeEventListener('open-soporte-modal', handleOpen);
  }, []);

  useEffect(() => {
    if (open && user) {
      cargarTickets();
    }
  }, [open, user?.id]);

  if (!user) return null;

  const handleCrear = async (e) => {
    e.preventDefault();
    if (!form.asunto.trim() || !form.mensaje.trim()) {
      toast.error('Completa el asunto y la descripción del problema');
      return;
    }
    setEnviando(true);
    try {
      const res = await crearTicketSoporteCliente(form);
      toast.success(res.message || 'Reporte enviado a soporte');
      setForm({ asunto: '', categoria: 'tecnico', prioridad: 'media', mensaje: '' });
      setVista('lista');
      cargarTickets();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al enviar el reporte');
    } finally {
      setEnviando(false);
    }
  };

  const abrirChat = async (id) => {
    setVista('chat');
    setTicketActivo(null);
    try {
      const data = await getDetalleTicketSoporte(id);
      setTicketActivo(data);
    } catch {
      toast.error('No se pudo cargar el ticket');
      setVista('lista');
    }
  };

  const handleResponder = async (e) => {
    e.preventDefault();
    if (!respuesta.trim() || !ticketActivo) return;
    setEnviandoResp(true);
    try {
      await responderTicketSoporteCliente(ticketActivo.id, respuesta.trim());
      setRespuesta('');
      const updated = await getDetalleTicketSoporte(ticketActivo.id);
      setTicketActivo(updated);
      cargarTickets();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al enviar respuesta');
    } finally {
      setEnviandoResp(false);
    }
  };

  const abiertosCount = tickets.filter(t => !['resuelto', 'cerrado'].includes(t.estado)).length;

  return (
    <div className="no-print">
      {/* Modal Amplio y Claro de Soporte (se abre desde la barra superior) */}
      {open && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md">
          <div className="bg-[#11141c] border border-white/20 rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col min-h-[540px] max-h-[90vh]">
            {/* Header */}
            <div className="p-5 sm:p-6 border-b border-white/10 flex items-center justify-between bg-[#151924]">
              <div className="flex items-center gap-3.5">
                {vista !== 'lista' && (
                  <button
                    type="button"
                    onClick={() => setVista('lista')}
                    className="w-10 h-10 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-base font-black cursor-pointer"
                  >
                    ←
                  </button>
                )}
                <div>
                  <h3 className="text-lg sm:text-xl font-[950] text-white">
                    {vista === 'nuevo' ? 'Nuevo Reporte de Soporte' : vista === 'chat' ? `Ticket #${ticketActivo?.id || ''}` : '🎧 Soporte Técnico SaaS'}
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-300 mt-0.5">
                    {vista === 'lista' ? 'Reporta fallas o dudas directo al equipo técnico' : vista === 'nuevo' ? 'Describe tu problema para ayudarte rápido' : (ticketActivo?.asunto || 'Cargando...')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-10 h-10 rounded-full bg-zinc-800 hover:bg-rose-500 text-zinc-200 hover:text-white text-base font-black cursor-pointer transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
              {vista === 'lista' && (
                <>
                  <button
                    type="button"
                    onClick={() => setVista('nuevo')}
                    style={{ backgroundColor: tema }}
                    className="w-full py-3.5 rounded-2xl text-white font-black text-sm uppercase tracking-wider shadow-lg hover:brightness-110 transition-all cursor-pointer"
                  >
                    + Reportar Nuevo Problema
                  </button>

                  {loading ? (
                    <p className="text-center text-sm text-zinc-400 py-12">Cargando tus reportes...</p>
                  ) : tickets.length === 0 ? (
                    <div className="text-center py-14 text-zinc-400 text-sm space-y-2">
                      <span className="text-5xl block">💬</span>
                      <p className="font-bold text-zinc-200 text-base">No tienes reportes enviados</p>
                      <p>Si tienes algún problema, presiona el botón de arriba.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {tickets.map(t => {
                        const badge = ESTADO_BADGE[t.estado] || ESTADO_BADGE.abierto;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => abrirChat(t.id)}
                            className="w-full text-left p-4 sm:p-5 rounded-2xl bg-[#171b23] hover:bg-[#1e2430] border border-white/15 transition-all cursor-pointer space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-mono text-zinc-400 font-bold">#{t.id} • {t.categoria}</span>
                              <span className={`px-3 py-1 rounded-full text-[11px] font-black uppercase border ${badge.cls}`}>
                                {badge.label}
                              </span>
                            </div>
                            <p className="text-base font-extrabold text-white">{t.asunto}</p>
                            {t.ultimo_mensaje?.mensaje && (
                              <p className="text-xs sm:text-sm text-zinc-300 truncate">
                                {t.ultimo_mensaje.es_superadmin ? '🛡️ Soporte: ' : 'Tú: '}
                                {t.ultimo_mensaje.mensaje}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {vista === 'nuevo' && (
                <form onSubmit={handleCrear} className="space-y-4">
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-zinc-300 block mb-1.5">Asunto *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ej: No imprime el ticket / Error al cerrar caja"
                      value={form.asunto}
                      onChange={(e) => setForm(p => ({ ...p, asunto: e.target.value }))}
                      className="w-full px-4 py-3 bg-[#171b23] border border-white/15 focus:border-orange-500 rounded-xl text-sm font-bold text-white outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-xs font-black uppercase tracking-wider text-zinc-300 block mb-1.5">Categoría</label>
                      <select
                        value={form.categoria}
                        onChange={(e) => setForm(p => ({ ...p, categoria: e.target.value }))}
                        className="w-full px-4 py-3 bg-[#171b23] border border-white/15 rounded-xl text-sm font-bold text-white outline-none"
                      >
                        <option value="tecnico">Técnico / Falla</option>
                        <option value="suscripcion">Suscripción / Plan</option>
                        <option value="facturacion">Facturación / Pagos</option>
                        <option value="configuracion">Configuración</option>
                        <option value="otro">Otro</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-black uppercase tracking-wider text-zinc-300 block mb-1.5">Prioridad</label>
                      <select
                        value={form.prioridad}
                        onChange={(e) => setForm(p => ({ ...p, prioridad: e.target.value }))}
                        className="w-full px-4 py-3 bg-[#171b23] border border-white/15 rounded-xl text-sm font-bold text-white outline-none"
                      >
                        <option value="baja">Baja</option>
                        <option value="media">Media</option>
                        <option value="alta">Alta</option>
                        <option value="urgente">Urgente</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-black uppercase tracking-wider text-zinc-300 block mb-1.5">Detalle del Problema *</label>
                    <textarea
                      rows="5"
                      required
                      placeholder="Explica qué ocurrió o qué necesitas..."
                      value={form.mensaje}
                      onChange={(e) => setForm(p => ({ ...p, mensaje: e.target.value }))}
                      className="w-full px-4 py-3 bg-[#171b23] border border-white/15 focus:border-orange-500 rounded-xl text-sm text-white outline-none resize-none"
                    />
                  </div>
                  <div className="flex justify-end gap-3 pt-2">
                    <button type="button" onClick={() => setVista('lista')} className="px-5 py-2.5 rounded-xl bg-zinc-800 text-zinc-200 text-sm font-bold cursor-pointer">
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={enviando}
                      style={{ backgroundColor: tema }}
                      className="px-6 py-2.5 rounded-xl text-white text-sm font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      {enviando ? 'Enviando...' : 'Enviar Reporte'}
                    </button>
                  </div>
                </form>
              )}

              {vista === 'chat' && (
                <div className="space-y-4">
                  {!ticketActivo ? (
                    <p className="text-center text-sm text-zinc-400 py-12">Cargando conversación...</p>
                  ) : (
                    <>
                      <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                        {(ticketActivo.mensajes || []).map(m => (
                          <div
                            key={m.id}
                            className={`p-4 rounded-2xl text-sm ${
                              m.es_superadmin
                                ? 'bg-indigo-500/20 border border-indigo-400/40 text-indigo-50 mr-8'
                                : 'bg-[#171b23] border border-white/15 text-white ml-8'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs font-bold mb-1.5 opacity-80">
                              <span>{m.es_superadmin ? '🛡️ Soporte SaaS' : (m.usuario?.nombre || 'Tú')}</span>
                              <span>{m.created_at ? new Date(m.created_at).toLocaleString('es-BO', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}</span>
                            </div>
                            <p className="whitespace-pre-wrap leading-relaxed">{m.mensaje}</p>
                          </div>
                        ))}
                      </div>

                      <form onSubmit={handleResponder} className="flex gap-2.5 pt-3 border-t border-white/10">
                        <input
                          type="text"
                          placeholder="Escribe una respuesta..."
                          value={respuesta}
                          onChange={(e) => setRespuesta(e.target.value)}
                          className="flex-1 px-4 py-3 bg-[#171b23] border border-white/15 focus:border-orange-500 rounded-xl text-sm text-white outline-none"
                        />
                        <button
                          type="submit"
                          disabled={enviandoResp || !respuesta.trim()}
                          style={{ backgroundColor: tema }}
                          className="px-6 py-3 rounded-xl text-white text-sm font-black uppercase cursor-pointer disabled:opacity-50"
                        >
                          Enviar
                        </button>
                      </form>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
