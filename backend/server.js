const express = require("express");
const cors = require("cors");

const app = express();
const PORT = 3000;

// Configuración del servidor.
app.use(cors());
app.use(express.json());

// Almacenamiento temporal de pedidos.
// Más adelante utilizaremos Supabase.
let pedidos = [];

// Almacenamiento temporal de pagos.
let pagosRegistrados = [];

// Almacenamiento temporal de catalogo.
let catalogo = [];

// Ruta principal.
app.get("/", (req, res) => {
    res.send("Servidor de Floridulce funcionando correctamente.");
});

// Comprobar el estado de la API.
app.get("/api/estado", (req, res) => {
    res.json({
        sistema: "Floridulce",
        estado: "Funcionando",
        mensaje: "La API de Floridulce está funcionando correctamente."
    });
});

// Consultar todos los pedidos.
app.get("/api/pedidos", (req, res) => {
    res.json(pedidos);
});

// Registrar un pedido.
app.post("/api/pedidos", (req, res) => {
    const nuevoPedido = req.body;

    if (!nuevoPedido || !nuevoPedido.id || !nuevoPedido.cliente) {
        return res.status(400).json({
            mensaje: "Faltan datos obligatorios del pedido."
        });
    }

    const existe = pedidos.some(
        pedido => pedido.id === nuevoPedido.id
    );

    if (existe) {
        return res.status(409).json({
            mensaje: "Este pedido ya está registrado."
        });
    }

    pedidos.push(nuevoPedido);

    res.status(201).json({
        mensaje: "Pedido recibido correctamente.",
        pedido: nuevoPedido
    });
});

// Actualizar un pedido.
app.put("/api/pedidos/:id", (req, res) => {
    const id = req.params.id;
    const pedidoActualizado = req.body;

    const indice = pedidos.findIndex(
        pedido => pedido.id === id
    );

    if (indice === -1) {
        return res.status(404).json({
            mensaje: "No se encontró el pedido."
        });
    }

    pedidos[indice] = {
        ...pedidos[indice],
        ...pedidoActualizado,
        id: pedidos[indice].id
    };

    res.json({
        mensaje: "Pedido actualizado correctamente.",
        pedido: pedidos[indice]
    });
});

// Registrar un pago.
app.post("/api/pagos", (req, res) => {
    const nuevoPago = req.body;

    if (
        !nuevoPago ||
        !nuevoPago.id ||
        !nuevoPago.pedidoId ||
        !nuevoPago.monto ||
        !nuevoPago.metodo ||
        !nuevoPago.fecha
    ) {
        return res.status(400).json({
            mensaje: "Faltan datos obligatorios del pago."
        });
    }

    const existe = pagosRegistrados.some(
        pago => pago.id === nuevoPago.id
    );

    if (existe) {
        return res.status(409).json({
            mensaje: "Este pago ya está registrado."
        });
    }

    pagosRegistrados.push(nuevoPago);

    res.status(201).json({
        mensaje: "Pago recibido correctamente.",
        pago: nuevoPago
    });
});

// Consultar todos los pagos registrados.
app.get("/api/pagos", (req, res) => {
    res.json(pagosRegistrados);
});

// Registrar un arreglo en el catálogo.
app.post("/api/catalogo", (req, res) => {
    const nuevoArreglo = req.body;

    if (
        !nuevoArreglo ||
        !nuevoArreglo.id ||
        !nuevoArreglo.nombre ||
        !Number.isFinite(Number(nuevoArreglo.precio)) ||
        Number(nuevoArreglo.precio) <= 0 ||
        !Number.isFinite(Number(nuevoArreglo.costo)) ||
        Number(nuevoArreglo.costo) < 0
    ) {
        return res.status(400).json({
            mensaje: "Faltan datos válidos del arreglo."
        });
    }

    const existe = catalogo.some(
        arreglo => arreglo.id === nuevoArreglo.id
    );

    if (existe) {
        return res.status(409).json({
            mensaje: "Este arreglo ya está registrado."
        });
    }

    catalogo.push(nuevoArreglo);

    res.status(201).json({
        mensaje: "Arreglo registrado correctamente.",
        arreglo: nuevoArreglo
    });
});

// Consultar todos los arreglos del catálogo.
app.get("/api/catalogo", (req, res) => {
    res.json(catalogo);
});

// Actualizar un arreglo del catálogo.
app.put("/api/catalogo/:id", (req, res) => {
    const id = req.params.id;
    const arregloActualizado = req.body;

    const indice = catalogo.findIndex(
        arreglo => arreglo.id === id
    );

    if (indice === -1) {
        return res.status(404).json({
            mensaje: "No se encontró el arreglo."
        });
    }

    if (
        !arregloActualizado ||
        !arregloActualizado.nombre ||
        !Number.isFinite(Number(arregloActualizado.precio)) ||
        Number(arregloActualizado.precio) <= 0 ||
        !Number.isFinite(Number(arregloActualizado.costo)) ||
        Number(arregloActualizado.costo) < 0
    ) {
        return res.status(400).json({
            mensaje: "Los datos del arreglo no son válidos."
        });
    }

    catalogo[indice] = {
        ...catalogo[indice],
        ...arregloActualizado,
        id: catalogo[indice].id
    };

    res.json({
        mensaje: "Arreglo actualizado correctamente.",
        arreglo: catalogo[indice]
    });
});

// Registrar un arreglo en el catálogo.
app.post("/api/catalogo", (req, res) => {
    const nuevoArreglo = req.body;

    if (
        !nuevoArreglo ||
        !nuevoArreglo.id ||
        !nuevoArreglo.nombre ||
        !Number.isFinite(Number(nuevoArreglo.precio)) ||
        Number(nuevoArreglo.precio) <= 0 ||
        !Number.isFinite(Number(nuevoArreglo.costo)) ||
        Number(nuevoArreglo.costo) < 0
    ) {
        return res.status(400).json({
            mensaje: "Faltan datos válidos del arreglo."
        });
    }

    const existe = catalogo.some(
        arreglo => arreglo.id === nuevoArreglo.id
    );

    if (existe) {
        return res.status(409).json({
            mensaje: "Este arreglo ya está registrado."
        });
    }

    catalogo.push(nuevoArreglo);

    res.status(201).json({
        mensaje: "Arreglo registrado correctamente.",
        arreglo: nuevoArreglo
    });
});

// Consultar todos los arreglos del catálogo.
app.get("/api/catalogo", (req, res) => {
    res.json(catalogo);
});

// Actualizar un pedido existente.
app.put("/api/pedidos/:id", (req, res) => {
    const id = req.params.id;
    const pedidoActualizado = req.body;

    const indice = pedidos.findIndex(
        pedido => pedido.id === id
    );

    if (indice === -1) {
        return res.status(404).json({
            mensaje: "No se encontró el pedido."
        });
    }

    if (!pedidoActualizado || !pedidoActualizado.cliente) {
        return res.status(400).json({
            mensaje: "Faltan datos del pedido."
        });
    }

    pedidos[indice] = {
        ...pedidos[indice],
        ...pedidoActualizado,
        id: pedidos[indice].id
    };

    res.json({
        mensaje: "Pedido actualizado correctamente.",
        pedido: pedidos[indice]
    });
});

// Iniciar servidor.
app.listen(PORT, () => {
    console.log(
        `Servidor de Floridulce funcionando en http://localhost:${PORT}`
    );
});