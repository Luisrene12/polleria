<?php

namespace App\Http\Controllers;

use App\Models\Proveedor;
use Illuminate\Http\Request;

class ProveedorController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user->negocio_id) {
            return response()->json([]);
        }

        return response()->json(
            Proveedor::where('negocio_id', $user->negocio_id)
                ->where('activo', true)
                ->orderBy('nombre')
                ->get()
        );
    }

    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user->hasPermiso('productos.create') && !$user->hasPermiso('ajustes.edit')) {
            return response()->json(['message' => 'No tienes permiso para registrar proveedores.'], 403);
        }

        $validated = $request->validate([
            'nombre'    => ['required', 'string', 'max:150'],
            'nit'       => ['nullable', 'string', 'max:40'],
            'contacto'  => ['nullable', 'string', 'max:120'],
            'telefono'  => ['nullable', 'string', 'max:40'],
            'email'     => ['nullable', 'email', 'max:120'],
            'direccion' => ['nullable', 'string', 'max:255'],
        ]);

        $proveedor = Proveedor::create(array_merge($validated, [
            'negocio_id' => $user->negocio_id,
            'activo'     => true,
        ]));

        return response()->json($proveedor, 201);
    }

    public function update(Request $request, $id)
    {
        $user = $request->user();
        if (!$user->hasPermiso('productos.edit') && !$user->hasPermiso('ajustes.edit')) {
            return response()->json(['message' => 'No tienes permiso para editar proveedores.'], 403);
        }

        $proveedor = Proveedor::where('negocio_id', $user->negocio_id)->findOrFail($id);

        $validated = $request->validate([
            'nombre'    => ['required', 'string', 'max:150'],
            'nit'       => ['nullable', 'string', 'max:40'],
            'contacto'  => ['nullable', 'string', 'max:120'],
            'telefono'  => ['nullable', 'string', 'max:40'],
            'email'     => ['nullable', 'email', 'max:120'],
            'direccion' => ['nullable', 'string', 'max:255'],
        ]);

        $proveedor->update($validated);
        return response()->json($proveedor);
    }

    public function destroy(Request $request, $id)
    {
        $user = $request->user();
        if (!$user->hasPermiso('productos.delete') && !$user->hasPermiso('ajustes.edit')) {
            return response()->json(['message' => 'No tienes permiso para eliminar proveedores.'], 403);
        }

        $proveedor = Proveedor::where('negocio_id', $user->negocio_id)->findOrFail($id);
        $proveedor->update(['activo' => false]);

        return response()->json(['message' => 'Proveedor eliminado correctamente.']);
    }
}
