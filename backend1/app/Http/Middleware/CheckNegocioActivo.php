<?php

namespace App\Http\Middleware;

use Carbon\Carbon;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class CheckNegocioActivo
{
    /**
     * Valida que el restaurante al que pertenece el usuario esté activo
     * y que su suscripción no haya superado el período de gracia.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        // El Super Admin no tiene restricciones de negocio
        if ($user && $user->rol === 'super_admin') {
            return $next($request);
        }

        if ($user && $user->negocio_id) {
            $negocio = $user->negocio;

            if ($negocio && in_array($negocio->estado, ['suspendido', 'inactivo'], true)) {
                return response()->json([
                    'success' => false,
                    'suspended' => true,
                    'message' => 'El servicio para ' . $negocio->nombre_comercial . ' se encuentra temporalmente SUSPENDIDO por falta de pago o regularización.',
                    'contacto' => [
                        'mensaje' => 'Por favor comuníquese con el Super Administrador para reactivar su suscripción.',
                        'email' => 'soporte@mipos.bo',
                        'whatsapp' => '+591 70000000'
                    ]
                ], 403);
            }

            // Verificar si existe suscripción y venció incluyendo días de gracia
            if ($negocio) {
                $ultimaSub = DB::table('suscripciones')
                    ->where('negocio_id', $negocio->id)
                    ->orderBy('id', 'desc')
                    ->first();

                if ($ultimaSub && $ultimaSub->fecha_fin && $ultimaSub->estado !== 'cancelada') {
                    $fin = Carbon::parse($ultimaSub->fecha_fin)->startOfDay();
                    $diasGracia = max(0, (int) ($ultimaSub->dias_gracia ?? 5));
                    $limite = $fin->copy()->addDays($diasGracia);

                    if (Carbon::today()->gt($limite)) {
                        return response()->json([
                            'success' => false,
                            'suspended' => true,
                            'message' => 'La suscripción de ' . $negocio->nombre_comercial . ' ha vencido y superó los días de gracia.',
                            'contacto' => [
                                'mensaje' => 'Por favor regularice su pago con el Super Administrador para continuar operando.',
                                'email' => 'soporte@mipos.bo',
                                'whatsapp' => '+591 70000000'
                            ]
                        ], 403);
                    }
                }
            }
        }

        return $next($request);
    }
}
