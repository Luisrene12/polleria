<?php

namespace App\Console\Commands;

use App\Models\Negocio;
use App\Models\Suscripcion;
use App\Services\AuditoriaService;
use Carbon\Carbon;
use Illuminate\Console\Command;

class SuspenderSuscripcionesMorosas extends Command
{
    protected $signature = 'saas:suspender-morosos';
    protected $description = 'Actualiza suscripciones vencidas, aplica días de gracia y suspende negocios morosos.';

    public function handle(): int
    {
        $hoy = Carbon::today();
        $enGracia = 0;
        $suspendidos = 0;

        $suscripciones = Suscripcion::whereIn('estado', ['activa', 'gracia'])->get();

        foreach ($suscripciones as $sub) {
            if (!$sub->fecha_fin) {
                continue;
            }

            $fin = Carbon::parse($sub->fecha_fin)->startOfDay();
            if ($hoy->lte($fin)) {
                continue;
            }

            $diasGracia = max(0, (int) ($sub->dias_gracia ?? 5));
            $limiteGracia = $fin->copy()->addDays($diasGracia);

            if ($hoy->lte($limiteGracia)) {
                if ($sub->estado !== 'gracia') {
                    $sub->estado = 'gracia';
                    $sub->save();
                    $enGracia++;
                }
            } else {
                $sub->estado = 'vencida';
                $sub->save();

                $tieneOtraVigente = Suscripcion::where('negocio_id', $sub->negocio_id)
                    ->where('id', '!=', $sub->id)
                    ->whereIn('estado', ['activa', 'gracia'])
                    ->exists();

                if (!$tieneOtraVigente) {
                    $negocio = Negocio::find($sub->negocio_id);
                    if ($negocio && $negocio->estado === 'activo') {
                        $negocio->estado = 'suspendido';
                        $negocio->save();
                        $suspendidos++;

                        AuditoriaService::registrar(
                            'suspension_automatica_mora',
                            'negocios',
                            $negocio->id,
                            $negocio->id,
                            ['estado' => 'activo'],
                            ['estado' => 'suspendido', 'suscripcion_id' => $sub->id],
                            "Suspensión automática por suscripción vencida (fin: {$fin->toDateString()}, gracia: {$diasGracia} días)"
                        );
                    }
                }
            }
        }

        $this->info("Proceso completado: {$enGracia} en gracia, {$suspendidos} negocios suspendidos.");
        return self::SUCCESS;
    }
}
