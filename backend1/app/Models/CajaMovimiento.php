<?php

namespace App\Models;

use App\Traits\BelongsToTenant;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CajaMovimiento extends Model
{
    use HasFactory, BelongsToTenant;

    protected $table = 'caja_movimientos';
    public $timestamps = false;

    protected $fillable = [
        'negocio_id',
        'cierre_caja_id',
        'usuario_id',
        'tipo',
        'monto',
        'motivo',
        'comprobante_nro',
        'fecha',
    ];

    protected $casts = [
        'negocio_id'     => 'integer',
        'cierre_caja_id' => 'integer',
        'usuario_id'     => 'integer',
        'monto'          => 'float',
        'fecha'          => 'datetime',
    ];

    public function usuario()
    {
        return $this->belongsTo(Usuario::class, 'usuario_id', 'id');
    }

    public function cierreCaja()
    {
        return $this->belongsTo(CierreCaja::class, 'cierre_caja_id', 'id');
    }
}
