<?php

namespace App\Http\Controllers;

use App\Models\Cliente;
use Illuminate\Http\Request;

class ClienteController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $negocioId = $user->negocio_id;
        if (!$negocioId) {
            return response()->json([]);
        }

        $q = trim((string) $request->query('q', ''));
        $query = Cliente::where('negocio_id', $negocioId)->where('activo', true);

        if ($q !== '') {
            $query->where(function ($sub) use ($q) {
                $sub->where('nombre', 'like', "%{$q}%")
                    ->orWhere('nit_ci', 'like', "%{$q}%")
                    ->orWhere('telefono', 'like', "%{$q}%");
            });
        }

        return response()->json($query->orderBy('nombre')->get());
    }

    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user->hasPermiso('ventas.create') && !$user->hasPermiso('ajustes.edit')) {
            return response()->json(['message' => 'No tienes permiso para registrar clientes.'], 403);
        }

        $validated = $request->validate([
            'nombre'    => ['required', 'string', 'max:150'],
            'nit_ci'    => ['nullable', 'string', 'max:40'],
            'telefono'  => ['nullable', 'string', 'max:40'],
            'email'     => ['nullable', 'email', 'max:120'],
            'direccion' => ['nullable', 'string', 'max:255'],
        ]);

        $cliente = Cliente::create(array_merge($validated, [
            'negocio_id' => $user->negocio_id,
            'activo'     => true,
        ]));

        return response()->json($cliente, 201);
    }

    public function update(Request $request, $id)
    {
        $user = $request->user();
        if (!$user->hasPermiso('ventas.edit') && !$user->hasPermiso('ajustes.edit')) {
            return response()->json(['message' => 'No tienes permiso para editar clientes.'], 403);
        }

        $cliente = Cliente::where('negocio_id', $user->negocio_id)->findOrFail($id);

        $validated = $request->validate([
            'nombre'    => ['required', 'string', 'max:150'],
            'nit_ci'    => ['nullable', 'string', 'max:40'],
            'telefono'  => ['nullable', 'string', 'max:40'],
            'email'     => ['nullable', 'email', 'max:120'],
            'direccion' => ['nullable', 'string', 'max:255'],
        ]);

        $cliente->update($validated);
        return response()->json($cliente);
    }

    public function destroy(Request $request, $id)
    {
        $user = $request->user();
        if (!$user->hasPermiso('ajustes.edit')) {
            return response()->json(['message' => 'No tienes permiso para eliminar clientes.'], 403);
        }

        $cliente = Cliente::where('negocio_id', $user->negocio_id)->findOrFail($id);
        $cliente->update(['activo' => false]);

        return response()->json(['message' => 'Cliente desactivado correctamente.']);
    }
}
