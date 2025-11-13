<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up()
    {
        Schema::create('plantas', function (Blueprint $table) {
            $table->id();
            $table->string('nombre');
            $table->string('especie');
            $table->text('descripcion');
            $table->string('imagen_url');
            $table->enum('estado', ['saludable', 'advertencia', 'critico'])->default('saludable');
            $table->integer('humedad_optima_min');
            $table->integer('humedad_optima_max');
            $table->integer('luz_optima_min');
            $table->integer('luz_optima_max');
            $table->integer('frecuencia_riego_horas');
            $table->timestamps();
        });
    }

    public function down()
    {
        Schema::dropIfExists('plantas');
    }
};