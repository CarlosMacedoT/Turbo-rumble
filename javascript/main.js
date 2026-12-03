import * as THREE from 'three';
import { iniciarJuego } from './juego.js';

// 1. Crear escena y la camara

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
    68,
    window.innerWidth / window.innerHeight,
    0.5,
    2500
);

// 2. Configurar renderizador

const renderer = new THREE.WebGLRenderer({
    antialias: true
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; // el escenario ajusta la exposición por mapa

const contenedor = document.getElementById('game-container');
contenedor.appendChild(renderer.domElement);

// Ajustar tamaño si cambia la ventana
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// 3. Iniciar el juego (menu + carrera)

iniciarJuego(scene, camera, renderer);
