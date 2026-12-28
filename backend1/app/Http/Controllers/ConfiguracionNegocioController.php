<?php

namespace App\Http\Controllers;

use App\Models\Negocio;
use App\Services\AuditoriaService;
use Illuminate\Http\Request;

class ConfiguracionNegocioController extends Controller
{
    /**
     * Endpoint público para cargar branding (nombre, logo, color, slogan) según subdominio o slug.
     */
    public function publicTenantBranding(Request $request)
    {
        $slug = trim((string) $request->query('slug', ''));
        $host = strtolower(trim((string) $request->query('host', $request->getHost())));

        $negocio = null;

        if ($slug !== '') {
            $negocio = Negocio::where('slug', $slug)->first();
        }

        if (!$negocio && $host !== '' && !in_array($host, ['localhost', '127.0.0.1'], true)) {
            // Buscar en dominios registrados o extraer primer segmento como subdominio
            $dominio = \App\Models\Dominio::where('dominio_personalizado', $host)
                ->orWhere('subdominio', $host)
                ->first();
            if ($dominio) {
                $negocio = Negocio::find($dominio->negocio_id);
            } else {
                $sub = explode('.', $host)[0] ?? '';
                if ($sub !== '' && $sub !== 'www') {
                    $negocio = Negocio::where('slug', $sub)->first();
                }
            }
        }

        if (!$negocio) {
            $negocio = Negocio::where('id', 1)->first() ?? Negocio::first();
        }

        if (!$negocio) {
            return response()->json([
                'nombre_comercial' => 'Mi Restaurante POS',
                'slogan'           => 'POS • MANAGEMENT SYSTEM',
                'color_tema'       => '#f97316',
                'logo_url'         => null,
                'slug'             => null,
                'estado'           => 'activo',
            ]);
        }

        return response()->json([
            'id'               => $negocio->id,
            'nombre_comercial' => $negocio->nombre_comercial,
            'slogan'           => $negocio->slogan ?: 'POS • MANAGEMENT SYSTEM',
            'color_tema'       => $negocio->color_tema ?: '#f97316',
            'logo_url'         => $negocio->logo_url,
            'slug'             => $negocio->slug,
            'estado'           => $negocio->estado,
        ]);
    }

    /**
     * Obtener la configuración actual del restaurante autenticado.
     */
    public function get(Request $request)
    {
        $user = $request->user();
        if ($user && !$user->hasPermiso('ajustes.view')) {
            return response()->json([
                'message' => 'No tienes permiso para ver la configuración del restaurante.'
            ], 403);
        }

        $negocio = null;
        if ($user && $user->negocio_id) {
            $negocio = Negocio::find($user->negocio_id);
        }
        if (!$negocio) {
            $negocioId = $request->query('negocio_id', 1);
            $negocio = Negocio::find($negocioId) ?? Negocio::first();
        }

        if (!$negocio) {
            return response()->json([
                'message' => 'No se encontró ningún restaurante registrado.'
            ], 404);
        }

        // Si el usuario no tiene negocio_id asignado (ej: super_admin), asociarlo
        if ($user && !$user->negocio_id) {
            $user->negocio_id = $negocio->id;
            $user->save();
        }

        return response()->json([
            'id' => $negocio->id,
            'nombre_comercial' => $negocio->nombre_comercial,
            'razon_social'     => $negocio->razon_social,
            'nit'              => $negocio->nit,
            'telefono'         => $negocio->telefono,
            'direccion'        => $negocio->direccion,
            'ciudad'           => $negocio->ciudad,
            'color_tema'       => $negocio->color_tema ?: '#f97316',
            'slogan'           => $negocio->slogan ?: 'El mejor sabor en cada presa',
            'pie_ticket'       => $negocio->pie_ticket ?: '¡GRACIAS POR SU PREFERENCIA! Conserve su ticket para cualquier reclamo',
            'logo_url'         => $negocio->logo_url,
            'slug'             => $negocio->slug,
        ]);
    }

    /**
     * Guardar y actualizar la configuración de marca, nombre y colores del restaurante.
     */
    public function update(Request $request)
    {
        $user = $request->user();
        if ($user && !$user->hasPermiso('ajustes.edit')) {
            return response()->json([
                'message' => 'No tienes permiso para editar la configuración del restaurante.'
            ], 403);
        }

        $negocio = null;
        if ($user && $user->negocio_id) {
            $negocio = Negocio::find($user->negocio_id);
        }
        if (!$negocio) {
            $negocioId = $request->input('negocio_id', 1);
            $negocio = Negocio::find($negocioId) ?? Negocio::first();
        }

        if (!$negocio) {
            return response()->json([
                'message' => 'No se encontró ningún restaurante registrado para configurar.'
            ], 404);
        }

        if ($user && !$user->negocio_id) {
            $user->negocio_id = $negocio->id;
            $user->save();
        }

        $validated = $request->validate([
            'nombre_comercial' => ['required', 'string', 'max:100'],
            'razon_social'     => ['nullable', 'string', 'max:150'],
            'nit'              => ['nullable', 'string', 'max:50'],
            'telefono'         => ['nullable', 'string', 'max:50'],
            'direccion'        => ['nullable', 'string', 'max:255'],
            'ciudad'           => ['nullable', 'string', 'max:100'],
            'color_tema'       => ['nullable', 'string', 'max:30'],
            'slogan'           => ['nullable', 'string', 'max:191'],
            'pie_ticket'       => ['nullable', 'string', 'max:255'],
        ]);

        $anterior = [
            'nombre_comercial' => $negocio->nombre_comercial,
            'color_tema'       => $negocio->color_tema,
            'slogan'           => $negocio->slogan,
        ];

        $negocio->update([
            'nombre_comercial' => trim($validated['nombre_comercial']),
            'razon_social'     => isset($validated['razon_social']) ? trim($validated['razon_social']) : $negocio->razon_social,
            'nit'              => isset($validated['nit']) ? trim($validated['nit']) : $negocio->nit,
            'telefono'         => isset($validated['telefono']) ? trim($validated['telefono']) : $negocio->telefono,
            'direccion'        => isset($validated['direccion']) ? trim($validated['direccion']) : $negocio->direccion,
            'ciudad'           => isset($validated['ciudad']) ? trim($validated['ciudad']) : $negocio->ciudad,
            'color_tema'       => $validated['color_tema'] ?? $negocio->color_tema,
            'slogan'           => isset($validated['slogan']) ? trim($validated['slogan']) : $negocio->slogan,
            'pie_ticket'       => isset($validated['pie_ticket']) ? trim($validated['pie_ticket']) : $negocio->pie_ticket,
        ]);

        try {
            AuditoriaService::registrar(
                'actualizar_configuracion_restaurante',
                'negocios',
                $negocio->id,
                $negocio->id,
                $anterior,
                [
                    'nombre_comercial' => $negocio->nombre_comercial,
                    'color_tema'       => $negocio->color_tema,
                    'slogan'           => $negocio->slogan,
                ],
                "Actualización de marca y datos por " . ($user->username ?? 'admin')
            );
        } catch (\Throwable $th) {
            \Log::warning("Error al registrar auditoria de configuracion: " . $th->getMessage());
        }

        return response()->json([
            'success' => true,
            'message' => '¡Configuración del restaurante actualizada con éxito!',
            'negocio' => [
                'id'               => $negocio->id,
                'nombre'           => $negocio->nombre_comercial,
                'nombre_comercial' => $negocio->nombre_comercial,
                'razon_social'     => $negocio->razon_social,
                'nit'              => $negocio->nit,
                'telefono'         => $negocio->telefono,
                'direccion'        => $negocio->direccion,
                'ciudad'           => $negocio->ciudad,
                'color_tema'       => $negocio->color_tema,
                'slogan'           => $negocio->slogan,
                'pie_ticket'       => $negocio->pie_ticket,
                'slug'             => $negocio->slug,
            ]
        ]);
    }
}
