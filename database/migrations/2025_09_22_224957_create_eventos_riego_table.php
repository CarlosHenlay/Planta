<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up()
    {
        Schema::create('eventos_riego', function (Blueprint $table) {
            $table->id();
            $table->foreignId('planta_id')->constrained('plantas')->onDelete('cascade');
            $table->enum('tipo', ['automatico', 'manual']);
            $table->integer('cantidad_agua_ml');
            $table->timestamp('fecha_riego');
            $table->timestamps();
        });
    }

    public function down()
    {
        Schema::dropIfExists('eventos_riego');
    }
};