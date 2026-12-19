<?php

namespace App\Models;

use App\Traits\BelongsToTenant;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class Usuario extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable, BelongsToTenant;

    protected $table = 'usuarios';
    protected $primaryKey = 'id';
    public $timestamps = false;

    protected $fillable = [
        'negocio_id',
        'nombre',
        'username',
        'pin_hash',
        'rol',
        'permisos',
        'activo',
        'ultimo_login',
        'ip_ultimo_login',
        'creado_en',
    ];

    protected $hidden = [
        'pin_hash',
        'remember_token',
    ];

    protected $casts = [
        'negocio_id' => 'integer',
        'permisos' => 'array',
        'activo' => 'integer',
        'creado_en' => 'datetime',
    ];

    public function getAuthPassword()
    {
        return $this->pin_hash;
    }

    public function negocio()
    {
        return $this->belongsTo(Negocio::class, 'negocio_id', 'id');
    }

    public function ventas()
    {
        return $this->hasMany(Venta::class, 'usuario_id', 'id');
    }

    public function cierresCaja()
    {
        return $this->hasMany(CierreCaja::class, 'usuario_id', 'id');
    }

    public function isSuperAdmin(): bool
    {
        return $this->rol === 'super_admin';
    }

    public function isAdmin(): bool
    {
        return $this->rol === 'admin';
    }

    public function isSeller(): bool
    {
        return $this->rol === 'seller';
    }

    public const ALL_PERMISOS = [
        'ventas.view', 'ventas.create', 'ventas.edit', 'ventas.delete',
        'caja.view', 'caja.movimiento',
        'productos.view', 'productos.create', 'productos.edit', 'productos.delete',
        'categorias.view', 'categorias.create', 'categorias.edit', 'categorias.delete',
        'reportes.view',
        'whatsapp.view', 'whatsapp.edit',
        'usuarios.view', 'usuarios.create', 'usuarios.edit', 'usuarios.delete',
        'ajustes.view', 'ajustes.edit',
    ];

    /**
     * Retorna los permisos efectivos del usuario de forma granular.
     */
    public function getPermisosEfectivos(): array
    {
        if ($this->isSuperAdmin()) {
            return array_fill_keys(self::ALL_PERMISOS, true);
        }

        $saved = is_array($this->permisos) ? $this->permisos : [];
        $esAdmin = $this->isAdmin();

        // Compatibilidad con formato previo simple {editar, eliminar}
        $legacyEdit = array_key_exists('editar', $saved) ? (bool) $saved['editar'] : null;
        $legacyDelete = array_key_exists('eliminar', $saved) ? (bool) $saved['eliminar'] : null;

        $result = [];
        foreach (self::ALL_PERMISOS as $perm) {
            if (array_key_exists($perm, $saved)) {
                $result[$perm] = (bool) $saved[$perm];
                continue;
            }

            // Defaults por rol si aún no tiene el permiso granular guardado
            if ($esAdmin) {
                if (str_ends_with($perm, '.edit') && $legacyEdit !== null) {
                    $result[$perm] = $legacyEdit;
                } elseif (str_ends_with($perm, '.delete') && $legacyDelete !== null) {
                    $result[$perm] = $legacyDelete;
                } else {
                    $result[$perm] = true;
                }
            } else {
                // Seller / Cajero por defecto solo ve y registra ventas + caja + reportes básicos
                $result[$perm] = in_array($perm, ['ventas.view', 'ventas.create', 'caja.view', 'caja.movimiento', 'reportes.view'], true);
            }
        }

        return $result;
    }

    /**
     * Verifica si el usuario tiene un permiso específico (granular o genérico).
     */
    public function hasPermiso(string $permiso): bool
    {
        if ($this->isSuperAdmin()) {
            return true;
        }

        $efectivos = $this->getPermisosEfectivos();

        if (array_key_exists($permiso, $efectivos)) {
            return (bool) $efectivos[$permiso];
        }

        // Soporte si se consulta genéricamente 'editar' o 'eliminar'
        if ($permiso === 'editar' || $permiso === 'eliminar') {
            $suffix = $permiso === 'editar' ? '.edit' : '.delete';
            foreach ($efectivos as $k => $v) {
                if (str_ends_with($k, $suffix) && $v) {
                    return true;
                }
            }
            return false;
        }

        return false;
    }
}
