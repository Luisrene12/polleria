import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { getDashboardData } from '../../services/reporteService';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-hot-toast';
import {
  AreaChart, Area, PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
  XAxis, YAxis, CartesianGrid
} from 'recharts';

export default function Dashboard() {
  const { user, tienePermiso } = useAuth();
  const tema = user?.negocio?.color_tema || '#f97316';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [stats, setStats] = useState({
    hoy: 0,
    totalEfectivo: 0,
    totalQR: 0,
    totalIngresosCaja: 0,
    totalEgresosCaja: 0,
    efectivoNetoCaja: 0,
    movimientosCaja: [],
    ventasTotales: 0,
    ticketPromedio: 0,
    tendencia: [],
    metodosDetalle: [],
    topProductos: [],
    topCajeros: [],
    historial: []
  });

  const fetchStats = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const data = await getDashboardData();
      if (data) {
        const ef = Number(data.totalEfectivo) || 0;
        const ing = Number(data.totalIngresosCaja) || 0;
        const egr = Number(data.totalEgresosCaja) || 0;
        setStats({
          hoy: Number(data.hoy) || 0,
          totalEfectivo: ef,
          totalQR: Number(data.totalQR) || 0,
          totalIngresosCaja: ing,
          totalEgresosCaja: egr,
          efectivoNetoCaja: data.efectivoNetoCaja !== undefined ? Number(data.efectivoNetoCaja) : (ef + ing - egr),
          movimientosCaja: Array.isArray(data.movimientosCaja) ? data.movimientosCaja : [],
          ventasTotales: Number(data.ventasTotales) || 0,
          ticketPromedio: Number(data.ticketPromedio) || (data.ventasTotales > 0 ? Number(data.hoy) / Number(data.ventasTotales) : 0),
          tendencia: Array.isArray(data.tendencia) ? data.tendencia : [],
          metodosDetalle: Array.isArray(data.metodosDetalle) ? data.metodosDetalle : [],
          topProductos: Array.isArray(data.topProductos) ? data.topProductos : [],
          topCajeros: Array.isArray(data.topCajeros) ? data.topCajeros : [],
          historial: Array.isArray(data.historial) ? data.historial : []
        });
      }
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      toast.error('Error al cargar datos estadísticos');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [user?.id]);

  const dataMetodos = useMemo(() => {
    const efectivo = Number(stats.totalEfectivo) || 0;
    const qr = Number(stats.totalQR) || 0;
    const data = [];
    if (efectivo > 0) data.push({ name: 'Efectivo', value: efectivo, color: '#10b981' });
    if (qr > 0) data.push({ name: 'QR / Tarjeta', value: qr, color: '#3b82f6' });
    return data;
  }, [stats.totalEfectivo, stats.totalQR]);

  const dataTendencia = useMemo(() => {
    if (!stats.tendencia || stats.tendencia.length === 0) return [];
    return stats.tendencia.map(item => ({
      hora: item.etiqueta || '',
      ventas: Number(item.total_monto) || 0,
      pedidos: Number(item.ventas_count) || 0
    }));
  }, [stats.tendencia]);

  const porcentajeEfectivo = stats.hoy > 0 ? Math.round((stats.totalEfectivo / stats.hoy) * 100) : 0;
  const porcentajeQR = stats.hoy > 0 ? Math.round((stats.totalQR / stats.hoy) * 100) : 0;
  const maxProductoCantidad = useMemo(() => {
    if (!stats.topProductos.length) return 1;
    return Math.max(...stats.topProductos.map(p => Number(p.cantidad) || 0), 1);
  }, [stats.topProductos]);

  const fechaHoy = new Date().toLocaleDateString('es-BO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#090b10] p-4 sm:p-6 lg:p-8 max-w-[1680px] mx-auto space-y-6 select-none">

      {/* 1. HERO HEADER EJECUTIVO CON RESPLANDOR DINÁMICO */}
      <div className="relative overflow-hidden rounded-3xl bg-[#11141c] border border-white/10 p-5 sm:p-6 shadow-2xl">
        <div
          className="absolute -top-24 -right-24 w-72 h-72 rounded-full blur-3xl opacity-20 pointer-events-none"
          style={{ backgroundColor: tema }}
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl shadow-xl shrink-0 border border-white/15"
              style={{ backgroundColor: `${tema}25`, color: tema }}
            >
              📊
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-[950] text-white tracking-tight">
                  Dashboard Ejecutivo
                </h1>
                <span className="bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  En Vivo
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-medium capitalize mt-1">
                {user?.negocio?.nombre_comercial || user?.negocio?.nombre || 'Pollería POS'} • {fechaHoy}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {tienePermiso('ventas.view') && (
              <Link
                to="/ventas/nueva"
                style={{ backgroundColor: tema }}
                className="px-4 py-2.5 rounded-xl text-white font-black text-xs uppercase tracking-wider shadow-lg hover:brightness-110 transition-all flex items-center gap-2 active:scale-95"
              >
                <span>🛒</span>
                <span>Nueva Venta</span>
              </Link>
            )}
            <Link
              to="/reportes/ventas"
              className="px-4 py-2.5 rounded-xl bg-[#181c26] hover:bg-[#202634] border border-white/10 text-zinc-200 font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2"
            >
              <span>📑</span>
              <span>Reportes</span>
            </Link>
            <button
              onClick={() => fetchStats(true)}
              disabled={refreshing || loading}
              className="px-4 py-2.5 rounded-xl bg-[#181c26] hover:bg-[#202634] border border-white/10 text-zinc-300 hover:text-white font-bold text-xs flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 active:scale-95"
            >
              <span className={refreshing ? 'animate-spin' : ''}>↻</span>
              <span>Actualizar</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. KPI CARDS (4 TARJETAS PREMIUM) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Total Ingresos */}
        <div className="relative overflow-hidden rounded-3xl bg-[#11141c] border border-white/10 p-5 shadow-xl group hover:border-white/20 transition-all">
          <div className="absolute top-0 left-0 right-0 h-1" style={{ backgroundColor: tema }} />
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-widest text-zinc-400">Ingresos de Hoy</p>
              <p className="text-2xl sm:text-3xl font-[950] text-white mt-2 tracking-tight">
                Bs. {stats.hoy.toFixed(2)}
              </p>
            </div>
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0"
              style={{ backgroundColor: `${tema}20`, color: tema }}
            >
              💰
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-xs text-zinc-400">
            <span>Total recaudado en turno</span>
            <span className="font-bold text-emerald-400">100%</span>
          </div>
        </div>

        {/* KPI 2: Efectivo */}
        <div className="relative overflow-hidden rounded-3xl bg-[#11141c] border border-white/10 p-5 shadow-xl group hover:border-emerald-500/30 transition-all">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-500" />
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-widest text-zinc-400">Efectivo en Caja</p>
              <p className="text-2xl sm:text-3xl font-[950] text-emerald-400 mt-2 tracking-tight">
                Bs. {stats.totalEfectivo.toFixed(2)}
              </p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center text-xl shrink-0">
              💵
            </div>
          </div>
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-[11px] text-zinc-400 font-semibold">
              <span>Participación</span>
              <span className="text-emerald-400 font-black">{porcentajeEfectivo}%</span>
            </div>
            <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${porcentajeEfectivo}%` }} />
            </div>
          </div>
        </div>

        {/* KPI 3: QR / Tarjeta */}
        <div className="relative overflow-hidden rounded-3xl bg-[#11141c] border border-white/10 p-5 shadow-xl group hover:border-blue-500/30 transition-all">
          <div className="absolute top-0 left-0 right-0 h-1 bg-blue-500" />
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-widest text-zinc-400">QR & Digital</p>
              <p className="text-2xl sm:text-3xl font-[950] text-blue-400 mt-2 tracking-tight">
                Bs. {stats.totalQR.toFixed(2)}
              </p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-blue-500/15 text-blue-400 flex items-center justify-center text-xl shrink-0">
              📱
            </div>
          </div>
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-[11px] text-zinc-400 font-semibold">
              <span>Participación</span>
              <span className="text-blue-400 font-black">{porcentajeQR}%</span>
            </div>
            <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 rounded-full transition-all duration-500" style={{ width: `${porcentajeQR}%` }} />
            </div>
          </div>
        </div>

        {/* KPI 4: Tickets & Promedio */}
        <div className="relative overflow-hidden rounded-3xl bg-[#11141c] border border-white/10 p-5 shadow-xl group hover:border-purple-500/30 transition-all">
          <div className="absolute top-0 left-0 right-0 h-1 bg-purple-500" />
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-widest text-zinc-400">Pedidos / Tickets</p>
              <p className="text-2xl sm:text-3xl font-[950] text-white mt-2 tracking-tight">
                {stats.ventasTotales}
              </p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-purple-500/15 text-purple-400 flex items-center justify-center text-xl shrink-0">
              🧾
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between text-xs text-zinc-400">
            <span>Ticket promedio</span>
            <span className="font-black text-purple-300">Bs. {stats.ticketPromedio.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* 3. GRÁFICOS PRINCIPALES (8 + 4 COLUMNAS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Tendencia por Hora */}
        <div className="lg:col-span-8 rounded-3xl bg-[#11141c] border border-white/10 p-5 sm:p-6 shadow-xl flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-[900] text-white">Tendencia de Ventas por Hora</h2>
              <p className="text-xs text-zinc-400">Comportamiento de ingresos durante la jornada</p>
            </div>
            <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-white/5 text-zinc-300 border border-white/10">
              Hoy
            </span>
          </div>

          <div className="h-[280px] w-full">
            {dataTendencia.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dataTendencia} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorVentasDash" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={tema} stopOpacity={0.45} />
                      <stop offset="95%" stopColor={tema} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2533" vertical={false} />
                  <XAxis dataKey="hora" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `Bs.${v}`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#171b24',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '14px',
                      color: '#fff',
                      fontSize: '12px'
                    }}
                    formatter={(value) => [`Bs. ${Number(value).toFixed(2)}`, 'Ventas']}
                  />
                  <Area
                    type="monotone"
                    dataKey="ventas"
                    stroke={tema}
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorVentasDash)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-zinc-500 text-xs">
                <span className="text-3xl mb-2">📈</span>
                <span>Aún no hay ventas registradas hoy para graficar</span>
              </div>
            )}
          </div>
        </div>

        {/* Distribución Métodos de Pago */}
        <div className="lg:col-span-4 rounded-3xl bg-[#11141c] border border-white/10 p-5 sm:p-6 shadow-xl flex flex-col justify-between">
          <div>
            <h2 className="text-base font-[900] text-white">Métodos de Pago</h2>
            <p className="text-xs text-zinc-400">Distribución de ingresos</p>
          </div>

          <div className="h-[210px] w-full relative flex items-center justify-center my-2">
            {dataMetodos.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={dataMetodos}
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={82}
                    paddingAngle={4}
                    dataKey="value"
                    stroke="none"
                  >
                    {dataMetodos.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#171b24',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: '12px',
                      color: '#fff',
                      fontSize: '12px'
                    }}
                    formatter={(value) => [`Bs. ${Number(value).toFixed(2)}`, 'Monto']}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center text-zinc-500 text-xs">
                <span className="text-3xl block mb-1">💳</span>
                Sin movimientos hoy
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#171b23] border border-white/5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold text-zinc-300">Efectivo</span>
              </div>
              <span className="text-xs font-black text-white">Bs. {stats.totalEfectivo.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#171b23] border border-white/5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                <span className="text-xs font-bold text-zinc-300">QR / Tarjeta</span>
              </div>
              <span className="text-xs font-black text-white">Bs. {stats.totalQR.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. RANKINGS Y ÚLTIMAS VENTAS (4 + 4 + 4 COLUMNAS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Top Productos */}
        <div className="lg:col-span-4 rounded-3xl bg-[#11141c] border border-white/10 p-5 shadow-xl">
          <h3 className="text-sm font-[900] text-white uppercase tracking-wider mb-4 flex items-center gap-2">
            <span>🍗</span> Top Productos Hoy
          </h3>
          <div className="space-y-3">
            {stats.topProductos.slice(0, 5).map((prod, idx) => {
              const pct = Math.round(((Number(prod.cantidad) || 0) / maxProductoCantidad) * 100);
              const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-zinc-200 truncate pr-2">
                      <span className="mr-1.5">{medal}</span>
                      {prod.nombre}
                    </span>
                    <span className="font-black text-amber-400 shrink-0">{prod.cantidad} uds</span>
                  </div>
                  <div className="h-1.5 w-full bg-zinc-800/80 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: tema }}
                    />
                  </div>
                </div>
              );
            })}
            {stats.topProductos.length === 0 && (
              <p className="text-xs text-zinc-500 text-center py-6">Sin productos vendidos hoy</p>
            )}
          </div>
        </div>

        {/* Top Cajeros */}
        <div className="lg:col-span-4 rounded-3xl bg-[#11141c] border border-white/10 p-5 shadow-xl">
          <h3 className="text-sm font-[900] text-white uppercase tracking-wider mb-4 flex items-center gap-2">
            <span>👥</span> Rendimiento por Cajero
          </h3>
          <div className="space-y-2.5">
            {stats.topCajeros.slice(0, 5).map((c, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 rounded-2xl bg-[#171b23] border border-white/5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs text-white shrink-0"
                    style={{ backgroundColor: `${tema}30`, color: tema }}
                  >
                    {(c.nombre || 'C').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white truncate">{c.nombre}</p>
                    <p className="text-[10px] text-zinc-400">{c.num_ventas} tickets emitidos</p>
                  </div>
                </div>
                <span className="text-xs font-black text-emerald-400 shrink-0">
                  Bs. {Number(c.total_ventas || 0).toFixed(2)}
                </span>
              </div>
            ))}
            {stats.topCajeros.length === 0 && (
              <p className="text-xs text-zinc-500 text-center py-6">Sin actividad de cajeros hoy</p>
            )}
          </div>
        </div>

        {/* Últimas Ventas */}
        <div className="lg:col-span-4 rounded-3xl bg-[#11141c] border border-white/10 p-5 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-[900] text-white uppercase tracking-wider flex items-center gap-2">
              <span>⚡</span> Últimos Tickets
            </h3>
            <Link to="/reportes/ventas" className="text-[11px] font-bold text-zinc-400 hover:text-white">
              Ver todos →
            </Link>
          </div>
          <div className="space-y-2">
            {stats.historial.slice(0, 5).map((h, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-2.5 rounded-xl bg-[#171b23] border border-white/5 text-xs"
              >
                <div className="min-w-0 pr-2">
                  <p className="font-bold text-white truncate">
                    #{h.numero_ticket || h.nota} • {h.cliente || 'Cliente Mostrador'}
                  </p>
                  <p className="text-[10px] text-zinc-400 truncate">
                    {h.vendedor || 'Cajero'} • {h.metodo_pago}
                  </p>
                </div>
                <span className="font-black text-amber-400 shrink-0">
                  Bs. {Number(h.total || 0).toFixed(2)}
                </span>
              </div>
            ))}
            {stats.historial.length === 0 && (
              <p className="text-xs text-zinc-500 text-center py-6">Sin tickets emitidos hoy</p>
            )}
          </div>
        </div>
      </div>

      {/* 5. RESUMEN DE MOVIMIENTOS DE CAJA (INGRESOS Y RETIROS) */}
      <div className="rounded-3xl bg-[#11141c] border border-white/10 p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-[900] text-white uppercase tracking-wider flex items-center gap-2">
              <span>💵</span> Movimientos de Caja Hoy (Ingresos / Retiros)
            </h3>
            <p className="text-xs text-zinc-400">Separados de las ventas para que el efectivo cuadre exacto</p>
          </div>
          <Link to="/caja" className="text-xs font-bold text-orange-400 hover:text-orange-300">
            Ir a Caja →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-[#171b23] border border-emerald-500/20 flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-300">➕ Ingresos Extra</span>
            <span className="text-base font-[950] text-emerald-400">+ Bs. {stats.totalIngresosCaja.toFixed(2)}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#171b23] border border-rose-500/20 flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-300">➖ Retiros / Gastos</span>
            <span className="text-base font-[950] text-rose-400">- Bs. {stats.totalEgresosCaja.toFixed(2)}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#171b23] border border-amber-500/30 flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-300">💰 Efectivo Neto</span>
            <span className="text-base font-[950] text-amber-400">Bs. {stats.efectivoNetoCaja.toFixed(2)}</span>
          </div>
        </div>

        {stats.movimientosCaja.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
            {stats.movimientosCaja.slice(0, 6).map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between p-3 rounded-2xl bg-[#171b23] border border-white/5 text-xs"
              >
                <div className="min-w-0 pr-2">
                  <p className="font-bold text-white truncate">
                    {m.tipo === 'ingreso' ? '➕' : '➖'} {m.motivo}
                  </p>
                  <p className="text-[10px] text-zinc-400">
                    {m.usuario || 'Usuario'} • {m.fecha ? new Date(m.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </p>
                </div>
                <span className={`font-black shrink-0 ${m.tipo === 'ingreso' ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {m.tipo === 'ingreso' ? '+' : '-'} Bs. {Number(m.monto || 0).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}
