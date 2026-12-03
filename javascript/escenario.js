import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { agregarDecoracionesEscenario } from './decoracionescenario.js';


// Definicion de los 2 mapas

export const CATALOGO_MAPAS = [
    {
        id: 'valle_verde',
        nombre: 'Circuito del Valle',
        descripcion: 'Circuito rápido de campo abierto entre colinas boscosas y burbujas de poder.',
        colorCielo: 0x87ceeb,
        colorSuelo: 0x3b7a2a,
        colorPista: 0x3f4247,
        colorArcen: 0x8a8577,
        anchoPista: 20,
        ambiente: {
            tipo: 'valle',
            sol: { elevacion: 46, azimut: 140, color: 0xfff1dc, intensidad: 3.2 },
            turbidez: 3.0,
            rayleigh: 1.3,
            colorNiebla: 0xbfd2e0,
            nieblaCerca: 140,
            nieblaLejos: 900,
            exposicion: 0.95
        },
        puntos: [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0, 140),
            new THREE.Vector3(90, 0, 230),
            new THREE.Vector3(210, 0, 200),
            new THREE.Vector3(240, 0, 70),
            new THREE.Vector3(160, 0, -40),
            new THREE.Vector3(180, 0, -170),
            new THREE.Vector3(60, 0, -230),
            new THREE.Vector3(-40, 0, -130)
        ]
    },
    {
        id: 'canon_rojo',
        nombre: 'Circuito del Cañon',
        descripcion: 'Trazado técnico en el desierto entre mesetas, cactus y rocas de arenisca.',
        colorCielo: 0xf4a261,
        colorSuelo: 0xb55d35,
        colorPista: 0x34343a,
        colorArcen: 0xb99669,
        anchoPista: 19,
        ambiente: {
            tipo: 'canon',
            sol: { elevacion: 27, azimut: 235, color: 0xffd4a0, intensidad: 3.6 },
            turbidez: 6.5,
            rayleigh: 1.6,
            colorNiebla: 0xe6c7a2,
            nieblaCerca: 130,
            nieblaLejos: 850,
            exposicion: 0.9
        },
        puntos: [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0, 130),
            new THREE.Vector3(-110, 0, 200),
            new THREE.Vector3(-210, 0, 110),
            new THREE.Vector3(-150, 0, -20),
            new THREE.Vector3(-220, 0, -150),
            new THREE.Vector3(-90, 0, -240),
            new THREE.Vector3(80, 0, -200),
            new THREE.Vector3(95, 0, -80)
        ]
    }
];

const TIPOS_PODER = ['turbo', 'escudo', 'bomba'];

// UTILIDADES: ruido, aleatorios y texturas

function crearRng(semilla) {
    let a = semilla | 0;
    return function () {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function hash2(ix, iz, semilla) {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(semilla, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

function ruido2(x, z, semilla = 0) {
    const x0 = Math.floor(x);
    const z0 = Math.floor(z);
    let fx = x - x0;
    let fz = z - z0;
    fx = fx * fx * (3 - 2 * fx);
    fz = fz * fz * (3 - 2 * fz);
    const a = hash2(x0, z0, semilla);
    const b = hash2(x0 + 1, z0, semilla);
    const c = hash2(x0, z0 + 1, semilla);
    const d = hash2(x0 + 1, z0 + 1, semilla);
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

function fbm(x, z, octavas = 4, semilla = 0) {
    let suma = 0, amp = 0.5, frec = 1, norm = 0;
    for (let i = 0; i < octavas; i++) {
        suma += amp * ruido2(x * frec, z * frec, semilla + i * 17);
        norm += amp;
        amp *= 0.5;
        frec *= 2.03;
    }
    return suma / norm;
}

// Ruido 3D barato para deformar rocas, copas y mesetas
function ruido3(x, y, z) {
    return (
        Math.sin(x * 1.9 + y * 1.1 + 0.3) * Math.cos(y * 1.7 - z * 1.3) * 0.6 +
        Math.sin(z * 2.3 + x * 0.7 + 1.1) * 0.4
    );
}

function rampa(a, b, x) {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
}

function hexCss(hex) {
    return '#' + hex.toString(16).padStart(6, '0');
}

function crearCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
}

function aTextura(canvas, repX = 1, repY = 1) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX, repY);
    t.anisotropy = 8;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

// Granulado + manchas sobre un canvas ya pintado con un color base
function ensuciarCanvas(ctx, w, h, rng, { grano = 20, manchas = 500, intensidadMancha = 0.05, radioMax = 28 } = {}) {
    for (let i = 0; i < manchas; i++) {
        const x = rng() * w;
        const y = rng() * h;
        const r = 4 + rng() * radioMax;
        ctx.fillStyle = rng() > 0.5
            ? `rgba(255,255,255,${intensidadMancha * rng()})`
            : `rgba(0,0,0,${intensidadMancha * 1.6 * rng()})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
        const n = (rng() - 0.5) * grano * 2;
        d[i] = Math.max(0, Math.min(255, d[i] + n));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
}

// Asfalto con lineas de borde, linea central discontinua y huellas de neumaticos
function texturaAsfalto(colorHex) {
    const W = 512, H = 512;
    const c = crearCanvas(W, H);
    const g = c.getContext('2d');
    const rng = crearRng(11);
    g.fillStyle = hexCss(colorHex);
    g.fillRect(0, 0, W, H);
    ensuciarCanvas(g, W, H, rng, { grano: 16, manchas: 700, intensidadMancha: 0.06, radioMax: 34 });

    // huellas de neumaticos (mas oscuras y pulidas en las trayectorias)
    [0.30, 0.70].forEach((u) => {
        const grad = g.createLinearGradient((u - 0.09) * W, 0, (u + 0.09) * W, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.5, 'rgba(0,0,0,0.20)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.fillRect((u - 0.09) * W, 0, 0.18 * W, H);
    });

    // lineas de borde (desgastadas)
    g.fillStyle = 'rgba(235,235,225,0.92)';
    g.fillRect(0.030 * W, 0, 5, H);
    g.fillRect(0.970 * W - 5, 0, 5, H);
    // línea central discontinua: 4 m de pintura, 6 m de vacío (tile = 10 m)
    g.fillRect(W / 2 - 2, 0, 4, H * 0.4);
    // desgaste de pintura
    for (let i = 0; i < 260; i++) {
        g.fillStyle = hexCss(colorHex);
        g.globalAlpha = 0.35;
        const x = rng() < 0.33 ? 0.030 * W : (rng() < 0.5 ? 0.970 * W - 5 : W / 2 - 2);
        g.fillRect(x, rng() * H, 5, 2 + rng() * 6);
    }
    g.globalAlpha = 1;
    return aTextura(c);
}

// Textura de ruido generica para el arcen, detalle del terreno, etc.
function texturaRuido(colorHex, { tam = 256, grano = 26, manchas = 320, intensidadMancha = 0.10, semilla = 3, radioMax = 22 } = {}) {
    const c = crearCanvas(tam, tam);
    const g = c.getContext('2d');
    g.fillStyle = hexCss(colorHex);
    g.fillRect(0, 0, tam, tam);
    ensuciarCanvas(g, tam, tam, crearRng(semilla), { grano, manchas, intensidadMancha, radioMax });
    return c;
}

function texturaBordillo() {
    const c = crearCanvas(64, 128);
    const g = c.getContext('2d');
    g.fillStyle = '#c4272d';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#e9e6df';
    g.fillRect(0, 64, 64, 64);
    ensuciarCanvas(g, 64, 128, crearRng(5), { grano: 14, manchas: 40, intensidadMancha: 0.08, radioMax: 8 });
    return aTextura(c);
}

function texturaMeta(columnas, filas) {
    const cel = 16;
    const c = crearCanvas(columnas * cel, filas * cel);
    const g = c.getContext('2d');
    for (let i = 0; i < columnas; i++) {
        for (let j = 0; j < filas; j++) {
            g.fillStyle = (i + j) % 2 === 0 ? '#f2f2f2' : '#151515';
            g.fillRect(i * cel, j * cel, cel, cel);
        }
    }
    const t = aTextura(c);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
}

function texturaCartel() {
    const c = crearCanvas(1024, 128);
    const g = c.getContext('2d');
    g.fillStyle = '#16181d';
    g.fillRect(0, 0, 1024, 128);
    g.fillStyle = '#c4272d';
    g.fillRect(0, 0, 1024, 14);
    g.fillRect(0, 114, 1024, 14);
    g.fillStyle = '#f4f4f0';
    g.font = 'bold 78px Impact, "Arial Black", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('TURBO RUMBLE', 512, 66);
    return aTextura(c);
}

// Geometrías naturales (con colores por verice)

function aNoIndexada(geo) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    return g;
}

function pintarGeometria(geo, funcionColor) {
    const pos = geo.attributes.position;
    const arr = new Float32Array(pos.count * 3);
    const col = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
        funcionColor(col, pos.getX(i), pos.getY(i), pos.getZ(i));
        arr[i * 3] = col.r;
        arr[i * 3 + 1] = col.g;
        arr[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
}

function crearGeometriaPino() {
    const piezas = [];
    const tronco = new THREE.CylinderGeometry(0.34, 0.6, 3.4, 8);
    tronco.translate(0, 1.7, 0);
    const troncoPintado = aNoIndexada(tronco);
    pintarGeometria(troncoPintado, (c, x, y) => c.setHex(0x4b3523).multiplyScalar(0.8 + 0.2 * (y / 3.4)));
    piezas.push(troncoPintado);

    const verdes = [0x1f4a22, 0x24552a, 0x1b421f, 0x2a5e2e];
    for (let i = 0; i < 5; i++) {
        const radio = 3.1 * (1 - i * 0.17);
        const alto = 3.6;
        const cono = new THREE.ConeGeometry(radio, alto, 11, 1);
        cono.rotateY(i * 0.6);
        cono.translate(0, 2.8 + i * 1.9 + alto / 2, 0);
        const base = verdes[i % verdes.length];
        const y0 = 2.8 + i * 1.9;
        const ng = aNoIndexada(cono);
        pintarGeometria(ng, (c, x, y, z) => {
            const t = (y - y0) / alto;
            c.setHex(base).multiplyScalar(0.62 + 0.5 * t + 0.08 * Math.sin(x * 3 + z * 2));
        });
        piezas.push(ng);
    }
    return mergeGeometries(piezas);
}

function crearGeometriaArbolHoja() {
    const piezas = [];
    const tronco = new THREE.CylinderGeometry(0.4, 0.62, 4.2, 8);
    tronco.translate(0, 2.1, 0);
    const tg = aNoIndexada(tronco);
    pintarGeometria(tg, (c, x, y) => c.setHex(0x5a4631).multiplyScalar(0.75 + 0.25 * (y / 4.2)));
    piezas.push(tg);

    const copas = [
        { p: [0, 6.2, 0], r: 3.0, col: 0x3f7a2b },
        { p: [1.9, 5.2, 0.8], r: 2.3, col: 0x4a8530 },
        { p: [-1.7, 5.4, -1.0], r: 2.4, col: 0x377027 },
        { p: [0.2, 7.6, -0.4], r: 2.0, col: 0x4f8a35 }
    ];
    copas.forEach((cp, k) => {
        let g = new THREE.IcosahedronGeometry(cp.r, 2);
        g.deleteAttribute('uv');
        g.deleteAttribute('normal');
        g = mergeVertices(g, 1e-3);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
            const f = 1 + 0.20 * ruido3(x * 0.9 + k * 3.1, y * 0.9, z * 0.9);
            pos.setXYZ(i, x * f, y * f * 0.82, z * f);
        }
        g.translate(cp.p[0], cp.p[1], cp.p[2]);
        g.computeVertexNormals();
        const ng = aNoIndexada(g); // conserva las normales suaves
        pintarGeometria(ng, (c, x, y, z) => {
            c.setHex(cp.col).multiplyScalar(0.7 + 0.45 * rampa(cp.p[1] - cp.r, cp.p[1] + cp.r, y) + 0.1 * Math.sin(x * 4 + z * 3));
        });
        piezas.push(ng);
    });
    return mergeGeometries(piezas);
}

function crearGeometriaCactus() {
    const piezas = [];
    const verde = 0x5b7a3d;
    const pintar = (g, mult = 1) =>
        pintarGeometria(aNoIndexada(g), (c, x, y) => c.setHex(verde).multiplyScalar(mult * (0.8 + 0.2 * Math.min(1, y / 6))));

    const cuerpo = new THREE.CapsuleGeometry(0.55, 5.4, 4, 12);
    cuerpo.translate(0, 3.3, 0);
    piezas.push(pintar(cuerpo));

    [[1, 3.0, 1.9], [-1, 4.0, 1.5]].forEach(([lado, yBase, altoBrazo]) => {
        const horiz = new THREE.CylinderGeometry(0.32, 0.32, 1.3, 10);
        horiz.rotateZ(Math.PI / 2);
        horiz.translate(lado * 0.95, yBase, 0);
        piezas.push(pintar(horiz, 0.95));
        const vert = new THREE.CapsuleGeometry(0.32, altoBrazo, 4, 10);
        vert.translate(lado * 1.55, yBase + altoBrazo / 2 + 0.3, 0);
        piezas.push(pintar(vert, 0.95));
    });
    return mergeGeometries(piezas);
}

const PALETA_ARENISCA = [0xb5522d, 0xc9703d, 0x9f4528, 0xd49359, 0xc27a47, 0x8a3b22, 0xd9a874];

function crearGeometriaRoca(semilla, esCanon) {
    let g = new THREE.IcosahedronGeometry(2.0, 2);
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    g = mergeVertices(g, 1e-3);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) / 2, y = pos.getY(i) / 2, z = pos.getZ(i) / 2;
        const f = 1 + 0.30 * ruido3(x * 1.7 + semilla * 5.3, y * 1.7, z * 1.7) + 0.10 * ruido3(x * 4.7, y * 4.7 + semilla, z * 4.7);
        pos.setXYZ(i, x * 2 * f, y * 2 * f * 0.78, z * 2 * f);
    }
    g.computeVertexNormals();
    pintarGeometria(g, (c, x, y, z) => {
        if (esCanon) {
            const banda = Math.floor((y + 2) * 1.9 + 0.7 * ruido3(x, y, z));
            c.setHex(PALETA_ARENISCA[Math.abs(banda + semilla) % PALETA_ARENISCA.length]);
            c.multiplyScalar(0.82 + 0.25 * ruido3(x * 2, y * 2, z * 2));
        } else {
            c.setHex(0x7b776f).multiplyScalar(0.72 + 0.35 * ruido3(x * 1.3 + semilla, y * 1.3, z * 1.3) + 0.12 * (y / 2));
            if (y > 0.4) c.lerp(new THREE.Color(0x5f7a3a), 0.12);
        }
    });
    return g;
}

function crearGeometriaMeseta(semilla) {
    const g = new THREE.CylinderGeometry(1, 1.35, 1, 30, 18, false);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const ang = Math.atan2(z, x);
        const rugoso = 1 + 0.13 * ruido3(Math.cos(ang) * 3 + semilla, y * 4, Math.sin(ang) * 3) + 0.05 * Math.sin(y * 18 + semilla);
        pos.setXYZ(i, x * rugoso, y, z * rugoso);
    }
    g.computeVertexNormals();
    pintarGeometria(g, (c, x, y, z) => {
        const banda = Math.floor((y + 0.5) * 11 + semilla);
        c.setHex(PALETA_ARENISCA[Math.abs(banda) % PALETA_ARENISCA.length]);
        c.multiplyScalar(0.78 + 0.18 * Math.sin(banda * 2.1));
        if (y > 0.495) c.setHex(0xcfa06a);
    });
    return g;
}

function crearGeometriaArbusto() {
    let g = new THREE.IcosahedronGeometry(1, 1);
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    g = mergeVertices(g, 1e-3);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const f = 1 + 0.3 * ruido3(x * 2.2, y * 2.2, z * 2.2);
        pos.setXYZ(i, x * f * 1.3, Math.max(-0.2, y * f * 0.6), z * f * 1.3);
    }
    g.computeVertexNormals();
    pintarGeometria(g, (c, x, y) => c.setHex(0x7a7a45).multiplyScalar(0.75 + 0.4 * (y + 0.3)));
    return g;
}

// Cielo, luz y niebla

let entornoPrevio = null;

function crearCielo(escala, amb) {
    const sky = new Sky();
    sky.scale.setScalar(escala);
    const u = sky.material.uniforms;
    u.turbidity.value = amb.turbidez;
    u.rayleigh.value = amb.rayleigh;
    u.mieCoefficient.value = 0.006;
    u.mieDirectionalG.value = 0.82;
    const phi = THREE.MathUtils.degToRad(90 - amb.sol.elevacion);
    const theta = THREE.MathUtils.degToRad(amb.sol.azimut);
    const dir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    u.sunPosition.value.copy(dir);
    return { sky, dir };
}

function configurarAmbiente(scene, renderer, amb) {
    // cielo visible
    const { sky, dir } = crearCielo(1000, amb);
    sky.renderOrder = -1;
    sky.frustumCulled = false;
    scene.add(sky);

    // reflejos / luz ambiental a partir del mismo cielo
    if (renderer) {
        if (entornoPrevio) entornoPrevio.dispose();
        const escenaEntorno = new THREE.Scene();
        escenaEntorno.add(crearCielo(50, amb).sky);
        const pmrem = new THREE.PMREMGenerator(renderer);
        const rt = pmrem.fromScene(escenaEntorno);
        scene.environment = rt.texture;
        entornoPrevio = rt;
        pmrem.dispose();

        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = amb.exposicion;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    scene.background = null;
    scene.fog = new THREE.Fog(amb.colorNiebla, amb.nieblaCerca, amb.nieblaLejos);

    const sol = new THREE.DirectionalLight(amb.sol.color, amb.sol.intensidad);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    const rango = 70;
    sol.shadow.camera.left = -rango;
    sol.shadow.camera.right = rango;
    sol.shadow.camera.top = rango;
    sol.shadow.camera.bottom = -rango;
    sol.shadow.camera.near = 10;
    sol.shadow.camera.far = 520;
    sol.shadow.bias = -0.0004;
    sol.shadow.normalBias = 0.35;
    sol.position.copy(dir).multiplyScalar(260);
    scene.add(sol);
    scene.add(sol.target);

    // un poco de relleno para que las sombras no queden negras
    scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x6b5a45, 0.35));

    return { sol, dir };
}

// Terreno con relieve (plano cerca de la pista)

function crearFuncionesTerreno(tipo, centro) {
    const n = centro.length;
    const buf = new Float32Array(n * 2);
    centro.forEach((p, i) => { buf[i * 2] = p.x; buf[i * 2 + 1] = p.z; });

    function distancia(x, z) {
        let min = Infinity;
        for (let i = 0; i < n; i++) {
            const dx = x - buf[i * 2];
            const dz = z - buf[i * 2 + 1];
            const d = dx * dx + dz * dz;
            if (d < min) min = d;
        }
        return Math.sqrt(min);
    }

    function altura(x, z, d = distancia(x, z)) {
        if (tipo === 'valle') {
            const colinas = fbm(x * 0.0045, z * 0.0045, 4, 3);
            const crestas = 1 - Math.abs(2 * fbm(x * 0.0016 + 40, z * 0.0016 - 12, 4, 9) - 1);
            let h = rampa(65, 200, d) * Math.max(0, colinas - 0.30) * 95
                + rampa(260, 900, d) * Math.pow(crestas, 1.6) * 230;
            h += rampa(40, 120, d) * (fbm(x * 0.05, z * 0.05, 2, 5) - 0.5) * 2.0;
            return h;
        }
        // cañón: mesetas escalonadas
        const raw = fbm(x * 0.0038 + 7, z * 0.0038 - 5, 4, 21);
        const m = rampa(70, 240, d);
        const tt = raw * 6;
        const k = Math.floor(tt);
        const f = tt - k;
        const terraza = (k + rampa(0.35, 0.95, f)) * 20;
        const crestas = 1 - Math.abs(2 * fbm(x * 0.0015, z * 0.0015, 3, 4) - 1);
        let h = m * terraza * 0.9 + rampa(300, 900, d) * Math.pow(crestas, 2) * 180;
        h += rampa(40, 120, d) * (fbm(x * 0.06, z * 0.06, 2, 8) - 0.5) * 1.5;
        return h;
    }

    return { distancia, altura };
}

function crearTerreno(datosMapa, funciones) {
    const tipo = datosMapa.ambiente.tipo;
    const tam = 2400;
    const seg = 240;
    const geo = new THREE.PlaneGeometry(tam, tam, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const n = pos.count;
    const alturas = new Float32Array(n);
    const dists = new Float32Array(n);

    for (let i = 0; i < n; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const d = funciones.distancia(x, z);
        const h = funciones.altura(x, z, d);
        alturas[i] = h;
        dists[i] = d;
        pos.setY(i, h - 0.05);
    }

    const col = new Float32Array(n * 3);
    const celda = tam / seg;
    const lado = seg + 1;
    const c = new THREE.Color();
    const cG1 = new THREE.Color(0x4a7a2c), cG2 = new THREE.Color(0x76963f), cSeco = new THREE.Color(0x9b9a55);
    const cTierra = new THREE.Color(0x6e5a3e), cRoca = new THREE.Color(0x7b7872), cAlta = new THREE.Color(0x9a9ea2);
    const paletaColores = PALETA_ARENISCA.map((h) => new THREE.Color(h));
    const cArena = new THREE.Color(0xc9985c), cArena2 = new THREE.Color(0xb98348), cCima = new THREE.Color(0xd7b183);

    for (let i = 0; i < n; i++) {
        const ix = i % lado;
        const iz = Math.floor(i / lado);
        const x = pos.getX(i), z = pos.getZ(i);
        const h = alturas[i];
        const hx = alturas[Math.min(lado - 1, ix + 1) + iz * lado] - alturas[Math.max(0, ix - 1) + iz * lado];
        const hz = alturas[ix + Math.min(lado - 1, iz + 1) * lado] - alturas[ix + Math.max(0, iz - 1) * lado];
        const pendiente = Math.hypot(hx, hz) / (2 * celda);
        const d = dists[i];

        if (tipo === 'valle') {
            c.copy(cG1).lerp(cG2, fbm(x * 0.02, z * 0.02, 3, 1));
            c.lerp(cSeco, rampa(0.55, 0.8, fbm(x * 0.008 + 9, z * 0.008, 2, 2)) * 0.6);
            if (d < 70) c.lerp(cTierra, 0.22 * (1 - d / 70));
            c.lerp(cRoca, rampa(0.40, 0.9, pendiente));
            c.lerp(cAlta, rampa(110, 220, h) * 0.8);
        } else {
            c.copy(cArena).lerp(cArena2, fbm(x * 0.03, z * 0.03, 3, 6));
            const banda = Math.floor((h + 7 * fbm(x * 0.012, z * 0.012, 2, 3)) / 5.5);
            const bandaCol = paletaColores[Math.abs(banda) % paletaColores.length];
            c.lerp(bandaCol, rampa(0.10, 0.55, pendiente));
            if (pendiente < 0.08 && h > 8) c.lerp(cCima, 0.4);
        }
        col[i * 3] = c.r;
        col[i * 3 + 1] = c.g;
        col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();

    const detalle = aTextura(texturaRuido(0xe8e8e8, { tam: 256, grano: 22, manchas: 260, intensidadMancha: 0.06, semilla: 4 }), 300, 300);
    const malla = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ vertexColors: true, map: detalle, roughness: 1, metalness: 0 })
    );
    malla.receiveShadow = true;
    return malla;
}


// Cintas sobre la curva (asfalto, arcén, bordillos)

function muestrearCurva(curva, cantidad) {
    const largo = curva.getLength();
    const muestras = [];
    for (let i = 0; i <= cantidad; i++) {
        const t = i / cantidad;
        const p = curva.getPointAt(t);
        const tan = curva.getTangentAt(t).normalize();
        const der = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
        muestras.push({ p, tan, der, s: t * largo });
    }
    return { muestras, largo };
}

function crearCinta(muestras, largoTotal, off0, off1, y, tileMetros, material, filtro = null) {
    const tile = largoTotal / Math.max(1, Math.round(largoTotal / tileMetros));
    const pos = [];
    const uvs = [];
    muestras.forEach((m) => {
        const a = m.p.clone().addScaledVector(m.der, off0);
        const b = m.p.clone().addScaledVector(m.der, off1);
        pos.push(a.x, y, a.z, b.x, y, b.z);
        uvs.push(0, m.s / tile, 1, m.s / tile);
    });
    const idx = [];
    for (let i = 0; i < muestras.length - 1; i++) {
        if (filtro && !filtro(i)) continue;
        const b = i * 2;
        idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const malla = new THREE.Mesh(geo, material);
    malla.receiveShadow = true;
    return malla;
}

function materialCinta(textura, rugosidad, offset) {
    return new THREE.MeshStandardMaterial({
        map: textura,
        roughness: rugosidad,
        metalness: 0,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -offset,
        polygonOffsetUnits: -offset
    });
}

// Burbujas de poder (mecánica de juego)

function crearMallaBurbuja(tipoPoder) {
    const colores = {
        turbo: 0xfacc15,   // Amarillo: Supervelocidad
        escudo: 0x38bdf8,  // Celeste: Escudo
        bomba: 0xef4444    // Rojo: Bomba
    };
    const color = colores[tipoPoder] || 0xffffff;
    const grupo = new THREE.Group();

    const esfera = new THREE.Mesh(
        new THREE.SphereGeometry(1.45, 24, 24),
        new THREE.MeshPhysicalMaterial({
            color,
            emissive: color,
            emissiveIntensity: 0.25,
            transparent: true,
            opacity: 0.32,
            roughness: 0.05,
            metalness: 0.0,
            clearcoat: 1.0
        })
    );
    grupo.add(esfera);

    const nucleo = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.58, 0),
        new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: color,
            emissiveIntensity: 0.9
        })
    );
    grupo.add(nucleo);
    return { grupo, nucleo };
}

// CONSTRUCCIÓN DEL ESCENARIO

export function construirEscenario(scene, datosMapa, renderer) {
    while (scene.children.length > 0) {
        scene.remove(scene.children[0]);
    }
    scene.environment = null;

    const amb = datosMapa.ambiente;
    const esCanon = amb.tipo === 'canon';
    const { sol, dir } = configurarAmbiente(scene, renderer, amb);

    const curva = new THREE.CatmullRomCurve3(datosMapa.puntos, true, 'catmullrom', 0.5);
    const puntosMuestra = curva.getSpacedPoints(260);
    const mitadAncho = datosMapa.anchoPista / 2;

    // ----- terreno -----
    const funciones = crearFuncionesTerreno(amb.tipo, curva.getSpacedPoints(170));
    scene.add(crearTerreno(datosMapa, funciones));

    // ----- pista, asfalto y bordillos -----
    const { muestras, largo } = muestrearCurva(curva, 420);

    const texAsfalto = texturaAsfalto(datosMapa.colorPista);
    scene.add(crearCinta(muestras, largo, -mitadAncho, mitadAncho, 0.02, 10, materialCinta(texAsfalto, 0.88, 2)));

    const texArcen = aTextura(texturaRuido(datosMapa.colorArcen, { tam: 256, grano: 34, manchas: 420, intensidadMancha: 0.10, semilla: 8 }));
    const matArcen = materialCinta(texArcen, 1, 1);
    scene.add(crearCinta(muestras, largo, mitadAncho, mitadAncho + 5, 0.012, 6, matArcen));
    scene.add(crearCinta(muestras, largo, -mitadAncho - 5, -mitadAncho, 0.012, 6, matArcen));

    // curvatura para saber donde van los bordillos (en el interior de las curvas cerradas)
    const giro = muestras.map((m, i) => {
        const a = muestras[Math.max(0, i - 4)].tan;
        const b = muestras[Math.min(muestras.length - 1, i + 4)].tan;
        const ang = Math.atan2(a.z * b.x - a.x * b.z, a.x * b.x + a.z * b.z);
        return ang;
    });
    const umbral = 0.20; // rad de giro en ~30 m: solo curvas cerradas llevan bordillo
    const matBordillo = materialCinta(texturaBordillo(), 0.7, 3);
    scene.add(crearCinta(muestras, largo, -mitadAncho - 1.1, -mitadAncho, 0.03, 2.4, matBordillo, (i) => giro[i] > umbral));
    scene.add(crearCinta(muestras, largo, mitadAncho, mitadAncho + 1.1, 0.03, 2.4, matBordillo, (i) => giro[i] < -umbral));

    // ----- postes delineadores (finos y reflectantes) -----
    const geoPoste = new THREE.CylinderGeometry(0.07, 0.07, 1.0, 8);
    geoPoste.translate(0, 0.5, 0);
    const geoReflector = new THREE.BoxGeometry(0.16, 0.22, 0.04);
    geoReflector.translate(0, 0.82, 0);
    const pasoPoste = 8;
    const cuantosPostes = Math.floor(muestras.length / pasoPoste) * 2;
    const postes = new THREE.InstancedMesh(geoPoste, new THREE.MeshStandardMaterial({ color: 0xe6e6e0, roughness: 0.6 }), cuantosPostes);
    const reflectores = new THREE.InstancedMesh(geoReflector, new THREE.MeshStandardMaterial({ color: 0xff8a1f, emissive: 0x552200, roughness: 0.3 }), cuantosPostes);
    const mat4 = new THREE.Matrix4();
    let ip = 0;
    for (let i = 0; i < muestras.length - 1 && ip < cuantosPostes; i += pasoPoste) {
        const m = muestras[i];
        for (const lado of [-1, 1]) {
            const pp = m.p.clone().addScaledVector(m.der, lado * (mitadAncho + 5.6));
            mat4.makeRotationY(Math.atan2(m.tan.x, m.tan.z));
            mat4.setPosition(pp.x, 0, pp.z);
            postes.setMatrixAt(ip, mat4);
            reflectores.setMatrixAt(ip, mat4);
            ip++;
        }
    }
    postes.count = ip;
    reflectores.count = ip;
    postes.castShadow = true;
    scene.add(postes, reflectores);

    // ----- linea y arco de meta -----
    const pInicio = curva.getPointAt(0);
    const tanInicio = curva.getTangentAt(0).normalize();
    const anguloInicio = Math.atan2(tanInicio.x, tanInicio.z);

    const grupoMeta = new THREE.Group();
    grupoMeta.position.copy(pInicio);
    grupoMeta.rotation.y = anguloInicio;

    const lineaMeta = new THREE.Mesh(
        new THREE.PlaneGeometry(datosMapa.anchoPista, 2.4),
        new THREE.MeshStandardMaterial({
            map: texturaMeta(Math.round(datosMapa.anchoPista), 2),
            roughness: 0.8,
            polygonOffset: true,
            polygonOffsetFactor: -4,
            polygonOffsetUnits: -4
        })
    );
    lineaMeta.rotation.x = -Math.PI / 2;
    lineaMeta.position.y = 0.04;
    lineaMeta.receiveShadow = true;
    grupoMeta.add(lineaMeta);

    const matMetal = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.45, metalness: 0.75 });
    const pilarGeo = new THREE.BoxGeometry(0.9, 9, 0.9);
    const pilarIzq = new THREE.Mesh(pilarGeo, matMetal);
    pilarIzq.position.set(-mitadAncho - 1.6, 4.5, 0);
    pilarIzq.castShadow = true;
    const pilarDer = pilarIzq.clone();
    pilarDer.position.x = mitadAncho + 1.6;
    grupoMeta.add(pilarIzq, pilarDer);

    const matCartel = new THREE.MeshStandardMaterial({ map: texturaCartel(), roughness: 0.55, metalness: 0.1 });
    const lateral = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.5, metalness: 0.6 });
    const cartelMeta = new THREE.Mesh(
        new THREE.BoxGeometry(datosMapa.anchoPista + 4.2, 2.2, 0.8),
        [lateral, lateral, lateral, lateral, matCartel, matCartel]
    );
    cartelMeta.position.set(0, 8.6, 0);
    cartelMeta.castShadow = true;
    grupoMeta.add(cartelMeta);
    scene.add(grupoMeta);

    // ----- geometrias compartidas para obstaculos y vegetacion -----
    const matVegetacion = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
    const matRoca = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    const geoPino = crearGeometriaPino();
    const geoHoja = crearGeometriaArbolHoja();
    const geoCactus = crearGeometriaCactus();
    const geoRocas = [0, 1, 2, 3].map((s) => crearGeometriaRoca(s, esCanon));

    // ----- obstaculos solidos cerca de la pista (con colision) -----
    const obstaculos = [];
    const totalObstaculos = 48;
    const rngObs = crearRng(77);

    for (let i = 0; i < totalObstaculos; i++) {
        const u = (i / totalObstaculos + 0.03) % 1;
        const pt = curva.getPointAt(u);
        const tan = curva.getTangentAt(u).normalize();
        const der = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

        const lado = i % 2 === 0 ? 1 : -1;
        const distCentro = mitadAncho + 3.2 + ((i * 5) % 9);
        const x = pt.x + der.x * lado * distCentro;
        const z = pt.z + der.z * lado * distCentro;

        if (Math.hypot(x - pInicio.x, z - pInicio.z) < 22) continue;

        const esRoca = esCanon ? (i % 4 !== 0) : (i % 3 === 0);
        const escala = 0.85 + ((i * 11) % 4) * 0.15;

        if (esRoca) {
            const roca = new THREE.Mesh(geoRocas[i % geoRocas.length], matRoca);
            roca.position.set(x, 0.75 * escala, z);
            roca.rotation.set(0, rngObs() * Math.PI * 2, 0);
            roca.scale.set(escala * 1.15, escala, escala * (0.9 + rngObs() * 0.3));
            roca.castShadow = true;
            roca.receiveShadow = true;
            scene.add(roca);
            obstaculos.push({ x, z, radio: 2.05 * escala, tipo: 'roca' });
        } else {
            let arbol;
            if (esCanon) {
                arbol = new THREE.Mesh(geoCactus, matVegetacion);
                arbol.scale.setScalar(escala * 0.95);
            } else {
                arbol = new THREE.Mesh(i % 5 < 3 ? geoPino : geoHoja, matVegetacion);
                arbol.scale.setScalar(escala * 1.05);
            }
            arbol.position.set(x, 0, z);
            arbol.rotation.y = rngObs() * Math.PI * 2;
            arbol.castShadow = true;
            arbol.receiveShadow = true;
            scene.add(arbol);
            obstaculos.push({ x, z, radio: 1.35 * escala, tipo: 'arbol' });
        }
    }

  // ----- casas grandes, puestos amplios, postes de luz y molinos -----
    const decoraciones = agregarDecoracionesEscenario(
        scene,
        { curva, obstaculos },
        datosMapa,
        (x, z) => funciones.altura(x, z)
    );
    obstaculos.push(...decoraciones.obstaculosNuevos);

    // ----- vegetacion lejana en el terreno (instanciada, sin colision) -----
    poblarVegetacion(scene, amb.tipo, funciones, { geoPino, geoHoja, geoCactus, geoRocas }, matVegetacion, matRoca);

    // ----- mesetas lejanas del cañon -----
    if (esCanon) {
        const rngM = crearRng(404);
        const matMeseta = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
        for (let i = 0; i < 16; i++) {
            const ang = (i / 16) * Math.PI * 2 + rngM() * 0.3;
            const radio = 520 + rngM() * 380;
            const cx = Math.cos(ang) * radio + 0;
            const cz = Math.sin(ang) * radio;
            const alto = 120 + rngM() * 170;
            const ancho = 70 + rngM() * 110;
            const meseta = new THREE.Mesh(crearGeometriaMeseta(i * 1.7), matMeseta);
            meseta.scale.set(ancho, alto, ancho * (0.8 + rngM() * 0.5));
            meseta.position.set(cx, alto / 2 - 40, cz);
            meseta.rotation.y = rngM() * Math.PI;
            scene.add(meseta);
        }
    }

    // ----- burbujas de poder -----
    const burbujas = [];
    const totalBurbujas = 15;

    for (let i = 0; i < totalBurbujas; i++) {
        const u = (i + 0.5) / totalBurbujas;
        const pt = curva.getPointAt(u);
        const tan = curva.getTangentAt(u).normalize();
        const der = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

        const carril = ((i % 3) - 1) * (mitadAncho * 0.45);
        const x = pt.x + der.x * carril;
        const z = pt.z + der.z * carril;
        const tipoPoder = TIPOS_PODER[i % TIPOS_PODER.length];

        const { grupo, nucleo } = crearMallaBurbuja(tipoPoder);
        grupo.position.set(x, 1.5, z);
        scene.add(grupo);

        burbujas.push({
            id: i,
            tipoPoder,
            x,
            z,
            yBase: 1.5,
            radio: 1.9,
            activa: true,
            tiempoReaparicion: 0,
            fase: i * 0.75,
            malla: grupo,
            nucleo
        });
    }

    // La sombra del sol sigue al jugador para que sea nitida donde importa.
    function actualizarEscenario(delta, posJugador) {
        if (posJugador) {
            sol.target.position.set(posJugador.x, 0, posJugador.z);
            sol.position.set(posJugador.x, 0, posJugador.z).addScaledVector(dir, 260);
            sol.target.updateMatrixWorld();
        }

        decoraciones.actualizar(delta);

        const tiempo = performance.now() * 0.003;
        for (const b of burbujas) {
            if (!b.activa) {
                b.tiempoReaparicion -= delta;
                if (b.tiempoReaparicion <= 0) {
                    b.activa = true;
                    b.malla.visible = true;
                }
                continue;
            }
            b.malla.position.y = b.yBase + Math.sin(tiempo + b.fase) * 0.28;
            b.malla.rotation.y += delta * 1.8;
            b.nucleo.rotation.x += delta * 2.5;
            b.nucleo.rotation.z += delta * 2.0;
        }
    }

    return {
        curva,
        puntosMuestra,
        anchoPista: datosMapa.anchoPista,
        obstaculos,
        burbujas,
        actualizarEscenario
    };
}

function poblarVegetacion(scene, tipo, funciones, geos, matVegetacion, matRoca) {
    const rng = crearRng(2024);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();

    function colocar(malla, i, x, y, z, escala, escalaY = escala) {
        e.set(0, rng() * Math.PI * 2, 0);
        q.setFromEuler(e);
        s.set(escala, escalaY, escala);
        p.set(x, y, z);
        m4.compose(p, q, s);
        malla.setMatrixAt(i, m4);
    }

    if (tipo === 'valle') {
        const pinos = [];
        const hojas = [];
        for (let k = 0; k < 4200 && pinos.length + hojas.length < 900; k++) {
            const x = (rng() - 0.5) * 1700;
            const z = (rng() - 0.5) * 1700;
            const d = funciones.distancia(x, z);
            if (d < 50) continue;
            const densidad = fbm(x * 0.006 + 5, z * 0.006 - 3, 3, 12);
            if (densidad < 0.50) continue;
            const y = funciones.altura(x, z, d);
            if (y > 105) continue;
            const item = { x, y, z, esc: 0.9 + rng() * 1.1 };
            (rng() < 0.68 ? pinos : hojas).push(item);
        }
        [[pinos, geos.geoPino], [hojas, geos.geoHoja]].forEach(([lista, geo]) => {
            if (!lista.length) return;
            const im = new THREE.InstancedMesh(geo, matVegetacion, lista.length);
            lista.forEach((it, i) => colocar(im, i, it.x, it.y - 0.2, it.z, it.esc));
            im.frustumCulled = false;
            scene.add(im);
        });
    } else {
        // arbustos secos, cactus y rocas sueltas
        const arbustos = [];
        const cactus = [];
        const rocas = [];
        for (let k = 0; k < 3500 && arbustos.length < 380; k++) {
            const x = (rng() - 0.5) * 1400;
            const z = (rng() - 0.5) * 1400;
            const d = funciones.distancia(x, z);
            if (d < 26) continue;
            const y = funciones.altura(x, z, d);
            if (y > 70) continue;
            arbustos.push({ x, y, z, esc: 0.8 + rng() * 1.3 });
            if (rng() < 0.16) cactus.push({ x: x + 3, y, z: z + 2, esc: 0.8 + rng() * 0.7 });
            if (rng() < 0.22) rocas.push({ x: x - 4, y, z: z + 3, esc: 0.8 + rng() * 2.4 });
        }
        const geoArbusto = crearGeometriaArbusto();
        const imA = new THREE.InstancedMesh(geoArbusto, matVegetacion, arbustos.length);
        arbustos.forEach((it, i) => colocar(imA, i, it.x, it.y, it.z, it.esc));
        imA.frustumCulled = false;
        scene.add(imA);

        if (cactus.length) {
            const imC = new THREE.InstancedMesh(geos.geoCactus, matVegetacion, cactus.length);
            cactus.forEach((it, i) => colocar(imC, i, it.x, it.y, it.z, it.esc));
            imC.frustumCulled = false;
            scene.add(imC);
        }
        if (rocas.length) {
            const imR = new THREE.InstancedMesh(geos.geoRocas[1], matRoca, rocas.length);
            rocas.forEach((it, i) => colocar(imR, i, it.x, it.y + 0.4 * it.esc, it.z, it.esc));
            imR.frustumCulled = false;
            scene.add(imR);
        }
    }
}
