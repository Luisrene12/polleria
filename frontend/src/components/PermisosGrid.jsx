import React, { useMemo } from 'react';
import { PERMISOS_CATALOGO } from '../constants/permisos';

const MODULE_GROUPS = [
  {
    id: 'ventas',
    title: 'Ventas & POS',
    icon: '🛒',
    prefixes: ['ventas.'],
  },
  {
    id: 'caja',
    title: 'Caja & Arqueo',
    icon: '💵',
    prefixes: ['caja.'],
  },
  {
    id: 'productos',
    title: 'Productos',
    icon: '🍗',
    prefixes: ['productos.'],
  },
  {
    id: 'categorias',
    title: 'Categorías',
    icon: '🗂️',
    prefixes: ['categorias.'],
  },
  {
    id: 'reportes_whatsapp',
    title: 'Reportes & WhatsApp',
    icon: '📊',
    prefixes: ['reportes.', 'whatsapp.'],
  },
  {
    id: 'usuarios_ajustes',
    title: 'Usuarios & Ajustes',
    icon: '🛡️',
    prefixes: ['usuarios.', 'ajustes.'],
  },
];

export default function PermisosGrid({
  permisos = {},
  onChange,
  disabled = false,
  accentColor = '#3b82f6',
}) {
  const totalCount = PERMISOS_CATALOGO.length;
  const activeCount = useMemo(
    () => PERMISOS_CATALOGO.filter((p) => Boolean(permisos[p.key])).length,
    [permisos]
  );

  const groupedModules = useMemo(() => {
    const usedKeys = new Set();
    const groups = MODULE_GROUPS.map((group) => {
      const items = PERMISOS_CATALOGO.filter((item) =>
        group.prefixes.some((prefix) => item.key.startsWith(prefix))
      );
      items.forEach((item) => usedKeys.add(item.key));
      return { ...group, items };
    }).filter((g) => g.items.length > 0);

    const remaining = PERMISOS_CATALOGO.filter((item) => !usedKeys.has(item.key));
    if (remaining.length > 0) {
      groups.push({
        id: 'otros',
        title: 'Otros Permisos',
        icon: '⚙️',
        items: remaining,
      });
    }
    return groups;
  }, []);

  const toggle = (key) => {
    if (disabled || !onChange) return;
    onChange({
      ...permisos,
      [key]: !permisos[key],
    });
  };

  const setAll = (val) => {
    if (disabled || !onChange) return;
    const next = { ...permisos };
    PERMISOS_CATALOGO.forEach((p) => {
      next[p.key] = val;
    });
    onChange(next);
  };

  const toggleGroup = (items) => {
    if (disabled || !onChange) return;
    const allActive = items.every((item) => Boolean(permisos[item.key]));
    const next = { ...permisos };
    items.forEach((item) => {
      next[item.key] = !allActive;
    });
    onChange(next);
  };

  const progressPct = totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 0;

  return (
    <div className="space-y-3.5">
      {/* Barra superior de resumen y acciones globales */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#161b26] border border-white/10 rounded-2xl px-4 py-3">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center text-base shrink-0 border"
            style={{
              backgroundColor: `${accentColor}1a`,
              borderColor: `${accentColor}40`,
              color: accentColor,
            }}
          >
            🔐
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-white uppercase tracking-wider">
                Permisos Granulares
              </span>
              <span
                className="px-2 py-0.5 rounded-full text-[11px] font-black"
                style={{
                  backgroundColor: `${accentColor}22`,
                  color: accentColor,
                }}
              >
                {activeCount} / {totalCount} activos
              </span>
            </div>
            <div className="mt-1.5 w-40 sm:w-52 h-1.5 bg-[#0d1118] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%`, backgroundColor: accentColor }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          <button
            type="button"
            disabled={disabled}
            onClick={() => setAll(true)}
            className="px-3 py-1.5 rounded-xl text-[11px] font-black bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition-all disabled:opacity-40 cursor-pointer"
          >
            ✓ Marcar todos
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => setAll(false)}
            className="px-3 py-1.5 rounded-xl text-[11px] font-black bg-[#1e2535] hover:bg-rose-500/20 text-zinc-300 hover:text-rose-300 border border-white/10 hover:border-rose-500/30 transition-all disabled:opacity-40 cursor-pointer"
          >
            ✕ Desmarcar todos
          </button>
        </div>
      </div>

      {/* Tarjetas agrupadas por módulo */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {groupedModules.map((group) => {
          const groupActive = group.items.filter((item) => Boolean(permisos[item.key])).length;
          const allGroupActive = groupActive === group.items.length;

          return (
            <div
              key={group.id}
              className="bg-[#161b26] border border-white/10 rounded-2xl p-3.5 flex flex-col gap-2.5 shadow-lg shadow-black/20"
            >
              {/* Encabezado de tarjeta */}
              <div className="flex items-center justify-between pb-2 border-b border-white/[0.07]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-base leading-none">{group.icon}</span>
                  <h4 className="text-xs font-black text-white tracking-wide truncate">
                    {group.title}
                  </h4>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                      groupActive > 0
                        ? 'bg-white/10 text-white'
                        : 'bg-[#0f131c] text-zinc-500'
                    }`}
                  >
                    {groupActive}/{group.items.length}
                  </span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleGroup(group.items)}
                    className="text-[10px] font-extrabold px-2 py-0.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-40"
                    style={
                      allGroupActive
                        ? {
                            backgroundColor: `${accentColor}22`,
                            borderColor: `${accentColor}55`,
                            color: accentColor,
                          }
                        : {
                            backgroundColor: '#1e2535',
                            borderColor: 'rgba(255,255,255,0.08)',
                            color: '#a1a1aa',
                          }
                    }
                  >
                    {allGroupActive ? 'Quitar' : 'Todo'}
                  </button>
                </div>
              </div>

              {/* Lista de permisos del módulo */}
              <div className="space-y-1.5">
                {group.items.map((item) => {
                  const checked = Boolean(permisos[item.key]);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={disabled}
                      onClick={() => toggle(item.key)}
                      className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl border text-left transition-all ${
                        disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                      } ${
                        checked
                          ? 'bg-[#1b2232] border-white/15 shadow-sm'
                          : 'bg-[#11151e] border-white/[0.04] hover:border-white/10 hover:bg-[#171c28]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-[11px] font-bold leading-tight truncate ${
                            checked ? 'text-white' : 'text-zinc-300'
                          }`}
                        >
                          {item.label}
                        </div>
                        <div className="text-[10px] font-mono text-zinc-500 leading-tight mt-0.5 truncate">
                          {item.key}
                        </div>
                      </div>

                      {/* Interruptor personalizado */}
                      <span
                        aria-hidden="true"
                        className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 p-0.5"
                        style={{
                          backgroundColor: checked ? accentColor : '#273043',
                        }}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transform transition-transform duration-200 ${
                            checked ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
