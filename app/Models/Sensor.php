<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Sensor extends Model
{
    use HasFactory;

    protected $table = 'sensores';

    protected $fillable = [
        'planta_id',
        'sensor_id',
        'tipo',
        'ubicacion',
        'activo',
    ];

    public function planta()
    {
        return $this->belongsTo(Planta::class, 'planta_id');
    }

    public function lecturas()
    {
        return $this->hasMany(LecturaSensor::class, 'sensor_id');
    }

    public function ultimaLectura()
    {
        return $this->hasOne(LecturaSensor::class, 'sensor_id')->latestOfMany();
    }

    // Accessor para el valor actual del sensor
    public function getValorActualAttribute()
    {
        return $this->ultimaLectura ? $this->ultimaLectura->valor : null;
    }
}