
<?php

use App\Http\Controllers\PlantaController;
use App\Http\Controllers\SensorController;
use App\Http\Controllers\RiegoController;
use Illuminate\Support\Facades\Route;

// Rutas básicas de prueba
Route::get('/salud', function () {
    return response()->json([
        'estado' => 'OK',
        'mensaje' => '¡API PlantGuard funcionando!',
        'timestamp' => now()->toDateTimeString(),
        'version' => '1.0.0'
    ]);
});

// Rutas para Plantas
Route::get('/plantas', [PlantaController::class, 'index']);
Route::get('/plantas/{id}', [PlantaController::class, 'show']);
Route::post('/plantas', [PlantaController::class, 'store']);
Route::put('/plantas/{id}', [PlantaController::class, 'update']);
Route::delete('/plantas/{id}', [PlantaController::class, 'destroy']);
Route::post('/plantas/{id}/regar', [PlantaController::class, 'regar']);

// Rutas para Sensores
Route::get('/sensores', [SensorController::class, 'index']);
Route::get('/sensores/{id}', [SensorController::class, 'show']);
Route::get('/sensores/planta/{plantaId}', [SensorController::class, 'porPlanta']);
Route::post('/sensores/lectura', [SensorController::class, 'almacenarLectura']);
Route::get('/sensores/{id}/lecturas', [SensorController::class, 'obtenerLecturas']);

// Nuevas rutas para control de riego
Route::get('/sensores/{sensorId}/comando-riego', [RiegoController::class, 'obtenerComandoRiego']);
Route::post('/sensores/{sensorId}/confirmar-riego', [RiegoController::class, 'confirmarRiegoEjecutado']);
Route::post('/plantas/{plantaId}/activar-riego', [RiegoController::class, 'activarRiegoManual']);

// Ruta de fallback
Route::fallback(function () {
    return response()->json([
        'error' => 'Endpoint no encontrado',
        'mensaje' => 'La ruta solicitada no existe en la API',
        'endpoints_disponibles' => [
            'GET /api/salud',
            'GET /api/plantas',
            'POST /api/plantas',
            'GET /api/plantas/{id}',
            'POST /api/plantas/{id}/activar-riego', // Nueva ruta
            'GET /api/sensores/{sensorId}/comando-riego', // Nueva ruta
            'GET /api/sensores'
        ]
    ], 404);
});