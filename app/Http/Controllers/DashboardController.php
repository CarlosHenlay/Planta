<?php

namespace App\Http\Controllers;

use App\Models\Planta;
use App\Models\EventoRiego;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    /**
     * Obtener datos para el dashboard principal
     */
    public function index()
    {
        try {
            $totalPlantas = Planta::count();
            $plantasSaludables = Planta::where('estado', 'saludable')->count();
            $plantasAdvertencia = Planta::where('estado', 'advertencia')->count();
            $plantasCriticas = Planta::where('estado', 'critico')->count();

            // Calcular plantas que necesitan riego
            $plantasNecesitanRiego = 0;
            $plantas = Planta::all();
            foreach ($plantas as $planta) {
                if ($planta->necesitaRiego()) {
                    $plantasNecesitanRiego++;
                }
            }

            $actividadReciente = EventoRiego::with('planta')
                ->latest()
                ->limit(5)
                ->get();

            return response()->json([
                'estadisticas' => [
                    'total_plantas' => $totalPlantas,
                    'plantas_saludables' => $plantasSaludables,
                    'plantas_advertencia' => $plantasAdvertencia,
                    'plantas_criticas' => $plantasCriticas,
                    'plantas_necesitan_riego' => $plantasNecesitanRiego,
                    'porcentaje_saludables' => $totalPlantas > 0 ? round(($plantasSaludables / $totalPlantas) * 100, 2) : 0,
                ],
                'actividad_reciente' => $actividadReciente,
                'plantas' => $plantas->map(function($planta) {
                    return [
                        'id' => $planta->id,
                        'nombre' => $planta->nombre,
                        'estado' => $planta->estado,
                        'humedad_actual' => $planta->humedad_actual,
                        'luz_actual' => $planta->luz_actual,
                        'proximo_riego' => $planta->proximo_riego,
                        'necesita_riego' => $planta->necesitaRiego(),
                    ];
                })
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'error' => 'Error al cargar el dashboard',
                'mensaje' => $e->getMessage()
            ], 500);
        }
    }
}