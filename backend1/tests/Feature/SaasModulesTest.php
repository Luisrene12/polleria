<?php

namespace Tests\Feature;

use App\Models\Negocio;
use App\Models\Plan;
use App\Models\Producto;
use App\Models\Sucursal;
use App\Models\Suscripcion;
use App\Models\Usuario;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SaasModulesTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_tenant_branding_resolves_by_slug(): void
    {
        $slug = 'churrasqueria-test-' . uniqid();
        Negocio::create([
            'nombre_comercial' => 'Churrasquería Manu',
            'email'            => 'manu-' . uniqid() . '@churrasqueria.bo',
            'slug'             => $slug,
            'color_tema'       => '#10b981',
            'slogan'           => 'Las mejores carnes',
            'estado'           => 'activo',
        ]);

        $response = $this->getJson('/api/public/tenant-branding?slug=' . $slug);

        $response->assertOk()
            ->assertJsonFragment([
                'nombre_comercial' => 'Churrasquería Manu',
                'slug'             => $slug,
                'color_tema'       => '#10b981',
            ]);
    }

    public function test_expired_subscription_past_grace_auto_suspends_and_blocks_pos(): void
    {
        $plan = Plan::create([
            'nombre'            => 'Plan Básico',
            'precio'            => 150,
            'moneda'            => 'BOB',
            'frecuencia'        => 'mensual',
            'limite_usuarios'   => 3,
            'limite_sucursales' => 1,
            'activo'            => true,
        ]);

        $negocio = Negocio::create([
            'nombre_comercial' => 'Pollería Morosa',
            'email'            => 'morosa@polleria.bo',
            'slug'             => 'morosa',
            'estado'           => 'activo',
        ]);

        Suscripcion::create([
            'negocio_id'   => $negocio->id,
            'plan_id'      => $plan->id,
            'fecha_inicio' => Carbon::today()->subDays(45),
            'fecha_fin'    => Carbon::today()->subDays(10),
            'dias_gracia'  => 5,
            'estado'       => 'activa',
        ]);

        $admin = Usuario::create([
            'negocio_id' => $negocio->id,
            'nombre'     => 'Admin Moroso',
            'username'   => 'admin_moroso',
            'pin_hash'   => Hash::make('1234'),
            'rol'        => 'admin',
            'activo'     => 1,
            'creado_en'  => now(),
        ]);

        $this->artisan('saas:suspender-morosos')->assertExitCode(0);

        $this->assertEquals('suspendido', $negocio->fresh()->estado);

        Sanctum::actingAs($admin);
        $this->getJson('/api/productos')->assertStatus(403)->assertJson(['suspended' => true]);
    }

    public function test_sucursal_respects_plan_limit_and_compra_updates_stock(): void
    {
        $plan = Plan::create([
            'nombre'            => 'Plan Básico',
            'precio'            => 150,
            'moneda'            => 'BOB',
            'frecuencia'        => 'mensual',
            'limite_usuarios'   => 3,
            'limite_sucursales' => 1,
            'activo'            => true,
        ]);

        $negocio = Negocio::create([
            'nombre_comercial' => 'Pollería Test',
            'email'            => 'test@polleria.bo',
            'slug'             => 'test-pos',
            'estado'           => 'activo',
        ]);

        Suscripcion::create([
            'negocio_id'   => $negocio->id,
            'plan_id'      => $plan->id,
            'fecha_inicio' => Carbon::today(),
            'fecha_fin'    => Carbon::today()->addDays(30),
            'dias_gracia'  => 5,
            'estado'       => 'activa',
        ]);

        $admin = Usuario::create([
            'negocio_id' => $negocio->id,
            'nombre'     => 'Admin Test',
            'username'   => 'admin_test',
            'pin_hash'   => Hash::make('1234'),
            'rol'        => 'admin',
            'activo'     => 1,
            'creado_en'  => now(),
        ]);

        $producto = Producto::create([
            'negocio_id'   => $negocio->id,
            'nombre'       => 'Pollo Entero',
            'precio_venta' => 45,
            'costo'        => 25,
            'stock'        => 10,
            'minStock'     => 2,
            'activo'       => 1,
        ]);

        Sanctum::actingAs($admin);

        // 1ra sucursal permitida
        $this->postJson('/api/sucursales', ['nombre' => 'Matriz'])->assertCreated();
        // 2da sucursal bloqueada por limite_sucursales = 1
        $this->postJson('/api/sucursales', ['nombre' => 'Sucursal 2'])->assertStatus(403);

        // Registrar compra suma stock y actualiza costo
        $this->postJson('/api/compras', [
            'numero_comprobante' => 'FAC-001',
            'items' => [
                ['producto_id' => $producto->id, 'cantidad' => 5, 'costo_unitario' => 28.5],
            ],
        ])->assertCreated();

        $producto->refresh();
        $this->assertEquals(15, $producto->stock);
        $this->assertEquals(28.5, $producto->costo);
    }
}
