<?php

namespace Database\Seeders;

use App\Models\Planta;
use App\Models\Sensor;
use App\Models\EventoRiego;
use App\Models\LecturaSensor;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Carbon;

class PlantasTableSeeder extends Seeder
{
    public function run(): void
    {
        // Método seguro sin truncate para evitar errores de foreign keys
        $this->command->info('🧹 Limpiando datos existentes...');
        
        // Eliminar en el orden correcto para evitar errores de foreign keys
        LecturaSensor::query()->delete();
        EventoRiego::query()->delete();
        Sensor::query()->delete();
        Planta::query()->delete();

        // Reiniciar los auto-incrementos
        DB::statement('ALTER TABLE plantas AUTO_INCREMENT = 1;');
        DB::statement('ALTER TABLE sensores AUTO_INCREMENT = 1;');
        DB::statement('ALTER TABLE eventos_riego AUTO_INCREMENT = 1;');
        DB::statement('ALTER TABLE lecturas_sensores AUTO_INCREMENT = 1;');

        $this->command->info('🌱 Creando plantas de ejemplo...');

        // Crear plantas de ejemplo
        $plantas = [
            [
                'nombre' => 'Albahaca',
                'especie' => 'Ocimum basilicum',
                'descripcion' => 'Planta aromática utilizada en cocina. Requiere luz solar directa y riego regular.',
                'imagen_url' => 'https://images.unsplash.com/photo-1598793529338-2d21aac1c66f?ixlib=rb-4.0.3&auto=format&fit=crop&w=1170&q=80',
                'estado' => 'saludable',
                'humedad_optima_min' => 60,
                'humedad_optima_max' => 80,
                'luz_optima_min' => 70,
                'luz_optima_max' => 90,
                'frecuencia_riego_horas' => 48,
            ],
            [
                'nombre' => 'Suculenta',
                'especie' => 'Echeveria elegans',
                'descripcion' => 'Planta resistente que almacena agua en sus hojas. Ideal para principiantes.',
                'imagen_url' => 'https://images.unsplash.com/photo-1518531933037-8b63f18d1a62?ixlib=rb-4.0.3&auto=format&fit=crop&w=927&q=80',
                'estado' => 'saludable',
                'humedad_optima_min' => 30,
                'humedad_optima_max' => 50,
                'luz_optima_min' => 50,
                'luz_optima_max' => 80,
                'frecuencia_riego_horas' => 168,
            ]
        ];

        foreach ($plantas as $datosPlanta) {
            $planta = Planta::create($datosPlanta);
            $this->command->info("✅ Planta creada: {$planta->nombre}");

            // Crear sensores para cada planta
            $sensores = [
                ['tipo' => 'humedad', 'ubicacion' => 'Suelo'],
                ['tipo' => 'luz', 'ubicacion' => 'Superior'],
                ['tipo' => 'temperatura', 'ubicacion' => 'Ambiente'],
            ];

            foreach ($sensores as $datosSensor) {
                $sensor = Sensor::create([
                    'planta_id' => $planta->id,
                    'sensor_id' => strtoupper(substr($datosSensor['tipo'], 0, 3)) . '_' . $planta->id . '_001',
                    'tipo' => $datosSensor['tipo'],
                    'ubicacion' => $datosSensor['ubicacion'],
                    'activo' => true,
                ]);
            }

            // Crear evento de riego reciente
            EventoRiego::create([
                'planta_id' => $planta->id,
                'tipo' => 'automatico',
                'cantidad_agua_ml' => 250,
                'fecha_riego' => Carbon::now()->subHours(rand(1, 10)),
            ]);
        }

        $this->command->info('🎉 ¡Datos de ejemplo creados exitosamente!');
        $this->command->info('📊 Total de plantas: ' . Planta::count());
        $this->command->info('📡 Total de sensores: ' . Sensor::count());
        $this->command->info('💧 Total de eventos de riego: ' . EventoRiego::count());
    }
}