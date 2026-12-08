<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Columnas de descuentos y anulación auditada en ventas
        Schema::table('ventas', function (Blueprint $table) {
            if (!Schema::hasColumn('ventas', 'subtotal')) {
                $table->decimal('subtotal', 10, 2)->default(0.00)->after('total');
            }
            if (!Schema::hasColumn('ventas', 'descuento')) {
                $table->decimal('descuento', 10, 2)->default(0.00)->after('subtotal');
            }
            if (!Schema::hasColumn('ventas', 'tipo_descuento')) {
                $table->string('tipo_descuento', 30)->default('ninguno')->after('descuento');
            }
            if (!Schema::hasColumn('ventas', 'motivo_descuento')) {
                $table->string('motivo_descuento', 191)->nullable()->after('tipo_descuento');
            }
            if (!Schema::hasColumn('ventas', 'estado')) {
                $table->enum('estado', ['completada', 'anulada'])->default('completada')->after('motivo_descuento');
            }
            if (!Schema::hasColumn('ventas', 'anulado_por')) {
                $table->unsignedBigInteger('anulado_por')->nullable()->after('estado');
            }
            if (!Schema::hasColumn('ventas', 'motivo_anulacion')) {
                $table->string('motivo_anulacion', 255)->nullable()->after('anulado_por');
            }
            if (!Schema::hasColumn('ventas', 'anulado_en')) {
                $table->timestamp('anulado_en')->nullable()->after('motivo_anulacion');
            }
            if (!Schema::hasColumn('ventas', 'cierre_caja_id')) {
                $table->unsignedBigInteger('cierre_caja_id')->nullable()->after('anulado_en');
            }
        });

        // 2. Columnas ampliadas de desglose en cierres_caja
        Schema::table('cierres_caja', function (Blueprint $table) {
            if (!Schema::hasColumn('cierres_caja', 'total_ventas_efectivo')) {
                $table->decimal('total_ventas_efectivo', 10, 2)->default(0.00)->after('monto_inicial');
            }
            if (!Schema::hasColumn('cierres_caja', 'total_ventas_qr')) {
                $table->decimal('total_ventas_qr', 10, 2)->default(0.00)->after('total_ventas_efectivo');
            }
            if (!Schema::hasColumn('cierres_caja', 'total_ingresos_extra')) {
                $table->decimal('total_ingresos_extra', 10, 2)->default(0.00)->after('total_ventas_qr');
            }
            if (!Schema::hasColumn('cierres_caja', 'total_egresos_gastos')) {
                $table->decimal('total_egresos_gastos', 10, 2)->default(0.00)->after('total_ingresos_extra');
            }
            if (!Schema::hasColumn('cierres_caja', 'notas')) {
                $table->text('notas')->nullable()->after('diferencia');
            }
        });

        // 3. Tabla para movimientos de caja chica (gastos / ingresos)
        if (!Schema::hasTable('caja_movimientos')) {
            Schema::create('caja_movimientos', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('negocio_id')->index();
                $table->unsignedBigInteger('cierre_caja_id')->index();
                $table->unsignedBigInteger('usuario_id')->index();
                $table->enum('tipo', ['egreso', 'ingreso'])->default('egreso');
                $table->decimal('monto', 10, 2);
                $table->string('motivo', 191);
                $table->string('comprobante_nro', 50)->nullable();
                $table->timestamp('fecha')->useCurrent();

                $table->index(['negocio_id', 'cierre_caja_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('caja_movimientos');
    }
};
