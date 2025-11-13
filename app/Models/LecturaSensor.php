<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class LecturaSensor extends Model
{
    use HasFactory;

    protected $table = 'lecturas_sensores';

    protected $fillable = [
        'sensor_id',
        'valor',
        'fecha_lectura',
    ];

    protected $casts = [
        'fecha_lectura' => 'datetime',
        'valor' => 'decimal:2',
    ];

    public function sensor()
    {
        return $this->belongsTo(Sensor::class, 'sensor_id');
    }
}