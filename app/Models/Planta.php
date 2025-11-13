<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Planta extends Model
{
    use HasFactory;

    // Especificar el nombre de la tabla
    protected $table = 'plantas';

    // Campos que se pueden llenar masivamente
    protected $fillable = [
        'nombre',
        'especie',
        'descripcion',
        'imagen_url',
        'estado',
        'humedad_optima_min',
        'humedad_optima_max',
        'luz_optima_min',
        'luz_optima_max',
        'frecuencia_riego_horas',
    ];

    // Casts para los campos
    protected $casts = [
        'humedad_optima_min' => 'integer',
        'humedad_optima_max' => 'integer',
        'luz_optima_min' => 'integer',
        'luz_optima_max' => 'integer',
        'frecuencia_riego_horas' => 'integer',
    ];

    // Relaciones
    public function sensores()
    {
        return $this->hasMany(Sensor::class, 'planta_id');
    }

    public function lecturasSensores()
    {
        return $this->hasManyThrough(LecturaSensor::class, Sensor::class, 'planta_id', 'sensor_id');
    }

    public function eventosRiego()
    {
        return $this->hasMany(EventoRiego::class, 'planta_id')->latest();
    }

    // Accessors (getters) para datos en tiempo real
    public function getHumedadActualAttribute()
    {
        $sensor = $this->sensores()->where('tipo', 'humedad')->first();
        if (!$sensor) return null;

        $lectura = $sensor->lecturas()->latest()->first();
        return $lectura ? $lectura->valor : null;
    }

    public function getLuzActualAttribute()
    {
        $sensor = $this->sensores()->where('tipo', 'luz')->first();
        if (!$sensor) return null;

        $lectura = $sensor->lecturas()->latest()->first();
        return $lectura ? $lectura->valor : null;
    }

    public function getTemperaturaActualAttribute()
    {
        $sensor = $this->sensores()->where('tipo', 'temperatura')->first();
        if (!$sensor) return null;

        $lectura = $sensor->lecturas()->latest()->first();
        return $lectura ? $lectura->valor : null;
    }

    public function getUltimoRiegoAttribute()
    {
        return $this->eventosRiego()->latest()->first();
    }

    public function getProximoRiegoAttribute()
    {
        $ultimoRiego = $this->ultimoRiego;
        if (!$ultimoRiego) return now()->addHours($this->frecuencia_riego_horas);

        return $ultimoRiego->fecha_riego->addHours($this->frecuencia_riego_horas);
    }

    public function getEstadoRiegoAttribute()
    {
        $proximoRiego = $this->proximo_riego;
        $ahora = now();

        if ($proximoRiego <= $ahora) {
            return 'advertencia'; // Necesita riego urgente
        } elseif ($proximoRiego->diffInHours($ahora) <= 2) {
            return 'pronto'; // Próximo riego en menos de 2 horas
        }

        return 'ok';
    }

    // Método para verificar si la planta necesita riego
    public function necesitaRiego()
    {
        return $this->estado_riego === 'advertencia';
    }

    // Método para obtener el progreso de humedad (0-100%)
    public function getProgresoHumedadAttribute()
    {
        if (!$this->humedad_actual) return 0;

        $rango = $this->humedad_optima_max - $this->humedad_optima_min;
        $normalizado = ($this->humedad_actual - $this->humedad_optima_min) / $rango;
        
        return max(0, min(100, round($normalizado * 100)));
    }
}