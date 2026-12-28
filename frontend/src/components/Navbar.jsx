import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState, useEffect } from 'react';
import { sendLogoutNotification } from '../services/whatsappService';

export default function Navbar() {
  const { user, logout, tienePermiso } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [userDropdown, setUserDropdown] = useState(false);
  const [currentTime, setCurrentTime] = useState({
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    date: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, ' - ')
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setCurrentTime({
        time: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        date: d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, ' - ')
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = () => {
    if (user) sendLogoutNotification(user);
    logout();
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;

  const hasModulo = (moduloCode) => {
    if (!user) return false;
    if (user.rol === 'super_admin') return true;
    const modulos = user.negocio?.modulos;
    if (!modulos) return true;
    return modulos.includes(moduloCode);
  };

  return (
    <nav className="bg-[#101318]/95 backdrop-blur-xl border-b border-[#212631] sticky top-0 z-[100] shadow-2xl relative">
      
      {/* Decoración curva naranja detrás del logo en la esquina superior izquierda */}
      <div className="absolute top-0 left-0 w-80 h-full pointer-events-none -z-0 overflow-hidden">
        <svg viewBox="0 0 320 80" preserveAspectRatio="none" className="w-full h-full opacity-95">
          <path d="M0 0 L170 0 C 220 15, 190 65, 110 75 C 50 82, 0 80, 0 80 Z" fill="url(#navOrangeBlob)" />
          <defs>
            <linearGradient id="navOrangeBlob" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f97316" />
              <stop offset="65%" stopColor="#ea580c" />
              <stop offset="100%" stopColor="#c2410c" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      <div className="max-w-[1920px] mx-auto px-3 sm:px-4 lg:px-5 relative z-10">
        <div className="flex items-center justify-between gap-2 h-16 lg:h-[72px]">
          
          {/* LEFT: Logo del Restaurante */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center space-x-2.5 cursor-pointer select-none group" onClick={() => navigate('/')}>
               {/* Emblema circular del pollito */}
               <div className="w-10 h-10 xl:w-11 xl:h-11 rounded-full bg-gradient-to-tr from-orange-500 via-amber-500 to-yellow-400 p-[2px] shadow-lg shadow-orange-500/30 group-hover:scale-105 transition-transform duration-300 shrink-0">
                  <div className="w-full h-full rounded-full bg-[#14171d] flex items-center justify-center text-xl xl:text-2xl">
                     🐔
                  </div>
               </div>
               
               <div className="flex flex-col">
                  <h1 className="text-sm xl:text-base font-[900] tracking-tight text-white leading-none truncate max-w-[125px] sm:max-w-[160px] 2xl:max-w-[220px]">
                    {user?.negocio?.nombre || user?.negocio?.nombre_comercial || 'El Pollón'}
                  </h1>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-[9px] text-white font-black tracking-widest uppercase">POS</span>
                    <span className="text-[9px] text-orange-500 font-black">•</span>
                    <span className="text-[9px] text-orange-400 font-black tracking-widest uppercase">MANAGEMENT</span>
                  </div>
               </div>
            </div>
          </div>

          {/* CENTER: Desktop Menu Items compactos sin scrollbar ni solapamiento */}
          <div className="hidden lg:flex flex-1 min-w-0 items-center justify-center gap-0.5 xl:gap-1 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden px-1">
            
            {/* VENTAS */}
            {tienePermiso('ventas.view') && (
              <Link 
                to="/ventas/nueva" 
                className={`px-2.5 xl:px-3 py-1.5 rounded-full flex items-center gap-1 font-black text-[10.5px] xl:text-[11px] uppercase tracking-wide whitespace-nowrap transition-all duration-200 shrink-0 ${
                  isActive('/ventas/nueva') 
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/40 hover:brightness-110' 
                    : 'text-zinc-300 hover:text-white hover:bg-[#1a1f29] rounded-xl'
                }`}
              >
                <span className="text-sm leading-none">🛒</span>
                <span>VENTAS</span>
              </Link>
            )}

            {/* CAJA */}
            {tienePermiso('caja.view') && (
              <Link 
                to="/caja" 
                className={`px-2 xl:px-2.5 py-1.5 rounded-xl flex items-center gap-1 font-extrabold text-[10.5px] xl:text-[11px] uppercase tracking-wide whitespace-nowrap transition-all duration-200 shrink-0 ${
                  isActive('/caja') 
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/30 rounded-full' 
                    : 'text-zinc-300 hover:text-white hover:bg-[#1a1f29]'
                }`}
              >
                <span className="text-sm leading-none">💵</span>
                <span>CAJA</span>
              </Link>
            )}
            
            {user && (
              <>
                {/* DASHBOARD */}
                {tienePermiso('reportes.view') && (
                  <Link 
                    to="/reportes/dashboard" 
                    className={`px-2 xl:px-2.5 py-1.5 rounded-xl flex items-center gap-1 font-extrabold text-[10.5px] xl:text-[11px] uppercase tracking-wide whitespace-nowrap transition-all duration-200 shrink-0 ${
                      isActive('/reportes/dashboard') 
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/30 rounded-full' 
                        : 'text-zinc-300 hover:text-white hover:bg-[#1a1f29]'
                    }`}
                  >
                    <span className="text-sm leading-none">🏠</span>
                    <span>DASHBOARD</span>
                  </Link>
                )}

                {/* REPORTES */}
                {tienePermiso('reportes.view') && (
                  <Link 
                    to="/reportes/ventas" 
                    className={`px-2 xl:px-2.5 py-1.5 rounded-xl flex items-center gap-1 font-extrabold text-[10.5px] xl:text-[11px] uppercase tracking-wide whitespace-nowrap transition-all duration-200 shrink-0 ${
                      isActive('/reportes/ventas') 
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/30 rounded-full' 
                        : 'text-zinc-300 hover:text-white hover:bg-[#1a1f29]'
                    }`}
                  >
                    <span className="text-sm leading-none">📊</span>
                    <span>REPORTES</span>
                  </Link>
                )}

                {/* CATEGORÍAS */}
                {tienePermiso('categorias.view') && (
                  <Link 
                    to="/categorias" 
                    className={`px-2 xl:px-2.5 py-1.5 rounded-xl flex items-center gap-1 font-extrabold text-[10.5px] xl:text-[11px] uppercase tracking-wide whitespace-nowrap transition-all duration-200 shrink-0 ${
                      isActive('/categorias') 
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/30 rounded-full' 
                        : 'text-zinc-300 hover:text-white hover:bg-[#1a1f29]'
                    }`}
                  >
                    <span className="grid grid-cols-2 gap-0.5 w-3 h-3 shrink-0">
                      <span className="bg-amber-400 rounded-[1px] w-1 h-1"></span>
                      <span className="bg-amber-400 rounded-[1px] w-1 h-1"></span>
                      <span className="bg-amber-400 rounded-[1px] w-1 h-1"></span>
                      <span className="bg-amber-400 rounded-[1px] w-1 h-1"></span>
                    </span>
                    <span>CATEGORÍAS</span>
                  </Link>
                )}

                {/* PRODUCTOS */}
                {tienePermiso('productos.view') && (
                  <Link 
                    to="/productos" 
                    className={`px-2 xl:px-2.5 py-1.5 rounded-xl flex items-center gap-1 font-extrabold text-[10.5px] xl:text-[11px] uppercase tracking-wide whitespace-nowrap transition-all duration-200 shrink-0 ${
                      isActive('/productos') 
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/30 rounded-full' 
                        : 'text-zinc-300 hover:text-white hover:bg-[#1a1f29]'
                    }`}
                  >
                    <span className="text-sm leading-none text-amber-400">📦</span>
                    <span>PRODUCTOS</span>
                  </Link>
                )}

                {/* GESTIÓN COMERCIAL (Clientes, Compras, Proveedores, Sucursales) */}
                {(tienePermiso('productos.view') || tienePermiso('ventas.view')) && (
                  <Link 
                    to="/gestion" 
                    className={`px-2 xl:px-2.5 py-1.5 rounded-xl flex items-center gap-1 font-extrabold text-[10.5px] xl:text-[11px] uppercase tracking-wide whitespace-nowrap transition-all duration-200 shrink-0 ${
                      isActive('/gestion') 
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/30 rounded-full' 
                        : 'text-zinc-300 hover:text-white hover:bg-[#1a1f29]'
                    }`}
                  >
                    <span className="text-sm leading-none">🏢</span>
                    <span>GESTIÓN</span>
                  </Link>
                )}

                {/* WHATSAPP */}
                {tienePermiso('whatsapp.view') && (user?.rol === 'admin' || user?.rol === 'super_admin' || hasModulo('whatsapp_bot')) && (
                  <Link 
                    to="/whatsapp" 
                    className={`px-2 xl:px-2.5 py-1.5 rounded-xl flex items-center gap-1 font-extrabold text-[10.5px] xl:text-[11px] uppercase tracking-wide whitespace-nowrap transition-all duration-200 shrink-0 ${
                      isActive('/whatsapp') 
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/30 rounded-full' 
                        : 'text-zinc-300 hover:text-white hover:bg-[#1a1f29]'
                    }`}
                  >
                    <span className="text-sm leading-none text-emerald-400">💬</span>
                    <span>WHATSAPP</span>
                  </Link>
                )}

              </>
            )}

            {/* USUARIOS */}
            {tienePermiso('usuarios.view') && hasModulo('usuarios_roles') && (
              <Link 
                to="/usuarios" 
                className={`px-2 xl:px-2.5 py-1.5 rounded-xl flex items-center gap-1 font-extrabold text-[10.5px] xl:text-[11px] uppercase tracking-wide whitespace-nowrap transition-all duration-200 shrink-0 ${
                  isActive('/usuarios') 
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/30 rounded-full' 
                    : 'text-zinc-300 hover:text-white hover:bg-[#1a1f29]'
                }`}
              >
                <span className="text-sm leading-none">👥</span>
                <span>USUARIOS</span>
              </Link>
            )}

            {/* CONFIGURACIÓN DEL RESTAURANTE */}
            {tienePermiso('ajustes.view') && (
              <Link 
                to="/configuracion" 
                className={`px-2 xl:px-2.5 py-1.5 rounded-xl flex items-center gap-1 font-extrabold text-[10.5px] xl:text-[11px] uppercase tracking-wide whitespace-nowrap transition-all duration-200 shrink-0 ${
                  isActive('/configuracion') 
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/30 rounded-full' 
                    : 'text-zinc-300 hover:text-white hover:bg-[#1a1f29]'
                }`}
              >
                <span className="text-sm leading-none">⚙️</span>
                <span>AJUSTES</span>
              </Link>
            )}
          </div>

          {/* RIGHT: Clock & User Dropdown & Logout */}
          <div className="flex items-center gap-1.5 xl:gap-2 shrink-0">
             
             {/* Box de Hora y Fecha digital (solo visible cuando hay espacio suficiente) */}
             <div className="hidden min-[1440px]:flex flex-col items-center justify-center bg-[#171b23] border border-[#272d3b] rounded-xl px-2.5 py-1 shadow-inner whitespace-nowrap shrink-0">
               <span className="text-[11px] font-mono font-black text-white tracking-wider leading-tight">
                 {currentTime.time}
               </span>
               <span className="text-[9px] font-mono text-zinc-400 font-bold leading-tight mt-0.5">
                 {currentTime.date}
               </span>
             </div>

             {/* Pill de Usuario con Avatar Dorado y Dropdown */}
             <div className="relative shrink-0">
               <button
                 onClick={() => setUserDropdown(!userDropdown)}
                 className="flex items-center gap-1.5 bg-[#171b23] hover:bg-[#202530] border border-[#272d3b] rounded-full px-2.5 py-1.5 text-[11px] font-bold text-white transition-all shadow-md cursor-pointer whitespace-nowrap"
               >
                 <span className="text-amber-400 text-xs">👤</span>
                 <span className="font-extrabold max-w-[85px] xl:max-w-[110px] truncate">{user?.nombre || user?.username || 'Administrador'}</span>
                 <span className="text-zinc-400 text-[9px]">▼</span>
               </button>

               {/* Dropdown Menu */}
               {userDropdown && (
                 <div className="absolute right-0 mt-2 w-48 bg-[#171b23] border border-[#272d3b] rounded-2xl shadow-2xl py-2 z-[120] animate-in fade-in duration-200">
                   <div className="px-4 py-2 border-b border-zinc-800">
                     <p className="text-[10px] text-orange-400 font-black uppercase tracking-widest">{user?.rol || 'Personal'}</p>
                     <p className="text-xs font-bold text-white truncate">{user?.nombre || user?.username}</p>
                   </div>
                   <button
                     onClick={() => { setUserDropdown(false); handleLogout(); }}
                     className="w-full px-4 py-2.5 text-left text-xs font-bold text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 flex items-center gap-2 transition-colors cursor-pointer"
                   >
                     <span>🚪</span>
                     <span>Cerrar Sesión</span>
                   </button>
                 </div>
               )}
             </div>

             {/* Botón Soporte Técnico (color azul/índigo, sin tapar botones) */}
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open-soporte-modal'))}
              className="hidden sm:flex items-center gap-1 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 border border-indigo-400/40 rounded-full px-3 py-1.5 text-[11px] font-black text-white transition-all shadow-lg shadow-indigo-500/30 cursor-pointer active:scale-95 shrink-0 whitespace-nowrap"
              title="Soporte Técnico"
            >
              <span className="text-xs leading-none">🎧</span>
              <span className="uppercase tracking-wider text-[10px] font-black">Soporte</span>
            </button>

            {/* Botón Cerrar Sesión Directo */}
             <button
               onClick={handleLogout}
               className="flex items-center gap-1 bg-gradient-to-r from-red-600/20 to-rose-600/10 hover:from-red-600 hover:to-rose-600 border border-red-500/30 hover:border-red-500 rounded-full px-3 py-1.5 text-[11px] font-black text-rose-300 hover:text-white transition-all shadow-md cursor-pointer active:scale-95 group shrink-0 whitespace-nowrap"
               title="Cerrar Sesión"
             >
               <span className="text-xs group-hover:scale-110 transition-transform">🚪</span>
               <span className="uppercase tracking-wider text-[10px] font-black">Cerrar</span>
             </button>

             {/* Mobile Menu Button */}
             <button 
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="lg:hidden p-2 rounded-xl bg-[#171b23] border border-[#272d3b] text-white transition-all active:scale-95 shrink-0"
             >
                {isMenuOpen ? (
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
                ) : (
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 6h16M4 12h16m-7 6h7" /></svg>
                )}
             </button>
          </div>
        </div>
      </div>

      {/* MOBILE MENU DROPDOWN */}
      {isMenuOpen && (
        <div className="lg:hidden bg-[#101318] border-t border-[#212631] animate-in slide-in-from-top duration-300">
           <div className="px-4 py-5 space-y-2.5">
              {tienePermiso('ventas.view') && (
                <Link onClick={() => setIsMenuOpen(false)} to="/ventas/nueva" className={`flex items-center space-x-3 p-3.5 rounded-2xl font-black text-xs uppercase tracking-wider ${isActive('/ventas/nueva') ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white' : 'text-zinc-300 hover:bg-[#1a1f29]'}`}>
                   <span>🛒</span>
                   <span>VENTAS</span>
                </Link>
              )}
              {tienePermiso('caja.view') && (
                <Link onClick={() => setIsMenuOpen(false)} to="/caja" className={`flex items-center space-x-3 p-3.5 rounded-2xl font-black text-xs uppercase tracking-wider ${isActive('/caja') ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white' : 'text-zinc-300 hover:bg-[#1a1f29]'}`}>
                   <span>💵</span>
                   <span>CAJA</span>
                </Link>
              )}
              {tienePermiso('reportes.view') && (
                <Link onClick={() => setIsMenuOpen(false)} to="/reportes/dashboard" className={`flex items-center space-x-3 p-3.5 rounded-2xl font-black text-xs uppercase tracking-wider ${isActive('/reportes/dashboard') ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white' : 'text-zinc-300 hover:bg-[#1a1f29]'}`}>
                   <span>🏠</span>
                   <span>DASHBOARD</span>
                </Link>
              )}
              {tienePermiso('reportes.view') && (
                <Link onClick={() => setIsMenuOpen(false)} to="/reportes/ventas" className={`flex items-center space-x-3 p-3.5 rounded-2xl font-black text-xs uppercase tracking-wider ${isActive('/reportes/ventas') ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white' : 'text-zinc-300 hover:bg-[#1a1f29]'}`}>
                   <span>📊</span>
                   <span>REPORTES</span>
                </Link>
              )}
              {tienePermiso('categorias.view') && (
                <Link onClick={() => setIsMenuOpen(false)} to="/categorias" className={`flex items-center space-x-3 p-3.5 rounded-2xl font-black text-xs uppercase tracking-wider ${isActive('/categorias') ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white' : 'text-zinc-300 hover:bg-[#1a1f29]'}`}>
                   <span>🗂️</span>
                   <span>CATEGORÍAS</span>
                </Link>
              )}
              {tienePermiso('productos.view') && (
                <Link onClick={() => setIsMenuOpen(false)} to="/productos" className={`flex items-center space-x-3 p-3.5 rounded-2xl font-black text-xs uppercase tracking-wider ${isActive('/productos') ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white' : 'text-zinc-300 hover:bg-[#1a1f29]'}`}>
                   <span>📦</span>
                   <span>PRODUCTOS</span>
                </Link>
              )}
              {tienePermiso('whatsapp.view') && (user?.rol === 'admin' || user?.rol === 'super_admin' || hasModulo('whatsapp_bot')) && (
                <Link onClick={() => setIsMenuOpen(false)} to="/whatsapp" className={`flex items-center space-x-3 p-3.5 rounded-2xl font-black text-xs uppercase tracking-wider ${isActive('/whatsapp') ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white' : 'text-zinc-300 hover:bg-[#1a1f29]'}`}>
                   <span className="text-emerald-400">💬</span>
                   <span>WHATSAPP</span>
                </Link>
              )}
              {tienePermiso('usuarios.view') && hasModulo('usuarios_roles') && (
                <Link onClick={() => setIsMenuOpen(false)} to="/usuarios" className={`flex items-center space-x-3 p-3.5 rounded-2xl font-black text-xs uppercase tracking-wider ${isActive('/usuarios') ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white' : 'text-zinc-300 hover:bg-[#1a1f29]'}`}>
                   <span>👥</span>
                   <span>USUARIOS</span>
                </Link>
              )}
              {tienePermiso('ajustes.view') && (
                <Link onClick={() => setIsMenuOpen(false)} to="/configuracion" className={`flex items-center space-x-3 p-3.5 rounded-2xl font-black text-xs uppercase tracking-wider ${isActive('/configuracion') ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white' : 'text-zinc-300 hover:bg-[#1a1f29]'}`}>
                   <span>⚙️</span>
                   <span>CONFIGURACIÓN</span>
                </Link>
              )}
              <button
                type="button"
                onClick={() => { setIsMenuOpen(false); window.dispatchEvent(new CustomEvent('open-soporte-modal')); }}
                className="w-full flex items-center space-x-3 p-3.5 rounded-2xl font-black text-xs uppercase tracking-wider text-zinc-200 hover:bg-[#1a1f29] transition-all cursor-pointer"
              >
                <span>🎧</span>
                <span>SOPORTE TÉCNICO</span>
              </button>
              <button
                onClick={() => { setIsMenuOpen(false); handleLogout(); }}
                className="w-full flex items-center space-x-3 p-3.5 rounded-2xl font-black text-xs uppercase tracking-wider text-rose-400 bg-rose-500/10 hover:bg-rose-600 hover:text-white transition-all cursor-pointer"
              >
                <span>🚪</span>
                <span>CERRAR SESIÓN</span>
              </button>
           </div>
        </div>
      )}
    </nav>
  );
}
