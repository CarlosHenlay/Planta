<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up()
    {
        Schema::create('lecturas_sensores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sensor_id')->constrained('sensores')->onDelete('cascade');
            $table->decimal('valor', 8, 2);
            $table->timestamp('fecha_lectura');
            $table->timestamps();
        });
    }

    public function down()
    {
        Schema::dropIfExists('lecturas_sensores');
    }
};