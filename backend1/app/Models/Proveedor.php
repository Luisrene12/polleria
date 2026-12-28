<?php

namespace App\Models;

use App\Traits\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;

class Proveedor extends Model
{
    use BelongsToTenant;

    protected $table = 'proveedores';

    protected $fillable = [
        'negocio_id',
        'nombre',
        'nit',
        'contacto',
        'telefono',
        'email',
        'direccion',
        'activo',
    ];

    protected $casts = [
        'negocio_id' => 'integer',
        'activo'     => 'boolean',
    ];
}
