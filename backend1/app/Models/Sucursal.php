<?php

namespace App\Models;

use App\Traits\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class Sucursal extends Model
{
    use BelongsToTenant;

    protected $table = 'sucursales';

    protected $fillable = [
        'negocio_id',
        'nombre',
        'codigo',
        'direccion',
        'ciudad',
        'telefono',
        'es_casa_matriz',
        'activa',
    ];

    protected $casts = [
        'negocio_id'     => 'integer',
        'es_casa_matriz' => 'boolean',
        'activa'         => 'boolean',
    ];
}
