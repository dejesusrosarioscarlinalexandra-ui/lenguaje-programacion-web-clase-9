const express = require("express");
const cors = require("cors");

require("dotenv").config();

const { createClient } = require("@supabase/supabase-js");

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SECRET_KEY
);

console.log("URL cargada:", process.env.SUPABASE_URL);
console.log(
    "Clave secreta cargada:",
    process.env.SUPABASE_SECRET_KEY ? "Sí" : "No"
);

const app = express();
const PORT = process.env.PORT || 3000;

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

// Consultar todos los pedidos desde Supabase.
app.get("/api/pedidos", async (req, res) => {
    try {
        const { data, error } = await supabase
            .from("pedidos")
            .select("*");

        if (error) {
            throw error;
        }

        res.json(data);

    } catch (error) {
        console.error("Error al consultar pedidos:", error);

        res.status(500).json({
            mensaje: "No se pudieron consultar los pedidos."
        });
    }
});


// Registrar un pedido en Supabase.
app.post("/api/pedidos", async (req, res) => {
    try {
        const nuevoPedido = req.body;

        if (
            !nuevoPedido ||
            !nuevoPedido.id ||
            !nuevoPedido.numero ||
            !nuevoPedido.cliente
        ) {
            return res.status(400).json({
                mensaje: "Faltan datos obligatorios del pedido."
            });
        }

        const { data, error } = await supabase
            .from("pedidos")
            .insert([nuevoPedido])
            .select()
            .single();

        if (error) {
            if (error.code === "23505") {
                return res.status(409).json({
                    mensaje: "Este pedido ya está registrado."
                });
            }

            throw error;
        }

        res.status(201).json({
            mensaje: "Pedido registrado correctamente.",
            pedido: data
        });

    } catch (error) {
        console.error("Error al registrar pedido:", error);

        res.status(500).json({
            mensaje: "No se pudo registrar el pedido."
        });
    }
});


// Actualizar un pedido en Supabase.
app.put("/api/pedidos/:id", async (req, res) => {
    try {
        const id = req.params.id;

        const { id: idRecibido, ...datosActualizar } = req.body;

        const { data, error } = await supabase
            .from("pedidos")
            .update(datosActualizar)
            .eq("id", id)
            .select()
            .maybeSingle();

        if (error) {
            throw error;
        }

        if (!data) {
            return res.status(404).json({
                mensaje: "No se encontró el pedido."
            });
        }

        res.json({
            mensaje: "Pedido actualizado correctamente.",
            pedido: data
        });

    } catch (error) {
        console.error("Error al actualizar pedido:", error);

        res.status(500).json({
            mensaje: "No se pudo actualizar el pedido."
        });
    }
});
// Registrar un pago en Supabase.
app.post("/api/pagos", async (req, res) => {
    try {
        const nuevoPago = req.body;

        if (
            !nuevoPago ||
            !nuevoPago.id ||
            !nuevoPago.pedidoId ||
            nuevoPago.monto === undefined ||
            !nuevoPago.metodo ||
            !nuevoPago.fecha
        ) {
            return res.status(400).json({
                mensaje: "Faltan datos obligatorios del pago."
            });
        }

        const pagoParaGuardar = {
            id: String(nuevoPago.id),
            pedidoId: String(nuevoPago.pedidoId),
            numeroPedido: nuevoPago.numeroPedido || nuevoPago.numero || null,
            cliente: nuevoPago.cliente || null,
            monto: Number(nuevoPago.monto),
            metodo: nuevoPago.metodo,
            fecha: nuevoPago.fecha,
            nota: nuevoPago.nota || null
        };

        const { data, error } = await supabase
            .from("pagos")
            .insert([pagoParaGuardar])
            .select()
            .single();

        if (error) {
            if (error.code === "23505") {
                return res.status(409).json({
                    mensaje: "Este pago ya está registrado."
                });
            }

            throw error;
        }

        res.status(201).json({
            mensaje: "Pago registrado correctamente.",
            pago: data
        });

    } catch (error) {
        console.error("Error al registrar el pago:", error);

        res.status(500).json({
            mensaje: "No se pudo registrar el pago."
        });
    }
});

// Consultar todos los pagos desde Supabase.
app.get("/api/pagos", async (req, res) => {
    try {
        const { data, error } = await supabase
            .from("pagos")
            .select("*");

        if (error) throw error;

        res.json(data);

    } catch (error) {
        console.error("Error al consultar los pagos:", error);

        res.status(500).json({
            mensaje: "No se pudieron consultar los pagos."
        });
    }
});

// Registrar un arreglo en Supabase.
app.post("/api/catalogo", async (req, res) => {
    try {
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

        const { data, error } = await supabase
            .from("catalogo")
            .insert({
                id: nuevoArreglo.id,
                nombre: nuevoArreglo.nombre,
                descripcion: nuevoArreglo.descripcion || "",
                precio: Number(nuevoArreglo.precio),
                costo: Number(nuevoArreglo.costo),
                activo: nuevoArreglo.activo ?? true
            })
            .select()
            .single();

        if (error) {
            console.error("Error al registrar arreglo:", error);

            if (error.code === "23505") {
                return res.status(409).json({
                    mensaje: "Este arreglo ya está registrado."
                });
            }

            return res.status(500).json({
                mensaje: "No se pudo registrar el arreglo."
            });
        }

        res.status(201).json({
            mensaje: "Arreglo registrado correctamente.",
            arreglo: data
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensaje: "Error al registrar el arreglo."
        });
    }
});


// Consultar todos los arreglos de Supabase.
app.get("/api/catalogo", async (req, res) => {
    try {
        const { data, error } = await supabase
            .from("catalogo")
            .select("*")
            .order("nombre");

        if (error) {
            console.error("Error al consultar catálogo:", error);

            return res.status(500).json({
                mensaje: "No se pudo consultar el catálogo."
            });
        }

        res.json(data);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensaje: "Error al consultar el catálogo."
        });
    }
});


// Actualizar un arreglo en Supabase.
app.put("/api/catalogo/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const arregloActualizado = req.body;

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

        const { data, error } = await supabase
            .from("catalogo")
            .update({
                nombre: arregloActualizado.nombre,
                descripcion: arregloActualizado.descripcion || "",
                precio: Number(arregloActualizado.precio),
                costo: Number(arregloActualizado.costo),
                activo: arregloActualizado.activo ?? true
            })
            .eq("id", id)
            .select()
            .maybeSingle();

        if (error) {
            console.error("Error al actualizar arreglo:", error);

            return res.status(500).json({
                mensaje: "No se pudo actualizar el arreglo."
            });
        }

        if (!data) {
            return res.status(404).json({
                mensaje: "No se encontró el arreglo."
            });
        }

        res.json({
            mensaje: "Arreglo actualizado correctamente.",
            arreglo: data
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensaje: "Error al actualizar el arreglo."
        });
    }
});

app.get("/api/prueba-supabase", async (req, res) => {
    try {
        const { data, error } = await supabase
            .from("catalogo")
            .select("id")
            .limit(1);

        if (error) {
            
console.error("Error completo de Supabase:", error);

            return res.status(500).json({
                conectado: false,
                mensaje: "No se pudo consultar Supabase."
            });
        }

        res.json({
            conectado: true,
            mensaje: "Conexión con Supabase exitosa."
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            conectado: false,
            mensaje: "Error al conectar con Supabase."
        });
    }
});

// Iniciar servidor.
app.listen(PORT, () => {
    console.log(
        `Servidor de Floridulce funcionando en http://localhost:${PORT}`
    );
});