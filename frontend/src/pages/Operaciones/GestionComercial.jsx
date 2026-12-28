import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  sucursalService,
  clienteService,
  proveedorService,
  compraService,
} from '../../services/operacionesService';
import api from '../../services/api';

export default function GestionComercial() {
  const [tab, setTab] = useState('clientes');
  const [loading, setLoading] = useState(false);

  // Datos
  const [clientes, setClientes] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [sucursales, setSucursales] = useState([]);
  const [compras, setCompras] = useState([]);
  const [productos, setProductos] = useState([]);

  // Formularios simples
  const [clienteForm, setClienteForm] = useState({ nombre: '', nit_ci: '', telefono: '', direccion: '' });
  const [provForm, setProvForm] = useState({ nombre: '', nit: '', contacto: '', telefono: '' });
  const [sucForm, setSucForm] = useState({ nombre: '', codigo: '', ciudad: '', direccion: '', telefono: '' });
  const [compraForm, setCompraForm] = useState({
    proveedor_id: '',
    numero_comprobante: '',
    metodo_pago: 'efectivo',
    producto_id: '',
    cantidad: 1,
    costo_unitario: 0,
  });

  const cargarTodo = async () => {
    setLoading(true);
    try {
      const [cRes, pRes, sRes, coRes, prodRes] = await Promise.allSettled([
        clienteService.getAll(),
        proveedorService.getAll(),
        sucursalService.getAll(),
        compraService.getAll(),
        api.get('/productos').then((r) => r.data),
      ]);
      if (cRes.status === 'fulfilled') setClientes(Array.isArray(cRes.value) ? cRes.value : []);
      if (pRes.status === 'fulfilled') setProveedores(Array.isArray(pRes.value) ? pRes.value : []);
      if (sRes.status === 'fulfilled') setSucursales(Array.isArray(sRes.value) ? sRes.value : []);
      if (coRes.status === 'fulfilled') setCompras(Array.isArray(coRes.value) ? coRes.value : []);
      if (prodRes.status === 'fulfilled') setProductos(Array.isArray(prodRes.value) ? prodRes.value : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarTodo();
  }, []);

  const handleCrearCliente = async (e) => {
    e.preventDefault();
    try {
      await clienteService.create(clienteForm);
      toast.success('Cliente registrado');
      setClienteForm({ nombre: '', nit_ci: '', telefono: '', direccion: '' });
      cargarTodo();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al registrar cliente');
    }
  };

  const handleEliminarCliente = async (id) => {
    try {
      await clienteService.remove(id);
      toast.success('Cliente eliminado');
      cargarTodo();
    } catch (err) {
      toast.error(err.response?.data?.message || 'No se pudo eliminar');
    }
  };

  const handleCrearProveedor = async (e) => {
    e.preventDefault();
    try {
      await proveedorService.create(provForm);
      toast.success('Proveedor registrado');
      setProvForm({ nombre: '', nit: '', contacto: '', telefono: '' });
      cargarTodo();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al registrar proveedor');
    }
  };

  const handleCrearSucursal = async (e) => {
    e.preventDefault();
    try {
      await sucursalService.create(sucForm);
      toast.success('Sucursal creada');
      setSucForm({ nombre: '', codigo: '', ciudad: '', direccion: '', telefono: '' });
      cargarTodo();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al crear sucursal');
    }
  };

  const handleRegistrarCompra = async (e) => {
    e.preventDefault();
    if (!compraForm.producto_id) {
      toast.error('Selecciona un producto');
      return;
    }
    try {
      await compraService.create({
        proveedor_id: compraForm.proveedor_id ? Number(compraForm.proveedor_id) : null,
        numero_comprobante: compraForm.numero_comprobante,
        metodo_pago: compraForm.metodo_pago,
        items: [
          {
            producto_id: Number(compraForm.producto_id),
            cantidad: Number(compraForm.cantidad),
            costo_unitario: Number(compraForm.costo_unitario),
          },
        ],
      });
      toast.success('Compra registrada y stock actualizado');
      setCompraForm({
        proveedor_id: '',
        numero_comprobante: '',
        metodo_pago: 'efectivo',
        producto_id: '',
        cantidad: 1,
        costo_unitario: 0,
      });
      cargarTodo();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al registrar compra');
    }
  };

  const tabs = [
    { id: 'clientes', label: 'Clientes', icon: '🧑' },
    { id: 'compras', label: 'Compras e Inventario', icon: '📥' },
    { id: 'proveedores', label: 'Proveedores', icon: '🚚' },
    { id: 'sucursales', label: 'Sucursales', icon: '🏢' },
  ];

  return (
    <div className="min-h-screen bg-[#0c0e12] text-white p-4 sm:p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#14171f] border border-white/10 rounded-3xl p-5">
          <div>
            <h1 className="text-xl sm:text-2xl font-[950] tracking-tight">
              Gestión Comercial y Operativa
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Administra clientes, compras con actualización de stock, proveedores y sucursales.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                  tab === t.id
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/30'
                    : 'bg-[#1b202c] text-zinc-300 hover:text-white border border-white/10'
                }`}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>
        </div>

        {loading && (
          <div className="text-center text-xs text-zinc-400 py-4">Cargando datos...</div>
        )}

        {/* TAB CLIENTES */}
        {tab === 'clientes' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleCrearCliente} className="bg-[#14171f] border border-white/10 rounded-3xl p-5 space-y-3 h-fit">
              <h2 className="text-sm font-black uppercase tracking-wider text-amber-400">Nuevo Cliente</h2>
              <input
                type="text"
                required
                placeholder="Nombre completo *"
                value={clienteForm.nombre}
                onChange={(e) => setClienteForm({ ...clienteForm, nombre: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              />
              <input
                type="text"
                placeholder="NIT / CI"
                value={clienteForm.nit_ci}
                onChange={(e) => setClienteForm({ ...clienteForm, nit_ci: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              />
              <input
                type="text"
                placeholder="Teléfono / WhatsApp"
                value={clienteForm.telefono}
                onChange={(e) => setClienteForm({ ...clienteForm, telefono: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              />
              <input
                type="text"
                placeholder="Dirección"
                value={clienteForm.direccion}
                onChange={(e) => setClienteForm({ ...clienteForm, direccion: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              />
              <button
                type="submit"
                className="w-full py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer"
              >
                Guardar Cliente
              </button>
            </form>

            <div className="lg:col-span-2 bg-[#14171f] border border-white/10 rounded-3xl p-5 overflow-x-auto">
              <h2 className="text-sm font-black uppercase tracking-wider mb-4">Cartera de Clientes ({clientes.length})</h2>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-zinc-400 border-b border-white/10">
                    <th className="py-2">Nombre</th>
                    <th className="py-2">NIT / CI</th>
                    <th className="py-2">Teléfono</th>
                    <th className="py-2 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {clientes.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 font-bold">{c.nombre}</td>
                      <td className="py-2.5 text-zinc-400">{c.nit_ci || '—'}</td>
                      <td className="py-2.5 text-zinc-400">{c.telefono || '—'}</td>
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => handleEliminarCliente(c.id)}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                  {clientes.length === 0 && (
                    <tr><td colSpan={4} className="py-6 text-center text-zinc-500">Sin clientes registrados aún</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB COMPRAS */}
        {tab === 'compras' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleRegistrarCompra} className="bg-[#14171f] border border-white/10 rounded-3xl p-5 space-y-3 h-fit">
              <h2 className="text-sm font-black uppercase tracking-wider text-amber-400">Registrar Ingreso / Compra</h2>
              <select
                value={compraForm.proveedor_id}
                onChange={(e) => setCompraForm({ ...compraForm, proveedor_id: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              >
                <option value="">Proveedor (Opcional)</option>
                {proveedores.map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre}</option>
                ))}
              </select>
              <select
                required
                value={compraForm.producto_id}
                onChange={(e) => setCompraForm({ ...compraForm, producto_id: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              >
                <option value="">Selecciona Producto *</option>
                {productos.map((prod) => (
                  <option key={prod.id} value={prod.id}>
                    {prod.nombre} (Stock: {prod.stock})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-zinc-400 uppercase font-bold">Cantidad</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={compraForm.cantidad}
                    onChange={(e) => setCompraForm({ ...compraForm, cantidad: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-zinc-400 uppercase font-bold">Costo Unit. (Bs.)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={compraForm.costo_unitario}
                    onChange={(e) => setCompraForm({ ...compraForm, costo_unitario: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
                  />
                </div>
              </div>
              <input
                type="text"
                placeholder="Nro. Comprobante / Factura"
                value={compraForm.numero_comprobante}
                onChange={(e) => setCompraForm({ ...compraForm, numero_comprobante: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              />
              <button
                type="submit"
                className="w-full py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer"
              >
                Registrar Compra y Sumar Stock
              </button>
            </form>

            <div className="lg:col-span-2 bg-[#14171f] border border-white/10 rounded-3xl p-5 overflow-x-auto">
              <h2 className="text-sm font-black uppercase tracking-wider mb-4">Historial de Compras ({compras.length})</h2>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-zinc-400 border-b border-white/10">
                    <th className="py-2">#</th>
                    <th className="py-2">Proveedor</th>
                    <th className="py-2">Comprobante</th>
                    <th className="py-2">Items</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {compras.map((co) => (
                    <tr key={co.id}>
                      <td className="py-2.5 font-mono">#{co.id}</td>
                      <td className="py-2.5 font-bold">{co.proveedor?.nombre || 'Compra directa'}</td>
                      <td className="py-2.5 text-zinc-400">{co.numero_comprobante || '—'}</td>
                      <td className="py-2.5 text-zinc-300">
                        {(co.detalles || []).map((d) => `${d.cantidad}x ${d.producto?.nombre || 'Prod'}`).join(', ')}
                      </td>
                      <td className="py-2.5 text-right font-black text-emerald-400">Bs. {Number(co.total).toFixed(2)}</td>
                    </tr>
                  ))}
                  {compras.length === 0 && (
                    <tr><td colSpan={5} className="py-6 text-center text-zinc-500">Sin compras registradas</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB PROVEEDORES */}
        {tab === 'proveedores' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleCrearProveedor} className="bg-[#14171f] border border-white/10 rounded-3xl p-5 space-y-3 h-fit">
              <h2 className="text-sm font-black uppercase tracking-wider text-amber-400">Nuevo Proveedor</h2>
              <input
                type="text"
                required
                placeholder="Razón Social / Nombre *"
                value={provForm.nombre}
                onChange={(e) => setProvForm({ ...provForm, nombre: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              />
              <input
                type="text"
                placeholder="NIT"
                value={provForm.nit}
                onChange={(e) => setProvForm({ ...provForm, nit: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              />
              <input
                type="text"
                placeholder="Persona de contacto"
                value={provForm.contacto}
                onChange={(e) => setProvForm({ ...provForm, contacto: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              />
              <input
                type="text"
                placeholder="Teléfono"
                value={provForm.telefono}
                onChange={(e) => setProvForm({ ...provForm, telefono: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              />
              <button
                type="submit"
                className="w-full py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer"
              >
                Guardar Proveedor
              </button>
            </form>

            <div className="lg:col-span-2 bg-[#14171f] border border-white/10 rounded-3xl p-5 overflow-x-auto">
              <h2 className="text-sm font-black uppercase tracking-wider mb-4">Directorio de Proveedores ({proveedores.length})</h2>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-zinc-400 border-b border-white/10">
                    <th className="py-2">Nombre</th>
                    <th className="py-2">NIT</th>
                    <th className="py-2">Contacto</th>
                    <th className="py-2">Teléfono</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {proveedores.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 font-bold">{p.nombre}</td>
                      <td className="py-2.5 text-zinc-400">{p.nit || '—'}</td>
                      <td className="py-2.5 text-zinc-400">{p.contacto || '—'}</td>
                      <td className="py-2.5 text-zinc-400">{p.telefono || '—'}</td>
                    </tr>
                  ))}
                  {proveedores.length === 0 && (
                    <tr><td colSpan={4} className="py-6 text-center text-zinc-500">Sin proveedores registrados</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB SUCURSALES */}
        {tab === 'sucursales' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleCrearSucursal} className="bg-[#14171f] border border-white/10 rounded-3xl p-5 space-y-3 h-fit">
              <h2 className="text-sm font-black uppercase tracking-wider text-amber-400">Nueva Sucursal</h2>
              <input
                type="text"
                required
                placeholder="Nombre de Sucursal *"
                value={sucForm.nombre}
                onChange={(e) => setSucForm({ ...sucForm, nombre: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              />
              <input
                type="text"
                placeholder="Código (Ej: SUC-02)"
                value={sucForm.codigo}
                onChange={(e) => setSucForm({ ...sucForm, codigo: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              />
              <input
                type="text"
                placeholder="Ciudad"
                value={sucForm.ciudad}
                onChange={(e) => setSucForm({ ...sucForm, ciudad: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              />
              <input
                type="text"
                placeholder="Dirección"
                value={sucForm.direccion}
                onChange={(e) => setSucForm({ ...sucForm, direccion: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              />
              <input
                type="text"
                placeholder="Teléfono"
                value={sucForm.telefono}
                onChange={(e) => setSucForm({ ...sucForm, telefono: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0f131c] border border-white/10 rounded-xl text-sm text-white"
              />
              <button
                type="submit"
                className="w-full py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer"
              >
                Registrar Sucursal
              </button>
            </form>

            <div className="lg:col-span-2 bg-[#14171f] border border-white/10 rounded-3xl p-5 overflow-x-auto">
              <h2 className="text-sm font-black uppercase tracking-wider mb-4">Sucursales Registradas ({sucursales.length})</h2>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-zinc-400 border-b border-white/10">
                    <th className="py-2">Nombre</th>
                    <th className="py-2">Código</th>
                    <th className="py-2">Ciudad</th>
                    <th className="py-2">Dirección</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {sucursales.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 font-bold">{s.nombre}</td>
                      <td className="py-2.5 text-zinc-400 font-mono">{s.codigo || '—'}</td>
                      <td className="py-2.5 text-zinc-400">{s.ciudad || '—'}</td>
                      <td className="py-2.5 text-zinc-400">{s.direccion || '—'}</td>
                    </tr>
                  ))}
                  {sucursales.length === 0 && (
                    <tr><td colSpan={4} className="py-6 text-center text-zinc-500">Sin sucursales adicionales registradas</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
