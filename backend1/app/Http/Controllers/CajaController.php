<?php

namespace App\Http\Controllers;

use App\Models\CajaMovimiento;
use App\Models\CierreCaja;
use App\Models\Venta;
use App\Services\AuditoriaService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CajaController extends Controller
{
    /**
     * Obtener el estado actual de la caja del cajero.
     */
    public function getEstado(Request $request)
    {
        $user = $request->user();

        // Super Admin no opera cajas de punto de venta
        if ($user->isSuperAdmin() || !$user->negocio_id) {
            return response()->json([
                'estado' => 'cerrado',
                'super_admin' => true,
                'message' => 'Super Administrador no requiere apertura de caja'
            ]);
        }

        $caja = CierreCaja::where('usuario_id', $user->id)
            ->where('negocio_id', $user->negocio_id)
            ->where('estado', 'abierto')
            ->orderBy('fecha_apertura', 'desc')
            ->first();

        if (!$caja) {
            return response()->json(['estado' => 'cerrado']);
        }

        $ticketsEmitidos = Venta::where('negocio_id', $user->negocio_id)
            ->where('fecha', '>=', $caja->fecha_apertura)
            ->count();

        $ventasEfectivo = (float) Venta::where('usuario_id', $user->id)
            ->where('negocio_id', $user->negocio_id)
            ->where('fecha', '>=', $caja->fecha_apertura)
            ->selectRaw("IFNULL(SUM(CASE WHEN metodo_pago = 'efectivo' THEN total ELSE monto_efectivo END), 0) as total_ef")
            ->value('total_ef');

        $ventasQr = (float) Venta::where('usuario_id', $user->id)
            ->where('negocio_id', $user->negocio_id)
            ->where('fecha', '>=', $caja->fecha_apertura)
            ->selectRaw("IFNULL(SUM(CASE WHEN metodo_pago IN ('qr','tarjeta') THEN total ELSE monto_tarjeta END), 0) as total_qr")
            ->value('total_qr');

        $movimientos = CajaMovimiento::with('usuario:id,nombre,username')
            ->where('cierre_caja_id', $caja->id)
            ->where('negocio_id', $user->negocio_id)
            ->orderBy('fecha', 'desc')
            ->get();

        $totalIngresos = round((float) $movimientos->where('tipo', 'ingreso')->sum('monto'), 2);
        $totalEgresos  = round((float) $movimientos->where('tipo', 'egreso')->sum('monto'), 2);
        $efectivoEsperado = round((float) $caja->monto_inicial + $ventasEfectivo + $totalIngresos - $totalEgresos, 2);

        $cajaArray = $caja->toArray();
        $cajaArray['tickets_emitidos']  = $ticketsEmitidos;
        $cajaArray['siguiente_ticket']  = $ticketsEmitidos + 1;
        $cajaArray['ventas_efectivo']   = round($ventasEfectivo, 2);
        $cajaArray['ventas_qr']         = round($ventasQr, 2);
        $cajaArray['total_ingresos']    = $totalIngresos;
        $cajaArray['total_egresos']     = $totalEgresos;
        $cajaArray['efectivo_esperado'] = $efectivoEsperado;
        $cajaArray['movimientos']       = $movimientos;

        return response()->json($cajaArray);
    }

    /**
     * Apertura de turno de caja con validación y auditoría.
     */
    public function abrir(Request $request)
    {
        $user = $request->user();

        if ($user->isSuperAdmin() || !$user->negocio_id) {
            return response()->json([
                'message' => 'El Super Administrador no opera cajas de punto de venta.'
            ], 400);
        }

        $validated = $request->validate([
            'monto_inicial' => ['nullable', 'numeric', 'min:0'],
        ]);

        $montoInicial = (float)($validated['monto_inicial'] ?? 0);

        $abierto = CierreCaja::where('usuario_id', $user->id)
            ->where('negocio_id', $user->negocio_id)
            ->where('estado', 'abierto')
            ->first();

        if ($abierto) {
            return response()->json([
                'message' => 'Ya tienes una caja abierta'
            ], 400);
        }

        $caja = CierreCaja::create([
            'negocio_id'     => $user->negocio_id,
            'usuario_id'     => $user->id,
            'monto_inicial'  => $montoInicial,
            'estado'         => 'abierto',
            'fecha_apertura' => now(),
        ]);

        AuditoriaService::registrar(
            'apertura_caja',
            'cierres_caja',
            $caja->id,
            $user->negocio_id,
            null,
            ['monto_inicial' => $montoInicial],
            'Apertura de turno de caja'
        );

        return response()->json([
            'id' => $caja->id,
            'message' => 'Caja abierta correctamente'
        ], 201);
    }

    /**
     * Registrar un movimiento de caja (meter o sacar dinero).
     */
    public function registrarMovimiento(Request $request)
    {
        $user = $request->user();

        if ($user->isSuperAdmin() || !$user->negocio_id) {
            return response()->json(['message' => 'El Super Administrador no opera cajas.'], 400);
        }

        if (!$user->hasPermiso('caja.movimiento')) {
            return response()->json(['message' => 'No tienes permiso para registrar movimientos de caja.'], 403);
        }

        $caja = CierreCaja::where('usuario_id', $user->id)
            ->where('negocio_id', $user->negocio_id)
            ->where('estado', 'abierto')
            ->orderBy('fecha_apertura', 'desc')
            ->first();

        if (!$caja) {
            return response()->json(['message' => 'Debes abrir caja antes de registrar movimientos.'], 403);
        }

        $validated = $request->validate([
            'tipo'            => ['required', Rule::in(['ingreso', 'egreso'])],
            'monto'           => ['required', 'numeric', 'gt:0'],
            'motivo'          => ['required', 'string', 'max:191'],
            'comprobante_nro' => ['nullable', 'string', 'max:50'],
        ]);

        $movimiento = CajaMovimiento::create([
            'negocio_id'      => $user->negocio_id,
            'cierre_caja_id'  => $caja->id,
            'usuario_id'      => $user->id,
            'tipo'            => $validated['tipo'],
            'monto'           => round((float) $validated['monto'], 2),
            'motivo'          => trim($validated['motivo']),
            'comprobante_nro' => isset($validated['comprobante_nro']) ? trim($validated['comprobante_nro']) : null,
            'fecha'           => now(),
        ]);

        AuditoriaService::registrar(
            'movimiento_caja_' . $validated['tipo'],
            'caja_movimientos',
            $movimiento->id,
            $user->negocio_id,
            null,
            ['tipo' => $validated['tipo'], 'monto' => $movimiento->monto, 'motivo' => $movimiento->motivo],
            'Movimiento de caja registrado'
        );

        return response()->json([
            'message'    => $validated['tipo'] === 'ingreso' ? 'Ingreso registrado en caja' : 'Salida / gasto registrado en caja',
            'movimiento' => $movimiento->load('usuario:id,nombre,username'),
        ], 201);
    }

    /**
     * Cierre de caja calculando diferencias (incluye ingresos y egresos) y registrando auditoría.
     */
    public function cerrar(Request $request)
    {
        $user = $request->user();

        if ($user->isSuperAdmin() || !$user->negocio_id) {
            return response()->json([
                'message' => 'El Super Administrador no opera cajas.'
            ], 400);
        }

        $validated = $request->validate([
            'monto_final_real' => ['required', 'numeric', 'min:0'],
            'notas'            => ['nullable', 'string', 'max:500'],
        ]);

        $montoFinalReal = (float)$validated['monto_final_real'];

        $caja = CierreCaja::where('usuario_id', $user->id)
            ->where('negocio_id', $user->negocio_id)
            ->where('estado', 'abierto')
            ->first();

        if (!$caja) {
            return response()->json([
                'message' => 'No hay una caja abierta para cerrar'
            ], 404);
        }

        $ventasEfectivo = (float) Venta::where('usuario_id', $user->id)
            ->where('negocio_id', $user->negocio_id)
            ->where('fecha', '>=', $caja->fecha_apertura)
            ->selectRaw("IFNULL(SUM(CASE WHEN metodo_pago = 'efectivo' THEN total ELSE monto_efectivo END), 0) as total_ef")
            ->value('total_ef');

        $ventasTarjeta = (float) Venta::where('usuario_id', $user->id)
            ->where('negocio_id', $user->negocio_id)
            ->where('fecha', '>=', $caja->fecha_apertura)
            ->selectRaw("IFNULL(SUM(CASE WHEN metodo_pago IN ('qr','tarjeta') THEN total ELSE monto_tarjeta END), 0) as total_qr")
            ->value('total_qr');

        $totalIngresos = (float) CajaMovimiento::where('cierre_caja_id', $caja->id)
            ->where('negocio_id', $user->negocio_id)
            ->where('tipo', 'ingreso')
            ->sum('monto');

        $totalEgresos = (float) CajaMovimiento::where('cierre_caja_id', $caja->id)
            ->where('negocio_id', $user->negocio_id)
            ->where('tipo', 'egreso')
            ->sum('monto');

        $totalEsperado = round((float)$caja->monto_inicial + $ventasEfectivo + $totalIngresos - $totalEgresos, 2);
        $diferencia = round($montoFinalReal - $totalEsperado, 2);

        $caja->update([
            'fecha_cierre'          => now(),
            'total_ventas_efectivo' => round($ventasEfectivo, 2),
            'total_ventas_qr'       => round($ventasTarjeta, 2),
            'total_ingresos_extra'  => round($totalIngresos, 2),
            'total_egresos_gastos'  => round($totalEgresos, 2),
            'monto_final_calculado' => $totalEsperado,
            'monto_final_real'      => $montoFinalReal,
            'diferencia'            => $diferencia,
            'notas'                 => $validated['notas'] ?? null,
            'estado'                => 'cerrado',
        ]);

        AuditoriaService::registrar(
            'cierre_caja',
            'cierres_caja',
            $caja->id,
            $user->negocio_id,
            ['monto_inicial' => $caja->monto_inicial],
            [
                'ventas_efectivo' => $ventasEfectivo,
                'ventas_tarjeta'  => $ventasTarjeta,
                'ingresos_extra'  => $totalIngresos,
                'egresos_gastos'  => $totalEgresos,
                'esperado'        => $totalEsperado,
                'real'            => $montoFinalReal,
                'diferencia'      => $diferencia
            ],
            'Cierre de turno de caja'
        );

        return response()->json([
            'message' => 'Caja cerrada correctamente',
            'resumen' => [
                'monto_inicial'   => $caja->monto_inicial,
                'ventas_efectivo' => round($ventasEfectivo, 2),
                'ventas_tarjeta'  => round($ventasTarjeta, 2),
                'ingresos_extra'  => round($totalIngresos, 2),
                'egresos_gastos'  => round($totalEgresos, 2),
                'esperado'        => $totalEsperado,
                'real'            => $montoFinalReal,
                'diferencia'      => $diferencia,
            ]
        ]);
    }
}
