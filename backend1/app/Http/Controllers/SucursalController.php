<?php

namespace App\Http\Controllers;

use App\Models\Negocio;
use App\Models\Sucursal;
use Illuminate\Http\Request;

class SucursalController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $negocioId = $user->negocio_id;
        if (!$negocioId) {
            return response()->json([]);
        }

        $sucursales = Sucursal::where('negocio_id', $negocioId)
            ->orderByDesc('es_casa_matriz')
            ->orderBy('id')
            ->get();

        return response()->json($sucursales);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user->hasPermiso('ajustes.edit')) {
            return response()->json(['message' => 'No tienes permiso para crear sucursales.'], 403);
        }

        $negocioId = $user->negocio_id;
        if (!$negocioId) {
            return response()->json(['message' => 'No hay restaurante asignado.'], 400);
        }

        $validated = $request->validate([
            'nombre'         => ['required', 'string', 'max:120'],
            'codigo'         => ['nullable', 'string', 'max:30'],
            'direccion'      => ['nullable', 'string', 'max:255'],
            'ciudad'         => ['nullable', 'string', 'max:100'],
            'telefono'       => ['nullable', 'string', 'max:50'],
            'es_casa_matriz' => ['nullable', 'boolean'],
        ]);

        // Validar límite de sucursales del plan
        if (!$user->isSuperAdmin()) {
            $negocio = Negocio::with('suscripcionActiva.plan')->find($negocioId);
            $limite = $negocio?->suscripcionActiva?->plan?->limite_sucursales ?? 1;
            $actuales = Sucursal::where('negocio_id', $negocioId)->where('activa', true)->count();
            if ($limite > 0 && $actuales >= $limite) {
                return response()->json([
                    'message' => "Has alcanzado el límite de {$limite} sucursal(es) permitido en tu plan actual."
                ], 403);
            }
        }

        $sucursal = Sucursal::create([
            'negocio_id'     => $negocioId,
            'nombre'         => $validated['nombre'],
            'codigo'         => $validated['codigo'] ?? null,
            'direccion'      => $validated['direccion'] ?? null,
            'ciudad'         => $validated['ciudad'] ?? null,
            'telefono'       => $validated['telefono'] ?? null,
            'es_casa_matriz' => (bool) ($validated['es_casa_matriz'] ?? false),
            'activa'         => true,
        ]);

        return response()->json($sucursal, 201);
    }

    public function update(Request $request, $id)
    {
        $user = $request->user();
        if (!$user->hasPermiso('ajustes.edit')) {
            return response()->json(['message' => 'No tienes permiso para editar sucursales.'], 403);
        }

        $sucursal = Sucursal::where('negocio_id', $user->negocio_id)->findOrFail($id);

        $validated = $request->validate([
            'nombre'         => ['required', 'string', 'max:120'],
            'codigo'         => ['nullable', 'string', 'max:30'],
            'direccion'      => ['nullable', 'string', 'max:255'],
            'ciudad'         => ['nullable', 'string', 'max:100'],
            'telefono'       => ['nullable', 'string', 'max:50'],
            'es_casa_matriz' => ['nullable', 'boolean'],
            'activa'         => ['nullable', 'boolean'],
        ]);

        $sucursal->update($validated);
        return response()->json($sucursal);
    }

    public function destroy(Request $request, $id)
    {
        $user = $request->user();
        if (!$user->hasPermiso('ajustes.edit')) {
            return response()->json(['message' => 'No tienes permiso para eliminar sucursales.'], 403);
        }

        $sucursal = Sucursal::where('negocio_id', $user->negocio_id)->findOrFail($id);
        $sucursal->delete();

        return response()->json(['message' => 'Sucursal eliminada correctamente.']);
    }
}
