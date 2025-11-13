<?php

namespace App\Http\Controllers;

use App\Models\Planta;
use App\Models\EventoRiego;
use Illuminate\Http\Request;

class PlantaController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $plantas = Planta::with(['sensores', 'eventosRiego' => function($query) {
            $query->latest()->limit(5);
        }])->get();

        return response()->json([
            'plantas' => $plantas->map(function ($planta) {
                return [
                    'id' => $planta->id,
                    'nombre' => $planta->nombre,
                    'especie' => $planta->especie,
                    'descripcion' => $planta->descripcion,
                    'imagen_url' => $planta->imagen_url,
                    'estado' => $planta->estado,
                    'humedad_actual' => $planta->humedad_actual,
                    'luz_actual' => $planta->luz_actual,
                    'temperatura_actual' => $planta->temperatura_actual,
                    'ultimo_riego' => $planta->ultimoRiego?->fecha_riego,
                    'proximo_riego' => $planta->proximo_riego,
                    'estado_riego' => $planta->estado_riego,
                    'progreso_humedad' => $planta->progreso_humedad,
                    'necesita_riego' => $planta->necesitaRiego(),
                    'cantidad_sensores' => $planta->sensores->count(),
                ];
            })
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validado = $request->validate([
            'nombre' => 'required|string|max:255',
            'especie' => 'required|string|max:255',
            'descripcion' => 'required|string',
            'imagen_url' => 'required|url',
            'humedad_optima_min' => 'required|integer|min:0|max:100',
            'humedad_optima_max' => 'required|integer|min:0|max:100',
            'luz_optima_min' => 'required|integer|min:0|max:100',
            'luz_optima_max' => 'required|integer|min:0|max:100',
            'frecuencia_riego_horas' => 'required|integer|min:1',
        ]);

        $planta = Planta::create($validado);

        return response()->json([
            'mensaje' => 'Planta creada exitosamente',
            'planta' => $planta
        ], 201);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $planta = Planta::with(['sensores.lecturas' => function($query) {
            $query->where('fecha_lectura', '>=', now()->subDays(1))->orderBy('fecha_lectura');
        }, 'eventosRiego' => function($query) {
            $query->latest()->limit(10);
        }])->findOrFail($id);

        return response()->json([
            'planta' => $planta,
            'datos_sensores' => $planta->sensores->map(function ($sensor) {
                return [
                    'id' => $sensor->id,
                    'tipo' => $sensor->tipo,
                    'ubicacion' => $sensor->ubicacion,
                    'activo' => $sensor->activo,
                    'valor_actual' => $sensor->valor_actual,
                    'lecturas_recientes' => $sensor->lecturas->take(50)
                ];
            }),
            'historial_riego' => $planta->eventosRiego
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $planta = Planta::findOrFail($id);
        
        $validado = $request->validate([
            'nombre' => 'sometimes|string|max:255',
            'especie' => 'sometimes|string|max:255',
            'descripcion' => 'sometimes|string',
            'imagen_url' => 'sometimes|url',
            'humedad_optima_min' => 'sometimes|integer|min:0|max:100',
            'humedad_optima_max' => 'sometimes|integer|min:0|max:100',
            'luz_optima_min' => 'sometimes|integer|min:0|max:100',
            'luz_optima_max' => 'sometimes|integer|min:0|max:100',
            'frecuencia_riego_horas' => 'sometimes|integer|min:1',
        ]);

        $planta->update($validado);

        return response()->json([
            'mensaje' => 'Planta actualizada exitosamente',
            'planta' => $planta
        ]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(string $id)
    {
        $planta = Planta::findOrFail($id);
        $planta->delete();

        return response()->json([
            'mensaje' => 'Planta eliminada exitosamente'
        ]);
    }

    /**
     * Riego manual de una planta
     */
    public function regar(string $id)
    {
        $planta = Planta::findOrFail($id);

        $eventoRiego = EventoRiego::create([
            'planta_id' => $planta->id,
            'tipo' => 'manual',
            'cantidad_agua_ml' => 250,
            'fecha_riego' => now(),
        ]);

        // Actualizar estado de la planta
        $planta->update(['estado' => 'saludable']);

        return response()->json([
            'mensaje' => 'Riego realizado exitosamente',
            'evento_riego' => $eventoRiego
        ]);
    }

    /**
     * Dashboard con estadísticas
     */
    public function dashboard()
    {
        $plantas = Planta::with(['sensores'])->get();

        $datosDashboard = [
            'total_plantas' => $plantas->count(),
            'plantas_saludables' => $plantas->where('estado', 'saludable')->count(),
            'plantas_advertencia' => $plantas->where('estado', 'advertencia')->count(),
            'plantas_criticas' => $plantas->where('estado', 'critico')->count(),
            'plantas' => $plantas->map(function ($planta) {
                return [
                    'id' => $planta->id,
                    'nombre' => $planta->nombre,
                    'estado' => $planta->estado,
                    'humedad_actual' => $planta->humedad_actual,
                    'luz_actual' => $planta->luz_actual,
                    'proximo_riego' => $planta->proximo_riego,
                    'estado_riego' => $planta->estado_riego,
                    'necesita_riego' => $planta->necesitaRiego(),
                ];
            }),
            'actividad_reciente' => EventoRiego::with('planta')
                ->latest()
                ->limit(5)
                ->get()
        ];

        return response()->json($datosDashboard);
    }

    /**
     * Plantas que necesitan riego
     */
    public function necesidadesRiego()
    {
        $plantas = Planta::with(['sensores'])->get();
        
        $plantasNecesitanRiego = $plantas->filter(function ($planta) {
            return $planta->necesitaRiego();
        });

        return response()->json([
            'plantas_necesitan_riego' => $plantasNecesitanRiego->values(),
            'total' => $plantasNecesitanRiego->count()
        ]);
    }
}