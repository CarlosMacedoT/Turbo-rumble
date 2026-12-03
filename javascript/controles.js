
// CONTROLES CON W, A, S, D Y PODER (ESPACIO / E)

export function crearControles() {
    const teclas = {
        w: false,
        a: false,
        s: false,
        d: false,
        poder: false
    };

    let poderPresionadoFrame = false;

    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space' || e.code === 'KeyE') {
            if (!teclas.poder) {
                poderPresionadoFrame = true;
            }
            teclas.poder = true;
            if (e.code === 'Space') e.preventDefault();
            return;
        }
        const k = e.key.toLowerCase();
        if (k in teclas) teclas[k] = true;
    });

    window.addEventListener('keyup', (e) => {
        if (e.code === 'Space' || e.code === 'KeyE') {
            teclas.poder = false;
            return;
        }
        const k = e.key.toLowerCase();
        if (k in teclas) teclas[k] = false;
    });

    return {
        leer() {
            const activarPoder = poderPresionadoFrame;
            poderPresionadoFrame = false;
            return {
                acelerar: teclas.w,
                frenar: teclas.s,
                izquierda: teclas.a,
                derecha: teclas.d,
                activarPoder
            };
        }
    };
}
