<?php

namespace App\Http\Controllers;

use App\Models\Sensor;
use App\Models\Planta;
use App\Models\EventoRiego;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class RiegoController extends Controller
{
    /**
     * Obtener comando de riego para un sensor específico
     * El ESP8266 consulta esta ruta cada 2 segundos
     */
    public function obtenerComandoRiego($sensorId)
    {
        try {
            // Limpiar comandos antiguos periódicamente (10% de probabilidad)
            if (rand(1, 10) === 1) {
                $this->limpiarComandosAntiguos();
            }

            $sensor = Sensor::where('sensor_id', $sensorId)->first();
            
            if (!$sensor) {
                return response()->json([
                    'success' => false,
                    'error' => 'Sensor no encontrado',
                    'regar' => false
                ], 404);
            }

            // Buscar el PRIMER comando no ejecutado (más antiguo primero)
            $comandoPendiente = DB::table('comandos_riego')
                ->where('sensor_id', $sensor->id)
                ->where('ejecutado', false)
                ->where('created_at', '>=', now()->subMinutes(5))
                ->orderBy('created_at', 'asc') // Procesar en orden de llegada
                ->first();

            if ($comandoPendiente) {
                Log::info("Comando de riego enviado a sensor {$sensorId}: ID {$comandoPendiente->id}");

                return response()->json([
                    'success' => true,
                    'regar' => true,
                    'comando_id' => $comandoPendiente->id,
                    'duracion_segundos' => $comandoPendiente->duracion_segundos,
                    'mensaje' => 'Comando de riego pendiente'
                ]);
            }

            // No hay comandos pendientes
            return response()->json([
                'success' => true,
                'regar' => false,
                'mensaje' => 'No hay comandos de riego pendientes'
            ]);

        } catch (\Exception $e) {
            Log::error("Error en obtenerComandoRiego: " . $e->getMessage());
            
            return response()->json([
                'success' => false,
                'error' => 'Error al obtener comando de riego: ' . $e->getMessage(),
                'regar' => false
            ], 500);
        }
    }

    /**
     * Limpiar comandos antiguos de la base de datos
     */
    private function limpiarComandosAntiguos()
    {
        try {
            // Eliminar comandos con más de 10 minutos
            $resultado = DB::table('comandos_riego')
                ->where('created_at', '<', now()->subMinutes(10))
                ->delete();

            Log::info("Comandos antiguos limpiados: " . $resultado);

        } catch (\Exception $e) {
            Log::error("Error limpiando comandos antiguos: " . $e->getMessage());
        }
    }

    /**
     * Confirmar que el riego fue ejecutado por el ESP8266
     */
    public function confirmarRiegoEjecutado(Request $request, $sensorId)
    {
        try {
            $validated = $request->validate([
                'ejecutado' => 'required|boolean',
                'timestamp' => 'required|date'
            ]);

            $sensor = Sensor::where('sensor_id', $sensorId)->first();
            
            if (!$sensor) {
                return response()->json([
                    'success' => false,
                    'error' => 'Sensor no encontrado'
                ], 404);
            }

            // Marcar TODOS los comandos pendientes como ejecutados para este sensor
            $comandosActualizados = DB::table('comandos_riego')
                ->where('sensor_id', $sensor->id)
                ->where('ejecutado', false)
                ->update([
                    'ejecutado' => true,
                    'ejecutado_at' => now(),
                    'updated_at' => now()
                ]);

            // Crear evento de riego en el historial
            $eventoRiego = EventoRiego::create([
                'planta_id' => $sensor->planta_id,
                'tipo' => 'manual',
                'cantidad_agua_ml' => 250, // Cantidad estimada
                'fecha_riego' => now(),
            ]);

            // Actualizar estado de la planta
            $planta = Planta::find($sensor->planta_id);
            if ($planta) {
                $planta->update(['estado' => 'saludable']);
            }

            Log::info("Riego confirmado para sensor {$sensorId}, comandos actualizados: {$comandosActualizados}");

            return response()->json([
                'success' => true,
                'mensaje' => 'Riego confirmado exitosamente',
                'comandos_actualizados' => $comandosActualizados,
                'evento_riego' => $eventoRiego
            ]);

        } catch (\Exception $e) {
            Log::error("Error en confirmarRiegoEjecutado: " . $e->getMessage());
            
            return response()->json([
                'success' => false,
                'error' => 'Error al confirmar riego: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Activar riego manual desde la interfaz web
     */
    public function activarRiegoManual(Request $request, $plantaId)
    {
        try {
            $planta = Planta::find($plantaId);
            
            if (!$planta) {
                return response()->json([
                    'success' => false,
                    'error' => 'Planta no encontrada'
                ], 404);
            }

            // Buscar el sensor de humedad de esta planta
            $sensorHumedad = Sensor::where('planta_id', $plantaId)
                ->where('tipo', 'humedad')
                ->first();

            if (!$sensorHumedad) {
                return response()->json([
                    'success' => false,
                    'error' => 'No se encontró sensor de humedad para esta planta'
                ], 404);
            }

            // Crear comando de riego en la base de datos
            $comandoId = DB::table('comandos_riego')->insertGetId([
                'sensor_id' => $sensorHumedad->id,
                'duracion_segundos' => 5, // 5 segundos de riego
                'ejecutado' => false,
                'created_at' => now(),
                'updated_at' => now()
            ]);

            Log::info("Nuevo comando de riego creado: ID {$comandoId} para planta {$plantaId}");

            return response()->json([
                'success' => true,
                'mensaje' => 'Comando de riego enviado al ESP8266',
                'comando_id' => $comandoId,
                'planta' => $planta->nombre,
                'sensor' => $sensorHumedad->sensor_id,
                'duracion' => '5 segundos'
            ]);

        } catch (\Exception $e) {
            Log::error("Error en activarRiegoManual: " . $e->getMessage());
            
            return response()->json([
                'success' => false,
                'error' => 'Error al activar riego: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Obtener historial de comandos de riego
     */
    public function obtenerHistorialComandos($plantaId)
    {
        try {
            $planta = Planta::find($plantaId);
            
            if (!$planta) {
                return response()->json([
                    'success' => false,
                    'error' => 'Planta no encontrada'
                ], 404);
            }

            $comandos = DB::table('comandos_riego')
                ->join('sensores', 'comandos_riego.sensor_id', '=', 'sensores.id')
                ->where('sensores.planta_id', $plantaId)
                ->select('comandos_riego.*', 'sensores.sensor_id')
                ->orderBy('comandos_riego.created_at', 'desc')
                ->limit(50)
                ->get();

            return response()->json([
                'success' => true,
                'data' => $comandos,
                'count' => $comandos->count()
            ]);

        } catch (\Exception $e) {
            Log::error("Error en obtenerHistorialComandos: " . $e->getMessage());
            
            return response()->json([
                'success' => false,
                'error' => 'Error al obtener historial: ' . $e->getMessage()
            ], 500);
        }
    }
}