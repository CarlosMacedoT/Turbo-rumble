import * as THREE from 'three';
import { CATALOGO_CARROS, crearMallaCarro, precargarModelosCarros } from './carros.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CATALOGO_MAPAS, construirEscenario } from './escenario.js';
import { crearJugador } from './jugador.js';
import { crearRivales } from './rivales.js';
import { crearControles } from './controles.js';

// CONTROL CENTRAL: MENÚ ,estado y carrera

const TOTAL_VUELTAS = 3;

export function iniciarJuego(scene, camera, renderer) {
    const dificultades = [
        { id: 'facil', nombre: 'Fácil' },
        { id: 'normal', nombre: 'Normal' },
        { id: 'dificil', nombre: 'Difícil' }
    ];

    const estado = {
        indiceDificultad: 1,
        carroSeleccionado: CATALOGO_CARROS[0],
        mapaSeleccionado: CATALOGO_MAPAS[0],
        enCarrera: false,
        carreraTerminada: false,
        tiempoSalida: 0,
        ultimoTextoConteo: '',
        tiempoMensajeYa: 0,
        vueltaActual: 1,
        progresoTJugador: 0,
        sectorActual: 0,
        jugador: null,
        rivales: null,
        pistaInfo: null
    };

    const controles = crearControles();
    const clock = new THREE.Clock();

    // Referencias DOM principales
    const pantallaMenu = document.getElementById('pantalla-menu');
    const vistaPrincipal = document.getElementById('vista-principal');
    const vistaAutos = document.getElementById('vista-autos');
    const vistaMapas = document.getElementById('vista-mapas');
    const hudCarrera = document.getElementById('hud-carrera');
    const hudKmh = document.getElementById('hud-kmh');
    const canvasMinimapa = document.getElementById('canvas-minimapa');
    const ctxMinimapa = canvasMinimapa?.getContext('2d');

    // Panel superior izquierdo (Vuelta y Posición)
    let panelSuperiorIzq = document.getElementById('hud-vuelta-posicion');
    if (!panelSuperiorIzq) {
        panelSuperiorIzq = document.createElement('div');
        panelSuperiorIzq.id = 'hud-vuelta-posicion';
        panelSuperiorIzq.style.cssText = [
            'position:fixed',
            'top:20px',
            'left:20px',
            'z-index:30',
            'display:none',
            'flex-direction:column',
            'gap:6px',
            'padding:12px 16px',
            'border-radius:12px',
            'background:rgba(15,23,42,0.85)',
            'border:1px solid rgba(255,255,255,0.18)',
            'color:#ffffff',
            'font-family:system-ui,-apple-system,sans-serif',
            'pointer-events:none',
            'box-shadow:0 8px 24px rgba(0,0,0,0.35)'
        ].join(';');

        panelSuperiorIzq.innerHTML = `
            <div style="font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#94a3b8;">Vuelta</div>
            <div id="hud-vuelta-valor" style="font-size:24px;font-weight:800;line-height:1.1;">1 / ${TOTAL_VUELTAS}</div>
            <div style="font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#94a3b8;margin-top:4px;">Posición</div>
            <div id="hud-posicion-valor" style="font-size:20px;font-weight:800;line-height:1.1;color:#38bdf8;">1 / 4</div>
        `;
        document.body.appendChild(panelSuperiorIzq);
    }

    const hudVueltaValor = document.getElementById('hud-vuelta-valor');
    const hudPosicionValor = document.getElementById('hud-posicion-valor');

    // Overlay de conteo regresivo 
    let overlayConteo = document.getElementById('hud-conteo-salida');
    if (!overlayConteo) {
        overlayConteo = document.createElement('div');
        overlayConteo.id = 'hud-conteo-salida';
        overlayConteo.style.cssText = [
            'position:fixed',
            'inset:0',
            'z-index:9999',
            'display:none',
            'align-items:center',
            'justify-content:center',
            'pointer-events:none',
            'font-family:system-ui,-apple-system,sans-serif'
        ].join(';');

        overlayConteo.innerHTML = `
            <div id="hud-conteo-texto" style="
                font-size:112px;
                font-weight:900;
                line-height:1;
                color:#ffffff;
                text-shadow:0 8px 24px rgba(0,0,0,0.85);
                user-select:none;
            ">3</div>
        `;
        document.body.appendChild(overlayConteo);
    }
    const hudConteoTexto = document.getElementById('hud-conteo-texto');

    function limpiarConteoSalida() {
        estado.tiempoSalida = 0;
        estado.tiempoMensajeYa = 0;
        estado.ultimoTextoConteo = '';
        overlayConteo.style.display = 'none';
    }

    // Indicador de poder discreto
    let hudPoder = document.getElementById('hud-poder');
    if (!hudPoder) {
        hudPoder = document.createElement('div');
        hudPoder.id = 'hud-poder';
        hudPoder.style.cssText = [
            'position:fixed',
            'bottom:24px',
            'left:50%',
            'transform:translateX(-50%)',
            'padding:8px 16px',
            'border-radius:999px',
            'background:rgba(15,23,42,0.85)',
            'color:#fff',
            'font-weight:700',
            'font-size:13px',
            'letter-spacing:0.5px',
            'z-index:25',
            'pointer-events:none',
            'display:none'
        ].join(';');
        document.body.appendChild(hudPoder);
    }

    // Pantalla de resultados al terminar las 3 vueltas
    let overlayResultados = document.getElementById('overlay-resultados-final');
    if (!overlayResultados) {
        overlayResultados = document.createElement('div');
        overlayResultados.id = 'overlay-resultados-final';
        overlayResultados.style.cssText = [
            'position:fixed',
            'inset:0',
            'z-index:50',
            'display:none',
            'align-items:center',
            'justify-content:center',
            'background:rgba(2,6,23,0.78)',
            'backdrop-filter:blur(4px)',
            'font-family:system-ui,-apple-system,sans-serif',
            'color:#ffffff'
        ].join(';');

        overlayResultados.innerHTML = `
            <div style="width:min(520px,92vw);background:#0f172a;border:1px solid rgba(255,255,255,0.16);border-radius:16px;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
                <h2 style="margin:0 0 6px 0;font-size:26px;font-weight:800;">¡Carrera Finalizada!</h2>
                <p id="res-subtitulo" style="margin:0 0 18px 0;color:#cbd5e1;font-size:14px;"></p>
                <div id="res-lista-posiciones" style="display:flex;flex-direction:column;gap:8px;margin-bottom:20px;"></div>
                <div style="display:flex;gap:12px;justify-content:flex-end;">
                    <button id="res-btn-menu" style="padding:10px 16px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:#1e293b;color:#fff;font-weight:700;cursor:pointer;">Menú principal</button>
                    <button id="res-btn-repetir" style="padding:10px 18px;border-radius:10px;border:none;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;">Repetir carrera</button>
                </div>
            </div>
        `;
        document.body.appendChild(overlayResultados);
    }

    const resSubtitulo = document.getElementById('res-subtitulo');
    const resListaPosiciones = document.getElementById('res-lista-posiciones');
    const visorAuto = configurarVisorAutoMenu();

    function cambiarVista(vistaActiva) {
        [vistaPrincipal, vistaAutos, vistaMapas].forEach((v) => v?.classList.remove('activa'));
        vistaActiva?.classList.add('activa');
    }

    
    // 1. Logica del menu principal
    
    const textoDificultad = document.getElementById('texto-dificultad');
    const textoAyuda = document.getElementById('texto-ayuda');

    function actualizarDificultadUI() {
        if (textoDificultad) {
            textoDificultad.textContent = dificultades[estado.indiceDificultad].nombre;
        }
    }

    document.getElementById('dif-prev')?.addEventListener('click', () => {
        estado.indiceDificultad = (estado.indiceDificultad - 1 + dificultades.length) % dificultades.length;
        actualizarDificultadUI();
    });

    document.getElementById('dif-next')?.addEventListener('click', () => {
        estado.indiceDificultad = (estado.indiceDificultad + 1) % dificultades.length;
        actualizarDificultadUI();
    });

    const btn1Jugador = document.getElementById('btn-1-jugador');
    const btnCarreraSimple = document.getElementById('btn-carrera-simple');

    btn1Jugador?.addEventListener('mouseenter', () => {
        if (textoAyuda) textoAyuda.textContent = `Modo 1 Jugador: compite a ${TOTAL_VUELTAS} vueltas contra 3 rivales en pista.`;
    });

    btnCarreraSimple?.addEventListener('mouseenter', () => {
        if (textoAyuda) textoAyuda.textContent = `Carrera Simple: elige tu auto, escoge mapa y corre ${TOTAL_VUELTAS} vueltas.`;
    });

    btn1Jugador?.addEventListener('click', () => cambiarVista(vistaAutos));
    btnCarreraSimple?.addEventListener('click', () => cambiarVista(vistaAutos));

    
    // 2. Selector de 4 carros
    
    const contenedorAutos = document.getElementById('contenedor-lista-autos');

    CATALOGO_CARROS.forEach((carro, idx) => {
        const btn = document.createElement('button');
        btn.className = 'item-auto' + (idx === 0 ? ' activo' : '');
        btn.textContent = carro.nombre;
        btn.addEventListener('click', () => {
            document.querySelectorAll('.item-auto').forEach((b) => b.classList.remove('activo'));
            btn.classList.add('activo');
            seleccionarCarro(carro);
        });
        contenedorAutos?.appendChild(btn);
    });

    function seleccionarCarro(carro) {
        estado.carroSeleccionado = carro;
        const nombreEl = document.getElementById('nombre-auto-activo');
        if (nombreEl) nombreEl.textContent = carro.nombre.toUpperCase();
        const velEl = document.getElementById('stat-vel');
        const acelEl = document.getElementById('stat-acel');
        const giroEl = document.getElementById('stat-giro');
        if (velEl) velEl.style.width = carro.stats.velocidad + '%';
        if (acelEl) acelEl.style.width = carro.stats.aceleracion + '%';
        if (giroEl) giroEl.style.width = carro.stats.manejo + '%';
        visorAuto.mostrarCarro(carro);
    }

    seleccionarCarro(CATALOGO_CARROS[0]);
    precargarModelosCarros().then(() => seleccionarCarro(estado.carroSeleccionado));

    document.getElementById('btn-volver-menu')?.addEventListener('click', () => cambiarVista(vistaPrincipal));
    document.getElementById('btn-ir-mapas')?.addEventListener('click', () => cambiarVista(vistaMapas));

    // 3. Selector de 2 mapas
    
    const contenedorMapas = document.getElementById('contenedor-mapas');

    CATALOGO_MAPAS.forEach((mapa, idx) => {
        const card = document.createElement('div');
        card.className = 'tarjeta-mapa' + (idx === 0 ? ' activo' : '');
        card.innerHTML = `
            <div class="preview-mapa" style="background: linear-gradient(180deg, #${mapa.colorCielo.toString(16).padStart(6, '0')}, #${mapa.colorSuelo.toString(16).padStart(6, '0')});">
                <svg width="140" height="110" viewBox="-260 -260 520 520">
                    <polygon points="${mapa.puntos.map((p) => `${p.x},${p.z}`).join(' ')}"
                             fill="none" stroke="#ffffff" stroke-width="26" stroke-linejoin="round" />
                </svg>
            </div>
            <h3>${mapa.nombre}</h3>
            <p>${mapa.descripcion}</p>
        `;
        card.addEventListener('click', () => {
            document.querySelectorAll('.tarjeta-mapa').forEach((c) => c.classList.remove('activo'));
            card.classList.add('activo');
            estado.mapaSeleccionado = mapa;
        });
        contenedorMapas?.appendChild(card);
    });

    document.getElementById('btn-volver-autos')?.addEventListener('click', () => cambiarVista(vistaAutos));
    document.getElementById('btn-iniciar-carrera')?.addEventListener('click', arrancarCarrera);

    // 4. Vueltas, posiciones y resultados
    
    function ocultarResultados() {
        overlayResultados.style.display = 'none';
    }

    function obtenerProgresoTJugador() {
        const muestras = estado.pistaInfo?.puntosMuestra;
        if (!muestras || muestras.length === 0 || !estado.jugador) return 0;

        const pos = estado.jugador.malla.position;
        let mejorIndice = 0;
        let mejorDistSq = Infinity;

        for (let i = 0; i < muestras.length; i++) {
            const dx = pos.x - muestras[i].x;
            const dz = pos.z - muestras[i].z;
            const dSq = dx * dx + dz * dz;
            if (dSq < mejorDistSq) {
                mejorDistSq = dSq;
                mejorIndice = i;
            }
        }

        const tCercano = mejorIndice / muestras.length;
        if (estado.vueltaActual === 1 && estado.sectorActual === 0 && tCercano > 0.9) {
            return tCercano - 1;
        }
        return tCercano;
    }

    function actualizarVueltasJugador() {
        if (!estado.jugador || estado.carreraTerminada) return;

        const t = obtenerProgresoTJugador();
        const prevT = estado.progresoTJugador;

        if (t < 0) {
            estado.progresoTJugador = t;
            return;
        }

        const numSectores = 4;
        const sectorNuevo = Math.min(numSectores - 1, Math.floor(t * numSectores));

        if (sectorNuevo > estado.sectorActual) {
            estado.sectorActual = sectorNuevo;
        } else if (estado.sectorActual === numSectores - 1 && t < 0.25 && prevT > 0.75) {
            estado.sectorActual = 0;
            if (estado.vueltaActual < TOTAL_VUELTAS) {
                estado.vueltaActual += 1;
            } else {
                finalizarCarrera();
            }
        } else if (estado.sectorActual === 0 && t > 0.75 && prevT < 0.25) {
            estado.sectorActual = numSectores - 1;
        }

        estado.progresoTJugador = t;
    }

    function calcularClasificacion() {
        const corredores = [];

        if (estado.jugador) {
            const progresoVisual = estado.carreraTerminada
                ? TOTAL_VUELTAS
                : (estado.vueltaActual - 1) + estado.progresoTJugador;
            corredores.push({
                nombre: estado.carroSeleccionado.nombre,
                esJugador: true,
                vuelta: Math.min(estado.vueltaActual, TOTAL_VUELTAS),
                progreso: progresoVisual
            });
        }

        if (estado.rivales?.lista) {
            estado.rivales.lista.forEach((rival, idx) => {
                corredores.push({
                    nombre: rival.nombre || `Rival ${idx + 1}`,
                    esJugador: false,
                    vuelta: Math.min(rival.vuelta || 1, TOTAL_VUELTAS),
                    progreso: rival.progresoTotal ?? rival.progresoT ?? 0
                });
            });
        }

        corredores.sort((a, b) => b.progreso - a.progreso);
        return corredores;
    }

    function actualizarHudCarrera() {
        const clasificacion = calcularClasificacion();
        const totalCorredores = Math.max(1, clasificacion.length);
        const idxJugador = clasificacion.findIndex((c) => c.esJugador);
        const puesto = idxJugador >= 0 ? idxJugador + 1 : 1;
        const vueltaMostrada = Math.min(estado.vueltaActual, TOTAL_VUELTAS);

        if (hudVueltaValor) {
            hudVueltaValor.textContent = `${vueltaMostrada} / ${TOTAL_VUELTAS}`;
        }
        if (hudPosicionValor) {
            hudPosicionValor.textContent = `${puesto} / ${totalCorredores}`;
        }
    }

    function mostrarPantallaResultados(clasificacion) {
        const idxJugador = clasificacion.findIndex((c) => c.esJugador);
        const puestoJugador = idxJugador >= 0 ? idxJugador + 1 : 1;

        if (resSubtitulo) {
            resSubtitulo.textContent = `Mapa: ${estado.mapaSeleccionado.nombre} · Quedaste en ${puestoJugador}° lugar tras ${TOTAL_VUELTAS} vueltas`;
        }

        if (resListaPosiciones) {
            resListaPosiciones.innerHTML = clasificacion
                .map((corredor, idx) => {
                    const puesto = idx + 1;
                    const esJug = corredor.esJugador;
                    return `
                        <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-radius:10px;background:${esJug ? 'rgba(56,189,248,0.18)' : 'rgba(255,255,255,0.05)'};border:1px solid ${esJug ? '#38bdf8' : 'rgba(255,255,255,0.08)'};">
                            <div style="display:flex;align-items:center;gap:10px;">
                                <strong style="font-size:16px;color:#f8fafc;">#${puesto}</strong>
                                <span style="font-weight:700;">${corredor.nombre}</span>
                                ${esJug ? '<span style="font-size:11px;padding:2px 7px;border-radius:999px;background:#38bdf8;color:#0f172a;font-weight:800;">TÚ</span>' : ''}
                            </div>
                            <span style="font-size:13px;color:#cbd5e1;">${corredor.progreso >= TOTAL_VUELTAS ? `${TOTAL_VUELTAS}/${TOTAL_VUELTAS} vueltas` : `Vuelta ${corredor.vuelta}/${TOTAL_VUELTAS}`}</span>
                        </div>
                    `;
                })
                .join('');
        }

        overlayResultados.style.display = 'flex';
    }

    function finalizarCarrera() {
        if (estado.carreraTerminada) return;
        limpiarConteoSalida();
        estado.carreraTerminada = true;
        actualizarHudCarrera();
        const clasificacion = calcularClasificacion();
        mostrarPantallaResultados(clasificacion);
    }

    function posicionarTodosAtrasDeMeta() {
        try {
            const curva = estado.pistaInfo?.curva;
            if (!curva) return;

            const pSalida = curva.getPointAt(0);
            const tanSalida = curva.getTangentAt(0).normalize();
            const anguloSalida = Math.atan2(tanSalida.x, tanSalida.z);
            const perpX = -tanSalida.z;
            const perpZ = tanSalida.x;

            if (estado.jugador?.malla) {
                const atrasJugador = 9;
                estado.jugador.malla.position.set(
                    pSalida.x - tanSalida.x * atrasJugador - perpX * 2.0,
                    pSalida.y,
                    pSalida.z - tanSalida.z * atrasJugador - perpZ * 2.0
                );
                estado.jugador.malla.rotation.y = anguloSalida;
                if (typeof estado.jugador.velocidad === 'number') {
                    estado.jugador.velocidad = 0;
                }
            }

            estado.progresoTJugador = -0.015;
            estado.sectorActual = 0;

            if (typeof estado.rivales?.posicionarTodosEnSalida === 'function') {
                estado.rivales.posicionarTodosEnSalida();
            }
        } catch (err) {
            console.warn('No se pudo reubicar la parrilla:', err);
        }
    }

    function arrancarCarrera() {
        limpiarConteoSalida();
        ocultarResultados();
        estado.pistaInfo = construirEscenario(scene, estado.mapaSeleccionado, renderer);

        const pSalida = estado.pistaInfo.curva.getPointAt(0);
        const tanSalida = estado.pistaInfo.curva.getTangentAt(0).normalize();
        const anguloSalida = Math.atan2(tanSalida.x, tanSalida.z);

        estado.jugador = crearJugador(scene, estado.carroSeleccionado, pSalida, anguloSalida);
        const difActual = dificultades[estado.indiceDificultad].id;
        estado.rivales = crearRivales(scene, estado.pistaInfo, difActual, estado.carroSeleccionado);

        posicionarTodosAtrasDeMeta();

        estado.vueltaActual = 1;
        estado.carreraTerminada = false;

        pantallaMenu?.classList.add('oculto');
        hudCarrera?.classList.remove('oculto');
        panelSuperiorIzq.style.display = 'flex';
        hudPoder.style.display = 'block';
        estado.enCarrera = true;
        actualizarHudCarrera();

        estado.tiempoSalida = 3.0;
        estado.tiempoMensajeYa = 0;
        estado.ultimoTextoConteo = '3';
        if (hudConteoTexto) {
            hudConteoTexto.textContent = '3';
            hudConteoTexto.style.color = '#ffffff';
        }
        overlayConteo.style.display = 'flex';
    }

    function volverAlMenu() {
        limpiarConteoSalida();
        ocultarResultados();
        estado.enCarrera = false;
        estado.carreraTerminada = false;
        panelSuperiorIzq.style.display = 'none';
        hudPoder.style.display = 'none';
        hudCarrera?.classList.add('oculto');
        pantallaMenu?.classList.remove('oculto');
        cambiarVista(vistaPrincipal);
    }

    document.getElementById('btn-salir-carrera')?.addEventListener('click', volverAlMenu);
    document.getElementById('res-btn-repetir')?.addEventListener('click', arrancarCarrera);
    document.getElementById('res-btn-menu')?.addEventListener('click', volverAlMenu);

    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && estado.enCarrera) {
            volverAlMenu();
        }
    });

    // 5. HUD y minimapa en tiempo real

    function actualizarHudPoder() {
        if (!hudPoder || !estado.jugador) return;

        if (estado.jugador.tiempoTurbo > 0) {
            hudPoder.textContent = '¡SUPER VELOCIDAD ACTIVA!';
        } else if (estado.jugador.tiempoEscudo > 0) {
            hudPoder.textContent = 'ESCUDO ACTIVO';
        } else if (estado.jugador.poderActual === 'turbo') {
            hudPoder.textContent = 'BURBUJA: SUPER VELOCIDAD [ESPACIO]';
        } else if (estado.jugador.poderActual === 'escudo') {
            hudPoder.textContent = 'BURBUJA: ESCUDO [ESPACIO]';
        } else if (estado.jugador.poderActual === 'bomba') {
            hudPoder.textContent = 'BURBUJA: BOMBA [ESPACIO]';
        } else {
            hudPoder.textContent = 'BURBUJA: VACÍA';
        }
    }

    function dibujarMinimapa() {
        if (!canvasMinimapa || !ctxMinimapa || !estado.pistaInfo || !estado.jugador) return;

        const w = canvasMinimapa.width;
        const h = canvasMinimapa.height;
        ctxMinimapa.clearRect(0, 0, w, h);

        const puntos = estado.pistaInfo.puntosMuestra;
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

        for (const p of puntos) {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.z < minZ) minZ = p.z;
            if (p.z > maxZ) maxZ = p.z;
        }

        const margen = 22;
        const escala = Math.min(
            (w - margen * 2) / (maxX - minX || 1),
            (h - margen * 2) / (maxZ - minZ || 1)
        );

        const offsetX = (w - (maxX - minX) * escala) / 2;
        const offsetZ = (h - (maxZ - minZ) * escala) / 2;

        const aMapa = (x, z) => ({
            mx: (x - minX) * escala + offsetX,
            mz: (z - minZ) * escala + offsetZ
        });

        ctxMinimapa.beginPath();
        puntos.forEach((p, idx) => {
            const { mx, mz } = aMapa(p.x, p.z);
            if (idx === 0) ctxMinimapa.moveTo(mx, mz);
            else ctxMinimapa.lineTo(mx, mz);
        });
        ctxMinimapa.closePath();
        ctxMinimapa.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctxMinimapa.lineWidth = 6;
        ctxMinimapa.stroke();

        estado.rivales?.lista.forEach((rival) => {
            const { mx, mz } = aMapa(rival.malla.position.x, rival.malla.position.z);
            ctxMinimapa.beginPath();
            ctxMinimapa.arc(mx, mz, 4.5, 0, Math.PI * 2);
            ctxMinimapa.fillStyle = '#3b82f6';
            ctxMinimapa.fill();
        });

        const posJug = estado.jugador.malla.position;
        const { mx, mz } = aMapa(posJug.x, posJug.z);
        ctxMinimapa.beginPath();
        ctxMinimapa.arc(mx, mz, 5.5, 0, Math.PI * 2);
        ctxMinimapa.fillStyle = '#ff2a2a';
        ctxMinimapa.fill();
        ctxMinimapa.strokeStyle = '#ffffff';
        ctxMinimapa.lineWidth = 1.5;
        ctxMinimapa.stroke();
    }

    // 6. Bucle princiapl (RequestAnimationFrame)

    function animate() {
        requestAnimationFrame(animate);
        const delta = Math.min(clock.getDelta(), 0.05);

        if (estado.enCarrera && estado.jugador) {
            if (estado.tiempoSalida > 0) {
                estado.tiempoSalida = Math.max(0, estado.tiempoSalida - delta);

                let nuevoTexto = '1';
                let color = '#fb923c';
                if (estado.tiempoSalida > 2.0) {
                    nuevoTexto = '3';
                    color = '#ffffff';
                } else if (estado.tiempoSalida > 1.0) {
                    nuevoTexto = '2';
                    color = '#fde047';
                }

                if (nuevoTexto !== estado.ultimoTextoConteo && hudConteoTexto) {
                    estado.ultimoTextoConteo = nuevoTexto;
                    hudConteoTexto.textContent = nuevoTexto;
                    hudConteoTexto.style.color = color;
                }

                if (estado.tiempoSalida === 0) {
                    estado.tiempoMensajeYa = 0.7;
                    estado.ultimoTextoConteo = '¡YA!';
                    if (hudConteoTexto) {
                        hudConteoTexto.textContent = '¡YA!';
                        hudConteoTexto.style.color = '#4ade80';
                    }
                }
            } else if (estado.tiempoMensajeYa > 0) {
                estado.tiempoMensajeYa = Math.max(0, estado.tiempoMensajeYa - delta);
                if (estado.tiempoMensajeYa === 0) {
                    overlayConteo.style.display = 'none';
                }
            }

            const enEsperaSalida = estado.tiempoSalida > 0;
            const entrada = (estado.carreraTerminada || enEsperaSalida)
                ? { acelerar: false, frenar: false, izquierda: false, derecha: false, activarPoder: false }
                : controles.leer();

            estado.pistaInfo?.actualizarEscenario?.(delta, estado.jugador.malla.position);
            estado.jugador.actualizar(delta, entrada, estado.pistaInfo, estado.rivales?.lista);
            estado.jugador.actualizarCamara(camera, delta);

            if (!enEsperaSalida) {
                estado.rivales.actualizar(delta);
            }

            actualizarVueltasJugador();
            actualizarHudCarrera();

            const kmh = String(estado.jugador.obtenerKmh()).padStart(3, '0');
            if (hudKmh) hudKmh.textContent = kmh;
            actualizarHudPoder();
            dibujarMinimapa();

            renderer.render(scene, camera);
        } else {
            visorAuto.renderizar(delta);
        }
    }

    animate();
}

function configurarVisorAutoMenu() {
    const contenedor = document.getElementById('visor-auto-3d');
    const miniScene = new THREE.Scene();
    const miniCamera = new THREE.PerspectiveCamera(45, 500 / 190, 0.1, 50);
    miniCamera.position.set(0, 2.5, 5.6);
    miniCamera.lookAt(0, 0.8, 0);

    const miniRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    miniRenderer.setSize(500, 190);
    miniRenderer.outputColorSpace = THREE.SRGBColorSpace;
    miniRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    miniRenderer.toneMappingExposure = 1.0;
    contenedor?.appendChild(miniRenderer.domElement);

    const pmrem = new THREE.PMREMGenerator(miniRenderer);
    miniScene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    miniScene.add(new THREE.AmbientLight(0xffffff, 0.25));
    const luz = new THREE.DirectionalLight(0xffffff, 2.2);
    luz.position.set(4, 8, 6);
    miniScene.add(luz);

    const plataforma = new THREE.Mesh(
        new THREE.CylinderGeometry(2.7, 2.7, 0.15, 48),
        new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.35, metalness: 0.6 })
    );
    plataforma.position.y = -0.075;
    miniScene.add(plataforma);

    let mallaActual = null;

    return {
        mostrarCarro(datosCarro) {
            if (mallaActual) miniScene.remove(mallaActual);
            mallaActual = crearMallaCarro(datosCarro);
            mallaActual.position.y = 0.08;
            miniScene.add(mallaActual);
        },
        renderizar(delta) {
            if (mallaActual) {
                mallaActual.rotation.y += delta * 1.1;
            }
            const rect = contenedor?.getBoundingClientRect();
            if (rect && rect.width > 0 && rect.height > 0) {
                miniCamera.aspect = rect.width / rect.height;
                miniCamera.updateProjectionMatrix();
                miniRenderer.setSize(rect.width, rect.height);
            }
            miniRenderer.render(miniScene, miniCamera);
        }
    };
}