<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up()
    {
        Schema::create('sensores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('planta_id')->constrained('plantas')->onDelete('cascade');
            $table->string('sensor_id')->unique();
            $table->string('tipo'); // humedad, luz, temperatura
            $table->string('ubicacion');
            $table->boolean('activo')->default(true);
            $table->timestamps();
        });
    }

    public function down()
    {
        Schema::dropIfExists('sensores');
    }
};