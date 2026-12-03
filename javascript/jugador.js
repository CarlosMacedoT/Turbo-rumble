import * as THREE from 'three';
import { crearMallaCarro, girarRuedas } from './carros.js';

// JUGADOR: Controles A,W,S,D y Camara

export function crearJugador(scene, datosCarro, puntoSalida, anguloSalida) {
    const malla = crearMallaCarro(datosCarro);
    malla.position.copy(puntoSalida);
    malla.rotation.y = anguloSalida;
    scene.add(malla);

    // Escudo visual alrededor del carro
    const mallaEscudo = new THREE.Mesh(
        new THREE.SphereGeometry(3.0, 20, 20),
        new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 0.6,
            transparent: true,
            opacity: 0.3
        })
    );
    mallaEscudo.position.set(0, 1.0, 0);
    mallaEscudo.visible = false;
    malla.add(mallaEscudo);

    const estado = {
        malla,
        velocidad: 0,
        vx: 0,
        vz: 0,
        vy: 0,
        angulo: anguloSalida,
        velocidadMax: datosCarro.velocidadMax,
        aceleracion: datosCarro.aceleracion,
        freno: 38,
        giro: datosCarro.giro,
        radioColision: 1.9,
        poderActual: null, // 'turbo' | 'escudo' | 'bomba'
        tiempoTurbo: 0,
        tiempoEscudo: 0,
        tiempoAturdido: 0,
        bombasActivas: [],
        posCamaraActual: new THREE.Vector3()
    };

    const offsetInicial = new THREE.Vector3(0, 4.2, -9.5).applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        anguloSalida
    );
    estado.posCamaraActual.copy(malla.position).add(offsetInicial);

    function recibirExplosion(origenX, origenZ, fuerzaHorizontal = 34, impulsoVertical = 16) {
        if (estado.tiempoEscudo > 0) return false;

        let dx = malla.position.x - origenX;
        let dz = malla.position.z - origenZ;
        const dist = Math.hypot(dx, dz) || 0.001;
        dx /= dist;
        dz /= dist;

        estado.vx += dx * fuerzaHorizontal;
        estado.vz += dz * fuerzaHorizontal;
        estado.vy = Math.max(estado.vy, impulsoVertical);
        estado.velocidad *= 0.4;
        estado.tiempoAturdido = 0.65;
        return true;
    }

    function lanzarBomba() {
        const dirX = Math.sin(estado.angulo);
        const dirZ = Math.cos(estado.angulo);

        const mallaBomba = new THREE.Mesh(
            new THREE.SphereGeometry(0.7, 14, 14),
            new THREE.MeshStandardMaterial({
                color: 0x18181b,
                emissive: 0xef4444,
                emissiveIntensity: 0.75,
                roughness: 0.25
            })
        );
        mallaBomba.position.set(
            malla.position.x + dirX * 3.4,
            1.2,
            malla.position.z + dirZ * 3.4
        );
        mallaBomba.castShadow = true;
        scene.add(mallaBomba);

        const velLanzamiento = Math.max(Math.abs(estado.velocidad) + 28, 38);
        estado.bombasActivas.push({
            malla: mallaBomba,
            vx: dirX * velLanzamiento,
            vy: 10.5,
            vz: dirZ * velLanzamiento,
            temporizador: 1.15
        });
    }

    function actualizarBombas(delta, listaRivales) {
        for (let i = estado.bombasActivas.length - 1; i >= 0; i--) {
            const b = estado.bombasActivas[i];
            b.temporizador -= delta;
            b.vy -= 28 * delta;

            b.malla.position.x += b.vx * delta;
            b.malla.position.y += b.vy * delta;
            b.malla.position.z += b.vz * delta;
            b.malla.rotation.x += delta * 9;
            b.malla.rotation.z += delta * 9;

            if (b.malla.position.y < 0.7) {
                b.malla.position.y = 0.7;
                b.vy = Math.abs(b.vy) * 0.45;
                b.vx *= 0.75;
                b.vz *= 0.75;
            }

            let impactoDirecto = false;
            if (listaRivales) {
                for (const rival of listaRivales) {
                    const dist = Math.hypot(
                        b.malla.position.x - rival.malla.position.x,
                        b.malla.position.z - rival.malla.position.z
                    );
                    if (dist < 3.8) {
                        impactoDirecto = true;
                        break;
                    }
                }
            }

            if (impactoDirecto || b.temporizador <= 0) {
                if (listaRivales) {
                    const radioExplosion = 13.5;
                    for (const rival of listaRivales) {
                        const dx = rival.malla.position.x - b.malla.position.x;
                        const dz = rival.malla.position.z - b.malla.position.z;
                        const dist = Math.hypot(dx, dz);
                        if (dist <= radioExplosion && typeof rival.recibirExplosion === 'function') {
                            const factor = 1 - dist / radioExplosion;
                            rival.recibirExplosion(
                                b.malla.position.x,
                                b.malla.position.z,
                                30 + factor * 26,
                                16 + factor * 12
                            );
                        }
                    }
                }

                scene.remove(b.malla);
                estado.bombasActivas.splice(i, 1);
            }
        }
    }

    function resolverColisionesObstaculos(obstaculos) {
        if (!obstaculos) return;

        const tieneEscudo = estado.tiempoEscudo > 0;

        for (const obs of obstaculos) {
            const dx = malla.position.x - obs.x;
            const dz = malla.position.z - obs.z;
            const dist = Math.hypot(dx, dz);
            const minDist = estado.radioColision + obs.radio;

            if (dist < minDist) {
                const nx = dist > 0.0001 ? dx / dist : 1;
                const nz = dist > 0.0001 ? dz / dist : 0;
                const penetracion = minDist - dist;

                malla.position.x += nx * penetracion;
                malla.position.z += nz * penetracion;

                const velNormal = estado.vx * nx + estado.vz * nz;
                if (tieneEscudo) {
                    if (velNormal < 0) {
                        estado.vx -= velNormal * nx;
                        estado.vz -= velNormal * nz;
                    }
                    estado.vy = Math.max(estado.vy, 0);
                    estado.velocidad *= 0.96;
                } else {
                    if (velNormal < 0) {
                        estado.vx -= 1.75 * velNormal * nx;
                        estado.vz -= 1.75 * velNormal * nz;
                    }

                    estado.velocidad *= 0.55;
                    estado.vy = Math.max(estado.vy, 2.4);
                    estado.angulo += (nx * Math.cos(estado.angulo) - nz * Math.sin(estado.angulo)) * 0.16;
                }
            }
        }
    }

    function resolverColisionesRivales(listaRivales) {
        if (!listaRivales) return;

        const tieneEscudo = estado.tiempoEscudo > 0;

        for (const rival of listaRivales) {
            const dx = malla.position.x - rival.malla.position.x;
            const dz = malla.position.z - rival.malla.position.z;
            const dist = Math.hypot(dx, dz);
            const minDist = estado.radioColision + (rival.radioColision || 1.9);

            if (dist < minDist) {
                const nx = dist > 0.0001 ? dx / dist : 1;
                const nz = dist > 0.0001 ? dz / dist : 0;
                const mitadEmpuje = (minDist - dist) * 0.5;

                malla.position.x += nx * mitadEmpuje;
                malla.position.z += nz * mitadEmpuje;
                rival.malla.position.x -= nx * mitadEmpuje;
                rival.malla.position.z -= nz * mitadEmpuje;

                const rvx = estado.vx - rival.vx;
                const rvz = estado.vz - rival.vz;
                const sepVel = rvx * nx + rvz * nz;

                if (tieneEscudo) {
                    if (sepVel < 0) {
                        rival.vx -= (-sepVel) * nx;
                        rival.vz -= (-sepVel) * nz;
                    }
                    estado.vy = Math.max(estado.vy, 0);
                    estado.velocidad *= 0.97;
                    rival.velocidad *= 0.75;
                } else {
                    if (sepVel < 0) {
                        const impulso = -0.9 * sepVel;
                        estado.vx += impulso * nx;
                        estado.vz += impulso * nz;
                        rival.vx -= impulso * nx;
                        rival.vz -= impulso * nz;
                    }

                    estado.velocidad *= 0.8;
                    rival.velocidad *= 0.8;
                    estado.vy = Math.max(estado.vy, 1.8);
                    rival.vy = Math.max(rival.vy, 1.8);
                }
            }
        }
    }

    function recogerBurbujas(burbujas) {
        if (!burbujas) return;

        for (const b of burbujas) {
            if (!b.activa) continue;
            const dist = Math.hypot(malla.position.x - b.x, malla.position.z - b.z);
            if (dist <= estado.radioColision + b.radio) {
                if (!estado.poderActual) {
                    estado.poderActual = b.tipoPoder;
                }
                b.activa = false;
                b.malla.visible = false;
                b.tiempoReaparicion = 6.5;
            }
        }
    }

    const qYaw = new THREE.Quaternion();
    const qInclinacion = new THREE.Quaternion();
    const eulerInclinacion = new THREE.Euler(0, 0, 0, 'YXZ');
    const ejeY = new THREE.Vector3(0, 1, 0);

    function actualizar(delta, entrada, pistaInfo, listaRivales = []) {
        if (estado.tiempoTurbo > 0) estado.tiempoTurbo = Math.max(0, estado.tiempoTurbo - delta);
        if (estado.tiempoEscudo > 0) estado.tiempoEscudo = Math.max(0, estado.tiempoEscudo - delta);
        if (estado.tiempoAturdido > 0) estado.tiempoAturdido = Math.max(0, estado.tiempoAturdido - delta);

        mallaEscudo.visible = estado.tiempoEscudo > 0;
        if (mallaEscudo.visible) {
            mallaEscudo.rotation.y += delta * 2.5;
        }

        if (entrada.activarPoder && estado.poderActual) {
            if (estado.poderActual === 'turbo') {
                estado.tiempoTurbo = 3.2;
                estado.velocidad = Math.max(estado.velocidad, estado.velocidadMax * 1.25);
            } else if (estado.poderActual === 'escudo') {
                estado.tiempoEscudo = 6.0;
            } else if (estado.poderActual === 'bomba') {
                lanzarBomba();
            }
            estado.poderActual = null;
        }

        const multiTurbo = estado.tiempoTurbo > 0 ? 1.4 : 1.0;
        const velMaxActual = estado.velocidadMax * multiTurbo;
        const acelActual = estado.aceleracion * (estado.tiempoTurbo > 0 ? 1.65 : 1.0);
        const enSuelo = malla.position.y <= 0.05;

        if (estado.tiempoAturdido <= 0 && enSuelo) {
            if (entrada.acelerar) {
                estado.velocidad += acelActual * delta;
            } else if (entrada.frenar) {
                if (estado.velocidad > 0.5) {
                    estado.velocidad -= estado.freno * delta;
                } else {
                    estado.velocidad -= acelActual * 0.55 * delta;
                }
            } else {
                estado.velocidad *= Math.pow(0.985, delta * 60);
                if (Math.abs(estado.velocidad) < 0.05) estado.velocidad = 0;
            }

            const maxReversa = -velMaxActual * 0.35;
            estado.velocidad = Math.max(maxReversa, Math.min(velMaxActual, estado.velocidad));

            if (Math.abs(estado.velocidad) > 0.4) {
                const sentido = estado.velocidad >= 0 ? 1 : -1;
                const factorGiro = Math.min(1, Math.abs(estado.velocidad) / 14);

                if (entrada.izquierda) {
                    estado.angulo += estado.giro * factorGiro * sentido * delta;
                }
                if (entrada.derecha) {
                    estado.angulo -= estado.giro * factorGiro * sentido * delta;
                }
            }

            const dirX = Math.sin(estado.angulo);
            const dirZ = Math.cos(estado.angulo);
            const objVx = dirX * estado.velocidad;
            const objVz = dirZ * estado.velocidad;

            estado.vx += (objVx - estado.vx) * Math.min(1, delta * 10);
            estado.vz += (objVz - estado.vz) * Math.min(1, delta * 10);
        } else if (estado.tiempoAturdido > 0) {
            estado.vx *= Math.pow(0.75, delta);
            estado.vz *= Math.pow(0.75, delta);
            estado.angulo += delta * 4.5;
        }

        estado.vy -= 28 * delta;
        malla.position.x += estado.vx * delta;
        malla.position.y += estado.vy * delta;
        malla.position.z += estado.vz * delta;

        if (malla.position.y < 0) {
            malla.position.y = 0;
            if (estado.vy < -6) {
                estado.vy = -estado.vy * 0.25;
            } else {
                estado.vy = 0;
            }
        }

        const pitchBase = THREE.MathUtils.clamp(-estado.vy * 0.025, -0.4, 0.4);
        qYaw.setFromAxisAngle(ejeY, estado.angulo);
        eulerInclinacion.set(pitchBase, 0, 0);
        qInclinacion.setFromEuler(eulerInclinacion);
        malla.quaternion.copy(qYaw).multiply(qInclinacion);

        girarRuedas(malla, estado.velocidad * delta);

        if (pistaInfo && pistaInfo.puntosMuestra && enSuelo) {
            let distMin = Infinity;
            for (let i = 0; i < pistaInfo.puntosMuestra.length; i += 2) {
                const d = malla.position.distanceToSquared(pistaInfo.puntosMuestra[i]);
                if (d < distMin) distMin = d;
            }
            const distanciaCentro = Math.sqrt(distMin);
            if (distanciaCentro > pistaInfo.anchoPista * 0.72) {
                estado.velocidad *= Math.pow(0.95, delta * 60);
            }
        }

        resolverColisionesObstaculos(pistaInfo?.obstaculos);
        resolverColisionesRivales(listaRivales);
        recogerBurbujas(pistaInfo?.burbujas);
        actualizarBombas(delta, listaRivales);
    }

    function actualizarCamara(camera, delta) {
        const impulsoFOV = Math.max(0, (Math.abs(estado.velocidad) / estado.velocidadMax) * 10);
        camera.fov = THREE.MathUtils.lerp(camera.fov, 68 + impulsoFOV, delta * 5);
        camera.updateProjectionMatrix();

        const offsetDeseado = new THREE.Vector3(0, 4.1, -9.2).applyAxisAngle(
            new THREE.Vector3(0, 1, 0),
            estado.angulo
        );
        const destinoCamara = malla.position.clone().add(offsetDeseado);

        estado.posCamaraActual.lerp(destinoCamara, Math.min(1, delta * 10));
        camera.position.copy(estado.posCamaraActual);

        const puntoMira = malla.position.clone().add(
            new THREE.Vector3(
                Math.sin(estado.angulo) * 10,
                1.6,
                Math.cos(estado.angulo) * 10
            )
        );
        camera.lookAt(puntoMira);
    }

    function obtenerKmh() {
        const rapidez = Math.hypot(estado.vx, estado.vz);
        return Math.round(rapidez * 3.6);
    }

    return {
        malla,
        radioColision: estado.radioColision,
        get vx() { return estado.vx; },
        set vx(v) { estado.vx = v; },
        get vz() { return estado.vz; },
        set vz(v) { estado.vz = v; },
        get vy() { return estado.vy; },
        set vy(v) { estado.vy = v; },
        get velocidad() { return estado.velocidad; },
        set velocidad(v) { estado.velocidad = v; },
        get poderActual() { return estado.poderActual; },
        get tiempoTurbo() { return estado.tiempoTurbo; },
        get tiempoEscudo() { return estado.tiempoEscudo; },
        recibirExplosion,
        actualizar,
        actualizarCamara,
        obtenerKmh
    };
}