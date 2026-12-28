<?php

namespace App\Models;

use App\Traits\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class Compra extends Model
{
    use BelongsToTenant;

    protected $table = 'compras';

    protected $fillable = [
        'negocio_id',
        'proveedor_id',
        'usuario_id',
        'numero_comprobante',
        'total',
        'metodo_pago',
        'observaciones',
        'fecha',
    ];

    protected $casts = [
        'negocio_id'   => 'integer',
        'proveedor_id' => 'integer',
        'usuario_id'   => 'integer',
        'total'        => 'float',
        'fecha'        => 'datetime',
    ];

    public function proveedor()
    {
        return $this->belongsTo(Proveedor::class, 'proveedor_id');
    }

    public function detalles()
    {
        return $this->hasMany(CompraDetalle::class, 'compra_id');
    }
}
