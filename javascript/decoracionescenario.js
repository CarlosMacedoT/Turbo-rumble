import * as THREE from 'three';

function crearRng(semilla) {
    let a = semilla | 0;
    return function () {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function crearTexturaToldo(colorA, colorB) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const franjas = 8;
    const anchoFranja = canvas.width / franjas;

    for (let i = 0; i < franjas; i++) {
        ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
        ctx.fillRect(i * anchoFranja, 0, anchoFranja, canvas.height);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function crearCasaGrandeValle(rng) {
    const grupo = new THREE.Group();

    const paletasMuro = [0xf4ede0, 0xe7dcc7, 0xd9cbb0, 0xcab898];
    const paletasTecho = [0x8c3728, 0x6e3229, 0x2f4356];
    const colorMuro = paletasMuro[Math.floor(rng() * paletasMuro.length)];
    const colorTecho = paletasTecho[Math.floor(rng() * paletasTecho.length)];

    const ancho = 13.5;
    const altoMuro = 5.4;
    const fondo = 10.5;

    const matMuro = new THREE.MeshStandardMaterial({ color: colorMuro, roughness: 0.84 });
    const matMadera = new THREE.MeshStandardMaterial({ color: 0x593a22, roughness: 0.78 });
    const matTecho = new THREE.MeshStandardMaterial({ color: colorTecho, roughness: 0.7 });
    const matVidrio = new THREE.MeshStandardMaterial({
        color: 0x283848,
        emissive: 0x3b2a10,
        roughness: 0.2,
        metalness: 0.35
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(ancho, altoMuro, fondo), matMuro);
    base.position.y = altoMuro / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    grupo.add(base);

    const anexo = new THREE.Mesh(new THREE.BoxGeometry(5.5, altoMuro * 0.78, fondo * 0.72), matMuro);
    anexo.position.set(ancho / 2 + 2.4, (altoMuro * 0.78) / 2, -0.8);
    anexo.castShadow = true;
    anexo.receiveShadow = true;
    grupo.add(anexo);

    const largoTecho = fondo + 1.4;
    const altoTecho = 3.6;
    const mitadAncho = ancho / 2 + 0.65;

    const formaTejado = new THREE.Shape();
    formaTejado.moveTo(-mitadAncho, 0);
    formaTejado.lineTo(mitadAncho, 0);
    formaTejado.lineTo(0, altoTecho);
    formaTejado.closePath();

    const geoTejado = new THREE.ExtrudeGeometry(formaTejado, {
        depth: largoTecho,
        bevelEnabled: false
    });
    geoTejado.translate(0, 0, -largoTecho / 2);
    const tejado = new THREE.Mesh(geoTejado, matTecho);
    tejado.position.y = altoMuro;
    tejado.castShadow = true;
    tejado.receiveShadow = true;
    grupo.add(tejado);

    const porcheTecho = new THREE.Mesh(new THREE.BoxGeometry(ancho * 0.7, 0.32, 3.0), matTecho);
    porcheTecho.position.set(0, 3.3, fondo / 2 + 1.4);
    porcheTecho.rotation.x = 0.14;
    porcheTecho.castShadow = true;
    grupo.add(porcheTecho);

    [-ancho * 0.32, ancho * 0.32].forEach((px) => {
        const columna = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 3.3, 8), matMadera);
        columna.position.set(px, 1.65, fondo / 2 + 2.5);
        columna.castShadow = true;
        grupo.add(columna);
    });

    const puerta = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.8, 0.25), matMadera);
    puerta.position.set(-2.2, 1.4, fondo / 2 + 0.06);
    grupo.add(puerta);

    [-4.5, 1.2, 4.2].forEach((vx) => {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 0.25), matVidrio);
        vent.position.set(vx, 2.5, fondo / 2 + 0.06);
        grupo.add(vent);
    });

    const chimenea = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, 1.4), matMuro);
    chimenea.position.set(3.2, altoMuro + 2.2, -1.8);
    chimenea.castShadow = true;
    grupo.add(chimenea);

    return { grupo, radioColision: 7.2 };
}

function crearPuestoGrandeValle(rng) {
    const grupo = new THREE.Group();

    const combinaciones = [
        ['#d62828', '#fff8eb'],
        ['#2a9d8f', '#fff8eb'],
        ['#e76f51', '#fefae0']
    ];
    const [c1, c2] = combinaciones[Math.floor(rng() * combinaciones.length)];
    const texToldo = crearTexturaToldo(c1, c2);

    const matMadera = new THREE.MeshStandardMaterial({ color: 0x664020, roughness: 0.82 });
    const matToldo = new THREE.MeshStandardMaterial({
        map: texToldo,
        roughness: 0.68,
        side: THREE.DoubleSide
    });
    const matCaja = new THREE.MeshStandardMaterial({ color: 0xe9c46a, roughness: 0.6 });
    const matFruta = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.55 });

    const ancho = 9.2;
    const fondo = 6.2;
    const altoPoste = 3.8;

    const caseta = new THREE.Mesh(new THREE.BoxGeometry(ancho * 0.85, 3.1, 2.4), matMadera);
    caseta.position.set(0, 1.55, -fondo / 2 + 1.2);
    caseta.castShadow = true;
    caseta.receiveShadow = true;
    grupo.add(caseta);

    const mostrador = new THREE.Mesh(new THREE.BoxGeometry(ancho, 1.2, 1.3), matMadera);
    mostrador.position.set(0, 0.6, fondo / 2 - 0.7);
    mostrador.castShadow = true;
    mostrador.receiveShadow = true;
    grupo.add(mostrador);

    const geoPoste = new THREE.CylinderGeometry(0.16, 0.18, altoPoste, 8);
    for (const px of [-ancho / 2 + 0.3, 0, ancho / 2 - 0.3]) {
        for (const pz of [-fondo / 2 + 0.3, fondo / 2 - 0.3]) {
            const poste = new THREE.Mesh(geoPoste, matMadera);
            poste.position.set(px, altoPoste / 2, pz);
            poste.castShadow = true;
            grupo.add(poste);
        }
    }

    const toldo = new THREE.Mesh(new THREE.BoxGeometry(ancho + 0.9, 0.24, fondo + 1.0), matToldo);
    toldo.position.set(0, altoPoste + 0.15, 0);
    toldo.rotation.x = 0.11;
    toldo.castShadow = true;
    grupo.add(toldo);

    for (let i = -2; i <= 2; i++) {
        const caja = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.55, 0.85), i % 2 === 0 ? matCaja : matFruta);
        caja.position.set(i * 1.65, 1.47, fondo / 2 - 0.7);
        caja.castShadow = true;
        grupo.add(caja);
    }

    return { grupo, radioColision: 5.0 };
}

function crearCasaGrandeDesierto(rng) {
    const grupo = new THREE.Group();

    const paletasAdobe = [0xd89c68, 0xc7844e, 0xb87340, 0xe2ab79];
    const colorAdobe = paletasAdobe[Math.floor(rng() * paletasAdobe.length)];

    const ancho = 14.0;
    const alto = 5.0;
    const fondo = 10.5;

    const matAdobe = new THREE.MeshStandardMaterial({ color: colorAdobe, roughness: 0.92 });
    const matViga = new THREE.MeshStandardMaterial({ color: 0x57371e, roughness: 0.85 });
    const matSombra = new THREE.MeshStandardMaterial({
        color: 0x261b12,
        roughness: 0.4,
        metalness: 0.25
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, fondo), matAdobe);
    base.position.y = alto / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    grupo.add(base);

    const piso2Ancho = ancho * 0.62;
    const piso2Alto = 3.2;
    const piso2Fondo = fondo * 0.65;
    const piso2 = new THREE.Mesh(new THREE.BoxGeometry(piso2Ancho, piso2Alto, piso2Fondo), matAdobe);
    piso2.position.set(-1.5, alto + piso2Alto / 2, -0.8);
    piso2.castShadow = true;
    piso2.receiveShadow = true;
    grupo.add(piso2);

    const parapeto1 = new THREE.Mesh(new THREE.BoxGeometry(ancho + 0.5, 0.7, fondo + 0.5), matAdobe);
    parapeto1.position.y = alto + 0.3;
    parapeto1.castShadow = true;
    grupo.add(parapeto1);

    const parapeto2 = new THREE.Mesh(new THREE.BoxGeometry(piso2Ancho + 0.4, 0.6, piso2Fondo + 0.4), matAdobe);
    parapeto2.position.set(-1.5, alto + piso2Alto + 0.25, -0.8);
    parapeto2.castShadow = true;
    grupo.add(parapeto2);

    for (let i = -4; i <= 4; i++) {
        const viga = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.1, 8), matViga);
        viga.rotation.x = Math.PI / 2;
        viga.position.set(i * 1.45, alto - 0.35, fondo / 2 + 0.35);
        grupo.add(viga);
    }

    const puerta = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.8, 0.25), matViga);
    puerta.position.set(-2.5, 1.4, fondo / 2 + 0.06);
    grupo.add(puerta);

    [-4.8, 1.2, 4.2].forEach((vx) => {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.4, 0.25), matSombra);
        vent.position.set(vx, 2.5, fondo / 2 + 0.06);
        grupo.add(vent);
    });

    return { grupo, radioColision: 7.2 };
}

function crearPuestoGrandeDesierto(rng) {
    const grupo = new THREE.Group();

    const combinaciones = [
        ['#c8553d', '#f2cc8f'],
        ['#bc6c25', '#fefae0'],
        ['#2b6777', '#e0fbfc']
    ];
    const [c1, c2] = combinaciones[Math.floor(rng() * combinaciones.length)];
    const texToldo = crearTexturaToldo(c1, c2);

    const matMadera = new THREE.MeshStandardMaterial({ color: 0x694017, roughness: 0.88 });
    const matAdobe = new THREE.MeshStandardMaterial({ color: 0xcf915d, roughness: 0.9 });
    const matToldo = new THREE.MeshStandardMaterial({
        map: texToldo,
        roughness: 0.75,
        side: THREE.DoubleSide
    });
    const matVasija = new THREE.MeshStandardMaterial({ color: 0xb5522d, roughness: 0.72 });

    const ancho = 9.6;
    const fondo = 6.4;
    const altoPoste = 3.7;

    const muroTrasero = new THREE.Mesh(new THREE.BoxGeometry(ancho * 0.88, 3.0, 2.2), matAdobe);
    muroTrasero.position.set(0, 1.5, -fondo / 2 + 1.1);
    muroTrasero.castShadow = true;
    muroTrasero.receiveShadow = true;
    grupo.add(muroTrasero);

    const mostrador = new THREE.Mesh(new THREE.BoxGeometry(ancho, 1.15, 1.3), matMadera);
    mostrador.position.set(0, 0.575, fondo / 2 - 0.7);
    mostrador.castShadow = true;
    mostrador.receiveShadow = true;
    grupo.add(mostrador);

    const geoPoste = new THREE.CylinderGeometry(0.17, 0.19, altoPoste, 8);
    for (const px of [-ancho / 2 + 0.3, 0, ancho / 2 - 0.3]) {
        for (const pz of [-fondo / 2 + 0.3, fondo / 2 - 0.3]) {
            const poste = new THREE.Mesh(geoPoste, matMadera);
            poste.position.set(px, altoPoste / 2, pz);
            poste.castShadow = true;
            grupo.add(poste);
        }
    }

    const toldo = new THREE.Mesh(new THREE.BoxGeometry(ancho + 0.9, 0.24, fondo + 1.0), matToldo);
    toldo.position.set(0, altoPoste + 0.15, 0);
    toldo.castShadow = true;
    grupo.add(toldo);

    [-3.2, -1.6, 1.8, 3.4].forEach((vx, idx) => {
        const vasija = new THREE.Mesh(
            new THREE.CylinderGeometry(0.55, 0.38, 1.15 + (idx % 2) * 0.25, 12),
            matVasija
        );
        vasija.position.set(vx, 1.7, fondo / 2 - 0.7);
        vasija.castShadow = true;
        grupo.add(vasija);
    });

    return { grupo, radioColision: 5.0 };
}

function crearPosteLuz(esCanon) {
    const grupo = new THREE.Group();
    const alto = 7.8;

    const matPoste = new THREE.MeshStandardMaterial({
        color: esCanon ? 0x3b332c : 0x2b303a,
        roughness: 0.45,
        metalness: 0.75
    });
    const matFoco = new THREE.MeshStandardMaterial({
        color: 0xfff3c4,
        emissive: esCanon ? 0xffaa33 : 0xffe699,
        emissiveIntensity: 1.6,
        roughness: 0.2
    });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.9, 10), matPoste);
    base.position.y = 0.45;
    base.castShadow = true;
    grupo.add(base);

    const mastil = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, alto, 10), matPoste);
    mastil.position.y = alto / 2;
    mastil.castShadow = true;
    grupo.add(mastil);

    const brazo = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 2.2), matPoste);
    brazo.position.set(0, alto - 0.1, 1.0);
    brazo.rotation.x = 0.18;
    brazo.castShadow = true;
    grupo.add(brazo);

    const cabezal = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.95), matPoste);
    cabezal.position.set(0, alto - 0.28, 1.95);
    cabezal.castShadow = true;
    grupo.add(cabezal);

    const lampara = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.72), matFoco);
    lampara.position.set(0, alto - 0.4, 1.95);
    grupo.add(lampara);

    return { grupo, radioColision: 0.55 };
}

/**
 * Molino de viento alto para el mapa del desierto/cañón, con aspas giratorias.
 */
function crearMolinoViento(rng, escala = 1) {
    const grupo = new THREE.Group();
    const altoTorre = 28 * escala;

    const matTorre = new THREE.MeshStandardMaterial({
        color: 0xe8e2d5,
        roughness: 0.78,
        metalness: 0.12
    });
    const matDetalle = new THREE.MeshStandardMaterial({
        color: 0x9c4a2b,
        roughness: 0.65,
        metalness: 0.25
    });
    const matAspa = new THREE.MeshStandardMaterial({
        color: 0xf5f2eb,
        roughness: 0.6,
        metalness: 0.1
    });

    // Pedestal base
    const base = new THREE.Mesh(
        new THREE.CylinderGeometry(2.1 * escala, 2.8 * escala, 2.6 * escala, 12),
        matDetalle
    );
    base.position.y = 1.3 * escala;
    base.castShadow = true;
    base.receiveShadow = true;
    grupo.add(base);

    // Torre conica alta
    const torre = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95 * escala, 1.95 * escala, altoTorre, 14),
        matTorre
    );
    torre.position.y = 2.2 * escala + altoTorre / 2;
    torre.castShadow = true;
    torre.receiveShadow = true;
    grupo.add(torre);

    const yRotor = 2.2 * escala + altoTorre;
    const gondola = new THREE.Mesh(
        new THREE.BoxGeometry(1.7 * escala, 1.6 * escala, 3.2 * escala),
        matTorre
    );
    gondola.position.set(0, yRotor, -0.4 * escala);
    gondola.castShadow = true;
    grupo.add(gondola);

    // Rotor giratorio con 3 aspas
    const rotor = new THREE.Group();
    rotor.position.set(0, yRotor, 1.35 * escala);

    const buje = new THREE.Mesh(
        new THREE.ConeGeometry(0.65 * escala, 1.2 * escala, 12),
        matDetalle
    );
    buje.rotation.x = Math.PI / 2;
    buje.position.z = 0.45 * escala;
    rotor.add(buje);

    const largoAspa = 11.5 * escala;
    const geoAspa = new THREE.BoxGeometry(0.95 * escala, largoAspa, 0.14 * escala);
    geoAspa.translate(0, largoAspa / 2 + 0.35 * escala, 0);

    for (let i = 0; i < 3; i++) {
        const aspa = new THREE.Mesh(geoAspa, matAspa);
        aspa.rotation.z = (i * Math.PI * 2) / 3;
        aspa.castShadow = true;
        rotor.add(aspa);
    }

    rotor.rotation.z = rng() * Math.PI * 2;
    grupo.add(rotor);

    return {
        grupo,
        rotor,
        velocidadGiro: (0.75 + rng() * 0.45) * (rng() < 0.5 ? 1 : -1),
        radioColision: 2.6 * escala
    };
}


export function agregarDecoracionesEscenario(scene, pistaInfo, datosMapa, obtenerAltura = null) {
    const obstaculosNuevos = [];
    const molinos = [];

    if (!pistaInfo?.curva || !datosMapa) {
        return { obstaculosNuevos, actualizar: () => {} };
    }

    const esCanon = datosMapa.ambiente?.tipo === 'canon';
    const rng = crearRng(esCanon ? 9001 : 4001);
    const mitadAncho = (datosMapa.anchoPista || 20) / 2;
    const pInicio = pistaInfo.curva.getPointAt(0);

    // 1. Casas grandes y puestos amplios a los costados de la pista
    const posicionesEstructuras = [0.08, 0.21, 0.35, 0.50, 0.65, 0.80, 0.92];

    posicionesEstructuras.forEach((u, idx) => {
        const pt = pistaInfo.curva.getPointAt(u);
        const tan = pistaInfo.curva.getTangentAt(u).normalize();
        const der = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

        const lado = idx % 2 === 0 ? 1 : -1;
        const distanciaLateral = mitadAncho + 17.5 + (idx % 3) * 3.5;

        const x = pt.x + der.x * lado * distanciaLateral;
        const z = pt.z + der.z * lado * distanciaLateral;

        if (Math.hypot(x - pInicio.x, z - pInicio.z) < 34) return;

        const esPuesto = idx === 2 || idx === 5;
        const { grupo, radioColision } = esCanon
            ? (esPuesto ? crearPuestoGrandeDesierto(rng) : crearCasaGrandeDesierto(rng))
            : (esPuesto ? crearPuestoGrandeValle(rng) : crearCasaGrandeValle(rng));

        const chocaConExistente = (pistaInfo.obstaculos || []).some(
            (obs) => Math.hypot(x - obs.x, z - obs.z) < obs.radio + radioColision + 2.0
        );
        if (chocaConExistente) return;

        const y = obtenerAltura ? obtenerAltura(x, z) : 0;
        grupo.position.set(x, y, z);

        const anguloMirandoPista = Math.atan2(pt.x - x, pt.z - z);
        grupo.rotation.y = anguloMirandoPista + (rng() - 0.5) * 0.18;

        scene.add(grupo);
        obstaculosNuevos.push({
            x,
            z,
            radio: radioColision,
            tipo: esPuesto ? 'puesto_grande' : 'casa_grande'
        });
    });

    // 2. Postes de luz novedosos espaciados a lo largo de la pista
    const totalPostes = 24;
    for (let i = 0; i < totalPostes; i++) {
        const u = (i + 0.5) / totalPostes;
        const pt = pistaInfo.curva.getPointAt(u);
        const tan = pistaInfo.curva.getTangentAt(u).normalize();
        const der = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

        const lado = i % 2 === 0 ? 1 : -1;
        const distanciaLateral = mitadAncho + 7.2;
        const x = pt.x + der.x * lado * distanciaLateral;
        const z = pt.z + der.z * lado * distanciaLateral;

        if (Math.hypot(x - pInicio.x, z - pInicio.z) < 16) continue;

        const choca = [...(pistaInfo.obstaculos || []), ...obstaculosNuevos].some(
            (obs) => Math.hypot(x - obs.x, z - obs.z) < obs.radio + 1.8
        );
        if (choca) continue;

        const { grupo: poste, radioColision } = crearPosteLuz(esCanon);
        const y = obtenerAltura ? obtenerAltura(x, z) : 0;
        poste.position.set(x, y, z);
        poste.rotation.y = Math.atan2(pt.x - x, pt.z - z);

        scene.add(poste);
        obstaculosNuevos.push({
            x,
            z,
            radio: radioColision,
            tipo: 'poste_luz'
        });
    }

    // 3. Molinos de viento en el mapa del cañón (para llenar la amplitud del desierto)
    if (esCanon) {
        const posicionesMolinos = [0.12, 0.29, 0.46, 0.63, 0.78, 0.90];
        posicionesMolinos.forEach((u, idx) => {
            const pt = pistaInfo.curva.getPointAt(u);
            const tan = pistaInfo.curva.getTangentAt(u).normalize();
            const der = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

            const lado = idx % 2 === 0 ? -1 : 1;
            const distanciaLateral = mitadAncho + 44 + (idx % 3) * 14;
            const x = pt.x + der.x * lado * distanciaLateral;
            const z = pt.z + der.z * lado * distanciaLateral;

            if (Math.hypot(x - pInicio.x, z - pInicio.z) < 45) return;

            const escala = 0.95 + (idx % 3) * 0.18;
            const molino = crearMolinoViento(rng, escala);

            const choca = [...(pistaInfo.obstaculos || []), ...obstaculosNuevos].some(
                (obs) => Math.hypot(x - obs.x, z - obs.z) < obs.radio + molino.radioColision + 4.0
            );
            if (choca) return;

            const y = obtenerAltura ? obtenerAltura(x, z) : 0;
            molino.grupo.position.set(x, y, z);
            molino.grupo.rotation.y = Math.atan2(pt.x - x, pt.z - z);

            scene.add(molino.grupo);
            molinos.push(molino);
            obstaculosNuevos.push({
                x,
                z,
                radio: molino.radioColision,
                tipo: 'molino_viento'
            });
        });
    }

    function actualizar(delta) {
        for (const m of molinos) {
            m.rotor.rotation.z += m.velocidadGiro * delta;
        }
    }

    return {
        obstaculosNuevos,
        actualizar
    };
}