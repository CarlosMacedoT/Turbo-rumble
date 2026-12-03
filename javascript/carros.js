import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Catalogo de 4 carros (1 sola version cada uno)

export const CATALOGO_CARROS = [
    {
        id: 'maelstrom',
        modelo: './models/maelstrom.glb',
        nombre: 'Maelstrom',
        color: 0xe62e25,
        acento: 0xffd60a,
        velocidadMax: 52,   // ~187 km/h
        aceleracion: 28,
        giro: 2.35,
        stats: { velocidad: 85, aceleracion: 80, manejo: 82 }
    },
    {
        id: 'interceptor',
        modelo: './models/interceptor.glb',
        nombre: 'Interceptor',
        color: 0x1d63dc,
        acento: 0x72efdd,
        velocidadMax: 55,   // ~198 km/h
        aceleracion: 25,
        giro: 2.2,
        stats: { velocidad: 94, aceleracion: 74, manejo: 76 }
    },
    {
        id: 'dragon',
        modelo: './models/dragon.glb',
        nombre: 'Blue Devil',
        color: 0xf77f00,
        acento: 0xffffff,
        velocidadMax: 49,   // ~176 km/h
        aceleracion: 32,
        giro: 2.6,
        stats: { velocidad: 76, aceleracion: 92, manejo: 90 }
    },
    {
        id: 'stinger',
        modelo: './models/stinger.glb',
        nombre: 'Stinger',
        color: 0x2ec4b6,
        acento: 0x111111,
        velocidadMax: 51,   // ~183 km/h
        aceleracion: 29,
        giro: 2.5,
        stats: { velocidad: 82, aceleracion: 85, manejo: 88 }
    }
];

// Auto procedural de respaldo (se usa solo si el .glb no se pudo cargar)
function crearMallaCarroRespaldo(datosCarro) {
    const grupo = new THREE.Group();

    const matCuerpo = new THREE.MeshStandardMaterial({
        color: datosCarro.color,
        roughness: 0.3,
        metalness: 0.45
    });

    const matAcento = new THREE.MeshStandardMaterial({
        color: datosCarro.acento,
        roughness: 0.35,
        metalness: 0.3
    });

    const matCristal = new THREE.MeshStandardMaterial({
        color: 0x141b29,
        roughness: 0.15,
        metalness: 0.85
    });

    // Carrocería principal
    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 4.4), matCuerpo);
    cuerpo.position.y = 0.72;
    cuerpo.castShadow = true;
    grupo.add(cuerpo);

    // Franja deportiva
    const franja = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 4.42), matAcento);
    franja.position.y = 0.73;
    grupo.add(franja);

    // Cabina
    const cabina = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.55, 1.95), matCristal);
    cabina.position.set(0, 1.3, -0.2);
    cabina.castShadow = true;
    grupo.add(cabina);

    // Alerón trasero estilo Rumble Racing
    const aleron = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.14, 0.5), matAcento);
    aleron.position.set(0, 1.42, -1.95);
    grupo.add(aleron);

    const soporteIzq = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.4, 0.3), matCuerpo);
    soporteIzq.position.set(-0.75, 1.2, -1.95);
    grupo.add(soporteIzq);

    const soporteDer = soporteIzq.clone();
    soporteDer.position.x = 0.75;
    grupo.add(soporteDer);

    // 4 Ruedas
    const ruedaGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.38, 16);
    ruedaGeo.rotateZ(Math.PI / 2);
    const ruedaMat = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.85 });

    const posicionesRuedas = [
        [-1.18, 0.48, 1.35],
        [1.18, 0.48, 1.35],
        [-1.18, 0.48, -1.35],
        [1.18, 0.48, -1.35]
    ];

    posicionesRuedas.forEach(([x, y, z]) => {
        const rueda = new THREE.Mesh(ruedaGeo, ruedaMat);
        rueda.position.set(x, y, z);
        rueda.castShadow = true;
        grupo.add(rueda);
    });

    return grupo;
}

// MODELOS 3D (.glb)

const LARGO_OBJETIVO = 4.4;
const RADIO_RUEDA = 0.43;
const cacheModelos = new Map();

function prepararModelo(gltfScene, datosCarro) {
    const raiz = new THREE.Group();
    const modelo = gltfScene;
    modelo.rotation.y = datosCarro.rotacionModelo || 0;
    raiz.add(modelo);
    raiz.updateMatrixWorld(true);

    const caja = new THREE.Box3().setFromObject(raiz);
    const tam = caja.getSize(new THREE.Vector3());
    const largo = Math.max(tam.x, tam.z) || 1;
    const escala = LARGO_OBJETIVO / largo;
    modelo.scale.multiplyScalar(escala);
    raiz.updateMatrixWorld(true);

    // centrar en X/Z y apoyar las ruedas en y = 0
    const caja2 = new THREE.Box3().setFromObject(raiz);
    const centro = caja2.getCenter(new THREE.Vector3());
    modelo.position.x -= centro.x;
    modelo.position.z -= centro.z;
    modelo.position.y -= caja2.min.y;

    const ruedas = [];
    modelo.traverse((o) => {
        if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            if (o.material) o.material.envMapIntensity = 1.0;
        }
        if (/^wheel_/i.test(o.name)) ruedas.push(o);
    });
    raiz.userData.ruedas = ruedas;
    raiz.userData.radioRueda = RADIO_RUEDA * escala;
    return raiz;
}

export function precargarModelosCarros() {
    const loader = new GLTFLoader();
    const tareas = CATALOGO_CARROS.map((carro) =>
        new Promise((resolve) => {
            loader.load(
                carro.modelo,
                (gltf) => {
                    cacheModelos.set(carro.id, prepararModelo(gltf.scene, carro));
                    resolve(true);
                },
                undefined,
                (err) => {
                    console.warn(`No se pudo cargar ${carro.modelo}; se usa el auto de respaldo.`, err);
                    resolve(false);
                }
            );
        })
    );
    return Promise.all(tareas);
}

export function crearMallaCarro(datosCarro) {
    const base = cacheModelos.get(datosCarro.id);
    if (!base) return crearMallaCarroRespaldo(datosCarro);

    const copia = base.clone(true);
    const ruedas = [];
    copia.traverse((o) => { if (/^wheel_/i.test(o.name)) ruedas.push(o); });
    copia.userData = { ruedas, radioRueda: base.userData.radioRueda };
    return copia;
}

// Hace girar las ruedas según la distancia recorrida (metros, con signo).
export function girarRuedas(malla, distancia) {
    const ruedas = malla.userData?.ruedas;
    if (!ruedas || !ruedas.length) return;
    const ang = distancia / (malla.userData.radioRueda || RADIO_RUEDA);
    for (const r of ruedas) r.rotation.x += ang;
}
