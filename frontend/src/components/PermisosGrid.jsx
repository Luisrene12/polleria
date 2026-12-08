import { PERMISOS_CATALOGO } from '../constants/permisos';

export default function PermisosGrid({
  permisos = {},
  onChange,
  disabled = false,
  accentColor = '#3b82f6',
}) {
  const habilitadosCount = PERMISOS_CATALOGO.filter(p => Boolean(permisos[p.key])).length;

  const toggleAll = (value) => {
    if (disabled) return;
    const next = {};
    for (const p of PERMISOS_CATALOGO) {
      next[p.key] = value;
    }
    onChange(next);
  };

  const toggleOne = (key, checked) => {
    if (disabled) return;
    onChange({
      ...permisos,
      [key]: checked,
    });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-zinc-200">
          Permisos habilitados ({habilitadosCount})
        </span>

        {!disabled && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleAll(true)}
              className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 border border-emerald-500/30 transition-colors cursor-pointer"
            >
              Marcar todos
            </button>
            <button
              type="button"
              onClick={() => toggleAll(false)}
              className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700 border border-zinc-700 transition-colors cursor-pointer"
            >
              Desmarcar todos
            </button>
          </div>
        )}
      </div>

      <div className="bg-[#171b23] border border-[#2a303f] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2.5">
        {PERMISOS_CATALOGO.map((perm) => {
          const checked = Boolean(permisos[perm.key]);
          return (
            <label
              key={perm.key}
              title={perm.desc}
              className={`flex items-center gap-2.5 py-1 px-1.5 rounded-lg transition-colors ${
                disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:bg-white/5'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={disabled}
                onChange={(e) => toggleOne(perm.key, e.target.checked)}
                style={{ accentColor }}
                className="w-4 h-4 rounded cursor-pointer shrink-0"
              />
              <div className="min-w-0 leading-tight">
                <span className={`block text-xs font-mono font-bold truncate ${checked ? 'text-white' : 'text-zinc-400'}`}>
                  {perm.label}
                </span>
                <span className="block text-[10px] text-zinc-500 truncate">
                  {perm.desc}
                </span>
              </div>
            </label>
          );
        })}
      </div>
    </div>
  );
}
