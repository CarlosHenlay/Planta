
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up()
    {
        Schema::create('comandos_riego', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sensor_id')->constrained('sensores')->onDelete('cascade');
            $table->integer('duracion_segundos')->default(5);
            $table->boolean('ejecutado')->default(false);
            $table->timestamp('ejecutado_at')->nullable();
            $table->timestamps();
            
            $table->index(['sensor_id', 'ejecutado']);
            $table->index('created_at');
        });
    }

    public function down()
    {
        Schema::dropIfExists('comandos_riego');
    }
};