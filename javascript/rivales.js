import * as THREE from 'three';
import { CATALOGO_CARROS, crearMallaCarro, girarRuedas } from './carros.js';

// Carros rivales (ia, choques y vuelos por una bomba)

export function crearRivales(scene, pistaInfo, dificultad, carroExcluido = null) {
    const factorDificultad = {
        facil: 0.72,
        normal: 0.88,
        dificil: 1.02
    }[dificultad] || 0.88;

    const rivales = [];
    const curva = pistaInfo.curva;
    const longitudPista = Math.max(curva.getLength(), 1);

    const autosRivales = carroExcluido
        ? CATALOGO_CARROS.filter((c) => c.nombre !== carroExcluido.nombre)
        : CATALOGO_CARROS;

    function calcularTransformEnProgreso(t, carril) {
        if (t < 0) {
            const p0 = curva.getPointAt(0);
            const tan0 = curva.getTangentAt(0).normalize();
            const der0 = new THREE.Vector3(-tan0.z, 0, tan0.x);
            const distAtras = Math.abs(t) * longitudPista;

            const destino = p0
                .clone()
                .addScaledVector(tan0, -distAtras)
                .addScaledVector(der0, carril);

            return {
                destino,
                anguloY: Math.atan2(tan0.x, tan0.z)
            };
        }

        const tNormalizado = ((t % 1) + 1) % 1;
        const punto = curva.getPointAt(tNormalizado);
        const tangente = curva.getTangentAt(tNormalizado).normalize();
        const derecha = new THREE.Vector3(-tangente.z, 0, tangente.x);

        return {
            destino: punto.clone().addScaledVector(derecha, carril),
            anguloY: Math.atan2(tangente.x, tangente.z)
        };
    }

    autosRivales.forEach((datosCarro, indice) => {
        const malla = crearMallaCarro(datosCarro);

        const tInicial = -0.024 - indice * 0.012;
        const desfaseCarril = (indice % 2 === 0 ? -1 : 1) * 2.6;
        const inicial = calcularTransformEnProgreso(tInicial, desfaseCarril);

        malla.position.copy(inicial.destino);
        malla.position.y = 0;
        malla.rotation.set(0, inicial.anguloY, 0);

        scene.add(malla);

        const rival = {
            malla,
            nombre: datosCarro.nombre,
            progresoT: tInicial,
            vuelta: 1,
            get progresoTotal() {
                return (this.vuelta - 1) + this.progresoT;
            },
            carril: desfaseCarril,
            radioColision: 1.9,
            velocidad: 0,
            vx: 0,
            vz: 0,
            vy: 0,
            tiempoVolando: 0,
            velocidadObjetivo: datosCarro.velocidadMax * factorDificultad * (0.94 + indice * 0.025),
            aceleracion: datosCarro.aceleracion * 0.85,
            posicionarEnSalida() {
                const tSalida = -0.024 - indice * 0.012;
                const posSalida = calcularTransformEnProgreso(tSalida, this.carril);
                this.progresoT = tSalida;
                this.vuelta = 1;
                this.velocidad = 0;
                this.vx = 0;
                this.vz = 0;
                this.vy = 0;
                this.tiempoVolando = 0;
                this.malla.position.copy(posSalida.destino);
                this.malla.position.y = 0;
                this.malla.rotation.set(0, posSalida.anguloY, 0);
            },
            recibirExplosion(origenX, origenZ, fuerzaHorizontal = 32, impulsoVertical = 16) {
                let dx = rival.malla.position.x - origenX;
                let dz = rival.malla.position.z - origenZ;
                const dist = Math.hypot(dx, dz) || 0.001;
                dx /= dist;
                dz /= dist;

                rival.vx = dx * fuerzaHorizontal;
                rival.vz = dz * fuerzaHorizontal;
                rival.vy = impulsoVertical;
                rival.velocidad = 0;
                rival.tiempoVolando = 1.1;
            }
        };

        rivales.push(rival);
    });

    function resolverColisionesObstaculos(rival) {
        const obstaculos = pistaInfo?.obstaculos;
        if (!obstaculos) return;

        for (const obs of obstaculos) {
            const dx = rival.malla.position.x - obs.x;
            const dz = rival.malla.position.z - obs.z;
            const dist = Math.hypot(dx, dz);
            const minDist = rival.radioColision + obs.radio;

            if (dist < minDist) {
                const nx = dist > 0.0001 ? dx / dist : 1;
                const nz = dist > 0.0001 ? dz / dist : 0;
                rival.malla.position.x += nx * (minDist - dist);
                rival.malla.position.z += nz * (minDist - dist);
                rival.velocidad *= 0.65;
                rival.vx *= 0.5;
                rival.vz *= 0.5;
            }
        }
    }

    function resolverColisionesEntreRivales() {
        for (let i = 0; i < rivales.length; i++) {
            for (let j = i + 1; j < rivales.length; j++) {
                const a = rivales[i];
                const b = rivales[j];
                const dx = a.malla.position.x - b.malla.position.x;
                const dz = a.malla.position.z - b.malla.position.z;
                const dist = Math.hypot(dx, dz);
                const minDist = a.radioColision + b.radioColision;

                if (dist < minDist) {
                    const nx = dist > 0.0001 ? dx / dist : 1;
                    const nz = dist > 0.0001 ? dz / dist : 0;
                    const mitad = (minDist - dist) * 0.5;

                    a.malla.position.x += nx * mitad;
                    a.malla.position.z += nz * mitad;
                    b.malla.position.x -= nx * mitad;
                    b.malla.position.z -= nz * mitad;
                }
            }
        }
    }

    function posicionarTodosEnSalida() {
        rivales.forEach((rival) => rival.posicionarEnSalida());
    }

    function actualizar(delta) {
        rivales.forEach((rival) => {
            if (rival.tiempoVolando > 0) {
                rival.tiempoVolando = Math.max(0, rival.tiempoVolando - delta);
                rival.vy -= 26 * delta;
                rival.malla.position.x += rival.vx * delta;
                rival.malla.position.y += rival.vy * delta;
                rival.malla.position.z += rival.vz * delta;

                rival.malla.rotation.x += delta * 6.5;
                rival.malla.rotation.z += delta * 5.0;

                if (rival.malla.position.y <= 0) {
                    rival.malla.position.y = 0;
                    rival.vy = 0;
                    rival.malla.rotation.x = 0;
                    rival.malla.rotation.z = 0;
                }
            } else {
                rival.velocidad = THREE.MathUtils.lerp(
                    rival.velocidad,
                    rival.velocidadObjetivo,
                    delta * 1.4
                );

                const avanceT = (rival.velocidad * delta) / longitudPista;
                const prevT = rival.progresoT;
                const nuevoT = prevT + avanceT;

                if (prevT < 0 && nuevoT >= 0) {
                    rival.progresoT = nuevoT;
                } else if (nuevoT >= 1) {
                    const vueltasCompletadas = Math.floor(nuevoT);
                    rival.vuelta += vueltasCompletadas;
                    rival.progresoT = ((nuevoT % 1) + 1) % 1;
                } else {
                    rival.progresoT = nuevoT;
                }

                const { destino, anguloY } = calcularTransformEnProgreso(rival.progresoT, rival.carril);
                rival.vx = (destino.x - rival.malla.position.x) / Math.max(delta, 0.001);
                rival.vz = (destino.z - rival.malla.position.z) / Math.max(delta, 0.001);

                rival.malla.position.lerp(destino, Math.min(1, delta * 12));
                rival.malla.position.y = 0;
                rival.malla.rotation.set(0, anguloY, 0);
                girarRuedas(rival.malla, rival.velocidad * delta);
            }

            resolverColisionesObstaculos(rival);
        });

        resolverColisionesEntreRivales();
    }

    return {
        lista: rivales,
        actualizar,
        posicionarTodosEnSalida
    };
}