import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-hot-toast';
import { sendLoginNotification } from '../services/whatsappService';
import api from '../services/api';

export default function Login() {
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [branding, setBranding] = useState({
    nombre_comercial: 'Pollería POS',
    slogan: 'POS • MANAGEMENT SYSTEM',
    color_tema: '#f97316',
    logo_url: null,
  });

  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const slug = params.get('tienda') || params.get('slug') || '';
    const host = window.location.hostname || '';

    api.get('/public/tenant-branding', { params: { slug, host } })
      .then((res) => {
        if (res.data && res.data.nombre_comercial) {
          setBranding(res.data);
          document.title = `${res.data.nombre_comercial} — Acceso POS`;
        }
      })
      .catch(() => {
        // Fallback silencioso a branding por defecto
      });
  }, []);

  const accentColor = branding.color_tema || '#f97316';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !pin) {
      toast.error('Por favor, ingresa tu usuario y contraseña/PIN');
      return;
    }
    setLoading(true);
    try {
      const result = await login(username, pin);

      if (result) {
        if (result.user?.rol === 'super_admin') {
          navigate('/super-admin');
          toast.success('¡Bienvenido Super Administrador!');
        } else {
          sendLoginNotification(result.user).catch(err => console.error('Error WhatsApp:', err));
          navigate('/ventas/nueva');
          toast.success('¡Bienvenido al sistema, ' + (result.user?.nombre || username) + '!');
        }
      }
    } catch (error) {
      console.error('Login error:', error);
      const message = error.response?.data?.message || 'Error de conexión con el servidor';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0c0e12] p-4 relative overflow-hidden font-sans">
      {/* Luces cálidas de fondo con color del restaurante */}
      <div
        className="absolute -top-32 -left-32 w-[600px] h-[600px] rounded-full blur-[160px] pointer-events-none opacity-20"
        style={{ backgroundColor: accentColor }}
      />
      <div
        className="absolute -bottom-32 -right-32 w-[600px] h-[600px] rounded-full blur-[160px] pointer-events-none opacity-15"
        style={{ backgroundColor: accentColor }}
      />

      <div className="w-full max-w-[430px] bg-[#14171d]/90 backdrop-blur-2xl border border-[#232834] rounded-[32px] p-8 sm:p-10 shadow-2xl relative z-10 shadow-black/90">

        {/* Cabecera del Login dinámica */}
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center justify-center w-20 h-20 rounded-full p-[3px] shadow-xl mb-4 transform hover:scale-105 transition-transform duration-300"
            style={{
              background: `linear-gradient(135deg, ${accentColor}, #fbbf24)`,
              boxShadow: `0 12px 30px ${accentColor}40`,
            }}
          >
            <div className="w-full h-full rounded-full bg-[#101318] flex items-center justify-center text-4xl overflow-hidden">
              {branding.logo_url ? (
                <img
                  src={branding.logo_url}
                  alt={branding.nombre_comercial}
                  className="w-full h-full object-cover"
                />
              ) : (
                '🍗'
              )}
            </div>
          </div>
          <h1 className="text-2xl sm:text-3xl font-[900] tracking-tight text-white leading-tight">
            {branding.nombre_comercial}
          </h1>
          <p
            className="font-extrabold text-[11px] uppercase tracking-[0.22em] mt-2"
            style={{ color: accentColor }}
          >
            {branding.slogan || 'POS • MANAGEMENT SYSTEM'}
          </p>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="space-y-5">

          {/* Input de Usuario */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider pl-1">
              Nombre de Usuario
            </label>
            <div className="relative group">
              <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-zinc-500 transition-colors">
                👤
              </span>
              <input
                type="text"
                autoComplete="username"
                className="w-full pl-11 pr-5 py-3.5 bg-[#191d26] border border-[#2a303f] rounded-2xl text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500 transition-all font-semibold text-sm shadow-inner"
                placeholder="Ej: admin o cajero"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Input de PIN */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider pl-1">
              PIN / Contraseña
            </label>
            <div className="relative group">
              <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-zinc-500 transition-colors">
                🔒
              </span>
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="w-full pl-11 pr-12 py-3.5 bg-[#191d26] border border-[#2a303f] rounded-2xl text-white placeholder-zinc-500 focus:outline-none focus:border-orange-500 transition-all font-semibold text-sm shadow-inner"
                placeholder="Ingresa tu clave"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 flex items-center pr-4 text-zinc-500 hover:text-white transition-colors cursor-pointer text-sm"
              >
                {showPassword ? '🙈' : '👁️'}
              </button>
            </div>
          </div>

          {/* Botón de Submit */}
          <button
            type="submit"
            disabled={loading || !username || !pin}
            className="w-full text-white shadow-xl py-4 rounded-2xl font-[900] text-sm uppercase tracking-wider transition-all transform hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer mt-2"
            style={{
              background: `linear-gradient(90deg, ${accentColor}, #f59e0b)`,
              boxShadow: `0 12px 28px ${accentColor}45`,
            }}
          >
            {loading ? 'Iniciando Sesión...' : 'Ingresar al Sistema'}
          </button>
        </form>

        <div className="mt-8 text-center text-xs text-zinc-500 border-t border-[#232834] pt-5">
          {branding.nombre_comercial} &copy; {new Date().getFullYear()}
        </div>

      </div>
    </div>
  );
}
