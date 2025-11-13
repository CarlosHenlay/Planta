import { createApp, h } from 'vue';

const App = {
    data() {
        return {
            plantas: [],
            cargando: true,
            filtro: 'todas',
            searchText: '',
            vista: 'galeria',
            error: null,
            debugInfo: 'Iniciando...',
            sidebarAbierta: false,
            vistaActual: 'lista',
            plantaSeleccionada: null,
            intervaloActualizacion: null,
            // NUEVAS PROPIEDADES PARA CREAR PLANTA
            mostrarFormularioNuevaPlanta: false,
            nuevaPlanta: {
                nombre: '',
                especie: '',
                descripcion: '',
                imagen_url: '',
                humedad_optima_min: 40,
                humedad_optima_max: 80,
                luz_optima_min: 40,
                luz_optima_max: 80,
                frecuencia_riego_horas: 24
            },
            enviandoFormulario: false
        }
    },

    computed: {
        plantasFiltradas() {
            let filtered = this.plantas;
            
            if (this.searchText) {
                filtered = filtered.filter(planta => 
                    planta.nombre.toLowerCase().includes(this.searchText.toLowerCase()) ||
                    planta.especie.toLowerCase().includes(this.searchText.toLowerCase())
                );
            }
            
            if (this.filtro !== 'todas') {
                filtered = filtered.filter(planta => planta.estado === this.filtro);
            }
            
            return filtered;
        },

        estadisticas() {
            return {
                total: this.plantas.length,
                saludables: this.plantas.filter(p => p.estado === 'saludable').length,
                advertencia: this.plantas.filter(p => p.estado === 'advertencia').length,
                criticas: this.plantas.filter(p => p.estado === 'critico').length
            };
        }
    },

    methods: {
        async cargarPlantas() {
            this.cargando = true;
            this.error = null;
            this.debugInfo = 'Iniciando carga...';
            
            try {
                console.log('🔄 Haciendo fetch a /api/plantas...');
                
                const response = await fetch('http://localhost:8000/api/plantas', {
                    method: 'GET',
                    headers: {
                        'Accept': 'application/json',
                        'Content-Type': 'application/json',
                    }
                });
                
                console.log('📡 Status:', response.status, 'OK:', response.ok);
                this.debugInfo = `Status: ${response.status}`;
                
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                
                const data = await response.json();
                console.log('✅ Datos parseados:', data);
                
                let plantasData = [];
                if (data.plantas) {
                    plantasData = data.plantas;
                } else if (data.data) {
                    plantasData = data.data;
                } else if (Array.isArray(data)) {
                    plantasData = data;
                }
                
                // Procesar plantas para obtener datos reales de sensores
                this.plantas = await Promise.all(
                    plantasData.map(planta => this.procesarDatosPlanta(planta))
                );
                
                this.debugInfo = `✅ ${this.plantas.length} plantas cargadas`;
                
            } catch (error) {
                console.error('❌ Error:', error);
                this.error = `Error: ${error.message}`;
                this.debugInfo = '❌ Error cargando datos';
                // Usar datos de demo
                this.plantas = this.getDatosDemo();
            } finally {
                this.cargando = false;
                console.log('🏁 Carga completada');
            }
        },

        async procesarDatosPlanta(planta) {
            try {
                // Obtener datos reales de sensores para esta planta
                const datosReales = await this.obtenerDatosSensoresReales(planta.id);
                
                return {
                    ...planta,
                    humedad_actual: datosReales.humedad,
                    luz_actual: datosReales.luz,
                    estado: this.calcularEstadoPlanta(datosReales.humedad, datosReales.luz, planta),
                    necesita_riego: datosReales.humedad < (planta.humedad_optima_min || 40),
                    proximo_riego: this.calcularProximoRiego(datosReales.humedad, planta)
                };
            } catch (error) {
                console.error(`Error procesando planta ${planta.id}:`, error);
                return {
                    ...planta,
                    humedad_actual: 50,
                    luz_actual: 50,
                    estado: 'saludable',
                    necesita_riego: false,
                    proximo_riego: 'En 1-2 días'
                };
            }
        },

        async obtenerDatosSensoresReales(plantaId) {
            try {
                // Obtener sensores de la planta
                const response = await fetch(`http://localhost:8000/api/sensores/planta/${plantaId}`);
                if (!response.ok) {
                    return { humedad: 50, luz: 50 };
                }

                const data = await response.json();
                const sensores = data.data || [];

                let humedadActual = 50;
                let luzActual = 50;

                // Buscar lecturas más recientes de cada sensor
                for (const sensor of sensores) {
                    if (sensor.tipo === 'humedad' && sensor.ultima_lectura) {
                        humedadActual = sensor.ultima_lectura.valor;
                    } else if (sensor.tipo === 'luz' && sensor.ultima_lectura) {
                        luzActual = sensor.ultima_lectura.valor;
                    }
                }

                return {
                    humedad: Math.round(humedadActual),
                    luz: Math.round(luzActual)
                };

            } catch (error) {
                console.error('Error obteniendo datos de sensores:', error);
                return { humedad: 50, luz: 50 };
            }
        },

        calcularEstadoPlanta(humedad, luz, planta) {
            const humedadMin = planta.humedad_optima_min || 40;
            const humedadMax = planta.humedad_optima_max || 80;
            const luzMin = planta.luz_optima_min || 40;
            const luzMax = planta.luz_optima_max || 80;

            if (humedad < humedadMin * 0.6 || luz < luzMin * 0.6) {
                return 'critico';
            } else if (humedad < humedadMin || humedad > humedadMax || luz < luzMin || luz > luzMax) {
                return 'advertencia';
            } else {
                return 'saludable';
            }
        },

        calcularProximoRiego(humedadActual, planta) {
            const humedadMinima = planta.humedad_optima_min || 40;
            
            if (humedadActual < humedadMinima * 0.7) {
                return '¡Regar ahora!';
            } else if (humedadActual < humedadMinima * 0.8) {
                return 'En 2-4 horas';
            } else if (humedadActual < humedadMinima) {
                return 'En 6-8 horas';
            } else {
                return 'En 1-2 días';
            }
        },

        async cargarDetallesPlanta(plantaId) {
            try {
                console.log(`🔄 Cargando detalles de planta ID: ${plantaId}`);
                
                // Cargar datos principales de la planta
                const response = await fetch(`http://localhost:8000/api/plantas/${plantaId}`);
                
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                
                const data = await response.json();
                const plantaBase = data.planta || data; // Manejo de posibles estructuras de respuesta
                
                // Obtener datos reales de sensores y sensores detallados en paralelo
                const [datosReales, sensoresDetallados] = await Promise.all([
                    this.obtenerDatosSensoresReales(plantaId),
                    this.obtenerSensoresDetallados(plantaId)
                ]);

                const detallesCompletos = {
                    ...plantaBase,
                    datos_sensores: sensoresDetallados,
                    historial_riego: data.historial_riego || [],
                    estadisticas: this.calcularEstadisticasPlanta(plantaBase, sensoresDetallados),
                    recomendaciones: this.generarRecomendacionesAvanzadas(plantaBase, datosReales),
                    rangos_optimos: {
                        humedad: {
                            min: plantaBase.humedad_optima_min,
                            max: plantaBase.humedad_optima_max,
                            actual: datosReales.humedad
                        },
                        luz: {
                            min: plantaBase.luz_optima_min,
                            max: plantaBase.luz_optima_max,
                            actual: datosReales.luz
                        }
                    },
                    humedad_actual: datosReales.humedad,
                    luz_actual: datosReales.luz,
                    estado: this.calcularEstadoPlanta(datosReales.humedad, datosReales.luz, plantaBase),
                    necesita_riego: datosReales.humedad < (plantaBase.humedad_optima_min || 40),
                    proximo_riego: this.calcularProximoRiego(datosReales.humedad, plantaBase)
                };

                return detallesCompletos;
                
            } catch (error) {
                console.error('❌ Error cargando detalles:', error);
                return this.getDetallesDemo(plantaId);
            }
        },

        async obtenerSensoresDetallados(plantaId) {
            try {
                const response = await fetch(`http://localhost:8000/api/sensores/planta/${plantaId}`);
                if (!response.ok) return [];

                const data = await response.json();
                const sensores = data.data || [];

                // Para cada sensor, obtener sus lecturas recientes
                const sensoresConLecturas = await Promise.all(
                    sensores.map(async (sensor) => {
                        try {
                            const responseLecturas = await fetch(`http://localhost:8000/api/sensores/${sensor.id}/lecturas?limit=5`);
                            if (responseLecturas.ok) {
                                const dataLecturas = await responseLecturas.json();
                                sensor.lecturas_recientes = dataLecturas.data || [];
                            }
                        } catch (error) {
                            console.error(`Error obteniendo lecturas para sensor ${sensor.id}:`, error);
                            sensor.lecturas_recientes = [];
                        }
                        return sensor;
                    })
                );

                return sensoresConLecturas;
            } catch (error) {
                console.error('Error obteniendo sensores detallados:', error);
                return [];
            }
        },

        calcularEstadisticasPlanta(planta, sensores) {
            let totalHumedad = 0;
            let totalLuz = 0;
            let countHumedad = 0;
            let countLuz = 0;
            
            sensores.forEach(sensor => {
                if (sensor.lecturas_recientes && sensor.lecturas_recientes.length > 0) {
                    sensor.lecturas_recientes.forEach(lectura => {
                        if (sensor.tipo === 'humedad') {
                            totalHumedad += lectura.valor;
                            countHumedad++;
                        }
                        if (sensor.tipo === 'luz') {
                            totalLuz += lectura.valor;
                            countLuz++;
                        }
                    });
                }
            });
            
            return {
                promedio_humedad: countHumedad > 0 ? Math.round(totalHumedad / countHumedad) : planta.humedad_actual,
                promedio_luz: countLuz > 0 ? Math.round(totalLuz / countLuz) : planta.luz_actual,
                total_lecturas: countHumedad + countLuz,
                cantidad_sensores: sensores.length
            };
        },

        generarRecomendacionesAvanzadas(planta, datosReales) {
            const recomendaciones = [];
            const humedadActual = datosReales.humedad;
            const luzActual = datosReales.luz;
            const humedadMin = planta.humedad_optima_min || 40;
            const humedadMax = planta.humedad_optima_max || 80;
            const luzMin = planta.luz_optima_min || 40;
            const luzMax = planta.luz_optima_max || 80;
            
            if (humedadActual < humedadMin) {
                recomendaciones.push({
                    tipo: 'urgente',
                    icono: 'fa-tint',
                    titulo: 'Humedad baja',
                    mensaje: `La humedad está en ${humedadActual}%, por debajo del mínimo óptimo de ${humedadMin}%`,
                    accion: 'Regar ahora',
                    prioridad: 1
                });
            } else if (humedadActual > humedadMax) {
                recomendaciones.push({
                    tipo: 'advertencia',
                    icono: 'fa-tint',
                    titulo: 'Humedad alta',
                    mensaje: `La humedad está en ${humedadActual}%, por encima del máximo óptimo de ${humedadMax}%`,
                    accion: 'Reducir riego',
                    prioridad: 2
                });
            }
            
            if (luzActual < luzMin) {
                recomendaciones.push({
                    tipo: 'advertencia',
                    icono: 'fa-sun',
                    titulo: 'Luz insuficiente',
                    mensaje: `La luz está en ${luzActual}%, por debajo del mínimo óptimo de ${luzMin}%`,
                    accion: 'Mover a lugar más iluminado',
                    prioridad: 2
                });
            } else if (luzActual > luzMax) {
                recomendaciones.push({
                    tipo: 'advertencia',
                    icono: 'fa-sun',
                    titulo: 'Luz excesiva',
                    mensaje: `La luz está en ${luzActual}%, por encima del máximo óptimo de ${luzMax}%`,
                    accion: 'Mover a lugar con sombra',
                    prioridad: 2
                });
            }
            
            if (recomendaciones.length === 0) {
                recomendaciones.push({
                    tipo: 'info',
                    icono: 'fa-check',
                    titulo: 'Condiciones óptimas',
                    mensaje: 'La planta se encuentra en condiciones ideales',
                    accion: 'Continuar monitoreo',
                    prioridad: 3
                });
            }
            
            return recomendaciones.sort((a, b) => a.prioridad - b.prioridad);
        },

        async actualizarDatosTiempoReal() {
            try {
                console.log('🔄 Actualizando datos en tiempo real...');
                
                // FIX: La vista principal (lista/galeria) NO debe recargar todas las plantas
                // Simplemente debe actualizar los datos si es necesario (que ya lo hace cargarPlantas)
                if (this.vistaActual === 'lista') {
                    // No hacemos nada si estamos en lista, ya que el intervalo se encarga de esto.
                    // Si se quisiera optimizar, se puede crear una versión ligera de cargarPlantas que solo actualice las propiedades de los sensores y no toda la lista.
                    // Por ahora, el cargarPlantas existente ya está optimizado para refrescar datos.
                    await this.cargarPlantas();
                } else if (this.vistaActual === 'detalle' && this.plantaSeleccionada) {
                    // Solo actualiza los datos de la planta seleccionada
                    const detallesActualizados = await this.cargarDetallesPlanta(this.plantaSeleccionada.id);
                    if (detallesActualizados) {
                        // Usar Object.assign o spread para actualizar, manteniendo las propiedades que renderiza el componente.
                        this.plantaSeleccionada = Object.assign({}, this.plantaSeleccionada, detallesActualizados);
                        console.log('✅ Datos actualizados:', detallesActualizados.humedad_actual + '%');
                    }
                }
            } catch (error) {
                console.log('⚠️ Error en actualización automática:', error.message);
            }
        },

        async verDetallesPlanta(planta) {
            // FIX: Guardamos la planta inicial para mostrarla inmediatamente
            this.plantaSeleccionada = planta; 
            this.vistaActual = 'detalle';
            this.cargando = true; // Mostramos cargando MIENTRAS se cargan los detalles
            
            // Cargamos los detalles completos de la API
            const detalles = await this.cargarDetallesPlanta(planta.id);
            
            // Actualizamos la planta seleccionada con los detalles
            this.plantaSeleccionada = { ...planta, ...detalles };
            this.cargando = false;
        },

        volverALista() {
            this.vistaActual = 'lista';
            this.plantaSeleccionada = null;
            // Opcional: Recargar la lista principal para asegurar la frescura de los datos
            this.cargarPlantas();
        },

        // NUEVOS MÉTODOS PARA CREAR PLANTA
        abrirFormularioNuevaPlanta() {
            this.mostrarFormularioNuevaPlanta = true;
            // Resetear el formulario
            this.nuevaPlanta = {
                nombre: '',
                especie: '',
                descripcion: '',
                imagen_url: '',
                humedad_optima_min: 40,
                humedad_optima_max: 80,
                luz_optima_min: 40,
                luz_optima_max: 80,
                frecuencia_riego_horas: 24
            };
        },

        cerrarFormularioNuevaPlanta() {
            this.mostrarFormularioNuevaPlanta = false;
            this.enviandoFormulario = false;
        },

        async crearNuevaPlanta() {
            // Validación básica
            if (!this.nuevaPlanta.nombre || !this.nuevaPlanta.especie || !this.nuevaPlanta.descripcion) {
                this.mostrarNotificacion('❌ Por favor completa los campos obligatorios', 'error');
                return;
            }

            // Si no hay URL de imagen, generar una por defecto
            if (!this.nuevaPlanta.imagen_url) {
                this.nuevaPlanta.imagen_url = this.generarImagenPorDefecto();
            }

            this.enviandoFormulario = true;

            try {
                console.log('🌱 Creando nueva planta...', this.nuevaPlanta);
                
                const response = await fetch('http://localhost:8000/api/plantas', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                    },
                    body: JSON.stringify(this.nuevaPlanta)
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.message || 'Error al crear la planta');
                }

                const result = await response.json();
                console.log('✅ Planta creada:', result);

                this.mostrarNotificacion('🌱 ¡Planta creada exitosamente!', 'success');
                
                // Cerrar formulario y recargar lista
                this.cerrarFormularioNuevaPlanta();
                await this.cargarPlantas(); // Recargar la lista de plantas
                
            } catch (error) {
                console.error('❌ Error creando planta:', error);
                this.mostrarNotificacion(`❌ Error: ${error.message}`, 'error');
            } finally {
                this.enviandoFormulario = false;
            }
        },

        // NUEVO MÉTODO: ELIMINAR PLANTA
        async eliminarPlanta(plantaId) {
            if (!confirm('¿Estás seguro de que deseas eliminar esta planta? Esta acción es irreversible.')) {
                return;
            }

            try {
                console.log(`🗑️ Eliminando planta ID: ${plantaId}`);
                
                const response = await fetch(`http://localhost:8000/api/plantas/${plantaId}`, {
                    method: 'DELETE',
                    headers: {
                        'Accept': 'application/json',
                    }
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.message || 'Error al eliminar la planta');
                }

                console.log('✅ Planta eliminada exitosamente');
                this.mostrarNotificacion('🗑️ Planta eliminada exitosamente', 'success');

                // Volver a la lista y recargar
                this.volverALista(); 
                
            } catch (error) {
                console.error('❌ Error eliminando planta:', error);
                this.mostrarNotificacion(`❌ Error: ${error.message}`, 'error');
            }
        },

        generarImagenPorDefecto() {
            const especiesImagenes = {
                'rosa': 'https://images.unsplash.com/photo-1518495973549-8c0d6e42934e?w=400&h=300&fit=crop',
                'suculenta': 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=400&h=300&fit=crop',
                'orquídea': 'https://images.unsplash.com/photo-1525310072745-f49212b5ac6d?w=400&h=300&fit=crop',
                'lavanda': 'https://images.unsplash.com/photo-1598791318878-10e76d178023?w=400&h=300&fit=crop',
                'aloe': 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=400&h=300&fit=crop',
                'cactus': 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=400&h=300&fit=crop',
                'albahaca': 'https://images.unsplash.com/photo-1598793529338-2d21aac1c66f?w=400&h=300&fit=crop'
            };

            const especieLower = this.nuevaPlanta.especie.toLowerCase();
            for (const [key, url] of Object.entries(especiesImagenes)) {
                if (especieLower.includes(key)) {
                    return url;
                }
            }

            // Imagen por defecto
            return 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=400&h=300&fit=crop';
        },

        getDatosDemo() {
            return [
                {
                    id: 1,
                    nombre: 'Albahaca hola',
                    especie: 'Ocimum basilicum',
                    descripcion: 'Planta aromática utilizada en cocina mediterránea. Requiere riego regular y mucha luz solar.',
                    imagen_url: 'https://images.unsplash.com/photo-1598793529338-2d21aac1c66f?w=400&h=300&fit=crop',
                    estado: 'saludable',
                    humedad_actual: 65,
                    luz_actual: 70,
                    ubicacion: 'Cocina',
                    humedad_optima_min: 60,
                    humedad_optima_max: 80,
                    luz_optima_min: 50,
                    luz_optima_max: 70,
                    necesita_riego: false,
                    proximo_riego: 'En 1-2 días'
                },
            ];
        },

        getDetallesDemo(plantaId) {
            const baseData = this.getDatosDemo().find(p => p.id === plantaId) || this.getDatosDemo()[0];
            
            return {
                ...baseData,
                datos_sensores: [
                    {
                        id: 1,
                        tipo: 'humedad',
                        ubicacion: 'Suelo',
                        activo: true,
                        valor_actual: baseData.humedad_actual,
                        lecturas_recientes: Array.from({length: 5}, (_, i) => ({
                            valor: baseData.humedad_actual + (Math.random() * 10 - 5),
                            fecha_lectura: new Date(Date.now() - i * 3600000).toISOString()
                        }))
                    },
                    {
                        id: 2,
                        tipo: 'luz',
                        ubicacion: 'Hojas',
                        activo: true,
                        valor_actual: baseData.luz_actual,
                        lecturas_recientes: Array.from({length: 5}, (_, i) => ({
                            valor: baseData.luz_actual + (Math.random() * 10 - 5),
                            fecha_lectura: new Date(Date.now() - i * 3600000).toISOString()
                        }))
                    }
                ],
                historial_riego: [
                    {
                        id: 1,
                        tipo: 'manual',
                        cantidad_agua_ml: 250,
                        fecha_riego: new Date(Date.now() - 86400000).toISOString()
                    }
                ],
                estadisticas: {
                    promedio_humedad: baseData.humedad_actual,
                    promedio_luz: baseData.luz_actual,
                    total_lecturas: 10,
                    cantidad_sensores: 2
                },
                recomendaciones: [
                    {
                        tipo: 'info',
                        icono: 'fa-check',
                        titulo: 'Condiciones óptimas',
                        mensaje: 'La planta se encuentra en condiciones ideales',
                        accion: 'Continuar monitoreo',
                        prioridad: 3
                    }
                ]
            };
        },

        getColorEstado(estado) {
            const colores = {
                'saludable': '#10b981',
                'advertencia': '#f59e0b',
                'critico': '#ef4444'
            };
            return colores[estado] || '#6b7280';
        },

        getIconoEstado(estado) {
            const iconos = {
                'saludable': 'fa-face-smile',
                'advertencia': 'fa-face-meh',
                'critico': 'fa-face-frown'
            };
            return iconos[estado] || 'fa-question';
        },

        async regarPlanta(plantaId) {
            try {
                console.log(`💧 Enviando comando de riego para planta ${plantaId}`);
                
                const response = await fetch(`http://localhost:8000/api/plantas/${plantaId}/activar-riego`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    }
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.error || 'Error en la comunicación con el servidor');
                }

                const result = await response.json();
                console.log('✅ Comando de riego enviado:', result);
                
                this.mostrarNotificacion(
                    `💧 Comando de riego enviado - La bomba se activará en segundos (Duración: ${result.duracion || 5}s)`, 
                    'success'
                );
                
                // Actualizar estado después de 15 segundos (cuando el riego debería haber terminado)
                setTimeout(() => {
                    this.actualizarDatosTiempoReal();
                }, 15000);
                
            } catch (error) {
                console.error('❌ Error al enviar comando de riego:', error);
                this.mostrarNotificacion(`❌ Error: ${error.message}`, 'error');
            }
        },

        mostrarNotificacion(mensaje, tipo) {
            // Crear notificación simple
            const notification = document.createElement('div');
            notification.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 1rem 2rem;
                border-radius: 10px;
                color: white;
                font-weight: 600;
                z-index: 10000;
                background: ${tipo === 'success' ? '#10b981' : '#ef4444'};
                box-shadow: 0 4px 20px rgba(0,0,0,0.2);
            `;
            notification.textContent = mensaje;
            document.body.appendChild(notification);
            
            setTimeout(() => {
                document.body.removeChild(notification);
            }, 3000);
        },

        cambiarVista(vista) {
            this.vista = vista;
        },

        toggleSidebar() {
            this.sidebarAbierta = !this.sidebarAbierta;
        },

        getSensorIcon(tipo) {
            const iconos = {
                'humedad': 'fa-tint',
                'luz': 'fa-sun'
            };
            return iconos[tipo] || 'fa-microchip';
        },

        getSensorUnit(tipo) {
            const unidades = {
                'humedad': '%',
                'luz': '%'
            };
            return unidades[tipo] || '';
        },

        getProgressColor(progreso) {
            if (progreso >= 80) return '#10b981';
            if (progreso >= 60) return '#f59e0b';
            return '#ef4444';
        },

        ejecutarAccion(accion, plantaId) {
            switch(accion) {
                case 'Regar ahora':
                    this.regarPlanta(plantaId);
                    break;
                case 'Mover a lugar más iluminado':
                    this.mostrarNotificacion('📍 Considera mover la planta a mejor ubicación', 'info');
                    break;
                case 'Reducir riego':
                    this.mostrarNotificacion('💧 Reduce la frecuencia de riego', 'info');
                    break;
                case 'Mover a lugar con sombra':
                    this.mostrarNotificacion('🌤️ Considera mover la planta a un lugar con sombra', 'info');
                    break;
                default:
                    this.mostrarNotificacion(`Acción ejecutada: ${accion}`, 'info');
            }
        },

        // MÉTODOS DE RENDERIZADO
        renderCargando() {
            return h('div', { class: 'loading-container' }, [
                h('div', { class: 'loading-animation' }, [
                    h('div', { class: 'plant-loader' }, [
                        h('div', { class: 'leaf leaf-1' }),
                        h('div', { class: 'leaf leaf-2' }),
                        h('div', { class: 'leaf leaf-3' }),
                        h('div', { class: 'stem' })
                    ]),
                    h('p', { class: 'loading-text' }, 'Cargando tu jardín digital...'),
                    h('small', { class: 'loading-subtext' }, this.debugInfo)
                ])
            ]);
        },

        renderVistaPrincipal() {
            return h('div', { class: 'vista-principal' }, [
                this.renderHeader(),
                this.renderSidebar(),
                this.renderMainContent()
            ]);
        },

        renderHeader() {
            return h('header', { class: 'app-header' }, [
                h('div', { class: 'header-content' }, [
                    h('button', {
                        class: 'sidebar-toggle',
                        onClick: this.toggleSidebar
                    }, h('i', { class: 'fas fa-bars' })),
                    
                    h('div', { class: 'header-brand' }, [
                        h('div', { class: 'logo' }, [
                            h('i', { class: 'fas fa-leaf' }),
                            h('span', 'PlantGuard')
                        ]),
                        h('div', { class: 'header-tagline' }, 'Tu jardín digital inteligente')
                    ]),
                    
                    h('div', { class: 'header-actions' }, [
                        h('div', { class: 'quick-stats' }, [
                            h('div', { class: 'stat-badge healthy' }, [
                                h('i', { class: 'fas fa-face-smile' }),
                                this.estadisticas.saludables
                            ]),
                            h('div', { class: 'stat-badge warning' }, [
                                h('i', { class: 'fas fa-face-meh' }),
                                this.estadisticas.advertencia
                            ]),
                            h('div', { class: 'stat-badge critical' }, [
                                h('i', { class: 'fas fa-face-frown' }),
                                this.estadisticas.criticas
                            ])
                        ])
                    ])
                ])
            ]);
        },

        renderSidebar() {
            if (!this.sidebarAbierta) return null;

            return h('div', { class: 'sidebar-overlay', onClick: this.toggleSidebar }, [
                h('div', { class: 'sidebar', onClick: (e) => e.stopPropagation() }, [
                    h('div', { class: 'sidebar-header' }, [
                        h('h3', '🌿 Mi Jardín'),
                        h('button', { 
                            class: 'sidebar-close',
                            onClick: this.toggleSidebar
                        }, h('i', { class: 'fas fa-times' }))
                    ]),
                    h('div', { class: 'sidebar-content' }, [
                        h('div', { class: 'sidebar-stats' }, [
                            h('div', { class: 'stat-card total' }, [
                                h('div', { class: 'stat-icon' }, h('i', { class: 'fas fa-seedling' })),
                                h('div', { class: 'stat-info' }, [
                                    h('div', { class: 'stat-number' }, this.estadisticas.total),
                                    h('div', { class: 'stat-label' }, 'Plantas totales')
                                ])
                            ]),
                            h('div', { class: 'stat-card healthy' }, [
                                h('div', { class: 'stat-icon' }, h('i', { class: 'fas fa-face-smile' })),
                                h('div', { class: 'stat-info' }, [
                                    h('div', { class: 'stat-number' }, this.estadisticas.saludables),
                                    h('div', { class: 'stat-label' }, 'Saludables')
                                ])
                            ]),
                            h('div', { class: 'stat-card warning' }, [
                                h('div', { class: 'stat-icon' }, h('i', { class: 'fas fa-face-meh' })),
                                h('div', { class: 'stat-info' }, [
                                    h('div', { class: 'stat-number' }, this.estadisticas.advertencia),
                                    h('div', { class: 'stat-label' }, 'En advertencia')
                                ])
                            ]),
                            h('div', { class: 'stat-card critical' }, [
                                h('div', { class: 'stat-icon' }, h('i', { class: 'fas fa-face-frown' })),
                                h('div', { class: 'stat-info' }, [
                                    h('div', { class: 'stat-number' }, this.estadisticas.criticas),
                                    h('div', { class: 'stat-label' }, 'Críticas')
                                ])
                            ])
                        ])
                    ])
                ])
            ]);
        },

        renderMainContent() {
            return h('main', { class: 'main-content' }, [
                h('div', { class: 'control-panel' }, [
                    h('div', { class: 'search-section' }, [
                        h('div', { class: 'search-container' }, [
                            h('i', { class: 'fas fa-search search-icon' }),
                            h('input', {
                                type: 'text',
                                placeholder: 'Buscar plantas por nombre o especie...',
                                value: this.searchText,
                                onInput: (e) => this.searchText = e.target.value,
                                class: 'search-input'
                            })
                        ])
                    ]),
                    
                    h('div', { class: 'filters-section' }, [
                        h('div', { class: 'filter-group' }, [
                            h('button', {
                                class: `filter-btn ${this.filtro === 'todas' ? 'active' : ''}`,
                                onClick: () => this.filtro = 'todas'
                            }, 'Todas las plantas'),
                            h('button', {
                                class: `filter-btn ${this.filtro === 'saludable' ? 'active' : ''}`,
                                onClick: () => this.filtro = 'saludable'
                            }, 'Saludables'),
                            h('button', {
                                class: `filter-btn ${this.filtro === 'advertencia' ? 'active' : ''}`,
                                onClick: () => this.filtro = 'advertencia'
                            }, 'Necesitan atención'),
                            // NUEVO BOTÓN PARA AGREGAR PLANTA
                            h('button', {
                                class: 'btn-agregar-planta',
                                onClick: () => this.abrirFormularioNuevaPlanta()
                            }, [
                                h('i', { class: 'fas fa-plus' }),
                                ' Agregar Planta'
                            ])
                        ]),
                        
                        h('div', { class: 'view-controls' }, [
                            h('button', {
                                class: `view-btn ${this.vista === 'galeria' ? 'active' : ''}`,
                                onClick: () => this.cambiarVista('galeria')
                            }, [
                                h('i', { class: 'fas fa-th' }),
                                ' Galería'
                            ]),
                            h('button', {
                                class: `view-btn ${this.vista === 'lista' ? 'active' : ''}`,
                                onClick: () => this.cambiarVista('lista')
                            }, [
                                h('i', { class: 'fas fa-list' }),
                                ' Lista'
                            ])
                        ])
                    ])
                ]),

                h('div', { class: 'content-area' }, [
                    this.cargando && this.plantas.length === 0 ? this.renderCargando() : this.renderPlantas()
                ]),

                // MODAL PARA FORMULARIO DE NUEVA PLANTA
                this.mostrarFormularioNuevaPlanta ? this.renderFormularioNuevaPlanta() : null
            ]);
        },

        renderPlantas() {
            if (this.plantasFiltradas.length === 0) {
                return h('div', { class: 'empty-state' }, [
                    h('div', { class: 'empty-illustration' }, [
                        h('div', { class: 'empty-plant' }, [
                            h('div', { class: 'empty-pot' }),
                            h('div', { class: 'empty-stem' }),
                            h('div', { class: 'empty-leaf' })
                        ])
                    ]),
                    h('h3', 'No se encontraron plantas'),
                    h('p', 'Intenta ajustar los filtros o términos de búsqueda'),
                    h('button', {
                        class: 'btn-refresh',
                        onClick: this.cargarPlantas
                    }, [
                        h('i', { class: 'fas fa-sync-alt' }),
                        ' Recargar plantas'
                    ])
                ]);
            }

            return this.vista === 'galeria' ? this.renderGaleria() : this.renderLista();
        },

        renderGaleria() {
            return h('div', { class: 'plants-grid' }, 
                this.plantasFiltradas.map(planta => 
                    h('div', { 
                        class: 'plant-card',
                        style: {
                            '--card-color': this.getColorEstado(planta.estado)
                        },
                        onClick: () => this.verDetallesPlanta(planta)
                    }, [
                        h('div', { class: 'card-header' }, [
                            h('div', { class: 'plant-image-container' }, [
                                h('img', { 
                                    src: planta.imagen_url, 
                                    alt: planta.nombre,
                                    class: 'plant-image',
                                    onError: (e) => {
                                        e.target.src = 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=400&h=300&fit=crop';
                                    }
                                }),
                                h('div', { class: 'plant-overlay' }, [
                                    h('span', { 
                                        class: 'plant-status',
                                        style: { backgroundColor: this.getColorEstado(planta.estado) }
                                    }, [
                                        h('i', { class: `fas ${this.getIconoEstado(planta.estado)}` }),
                                        planta.estado.charAt(0).toUpperCase() + planta.estado.slice(1)
                                    ])
                                ])
                            ])
                        ]),
                        
                        h('div', { class: 'card-body' }, [
                            h('div', { class: 'plant-info' }, [
                                h('div', { class: 'plant-title' }, [
                                    h('h3', planta.nombre),
                                    h('i', { 
                                        class: `fas ${this.getIconoEstado(planta.estado)}`,
                                        style: { color: this.getColorEstado(planta.estado) }
                                    })
                                ]),
                                h('p', { class: 'plant-species' }, planta.especie),
                                h('p', { class: 'plant-description' }, planta.descripcion),
                                h('div', { class: 'plant-location' }, [
                                    h('i', { class: 'fas fa-map-marker-alt' }),
                                    planta.ubicacion || 'Ubicación no especificada'
                                ])
                            ]),
                            
                            h('div', { class: 'plant-stats' }, [
                                h('div', { class: 'stat-item' }, [
                                    h('div', { class: 'stat-icon humidity' }, [
                                        h('i', { class: 'fas fa-tint' })
                                    ]),
                                    h('div', { class: 'stat-info' }, [
                                        h('span', { class: 'stat-value' }, `${planta.humedad_actual || 0}%`),
                                        h('span', { class: 'stat-label' }, 'Humedad')
                                    ])
                                ]),
                                h('div', { class: 'stat-item' }, [
                                    h('div', { class: 'stat-icon light' }, [
                                        h('i', { class: 'fas fa-sun' })
                                    ]),
                                    h('div', { class: 'stat-info' }, [
                                        h('span', { class: 'stat-value' }, `${planta.luz_actual || 0}%`),
                                        h('span', { class: 'stat-label' }, 'Luz')
                                    ])
                                ])
                            ]),
                            
                            h('div', { class: 'plant-actions' }, [
                                h('div', { class: 'watering-info' }, [
                                    h('i', { class: 'fas fa-clock' }),
                                    h('span', `Riego: ${planta.proximo_riego || 'N/A'}`)
                                ]),
                                h('button', {
                                    class: 'btn-view-details',
                                    onClick: (e) => {
                                        e.stopPropagation();
                                        this.verDetallesPlanta(planta);
                                    }
                                }, [
                                    h('i', { class: 'fas fa-chart-line' }),
                                    ' Ver Detalles'
                                ])
                            ])
                        ])
                    ])
                )
            );
        },

        renderLista() {
            return h('div', { class: 'plants-table' }, [
                h('div', { class: 'table-header' }, [
                    h('div', { class: 'header-cell' }, 'Planta'),
                    h('div', { class: 'header-cell' }, 'Estado'),
                    h('div', { class: 'header-cell' }, 'Humedad'),
                    h('div', { class: 'header-cell' }, 'Luz'),
                    h('div', { class: 'header-cell' }, 'Próximo Riego'),
                    h('div', { class: 'header-cell' }, 'Acciones')
                ]),
                ...this.plantasFiltradas.map(planta => 
                    h('div', { class: 'table-row' }, [
                        h('div', { class: 'table-cell' }, [
                            h('div', { class: 'plant-list-info' }, [
                                h('img', { 
                                    src: planta.imagen_url, 
                                    alt: planta.nombre,
                                    class: 'list-image',
                                    onError: (e) => {
                                        e.target.src = 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=50&h=50&fit=crop';
                                    }
                                }),
                                h('div', { class: 'plant-list-details' }, [
                                    h('strong', planta.nombre),
                                    h('span', planta.especie)
                                ])
                            ])
                        ]),
                        h('div', { class: 'table-cell' }, [
                            h('span', { 
                                class: 'status-badge',
                                style: { 
                                    backgroundColor: this.getColorEstado(planta.estado),
                                    color: 'white'
                                }
                            }, planta.estado)
                        ]),
                        h('div', { class: 'table-cell' }, [
                            h('div', { class: 'progress-bar' }, [
                                h('div', { 
                                    class: 'progress-fill',
                                    style: { 
                                        width: `${planta.humedad_actual || 0}%`,
                                        backgroundColor: this.getProgressColor(planta.humedad_actual)
                                    }
                                }),
                                h('span', `${planta.humedad_actual || 0}%`)
                            ])
                        ]),
                        h('div', { class: 'table-cell' }, [
                            h('div', { class: 'progress-bar' }, [
                                h('div', { 
                                    class: 'progress-fill',
                                    style: { 
                                        width: `${planta.luz_actual || 0}%`,
                                        backgroundColor: this.getProgressColor(planta.luz_actual)
                                    }
                                }),
                                h('span', `${planta.luz_actual || 0}%`)
                            ])
                        ]),
                        h('div', { class: 'table-cell' }, planta.proximo_riego || 'N/A'),
                        h('div', { class: 'table-cell' }, [
                            h('button', {
                                class: 'btn-view-details-sm',
                                onClick: () => this.verDetallesPlanta(planta)
                            }, 'Ver Detalles')
                        ])
                    ])
                )
            ]);
        },

        renderVistaDetalle() {
            if (!this.plantaSeleccionada) {
                return this.renderVistaPrincipal();
            }

            if (this.cargando) {
                return h('div', { class: 'loading-container' }, [
                    h('div', { class: 'loading-animation' }, [
                        h('div', { class: 'plant-loader' }, [
                            h('div', { class: 'leaf leaf-1' }),
                            h('div', { class: 'leaf leaf-2' }),
                            h('div', { class: 'leaf leaf-3' }),
                            h('div', { class: 'stem' })
                        ]),
                        h('p', { class: 'loading-text' }, 'Cargando detalles de la planta...')
                    ])
                ]);
            }

            return this.renderDetallesPlanta(this.plantaSeleccionada);
        },

        renderDetallesPlanta(planta) {
            return h('div', { class: 'vista-detalle' }, [
                this.renderHeaderDetalles(planta),
                h('main', { class: 'detail-content' }, [
                    this.renderInformacionGeneral(planta),
                    this.renderEstadisticasTiempoReal(planta),
                    this.renderSensores(planta),
                    this.renderRecomendaciones(planta)
                ])
            ]);
        },

        renderHeaderDetalles(planta) {
            return h('header', { class: 'detail-header' }, [
                h('div', { class: 'header-content' }, [
                    h('div', { class: 'detail-nav' }, [ // Agrupación de botones
                        h('button', {
                            class: 'back-btn',
                            onClick: this.volverALista
                        }, [
                            h('i', { class: 'fas fa-arrow-left' }),
                            ' Volver al listado'
                        ]),
                        // NUEVO BOTÓN DE ELIMINAR PLANTA
                        h('button', {
                            class: 'btn-delete-planta',
                            onClick: () => this.eliminarPlanta(planta.id)
                        }, [
                            h('i', { class: 'fas fa-trash' }),
                            ' Eliminar Planta'
                        ]),
                    ]),
                    
                    h('div', { class: 'header-brand' }, [
                        h('div', { class: 'logo' }, [
                            h('i', { class: 'fas fa-leaf' }),
                            h('span', `Monitor: ${planta.nombre}`)
                        ])
                    ]),
                    
                    h('div', { class: 'header-actions' }, [
                        h('span', { 
                            class: `plant-status-badge ${planta.estado}`,
                            style: { backgroundColor: this.getColorEstado(planta.estado) }
                        }, [
                            h('i', { class: `fas ${this.getIconoEstado(planta.estado)}` }),
                            ` ${planta.estado.charAt(0).toUpperCase() + planta.estado.slice(1)}`
                        ])
                    ])
                ])
            ]);
        },

        renderInformacionGeneral(planta) {
            return h('div', { class: 'plant-overview' }, [
                h('div', { class: 'plant-hero' }, [
                    h('div', { class: 'plant-image-large' }, [
                        h('img', { 
                            src: planta.imagen_url, 
                            alt: planta.nombre,
                            onError: (e) => {
                                e.target.src = 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=600&h=400&fit=crop';
                            }
                        })
                    ]),
                    h('div', { class: 'plant-basic-info' }, [
                        h('h1', planta.nombre),
                        h('h2', planta.especie),
                        h('p', { class: 'plant-description' }, planta.descripcion),
                        h('div', { class: 'plant-meta' }, [
                            h('div', { class: 'meta-item' }, [
                                h('i', { class: 'fas fa-microchip' }),
                                h('span', `Sensores: ${planta.estadisticas?.cantidad_sensores || 0}`)
                            ]),
                            h('div', { class: 'meta-item' }, [
                                h('i', { class: 'fas fa-history' }),
                                h('span', `Última actualización: ${new Date().toLocaleTimeString()}`)
                            ])
                        ])
                    ])
                ])
            ]);
        },

        renderEstadisticasTiempoReal(planta) {
            return h('div', { class: 'real-time-stats' }, [
                h('h3', '📊 Estadísticas en Tiempo Real'),
                h('div', { class: 'stats-grid' }, [
                    h('div', { class: 'stat-card' }, [
                        h('div', { class: 'stat-header' }, [
                            h('div', { class: 'stat-icon humidity' }, h('i', { class: 'fas fa-tint' })),
                            h('div', { class: 'stat-info' }, [
                                h('div', { class: 'stat-value' }, `${planta.humedad_actual || 0}%`),
                                h('div', { class: 'stat-label' }, 'Humedad')
                            ])
                        ]),
                        h('div', { class: 'stat-range' }, 
                            `Óptimo: ${planta.humedad_optima_min}-${planta.humedad_optima_max}%`
                        )
                    ]),
                    h('div', { class: 'stat-card' }, [
                        h('div', { class: 'stat-header' }, [
                            h('div', { class: 'stat-icon light' }, h('i', { class: 'fas fa-sun' })),
                            h('div', { class: 'stat-info' }, [
                                h('div', { class: 'stat-value' }, `${planta.luz_actual || 0}%`),
                                h('div', { class: 'stat-label' }, 'Luz')
                            ])
                        ]),
                        h('div', { class: 'stat-range' }, 
                            `Óptimo: ${planta.luz_optima_min}-${planta.luz_optima_max}%`
                        )
                    ]),
                    h('div', { class: 'stat-card' }, [
                        h('div', { class: 'stat-header' }, [
                            h('div', { class: 'stat-icon water' }, h('i', { class: 'fas fa-clock' })),
                            h('div', { class: 'stat-info' }, [
                                h('div', { 
                                    class: 'stat-value',
                                    style: { color: planta.necesita_riego ? '#ef4444' : '#10b981' }
                                }, planta.necesita_riego ? '¡Regar ahora!' : 'OK'),
                                h('div', { class: 'stat-label' }, 'Estado de riego'),
                                h('div', { class: 'stat-next' }, planta.proximo_riego || 'No programado')
                            ])
                        ])
                    ])
                ])
            ]);
        },

        renderSensores(planta) {
            if (!planta.datos_sensores || planta.datos_sensores.length === 0) {
                return h('div', { class: 'sensors-section' }, [
                    h('h3', '📡 Sensores'),
                    h('p', { class: 'no-data' }, 'No hay sensores configurados para esta planta')
                ]);
            }

            // Aquí va el código existente para renderizar sensores
            return h('div', { class: 'sensors-section' }, []);
        },

        renderRecomendaciones(planta) {
            return h('div', { class: 'recommendations-section' }, [
                h('h3', '💡 Recomendaciones Inteligentes'),
                h('div', { class: 'recommendations-grid' }, 
                    (planta.recomendaciones || []).map(rec => 
                        h('div', { 
                            class: `recommendation-card ${rec.tipo}`
                        }, [
                            h('div', { class: 'rec-icon' }, 
                                h('i', { class: `fas ${rec.icono}` })
                            ),
                            h('div', { class: 'rec-content' }, [
                                h('h4', rec.titulo),
                                h('p', rec.mensaje),
                                h('button', {
                                    class: 'rec-action-btn',
                                    onClick: () => this.ejecutarAccion(rec.accion, planta.id)
                                }, rec.accion)
                            ])
                        ])
                    )
                )
            ]);
        },

        // NUEVO MÉTODO: RENDERIZAR FORMULARIO DE NUEVA PLANTA
        renderFormularioNuevaPlanta() {
            return h('div', { class: 'modal-overlay', onClick: this.cerrarFormularioNuevaPlanta }, [
                h('div', { class: 'modal-content', onClick: (e) => e.stopPropagation() }, [
                    h('div', { class: 'modal-header' }, [
                        h('h2', '🌱 Agregar Nueva Planta'),
                        h('button', {
                            class: 'modal-close',
                            onClick: this.cerrarFormularioNuevaPlanta
                        }, h('i', { class: 'fas fa-times' }))
                    ]),
                    
                    h('div', { class: 'modal-body' }, [
                        h('form', { 
                            class: 'form-nueva-planta',
                            onSubmit: (e) => {
                                e.preventDefault();
                                this.crearNuevaPlanta();
                            }
                        }, [
                            // Campo Nombre
                            h('div', { class: 'form-group' }, [
                                h('label', { for: 'nombre' }, 'Nombre de la Planta *'),
                                h('input', {
                                    type: 'text',
                                    id: 'nombre',
                                    value: this.nuevaPlanta.nombre,
                                    onInput: (e) => this.nuevaPlanta.nombre = e.target.value,
                                    placeholder: 'Ej: Rosa del jardín',
                                    required: true
                                })
                            ]),

                            // Campo Especie
                            h('div', { class: 'form-group' }, [
                                h('label', { for: 'especie' }, 'Especie *'),
                                h('input', {
                                    type: 'text',
                                    id: 'especie',
                                    value: this.nuevaPlanta.especie,
                                    onInput: (e) => this.nuevaPlanta.especie = e.target.value,
                                    placeholder: 'Ej: Rosa gallica',
                                    required: true
                                })
                            ]),

                            // Campo Descripción
                            h('div', { class: 'form-group' }, [
                                h('label', { for: 'descripcion' }, 'Descripción *'),
                                h('textarea', {
                                    id: 'descripcion',
                                    value: this.nuevaPlanta.descripcion,
                                    onInput: (e) => this.nuevaPlanta.descripcion = e.target.value,
                                    placeholder: 'Describe las características de la planta...',
                                    rows: 3,
                                    required: true
                                })
                            ]),

                            // Campo URL de Imagen
                            h('div', { class: 'form-group' }, [
                                h('label', { for: 'imagen_url' }, 'URL de la Imagen'),
                                h('input', {
                                    type: 'url',
                                    id: 'imagen_url',
                                    value: this.nuevaPlanta.imagen_url,
                                    onInput: (e) => this.nuevaPlanta.imagen_url = e.target.value,
                                    placeholder: 'https://ejemplo.com/imagen.jpg'
                                }),
                                h('small', 'Deja vacío para usar una imagen por defecto')
                            ]),

                            // Sección de Rangos Óptimos
                            h('div', { class: 'form-section' }, [
                                h('h3', '⚙️ Rangos Óptimos'),
                                
                                h('div', { class: 'form-row' }, [
                                    h('div', { class: 'form-group' }, [
                                        h('label', { for: 'humedad_min' }, 'Humedad Mínima (%)'),
                                        h('input', {
                                            type: 'number',
                                            id: 'humedad_min',
                                            min: '0',
                                            max: '100',
                                            value: this.nuevaPlanta.humedad_optima_min,
                                            onInput: (e) => this.nuevaPlanta.humedad_optima_min = parseInt(e.target.value),
                                            required: true
                                        })
                                    ]),
                                    h('div', { class: 'form-group' }, [
                                        h('label', { for: 'humedad_max' }, 'Humedad Máxima (%)'),
                                        h('input', {
                                            type: 'number',
                                            id: 'humedad_max',
                                            min: '0',
                                            max: '100',
                                            value: this.nuevaPlanta.humedad_optima_max,
                                            onInput: (e) => this.nuevaPlanta.humedad_optima_max = parseInt(e.target.value),
                                            required: true
                                        })
                                    ])
                                ]),

                                h('div', { class: 'form-row' }, [
                                    h('div', { class: 'form-group' }, [
                                        h('label', { for: 'luz_min' }, 'Luz Mínima (%)'),
                                        h('input', {
                                            type: 'number',
                                            id: 'luz_min',
                                            min: '0',
                                            max: '100',
                                            value: this.nuevaPlanta.luz_optima_min,
                                            onInput: (e) => this.nuevaPlanta.luz_optima_min = parseInt(e.target.value),
                                            required: true
                                        })
                                    ]),
                                    h('div', { class: 'form-group' }, [
                                        h('label', { for: 'luz_max' }, 'Luz Máxima (%)'),
                                        h('input', {
                                            type: 'number',
                                            id: 'luz_max',
                                            min: '0',
                                            max: '100',
                                            value: this.nuevaPlanta.luz_optima_max,
                                            onInput: (e) => this.nuevaPlanta.luz_optima_max = parseInt(e.target.value),
                                            required: true
                                        })
                                    ])
                                ])
                            ]),

                            // Frecuencia de Riego
                            h('div', { class: 'form-group' }, [
                                h('label', { for: 'frecuencia_riego' }, 'Frecuencia de Riego (horas)'),
                                h('input', {
                                    type: 'number',
                                    id: 'frecuencia_riego',
                                    min: '1',
                                    max: '720',
                                    value: this.nuevaPlanta.frecuencia_riego_horas,
                                    onInput: (e) => this.nuevaPlanta.frecuencia_riego_horas = parseInt(e.target.value),
                                    required: true
                                })
                            ]),

                            // Botones de acción
                            h('div', { class: 'form-actions' }, [
                                h('button', {
                                    type: 'button',
                                    class: 'btn-cancelar',
                                    onClick: this.cerrarFormularioNuevaPlanta,
                                    disabled: this.enviandoFormulario
                                }, 'Cancelar'),
                                h('button', {
                                    type: 'submit',
                                    class: 'btn-crear',
                                    disabled: this.enviandoFormulario
                                }, this.enviandoFormulario ? [
                                    h('i', { class: 'fas fa-spinner fa-spin' }),
                                    ' Creando...'
                                ] : [
                                    h('i', { class: 'fas fa-plus' }),
                                    ' Crear Planta'
                                ])
                            ])
                        ])
                    ])
                ])
            ]);
        }
    },

    mounted() {
        console.log('🚀 Componente montado');
        this.cargarPlantas();
        
        // Actualización cada 10 segundos
        this.intervaloActualizacion = setInterval(() => {
            this.actualizarDatosTiempoReal();
        }, 10000); // 10 segundos
    },

    beforeUnmount() {
        if (this.intervaloActualizacion) {
            clearInterval(this.intervaloActualizacion);
        }
    },

    render() {
        return this.vistaActual === 'detalle' ? 
            this.renderVistaDetalle() : 
            this.renderVistaPrincipal();
    }
};

// ESTILOS CSS COMPLETOS (incluyendo los nuevos estilos para el formulario y el botón de eliminar)
const styleElement = document.createElement('style');
styleElement.textContent = `
/* Variables CSS */
:root {
    --primary: #10b981;
    --primary-dark: #059669;
    --secondary: #8b5cf6;
    --success: #10b981;
    --warning: #f59e0b;
    --danger: #ef4444; /* Rojo para advertencias críticas y borrar */
    --dark: #1f2937;
    --light: #f8fafc;
    --gray: #6b7280;
    --gray-light: #e5e7eb;
}

/* Reset y base */
* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    background: linear-gradient(135deg, #f0f4ff 0%, #e6f0ff 100%);
    min-height: 100vh;
    color: var(--dark);
}

/* ESTILOS PARA VISTA PRINCIPAL */
.vista-principal {
    min-height: 100vh;
}

.app-header {
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(20px);
    border-bottom: 1px solid rgba(255, 255, 255, 0.8);
    padding: 1rem 2rem;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.header-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    max-width: 1400px;
    margin: 0 auto;
}

.sidebar-toggle {
    background: var(--primary);
    color: white;
    border: none;
    border-radius: 12px;
    width: 40px;
    height: 40px;
    cursor: pointer;
    transition: all 0.3s ease;
}

.sidebar-toggle:hover {
    background: var(--primary-dark);
    transform: scale(1.05);
}

.header-brand {
    text-align: center;
}

.logo {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 1.8rem;
    font-weight: 700;
    color: var(--primary);
}

.logo i {
    font-size: 2rem;
}

.header-tagline {
    font-size: 0.9rem;
    color: var(--gray);
    margin-top: 0.2rem;
}

.quick-stats {
    display: flex;
    gap: 1rem;
}

.stat-badge {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 1rem;
    border-radius: 20px;
    font-weight: 600;
    background: white;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
}

.stat-badge.healthy { color: var(--success); }
.stat-badge.warning { color: var(--warning); }
.stat-badge.critical { color: var(--danger); }

/* Sidebar */
.sidebar-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.5);
    z-index: 1000;
    animation: fadeIn 0.3s ease;
}

.sidebar {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    width: 320px;
    background: white;
    box-shadow: 4px 0 20px rgba(0, 0, 0, 0.1);
    animation: slideInLeft 0.3s ease;
    overflow-y: auto;
}

.sidebar-header {
    padding: 2rem;
    border-bottom: 1px solid var(--gray-light);
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.sidebar-close {
    background: none;
    border: none;
    font-size: 1.2rem;
    cursor: pointer;
    color: var(--gray);
}

.sidebar-content {
    padding: 1.5rem;
}

.sidebar-stats {
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

.stat-card {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1.5rem;
    border-radius: 16px;
    background: var(--light);
    transition: transform 0.3s ease;
}

.stat-card:hover {
    transform: translateY(-2px);
}

.stat-card.total { border-left: 4px solid var(--primary); }
.stat-card.healthy { border-left: 4px solid var(--success); }
.stat-card.warning { border-left: 4px solid var(--warning); }
.stat-card.critical { border-left: 4px solid var(--danger); }

.stat-icon {
    width: 48px;
    height: 48px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.5rem;
}

.stat-card.total .stat-icon { background: rgba(16, 185, 129, 0.1); color: var(--success); }
.stat-card.healthy .stat-icon { background: rgba(16, 185, 129, 0.1); color: var(--success); }
.stat-card.warning .stat-icon { background: rgba(245, 158, 11, 0.1); color: var(--warning); }
.stat-card.critical .stat-icon { background: rgba(239, 68, 68, 0.1); color: var(--danger); }

.stat-number {
    font-size: 1.5rem;
    font-weight: 700;
}

.stat-label {
    font-size: 0.9rem;
    color: var(--gray);
}

/* Main content */
.main-content {
    max-width: 1400px;
    margin: 0 auto;
    padding: 2rem;
}

.control-panel {
    background: white;
    border-radius: 20px;
    padding: 2rem;
    margin-bottom: 2rem;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.search-section {
    margin-bottom: 1.5rem;
}

.search-container {
    position: relative;
    max-width: 500px;
}

.search-icon {
    position: absolute;
    left: 1rem;
    top: 50%;
    transform: translateY(-50%);
    color: var(--gray);
}

.search-input {
    width: 100%;
    padding: 1rem 1rem 1rem 3rem;
    border: 2px solid var(--gray-light);
    border-radius: 12px;
    font-size: 1rem;
    transition: all 0.3s ease;
}

.search-input:focus {
    outline: none;
    border-color: var(--primary);
    box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.1);
}

.filters-section {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 1rem;
}

.filter-group {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
}

.filter-btn {
    padding: 0.75rem 1.5rem;
    border: 2px solid var(--gray-light);
    background: white;
    border-radius: 12px;
    cursor: pointer;
    transition: all 0.3s ease;
    font-weight: 500;
}

.filter-btn.active,
.filter-btn:hover {
    background: var(--primary);
    color: white;
    border-color: var(--primary);
}

/* NUEVO BOTÓN AGREGAR PLANTA */
.btn-agregar-planta {
    background: var(--success);
    color: white;
    border: none;
    padding: 0.75rem 1.5rem;
    border-radius: 12px;
    cursor: pointer;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    transition: all 0.3s ease;
}

.btn-agregar-planta:hover {
    background: var(--primary-dark);
    transform: scale(1.05);
}

.view-controls {
    display: flex;
    gap: 0.5rem;
}

.view-btn {
    padding: 0.75rem 1.5rem;
    border: 2px solid var(--gray-light);
    background: white;
    border-radius: 12px;
    cursor: pointer;
    transition: all 0.3s ease;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-weight: 500;
}

.view-btn.active,
.view-btn:hover {
    background: var(--secondary);
    color: white;
    border-color: var(--secondary);
}

/* Loading animation */
.loading-container {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 400px;
}

.loading-animation {
    text-align: center;
}

.plant-loader {
    position: relative;
    width: 80px;
    height: 80px;
    margin: 0 auto 2rem;
}

.leaf {
    position: absolute;
    width: 20px;
    height: 20px;
    background: var(--primary);
    border-radius: 50% 0 50% 50%;
    animation: grow 1.5s infinite ease-in-out;
}

.leaf-1 { top: 0; left: 30px; animation-delay: 0s; }
.leaf-2 { top: 20px; left: 50px; animation-delay: 0.2s; }
.leaf-3 { top: 40px; left: 40px; animation-delay: 0.4s; }

.stem {
    position: absolute;
    bottom: 0;
    left: 35px;
    width: 10px;
    height: 40px;
    background: var(--primary-dark);
    border-radius: 5px;
}

.loading-text {
    font-size: 1.2rem;
    font-weight: 600;
    color: var(--dark);
    margin-bottom: 0.5rem;
}

.loading-subtext {
    color: var(--gray);
}

/* Plants grid */
.plants-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
    gap: 2rem;
}

.plant-card {
    background: white;
    border-radius: 20px;
    overflow: hidden;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
    transition: all 0.3s ease;
    border-top: 4px solid var(--card-color, var(--primary));
    cursor: pointer;
}

.plant-card:hover {
    transform: translateY(-5px);
    box-shadow: 0 8px 30px rgba(0, 0, 0, 0.15);
}

.plant-image-container {
    position: relative;
    height: 200px;
    overflow: hidden;
}

.plant-image {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.3s ease;
}

.plant-card:hover .plant-image {
    transform: scale(1.05);
}

.plant-overlay {
    position: absolute;
    top: 1rem;
    right: 1rem;
}

.plant-status {
    padding: 0.5rem 1rem;
    border-radius: 20px;
    color: white;
    font-size: 0.8rem;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    backdrop-filter: blur(10px);
}

.card-body {
    padding: 1.5rem;
}

.plant-title {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 0.5rem;
}

.plant-title h3 {
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--dark);
}

.plant-species {
    color: var(--secondary);
    font-weight: 600;
    margin-bottom: 0.5rem;
}

.plant-description {
    color: var(--gray);
    font-size: 0.9rem;
    line-height: 1.4;
    margin-bottom: 1rem;
}

.plant-location {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--gray);
    font-size: 0.9rem;
    margin-bottom: 1.5rem;
}

.plant-stats {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    margin-bottom: 1.5rem;
}

.stat-item {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.stat-icon {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1rem;
}

.stat-icon.humidity { background: rgba(59, 130, 246, 0.1); color: #3b82f6; }
.stat-icon.light { background: rgba(245, 158, 11, 0.1); color: #f59e0b; }

.stat-value {
    display: block;
    font-weight: 700;
    font-size: 1.1rem;
}

.stat-label {
    display: block;
    font-size: 0.8rem;
    color: var(--gray);
}

.plant-actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-top: 1rem;
    border-top: 1px solid var(--gray-light);
}

.watering-info {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--gray);
    font-size: 0.9rem;
}

.btn-view-details {
    background: var(--secondary);
    color: white;
    border: none;
    padding: 0.75rem 1.5rem;
    border-radius: 10px;
    cursor: pointer;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    transition: all 0.3s ease;
}

.btn-view-details:hover {
    background: #7c3aed;
    transform: scale(1.05);
}

/* Empty state */
.empty-state {
    text-align: center;
    padding: 4rem 2rem;
}

.empty-illustration {
    margin-bottom: 2rem;
}

.empty-plant {
    position: relative;
    width: 100px;
    height: 120px;
    margin: 0 auto;
}

.empty-pot {
    position: absolute;
    bottom: 0;
    width: 80px;
    height: 60px;
    background: #a855f7;
    border-radius: 8px 8px 0 0;
}

.empty-stem {
    position: absolute;
    bottom: 60px;
    left: 35px;
    width: 10px;
    height: 40px;
    background: #10b981;
}

.empty-leaf {
    position: absolute;
    top: 0;
    left: 25px;
    width: 30px;
    height: 30px;
    background: #10b981;
    border-radius: 50% 0 50% 50%;
}

.btn-refresh {
    background: var(--primary);
    color: white;
    border: none;
    padding: 1rem 2rem;
    border-radius: 12px;
    cursor: pointer;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: 1rem;
    transition: all 0.3s ease;
}

.btn-refresh:hover {
    background: var(--primary-dark);
    transform: scale(1.05);
}

/* Table view */
.plants-table {
    background: white;
    border-radius: 20px;
    overflow: hidden;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

.table-header {
    display: grid;
    grid-template-columns: 2fr 1fr 1fr 1fr 1fr 1fr;
    gap: 1rem;
    padding: 1.5rem;
    background: var(--light);
    font-weight: 600;
    border-bottom: 1px solid var(--gray-light);
}

.table-row {
    display: grid;
    grid-template-columns: 2fr 1fr 1fr 1fr 1fr 1fr;
    gap: 1rem;
    padding: 1.5rem;
    border-bottom: 1px solid var(--gray-light);
    transition: background 0.3s ease;
}

.table-row:hover {
    background: #f8fafc;
}

.table-cell {
    display: flex;
    align-items: center;
}

.plant-list-info {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.list-image {
    width: 50px;
    height: 50px;
    border-radius: 10px;
    object-fit: cover;
}

.plant-list-details {
    display: flex;
    flex-direction: column;
}

.status-badge {
    padding: 0.5rem 1rem;
    border-radius: 20px;
    font-size: 0.8rem;
    font-weight: 600;
}

.progress-bar {
    position: relative;
    width: 100%;
    height: 24px;
    background: var(--gray-light);
    border-radius: 12px;
    overflow: hidden;
}

.progress-fill {
    height: 100%;
    border-radius: 12px;
    transition: width 0.3s ease;
}

.progress-bar span {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    font-size: 0.8rem;
    font-weight: 600;
    color: white;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
}

.btn-view-details-sm {
    background: var(--secondary);
    color: white;
    border: none;
    padding: 0.5rem 1rem;
    border-radius: 8px;
    cursor: pointer;
    font-weight: 600;
    transition: all 0.3s ease;
}

.btn-view-details-sm:hover {
    background: #7c3aed;
}

/* ESTILOS PARA VISTA DE DETALLES */
.vista-detalle {
    min-height: 100vh;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.detail-header {
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(20px);
    padding: 1rem 2rem;
    border-bottom: 1px solid rgba(255, 255, 255, 0.8);
}

.detail-header .header-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    max-width: 1400px;
    margin: 0 auto;
}

.detail-nav { /* Nuevo contenedor para los botones de navegación/acción */
    display: flex;
    gap: 1rem;
    align-items: center;
}

.back-btn {
    background: var(--primary);
    color: white;
    border: none;
    padding: 0.75rem 1.5rem;
    border-radius: 10px;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    transition: all 0.3s ease;
}

.back-btn:hover {
    background: var(--primary-dark);
    transform: translateX(-5px);
}

/* NUEVO ESTILO PARA BOTÓN ELIMINAR */
.btn-delete-planta {
    background: var(--danger);
    color: white;
    border: none;
    padding: 0.75rem 1.5rem;
    border-radius: 10px;
    cursor: pointer;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    transition: all 0.3s ease;
}

.btn-delete-planta:hover {
    background: #c53030; /* Un rojo más oscuro */
    transform: scale(1.05);
}

.plant-status-badge {
    padding: 0.5rem 1rem;
    border-radius: 20px;
    color: white;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.detail-content {
    max-width: 1400px;
    margin: 0 auto;
    padding: 2rem;
    display: flex;
    flex-direction: column;
    gap: 2rem;
}

.plant-overview {
    background: white;
    border-radius: 20px;
    overflow: hidden;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
}

.plant-hero {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2rem;
    padding: 2rem;
}

.plant-image-large {
    position: relative;
    border-radius: 15px;
    overflow: hidden;
    height: 300px;
}

.plant-image-large img {
    width: 100%;
    height: 100%;
    object-fit: cover;
}

.plant-basic-info h1 {
    font-size: 2.5rem;
    color: var(--dark);
    margin-bottom: 1rem;
}

.plant-basic-info h2 {
    font-size: 1.2rem;
    color: var(--secondary);
    margin-bottom: 1rem;
}

.plant-description {
    color: var(--gray);
    line-height: 1.6;
    margin-bottom: 1.5rem;
}

.plant-meta {
    display: flex;
    gap: 2rem;
}

.meta-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--gray);
}

.real-time-stats, .sensors-section, .recommendations-section {
    background: white;
    border-radius: 20px;
    padding: 2rem;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
}

.stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: 1.5rem;
    margin-top: 1.5rem;
}

.stat-card {
    background: var(--light);
    padding: 1.5rem;
    border-radius: 15px;
    border-left: 4px solid var(--primary);
}

.stat-header {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1rem;
}

.stat-icon {
    width: 50px;
    height: 50px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.5rem;
}

.stat-icon.humidity { background: rgba(59, 130, 246, 0.1); color: #3b82f6; }
.stat-icon.light { background: rgba(245, 158, 11, 0.1); color: #f59e0b; }
.stat-icon.water { background: rgba(16, 185, 129, 0.1); color: #10b981; }

.stat-value {
    font-size: 2rem;
    font-weight: 700;
    color: var(--dark);
}

.stat-label {
    color: var(--gray);
    font-size: 0.9rem;
}

.stat-next {
    font-size: 0.9rem;
    font-weight: 500;
    color: var(--gray);
    margin-top: 0.25rem;
}

.stat-range {
    font-size: 0.8rem;
    color: var(--gray);
    margin-top: 0.5rem;
}

.sensors-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1rem;
    margin-top: 1rem;
}

.sensor-card {
    background: var(--light);
    padding: 1.5rem;
    border-radius: 15px;
    border-left: 4px solid #8b5cf6;
}

.sensor-header {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1rem;
}

.sensor-icon {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    background: rgba(139, 92, 246, 0.1);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #8b5cf6;
}

.sensor-value {
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--dark);
    margin-bottom: 0.5rem;
}

.recommendations-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1rem;
    margin-top: 1rem;
}

.recommendation-card {
    padding: 1.5rem;
    border-radius: 15px;
    border-left: 4px solid;
}

.recommendation-card.urgente {
    border-left-color: #ef4444;
    background: rgba(239, 68, 68, 0.05);
}

.recommendation-card.advertencia {
    border-left-color: #f59e0b;
    background: rgba(245, 158, 11, 0.05);
}

.recommendation-card.info {
    border-left-color: #10b981;
    background: rgba(16, 185, 129, 0.05);
}

.rec-icon {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.2rem;
    margin-bottom: 1rem;
}

.rec-content h4 {
    margin-bottom: 0.5rem;
    color: var(--dark);
}

.rec-action-btn {
    background: var(--primary);
    color: white;
    border: none;
    padding: 0.5rem 1rem;
    border-radius: 8px;
    cursor: pointer;
    margin-top: 1rem;
    transition: all 0.3s ease;
}

.rec-action-btn:hover {
    background: var(--primary-dark);
}

.no-data, .no-recommendations {
    text-align: center;
    color: var(--gray);
    padding: 2rem;
    font-style: italic;
}

/* NUEVOS ESTILOS PARA FORMULARIO DE PLANTA */
.modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.7);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2000;
    animation: fadeIn 0.3s ease;
}

.modal-content {
    background: white;
    border-radius: 20px;
    width: 90%;
    max-width: 600px;
    max-height: 90vh;
    overflow-y: auto;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
    animation: slideUp 0.3s ease;
}

.modal-header {
    padding: 2rem 2rem 1rem;
    border-bottom: 1px solid var(--gray-light);
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.modal-header h2 {
    color: var(--dark);
    font-size: 1.5rem;
}

.modal-close {
    background: none;
    border: none;
    font-size: 1.5rem;
    color: var(--gray);
    cursor: pointer;
    padding: 0.5rem;
    border-radius: 50%;
    transition: all 0.3s ease;
}

.modal-close:hover {
    background: var(--gray-light);
    color: var(--dark);
}

.modal-body {
    padding: 1rem 2rem 2rem;
}

/* Formulario */
.form-nueva-planta {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
}

.form-group {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
}

.form-group label {
    font-weight: 600;
    color: var(--dark);
    font-size: 0.9rem;
}

.form-group input,
.form-group textarea {
    padding: 0.75rem 1rem;
    border: 2px solid var(--gray-light);
    border-radius: 10px;
    font-size: 1rem;
    transition: all 0.3s ease;
    font-family: inherit;
}

.form-group input:focus,
.form-group textarea:focus {
    outline: none;
    border-color: var(--primary);
    box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.1);
}

.form-group textarea {
    resize: vertical;
    min-height: 80px;
}

.form-group small {
    color: var(--gray);
    font-size: 0.8rem;
    margin-top: 0.25rem;
}

.form-section {
    padding: 1.5rem;
    background: var(--light);
    border-radius: 12px;
    border-left: 4px solid var(--primary);
}

.form-section h3 {
    margin-bottom: 1rem;
    color: var(--dark);
}

.form-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
}

.form-actions {
    display: flex;
    gap: 1rem;
    justify-content: flex-end;
    padding-top: 1rem;
    border-top: 1px solid var(--gray-light);
}

.btn-cancelar {
    background: var(--gray-light);
    color: var(--dark);
    border: none;
    padding: 0.75rem 1.5rem;
    border-radius: 10px;
    cursor: pointer;
    font-weight: 600;
    transition: all 0.3s ease;
}

.btn-cancelar:hover {
    background: var(--gray);
    color: white;
}

.btn-crear {
    background: var(--success);
    color: white;
    border: none;
    padding: 0.75rem 1.5rem;
    border-radius: 10px;
    cursor: pointer;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    transition: all 0.3s ease;
}

.btn-crear:hover:not(:disabled) {
    background: var(--primary-dark);
    transform: scale(1.05);
}

.btn-crear:disabled {
    opacity: 0.6;
    cursor: not-allowed;
}

/* Animaciones */
@keyframes grow {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.2); }
}

@keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
}

@keyframes slideInLeft {
    from { transform: translateX(-100%); }
    to { transform: translateX(0); }
}

@keyframes slideUp {
    from {
        opacity: 0;
        transform: translateY(30px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}

/* Responsive */
@media (max-width: 768px) {
    .plant-hero {
        grid-template-columns: 1fr;
    }
    
    .detail-content {
        padding: 1rem;
    }
    
    .stats-grid {
        grid-template-columns: 1fr;
    }
    
    .header-content {
        flex-direction: column;
        gap: 1rem;
    }
    
    .plants-grid {
        grid-template-columns: 1fr;
    }
    
    .filters-section {
        flex-direction: column;
    }
    
    .table-header, .table-row {
        grid-template-columns: 1fr;
    }
    
    .modal-content {
        width: 95%;
        margin: 1rem;
    }
    
    .modal-header,
    .modal-body {
        padding: 1rem;
    }
    
    .form-row {
        grid-template-columns: 1fr;
    }

    .detail-nav {
        flex-direction: column;
        gap: 0.5rem;
    }
    
    .form-actions {
        flex-direction: column;
    }
}

/* Scrollbar personalizado */
::-webkit-scrollbar {
    width: 8px;
}

::-webkit-scrollbar-track {
    background: #f1f1f1;
    border-radius: 4px;
}

::-webkit-scrollbar-thumb {
    background: var(--primary);
    border-radius: 4px;
}

::-webkit-scrollbar-thumb:hover {
    background: var(--primary-dark);
}
`;

document.head.appendChild(styleElement);

// Inicializar la aplicación
createApp(App).mount('#app');