<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('sucursales')) {
            Schema::create('sucursales', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('negocio_id')->index();
                $table->string('nombre', 120);
                $table->string('codigo', 30)->nullable();
                $table->string('direccion', 255)->nullable();
                $table->string('ciudad', 100)->nullable();
                $table->string('telefono', 50)->nullable();
                $table->boolean('es_casa_matriz')->default(false);
                $table->boolean('activa')->default(true);
                $table->timestamps();

                $table->foreign('negocio_id')->references('id')->on('negocios')->onDelete('cascade');
            });
        }

        if (!Schema::hasTable('clientes')) {
            Schema::create('clientes', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('negocio_id')->index();
                $table->string('nombre', 150);
                $table->string('nit_ci', 40)->nullable();
                $table->string('telefono', 40)->nullable();
                $table->string('email', 120)->nullable();
                $table->string('direccion', 255)->nullable();
                $table->integer('puntos')->default(0);
                $table->boolean('activo')->default(true);
                $table->timestamps();

                $table->foreign('negocio_id')->references('id')->on('negocios')->onDelete('cascade');
            });
        }

        if (!Schema::hasTable('proveedores')) {
            Schema::create('proveedores', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('negocio_id')->index();
                $table->string('nombre', 150);
                $table->string('nit', 40)->nullable();
                $table->string('contacto', 120)->nullable();
                $table->string('telefono', 40)->nullable();
                $table->string('email', 120)->nullable();
                $table->string('direccion', 255)->nullable();
                $table->boolean('activo')->default(true);
                $table->timestamps();

                $table->foreign('negocio_id')->references('id')->on('negocios')->onDelete('cascade');
            });
        }

        if (!Schema::hasTable('compras')) {
            Schema::create('compras', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('negocio_id')->index();
                $table->unsignedBigInteger('proveedor_id')->nullable()->index();
                $table->unsignedBigInteger('usuario_id')->nullable()->index();
                $table->string('numero_comprobante', 60)->nullable();
                $table->decimal('total', 12, 2)->default(0);
                $table->string('metodo_pago', 30)->default('efectivo');
                $table->text('observaciones')->nullable();
                $table->timestamp('fecha')->useCurrent();
                $table->timestamps();

                $table->foreign('negocio_id')->references('id')->on('negocios')->onDelete('cascade');
                $table->foreign('proveedor_id')->references('id')->on('proveedores')->nullOnDelete();
            });
        }

        if (!Schema::hasTable('compras_detalle')) {
            Schema::create('compras_detalle', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('compra_id')->index();
                $table->unsignedBigInteger('producto_id')->index();
                $table->integer('cantidad');
                $table->decimal('costo_unitario', 12, 2);
                $table->decimal('subtotal', 12, 2);

                $table->foreign('compra_id')->references('id')->on('compras')->onDelete('cascade');
                $table->foreign('producto_id')->references('id')->on('productos')->onDelete('cascade');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('compras_detalle');
        Schema::dropIfExists('compras');
        Schema::dropIfExists('proveedores');
        Schema::dropIfExists('clientes');
        Schema::dropIfExists('sucursales');
    }
};
