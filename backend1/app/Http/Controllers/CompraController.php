<?php

namespace App\Http\Controllers;

use App\Models\Compra;
use App\Models\CompraDetalle;
use App\Models\Producto;
use App\Services\AuditoriaService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CompraController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        if (!$user->hasPermiso('productos.view')) {
            return response()->json(['message' => 'No tienes permiso para ver compras.'], 403);
        }

        $compras = Compra::with(['proveedor:id,nombre', 'detalles.producto:id,nombre'])
            ->where('negocio_id', $user->negocio_id)
            ->orderByDesc('id')
            ->take(100)
            ->get();

        return response()->json($compras);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        if (!$user->hasPermiso('productos.create') && !$user->hasPermiso('productos.edit')) {
            return response()->json(['message' => 'No tienes permiso para registrar compras.'], 403);
        }

        $validated = $request->validate([
            'proveedor_id'       => ['nullable', 'integer'],
            'numero_comprobante' => ['nullable', 'string', 'max:60'],
            'metodo_pago'        => ['nullable', 'string', 'max:30'],
            'observaciones'      => ['nullable', 'string', 'max:500'],
            'items'              => ['required', 'array', 'min:1'],
            'items.*.producto_id'=> ['required', 'integer'],
            'items.*.cantidad'   => ['required', 'integer', 'min:1'],
            'items.*.costo_unitario' => ['required', 'numeric', 'min:0'],
        ]);

        $negocioId = $user->negocio_id;

        $compra = DB::transaction(function () use ($validated, $negocioId, $user) {
            $total = 0;
            foreach ($validated['items'] as $item) {
                $total += $item['cantidad'] * $item['costo_unitario'];
            }

            $compra = Compra::create([
                'negocio_id'         => $negocioId,
                'proveedor_id'       => $validated['proveedor_id'] ?? null,
                'usuario_id'         => $user->id,
                'numero_comprobante' => $validated['numero_comprobante'] ?? null,
                'total'              => round($total, 2),
                'metodo_pago'        => $validated['metodo_pago'] ?? 'efectivo',
                'observaciones'      => $validated['observaciones'] ?? null,
                'fecha'              => now(),
            ]);

            foreach ($validated['items'] as $item) {
                $producto = Producto::where('negocio_id', $negocioId)
                    ->where('id', $item['producto_id'])
                    ->lockForUpdate()
                    ->firstOrFail();

                $subtotal = round($item['cantidad'] * $item['costo_unitario'], 2);

                CompraDetalle::create([
                    'compra_id'      => $compra->id,
                    'producto_id'    => $producto->id,
                    'cantidad'       => $item['cantidad'],
                    'costo_unitario' => $item['costo_unitario'],
                    'subtotal'       => $subtotal,
                ]);

                // Incrementar stock y actualizar costo del producto
                $producto->stock = (int) $producto->stock + (int) $item['cantidad'];
                if ($item['costo_unitario'] > 0) {
                    $producto->costo = (float) $item['costo_unitario'];
                }
                $producto->save();
            }

            AuditoriaService::registrar(
                'registrar_compra',
                'compras',
                $compra->id,
                $negocioId,
                null,
                ['total' => $compra->total, 'items' => count($validated['items'])],
                'Compra registrada e inventario actualizado'
            );

            return $compra->load(['proveedor:id,nombre', 'detalles.producto:id,nombre']);
        });

        return response()->json($compra, 201);
    }
}
