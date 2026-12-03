TURBO RUMBLE


//1. DESCRIPCIÓN DEL VIDEOJUEGO

En este proyecto desarrollé un videojuego 3D de carreras arcade en tercera persona, utilizando JavaScript y la librería Three.js.

El juego consiste en competir en circuitos cerrados a varias vueltas contra vehículos controlados por inteligencia artificial, eligiendo previamente la dificultad, el vehículo y el mapa.

El jugador puede recolectar burbujas de poder durante la carrera para activar efectos como super velocidad, escudo o bomba para afectar a los rivales.

El objetivo principal es completar todas las vueltas del circuito, gestionar la posición en carrera y cruzar la meta en el mejor puesto posible.



//2. HERRAMIENTAS UTILIZADAS

- VS Code
- HTML
- CSS
- JavaScript (ES Modules)
- Three.js
- Live Server
- Modelos 3D en formato GLB (`dragon.glb`, `interceptor.glb`, `maelstrom.glb`, `stinger.glb`)



//3. COMO EJECUTAR EL VIDEOJUEGO

1. Abrir la carpeta del proyecto (`Turbo_Rumble`) en VS Code.
2. Tener instalada la extensión Live Server.
3. Abrir el archivo `index.html`.
4. Hacer clic derecho y seleccionar Open with Live Server.
5. El videojuego se abrirá en el navegador mostrando el menú principal.
6. Seleccionar la dificultad, elegir auto y mapa, y presionar ¡ARRANCAR CARRERA!.
7. Esperar el conteo regresivo de salida (`3 - 2 - 1 - ¡YA!`) para comenzar a conducir.



//4. CONTROLES DEL JUEGO

- Tecla W / Flecha Arriba: acelerar.
- Tecla S / Flecha Abajo: frenar o retroceder.
- Tecla A / Flecha Izquierda: girar a la izquierda.
- Tecla D / Flecha Derecha: girar a la derecha.
- Barra espaciadora: activar el poder de la burbuja recogida.
- Tecla ESC: volver al menú principal durante la carrera.



//5. CARACTERISTICAS DEL VIDEOJUEGO

- Creé un menú interactivo con selector de dificultad (Fácil, Normal y Difícil), selector de 4 vehículos con visor 3D y selector de 2 mapas.
- Implementé dos circuitos jugables (Circuito del Valle y Circuito del Cañón) con pista, decoraciones y obstáculos.
- Agregué modelos 3D de vehículos en formato GLB con giro de ruedas y cámara en tercera persona.
- Implementé un conteo regresivo de salida (`3 - 2 - 1 - ¡YA!`) de 3 segundos que mantiene los vehículos detenidos y alineados detrás de la línea de meta antes de iniciar.
- Desarrollé rivales con inteligencia artificial que recorren el circuito, colisionan con obstáculos y entre sí, y reaccionan ante explosiones de bomba.
- Implementé un sistema de burbujas de poder (super velocidad, escudo y bomba) con indicador en pantalla.
- Creé el seguimiento de vueltas, posiciones en tiempo real, velocímetro en km/h y minimapa.
- Agregué una pantalla de resultados al finalizar la carrera con opciones para repetir o volver al menú principal.



//6. ARCHIVOS DEL PROYECTO

- index.html: contiene la estructura principal del menú y del HUD de carrera.
- styles.css: contiene los estilos visuales del menú y la interfaz.
- javascript/main.js: inicializa la escena, cámara, renderer y arranca el juego.
- javascript/juego.js: controla el flujo del menú, estados de carrera, conteo de salida, vueltas, posiciones y bucle principal.
- javascript/escenario.js: construye los mapas, la curva de la pista y los elementos del circuito.
- javascript/decoracionescenario.js: genera decoraciones y detalles ambientales en los mapas.
- javascript/carros.js: define el catálogo de autos, carga modelos GLB y anima las ruedas.
- javascript/jugador.js: controla el movimiento, físicas, cámara y poderes del vehículo del jugador.
- javascript/rivales.js: controla el comportamiento, rutas y colisiones de los autos rivales.
- javascript/controles.js: gestiona la lectura de las entradas del teclado.
- models/: contiene los modelos 3D de los vehículos en formato GLB.



//7. DEMOSTRACION DEL VIDEOJUEGO

La demostración del funcionamiento del videojuego se encuentra en el video realizado para la entrega del proyecto.

En el video se muestra la navegación por el menú, la selección de dificultad, auto y mapa, el conteo de salida detrás de la línea de meta, la conducción en pista, el uso de poderes, el minimapa y la pantalla final de resultados.