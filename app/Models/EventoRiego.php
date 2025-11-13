<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class EventoRiego extends Model
{
    use HasFactory;

    protected $table = 'eventos_riego';

    protected $fillable = [
        'planta_id',
        'tipo',
        'cantidad_agua_ml',
        'fecha_riego',
    ];

    protected $casts = [
        'fecha_riego' => 'datetime',
        'cantidad_agua_ml' => 'integer',
    ];

    public function planta()
    {
        return $this->belongsTo(Planta::class, 'planta_id');
    }

    // Accessor para mostrar el tipo de riego de forma legible
    public function getTipoLegibleAttribute()
    {
        return $this->tipo === 'automatico' ? 'Automático' : 'Manual';
    }
}