<?php

namespace App\Http\Controllers;

use App\Models\SoporteMensaje;
use App\Models\SoporteTicket;
use App\Services\AuditoriaService;
use Illuminate\Http\Request;

class SoporteClienteController extends Controller
{
    /**
     * Listar los tickets de soporte del restaurante autenticado.
     */
    public function index(Request $request)
    {
        $user = $request->user();
        $negocioId = $user->negocio_id ?? 1;

        $tickets = SoporteTicket::with([
            'usuario:id,nombre,username',
            'ultimoMensaje'
        ])
            ->where('negocio_id', $negocioId)
            ->orderBy('id', 'desc')
            ->get();

        return response()->json($tickets);
    }

    /**
     * Crear un nuevo ticket de soporte desde el restaurante hacia SuperAdmin.
     */
    public function store(Request $request)
    {
        $user = $request->user();
        $negocioId = $user->negocio_id ?? 1;

        $validated = $request->validate([
            'asunto'    => ['required', 'string', 'max:200'],
            'categoria' => ['required', 'string', 'in:tecnico,facturacion,suscripcion,configuracion,otro'],
            'prioridad' => ['required', 'string', 'in:baja,media,alta,urgente'],
            'mensaje'   => ['required', 'string', 'max:2000'],
        ]);

        $ticket = SoporteTicket::create([
            'negocio_id' => $negocioId,
            'usuario_id' => $user->id,
            'asunto'     => trim($validated['asunto']),
            'categoria'  => $validated['categoria'],
            'prioridad'  => $validated['prioridad'],
            'estado'     => 'abierto',
        ]);

        SoporteMensaje::create([
            'ticket_id'     => $ticket->id,
            'usuario_id'    => $user->id,
            'es_superadmin' => false,
            'mensaje'       => trim($validated['mensaje']),
        ]);

        AuditoriaService::registrar(
            'crear_ticket_soporte_cliente',
            'soporte_tickets',
            $ticket->id,
            $negocioId,
            null,
            ['asunto' => $ticket->asunto, 'prioridad' => $ticket->prioridad],
            'Ticket reportado por cliente desde el POS'
        );

        return response()->json([
            'success' => true,
            'message' => 'Tu reporte fue enviado al equipo de soporte.',
            'ticket'  => $ticket->load(['usuario:id,nombre,username', 'ultimoMensaje']),
        ], 201);
    }

    /**
     * Ver el detalle y mensajes de un ticket del restaurante.
     */
    public function show(Request $request, $id)
    {
        $user = $request->user();
        $negocioId = $user->negocio_id ?? 1;

        $ticket = SoporteTicket::with([
            'usuario:id,nombre,username',
            'mensajes.usuario:id,nombre,username,rol'
        ])
            ->where('id', $id)
            ->where('negocio_id', $negocioId)
            ->first();

        if (!$ticket) {
            return response()->json(['message' => 'Ticket no encontrado'], 404);
        }

        return response()->json($ticket);
    }

    /**
     * Responder en un ticket abierto desde el restaurante.
     */
    public function responder(Request $request, $id)
    {
        $user = $request->user();
        $negocioId = $user->negocio_id ?? 1;

        $ticket = SoporteTicket::where('id', $id)
            ->where('negocio_id', $negocioId)
            ->first();

        if (!$ticket) {
            return response()->json(['message' => 'Ticket no encontrado'], 404);
        }

        $validated = $request->validate([
            'mensaje' => ['required', 'string', 'max:2000'],
        ]);

        $mensaje = SoporteMensaje::create([
            'ticket_id'     => $ticket->id,
            'usuario_id'    => $user->id,
            'es_superadmin' => false,
            'mensaje'       => trim($validated['mensaje']),
        ]);

        if (in_array($ticket->estado, ['esperando_respuesta', 'resuelto', 'cerrado'], true)) {
            $ticket->estado = 'abierto';
            $ticket->save();
        }

        return response()->json([
            'success' => true,
            'message' => 'Respuesta enviada al soporte.',
            'data'    => $mensaje->load('usuario:id,nombre,username,rol'),
        ], 201);
    }
}
