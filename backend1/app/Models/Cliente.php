<?php

namespace App\Models;

use App\Traits\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class Cliente extends Model
{
    use BelongsToTenant;

    protected $table = 'clientes';

    protected $fillable = [
        'negocio_id',
        'nombre',
        'nit_ci',
        'telefono',
        'email',
        'direccion',
        'puntos',
        'activo',
    ];

    protected $casts = [
        'negocio_id' => 'integer',
        'puntos'     => 'integer',
        'activo'     => 'boolean',
    ];
}
