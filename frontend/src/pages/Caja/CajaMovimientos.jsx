import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getCajaEstado, abrirCaja, registrarMovimientoCaja, cerrarCaja } from '../../services/cajaService';
import { toast } from 'react-hot-toast';

export default function CajaMovimientos() {
  const { user, tienePermiso } = useAuth();
  const tema = user?.negocio?.color_tema || '#f97316';

  const [loading, setLoading] = useState(true);
  const [caja, setCaja] = useState(null);
  const [montoInicial, setMontoInicial] = useState('0');
  const [abriendo, setAbriendo] = useState(false);

  // Modal Movimiento (Meter / Sacar dinero)
  const [modalMov, setModalMov] = useState(null); // 'ingreso' | 'egreso' | null
  const [movForm, setMovForm] = useState({ monto: '', motivo: '', comprobante_nro: '' });
  const [guardandoMov, setGuardandoMov] = useState(false);

  // Modal Cierre
  const [modalCerrar, setModalCerrar] = useState(false);
  const [montoReal, setMontoReal] = useState('');
  const [notasCierre, setNotasCierre] = useState('');
  const [cerrando, setCerrando] = useState(false);
  const [resumenCierre, setResumenCierre] = useState(null);

  const cargarEstado = async () => {
    setLoading(true);
    try {
      const data = await getCajaEstado();
      setCaja(data);
    } catch {
      toast.error('Error al cargar el estado de caja');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarEstado();
  }, []);

  const handleAbrirCaja = async (e) => {
    e.preventDefault();
    setAbriendo(true);
    try {
      await abrirCaja(Number(montoInicial) || 0);
      toast.success('Caja abierta correctamente');
      setResumenCierre(null);
      cargarEstado();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al abrir caja');
    } finally {
      setAbriendo(false);
    }
  };

  const handleGuardarMovimiento = async (e) => {
    e.preventDefault();
    if (!movForm.monto || Number(movForm.monto) <= 0) {
      toast.error('Ingresa un monto válido mayor a 0');
      return;
    }
    if (!movForm.motivo.trim()) {
      toast.error('El motivo es obligatorio');
      return;
    }
    setGuardandoMov(true);
    try {
      const res = await registrarMovimientoCaja({
        tipo: modalMov,
        monto: Number(movForm.monto),
        motivo: movForm.motivo.trim(),
        comprobante_nro: movForm.comprobante_nro.trim() || null,
      });
      toast.success(res.message || 'Movimiento registrado');
      setModalMov(null);
      setMovForm({ monto: '', motivo: '', comprobante_nro: '' });
      cargarEstado();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al registrar movimiento');
    } finally {
      setGuardandoMov(false);
    }
  };

  const handleCerrarCaja = async (e) => {
    e.preventDefault();
    if (montoReal === '' || Number(montoReal) < 0) {
      toast.error('Ingresa el monto físico contado en caja');
      return;
    }
    setCerrando(true);
    try {
      const res = await cerrarCaja(caja.id, Number(montoReal), notasCierre);
      toast.success('Caja cerrada correctamente');
      setModalCerrar(false);
      setResumenCierre(res.resumen);
      setMontoReal('');
      setNotasCierre('');
      cargarEstado();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al cerrar caja');
    } finally {
      setCerrando(false);
    }
  };

  const cajaAbierta = caja && caja.estado === 'abierto';

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#090b10] p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6 select-none">

      {/* HEADER */}
      <div className="rounded-3xl bg-[#11141c] border border-white/10 p-5 sm:p-6 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className="w-13 h-13 rounded-2xl flex items-center justify-center text-2xl shadow-xl shrink-0"
            style={{ backgroundColor: `${tema}25`, color: tema }}
          >
            💵
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-[950] text-white tracking-tight">
                Control de Caja & Movimientos
              </h1>
              <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                cajaAbierta
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
              }`}>
                {cajaAbierta ? '● Turno Abierto' : '● Caja Cerrada'}
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Registra entradas de cambio, gastos menores (carbón, bolsas, hielo) y cuadra tu efectivo al cierre
            </p>
          </div>
        </div>

        {cajaAbierta && (
          <div className="flex flex-wrap items-center gap-2.5">
            {tienePermiso('caja.movimiento') && (
              <>
                <button
                  onClick={() => { setMovForm({ monto: '', motivo: '', comprobante_nro: '' }); setModalMov('ingreso'); }}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider shadow-lg flex items-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <span>➕</span>
                  <span>Meter Dinero</span>
                </button>
                <button
                  onClick={() => { setMovForm({ monto: '', motivo: '', comprobante_nro: '' }); setModalMov('egreso'); }}
                  className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs uppercase tracking-wider shadow-lg flex items-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <span>➖</span>
                  <span>Sacar Dinero</span>
                </button>
              </>
            )}
            <button
              onClick={() => setModalCerrar(true)}
              className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/10 text-white font-black text-xs uppercase tracking-wider cursor-pointer active:scale-95"
            >
              🔒 Cerrar Turno
            </button>
          </div>
        )}
      </div>

      {/* RESUMEN DEL ÚLTIMO CIERRE SI ACABA DE CERRAR */}
      {resumenCierre && (
        <div className="rounded-3xl bg-[#11141c] border border-emerald-500/30 p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-[950] text-emerald-400">✅ Resumen del Cierre Realizado</h2>
            <button onClick={() => setResumenCierre(null)} className="text-xs text-zinc-400 hover:text-white cursor-pointer">✕</button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-2xl bg-[#171b23]">
              <p className="text-zinc-400">Esperado en Cajón</p>
              <p className="text-lg font-black text-white mt-1">Bs. {Number(resumenCierre.esperado).toFixed(2)}</p>
            </div>
            <div className="p-3 rounded-2xl bg-[#171b23]">
              <p className="text-zinc-400">Contado Real</p>
              <p className="text-lg font-black text-amber-400 mt-1">Bs. {Number(resumenCierre.real).toFixed(2)}</p>
            </div>
            <div className="p-3 rounded-2xl bg-[#171b23]">
              <p className="text-zinc-400">Diferencia</p>
              <p className={`text-lg font-black mt-1 ${Number(resumenCierre.diferencia) === 0 ? 'text-emerald-400' : Number(resumenCierre.diferencia) > 0 ? 'text-blue-400' : 'text-rose-400'}`}>
                Bs. {Number(resumenCierre.diferencia).toFixed(2)}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-[#171b23]">
              <p className="text-zinc-400">Ventas QR / Tarjeta</p>
              <p className="text-lg font-black text-blue-400 mt-1">Bs. {Number(resumenCierre.ventas_tarjeta).toFixed(2)}</p>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-zinc-400 text-xs font-bold uppercase tracking-widest">
          Cargando estado de caja...
        </div>
      ) : !cajaAbierta ? (
        /* CAJA CERRADA: FORMULARIO DE APERTURA */
        <div className="max-w-md mx-auto rounded-3xl bg-[#11141c] border border-white/10 p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-2xl bg-orange-500/15 text-orange-400 flex items-center justify-center text-3xl mx-auto">
              🔓
            </div>
            <h2 className="text-lg font-[950] text-white">Abrir Turno de Caja</h2>
            <p className="text-xs text-zinc-400">
              Ingresa el dinero inicial (sencillo/cambio) con el que comienzas el turno.
            </p>
          </div>

          <form onSubmit={handleAbrirCaja} className="space-y-4">
            <div>
              <label className="text-xs font-black uppercase tracking-wider text-zinc-400 block mb-1.5">
                Fondo Inicial en Efectivo (Bs.)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={montoInicial}
                onChange={(e) => setMontoInicial(e.target.value)}
                className="w-full px-4 py-3 bg-[#171b23] border border-white/10 focus:border-orange-500 rounded-2xl text-xl font-black text-amber-400 text-center outline-none"
                required
              />
            </div>
            <button
              type="submit"
              disabled={abriendo}
              style={{ backgroundColor: tema }}
              className="w-full py-3.5 rounded-2xl text-white font-black text-xs uppercase tracking-wider shadow-lg hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
            >
              {abriendo ? 'Abriendo...' : 'Abrir Caja Ahora'}
            </button>
          </form>
        </div>
      ) : (
        /* CAJA ABIERTA: KPIS + HISTORIAL DE MOVIMIENTOS */
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="rounded-3xl bg-[#11141c] border border-white/10 p-4 shadow-xl">
              <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Fondo Inicial</p>
              <p className="text-xl font-[950] text-white mt-1.5">Bs. {Number(caja.monto_inicial || 0).toFixed(2)}</p>
            </div>
            <div className="rounded-3xl bg-[#11141c] border border-white/10 p-4 shadow-xl">
              <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Ventas Efectivo</p>
              <p className="text-xl font-[950] text-emerald-400 mt-1.5">+ Bs. {Number(caja.ventas_efectivo || 0).toFixed(2)}</p>
            </div>
            <div className="rounded-3xl bg-[#11141c] border border-white/10 p-4 shadow-xl">
              <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Entradas Extra</p>
              <p className="text-xl font-[950] text-blue-400 mt-1.5">+ Bs. {Number(caja.total_ingresos || 0).toFixed(2)}</p>
            </div>
            <div className="rounded-3xl bg-[#11141c] border border-white/10 p-4 shadow-xl">
              <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Salidas / Gastos</p>
              <p className="text-xl font-[950] text-rose-400 mt-1.5">- Bs. {Number(caja.total_egresos || 0).toFixed(2)}</p>
            </div>
            <div className="col-span-2 lg:col-span-1 rounded-3xl bg-[#11141c] border border-amber-500/40 p-4 shadow-xl">
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-400">Efectivo Esperado</p>
              <p className="text-2xl font-[950] text-amber-400 mt-1.5">Bs. {Number(caja.efectivo_esperado || 0).toFixed(2)}</p>
            </div>
          </div>

          {/* LISTA DE MOVIMIENTOS DEL TURNO */}
          <div className="rounded-3xl bg-[#11141c] border border-white/10 p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-[900] text-white">Movimientos del Turno Actual</h2>
              <span className="text-xs font-bold text-zinc-400">
                {(caja.movimientos || []).length} registros
              </span>
            </div>

            {(caja.movimientos || []).length === 0 ? (
              <div className="py-12 text-center text-zinc-500 text-xs">
                No hay entradas ni salidas de dinero registradas en este turno.
              </div>
            ) : (
              <div className="space-y-2.5">
                {caja.movimientos.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#171b23] border border-white/5"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 ${
                        m.tipo === 'ingreso'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}>
                        {m.tipo === 'ingreso' ? '➕' : '➖'}
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-white">{m.motivo}</p>
                        <p className="text-[11px] text-zinc-400">
                          {m.usuario?.nombre || m.usuario?.username || 'Usuario'} • {new Date(m.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          {m.comprobante_nro ? ` • Comp: ${m.comprobante_nro}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className={`text-base font-[950] ${m.tipo === 'ingreso' ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {m.tipo === 'ingreso' ? '+' : '-'} Bs. {Number(m.monto).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* MODAL METER / SACAR DINERO */}
      {modalMov && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-[#11141c] border border-white/15 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-lg font-[950] text-white">
                {modalMov === 'ingreso' ? '➕ Meter Dinero a Caja' : '➖ Sacar Dinero de Caja'}
              </h3>
              <button onClick={() => setModalMov(null)} className="w-8 h-8 rounded-full bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleGuardarMovimiento} className="space-y-4">
              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-zinc-400 block mb-1">Monto (Bs.) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.1"
                  autoFocus
                  required
                  placeholder="0.00"
                  value={movForm.monto}
                  onChange={(e) => setMovForm(p => ({ ...p, monto: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-[#171b23] border border-white/10 focus:border-orange-500 rounded-xl text-lg font-black text-white outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-zinc-400 block mb-1">Motivo / Descripción *</label>
                <input
                  type="text"
                  required
                  placeholder={modalMov === 'ingreso' ? 'Ej: Sencillo para cambio' : 'Ej: Compra de carbón / bolsas / hielo'}
                  value={movForm.motivo}
                  onChange={(e) => setMovForm(p => ({ ...p, motivo: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-[#171b23] border border-white/10 focus:border-orange-500 rounded-xl text-sm font-bold text-white outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-zinc-400 block mb-1">Nro. Comprobante (Opcional)</label>
                <input
                  type="text"
                  placeholder="Ej: Recibo #012"
                  value={movForm.comprobante_nro}
                  onChange={(e) => setMovForm(p => ({ ...p, comprobante_nro: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-[#171b23] border border-white/10 focus:border-orange-500 rounded-xl text-sm font-bold text-white outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setModalMov(null)} className="px-4 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold cursor-pointer">
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoMov}
                  className={`px-5 py-2.5 rounded-xl text-white text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50 ${
                    modalMov === 'ingreso' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  {guardandoMov ? 'Guardando...' : 'Registrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CERRAR CAJA */}
      {modalCerrar && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-[#11141c] border border-white/15 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-lg font-[950] text-white">🔒 Arqueo y Cierre de Caja</h3>
              <button onClick={() => setModalCerrar(false)} className="w-8 h-8 rounded-full bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer">✕</button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#171b23] border border-amber-500/30 flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-300">Efectivo Esperado en Cajón:</span>
              <span className="text-lg font-[950] text-amber-400">Bs. {Number(caja?.efectivo_esperado || 0).toFixed(2)}</span>
            </div>

            <form onSubmit={handleCerrarCaja} className="space-y-4">
              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-zinc-400 block mb-1">Efectivo Real Contado (Bs.) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  autoFocus
                  required
                  placeholder="0.00"
                  value={montoReal}
                  onChange={(e) => setMontoReal(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#171b23] border border-white/10 focus:border-orange-500 rounded-xl text-lg font-black text-white outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-zinc-400 block mb-1">Observaciones (Opcional)</label>
                <textarea
                  rows="2"
                  placeholder="Notas del cierre de turno..."
                  value={notasCierre}
                  onChange={(e) => setNotasCierre(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#171b23] border border-white/10 focus:border-orange-500 rounded-xl text-sm text-white outline-none resize-none"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setModalCerrar(false)} className="px-4 py-2.5 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold cursor-pointer">
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={cerrando}
                  style={{ backgroundColor: tema }}
                  className="px-5 py-2.5 rounded-xl text-white text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {cerrando ? 'Cerrando...' : 'Confirmar Cierre'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
