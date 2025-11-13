<?php

namespace App\Http\Controllers;

use App\Models\Sensor;
use App\Models\Planta;
use App\Models\LecturaSensor;
use Illuminate\Http\Request;

class SensorController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        try {
            $sensores = Sensor::with(['planta', 'ultimaLectura'])->get();
            
            return response()->json([
                'success' => true,
                'data' => $sensores,
                'count' => $sensores->count(),
                'message' => 'Sensores obtenidos exitosamente'
            ]);
            
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'error' => 'Error al obtener sensores: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Display the specified resource.
     */
    public function show($id)
    {
        try {
            $sensor = Sensor::with(['planta', 'lecturas' => function($query) {
                $query->latest()->limit(10);
            }])->find($id);
            
            if (!$sensor) {
                return response()->json([
                    'success' => false,
                    'error' => 'Sensor no encontrado'
                ], 404);
            }
            
            return response()->json([
                'success' => true,
                'data' => $sensor,
                'message' => 'Sensor obtenido exitosamente'
            ]);
            
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'error' => 'Error al obtener el sensor: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Obtener sensores por planta
     */
    public function porPlanta($plantaId)
    {
        try {
            $planta = Planta::find($plantaId);
            
            if (!$planta) {
                return response()->json([
                    'success' => false,
                    'error' => 'Planta no encontrada'
                ], 404);
            }

            $sensores = Sensor::with(['ultimaLectura'])
                ->where('planta_id', $plantaId)
                ->get();
            
            return response()->json([
                'success' => true,
                'planta' => $planta->nombre,
                'data' => $sensores,
                'count' => $sensores->count(),
                'message' => 'Sensores de la planta obtenidos exitosamente'
            ]);
            
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'error' => 'Error al obtener sensores: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Almacenar lectura de sensor
     */
    public function almacenarLectura(Request $request)
    {
        try {
            $validated = $request->validate([
                'sensor_id' => 'required|string',
                'valor' => 'required|numeric',
                'fecha_lectura' => 'required|date'
            ]);

            $sensor = Sensor::where('sensor_id', $validated['sensor_id'])->first();

            if (!$sensor) {
                return response()->json([
                    'success' => false,
                    'error' => 'Sensor no encontrado'
                ], 404);
            }

            $lectura = LecturaSensor::create([
                'sensor_id' => $sensor->id,
                'valor' => $validated['valor'],
                'fecha_lectura' => $validated['fecha_lectura']
            ]);

            return response()->json([
                'success' => true,
                'data' => $lectura,
                'message' => 'Lectura almacenada exitosamente'
            ], 201);
            
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'error' => 'Error al almacenar lectura: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Obtener lecturas de un sensor
     */
    public function obtenerLecturas($id, Request $request)
    {
        try {
            $sensor = Sensor::find($id);
            
            if (!$sensor) {
                return response()->json([
                    'success' => false,
                    'error' => 'Sensor no encontrado'
                ], 404);
            }

            $limit = $request->get('limit', 50);
            $lecturas = LecturaSensor::where('sensor_id', $id)
                ->orderBy('fecha_lectura', 'desc')
                ->limit($limit)
                ->get();
            
            return response()->json([
                'success' => true,
                'sensor' => $sensor->sensor_id,
                'tipo' => $sensor->tipo,
                'data' => $lecturas,
                'count' => $lecturas->count(),
                'message' => 'Lecturas del sensor obtenidas exitosamente'
            ]);
            
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'error' => 'Error al obtener lecturas: ' . $e->getMessage()
            ], 500);
        }
    }
}