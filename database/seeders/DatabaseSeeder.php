<?php

namespace Database\Seeders;

// Importar todos los seeders que vayas a usar
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            PlantasTableSeeder::class,
            // Agregar más seeders aquí cuando los crees
            // SensoresTableSeeder::class,
            // EventosRiegoSeeder::class,
        ]);
    }
}