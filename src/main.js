const CLAVE_PEDIDOS = "floridulce_pedidos";
const CLAVE_PAGOS = "floridulce_pagos";
const CLAVE_CATALOGO = "floridulce_catalogo";
const CLAVE_SESION = "floridulce_propietario";

let pedidos = JSON.parse(localStorage.getItem(CLAVE_PEDIDOS)) || [];
let pagos = JSON.parse(localStorage.getItem(CLAVE_PAGOS)) || [];
let catalogo = JSON.parse(localStorage.getItem(CLAVE_CATALOGO)) || [];

// ======================================
// GUARDAR INFORMACIÓN
// ======================================

function guardarPedidos() {
    localStorage.setItem(CLAVE_PEDIDOS, JSON.stringify(pedidos));
}

function guardarPagos() {
    localStorage.setItem(CLAVE_PAGOS, JSON.stringify(pagos));
}

function guardarCatalogo() {
    localStorage.setItem(CLAVE_CATALOGO, JSON.stringify(catalogo));
}

function obtenerTotal(precio, descuento) {
    return Math.max(0, Number(precio) - Number(descuento));
}

function generarNumero() {
    const numeros = pedidos.map(pedido => {
        return Number(String(pedido.numero).replace("FL-", "")) || 0;
    });

    const siguiente = Math.max(0, ...numeros) + 1;

    return "FL-" + String(siguiente).padStart(4, "0");
}

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, caracter => {
        const equivalencias = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return equivalencias[caracter];
    });
}

function formatoDinero(cantidad) {
    return "RD$ " + Number(cantidad || 0).toFixed(2);
}

function obtenerFechaActual() {
    const fecha = new Date();
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    const dia = String(fecha.getDate()).padStart(2, "0");

    return `${anio}-${mes}-${dia}`;
}

// ======================================
// HISTORIAL Y CÁLCULO DE PAGOS
// ======================================

function obtenerPagado(pedido) {
    return pagos
        .filter(pago => pago.pedidoId === pedido.id)
        .reduce((suma, pago) => suma + Number(pago.monto), 0);
}

function obtenerSaldo(pedido) {
    if (pedido.estado === "Cancelado") {
        return 0;
    }

    return Math.max(0, Number(pedido.total) - obtenerPagado(pedido));
}

function actualizarEstadoPago(pedido) {
    const pagado = obtenerPagado(pedido);
    const total = Number(pedido.total);

    if (pagado >= total && total > 0) {
        pedido.estadoPago = "Pagado";
    } else if (pagado > 0) {
        pedido.estadoPago = "Abono";
    } else {
        pedido.estadoPago = "Pendiente";
    }
}
async function registrarMovimientoPago(pedido, monto, metodo, fecha, nota) {
    const nuevoPago = {
        id: Date.now().toString() + Math.random().toString(16).slice(2),
        pedidoId: pedido.id,
        numeroPedido: pedido.numero,
        cliente: pedido.cliente,
        monto: Number(monto),
        metodo: metodo,
        fecha: fecha,
        nota: nota || ""
    };

    // Primero registrar el pago en Supabase.
    try {
        const respuesta = await fetch(
            "https://floridulce-backend.onrender.com/api/pagos",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(nuevoPago)
            }
        );

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(
                resultado.mensaje || "No se pudo registrar el pago."
            );
        }

        // Utilizar el pago confirmado por Supabase.
        pagos.push(resultado.pago);
        guardarPagos();

    } catch (error) {
        console.error("Error al registrar el pago:", error);

        alert(
            "No se pudo registrar el pago en Supabase. Inténtalo nuevamente."
        );

        return false;
    }

    // Actualizar el estado de pago del pedido.
    actualizarEstadoPago(pedido);
    guardarPedidos();

    // Guardar los cambios del pedido en el backend.
    try {
        const respuestaPedido = await fetch(
            `https://floridulce-backend.onrender.com/api/pedidos/${encodeURIComponent(pedido.id)}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(pedido)
            }
        );

        if (!respuestaPedido.ok) {
            throw new Error("No se pudo actualizar el pedido.");
        }

        console.log("Pedido actualizado correctamente.");

    } catch (error) {
        console.error("Error al actualizar el pedido:", error);

        alert(
            "El pago quedó registrado, pero no se pudo actualizar el estado del pedido en el servidor."
        );
    }

    return true;
}
// ======================================
// ADAPTAR PEDIDOS ANTERIORES
// ======================================

function migrarPedidosAntiguos() {
    pedidos.forEach(pedido => {
        const tienePagos = pagos.some(
            pago => pago.pedidoId === pedido.id
        );

        if (!tienePagos && pedido.estadoPago === "Pagado") {
            pagos.push({
                id: "migrado-" + pedido.id,
                pedidoId: pedido.id,
                numeroPedido: pedido.numero,
                cliente: pedido.cliente,
                monto: Number(pedido.total) || 0,
                metodo: pedido.metodoPago || "Efectivo",
                fecha: pedido.fechaRegistro
                    ? pedido.fechaRegistro.substring(0, 10)
                    : obtenerFechaActual(),
                nota: "Pago completo de un pedido anterior"
            });
        }
    });

    guardarPagos();
}

migrarPedidosAntiguos();

// ======================================
// PÁGINA DE INICIO
// ======================================
function cargarInicio() {
    const total = pedidos.length;

    const pendientes = pedidos.filter(
        p => p.estado === "Pendiente"
    ).length;

    const preparacion = pedidos.filter(
        p => p.estado === "En preparación"
    ).length;

    const entregados = pedidos.filter(
        p => p.estado === "Entregado"
    ).length;

    document.getElementById("totalPedidos").textContent = total;
    document.getElementById("pedidosPendientes").textContent = pendientes;
    document.getElementById("pedidosPreparacion").textContent = preparacion;
    document.getElementById("pedidosEntregados").textContent = entregados;

    const tarjetaPendientes = document.getElementById("tarjetaPendientes");
    const tarjetaPreparacion = document.getElementById("tarjetaPreparacion");

    const seccion = document.getElementById("detalleEstados");
    const titulo = document.getElementById("tituloDetalleEstados");
    const tabla = document.getElementById("tablaResumenEstados");
    const mensaje = document.getElementById("mensajeEstadosVacio");

    function mostrarPedidosEstado(estado) {
        const pedidosFiltrados = pedidos.filter(
            pedido => pedido.estado === estado
        );

        seccion.hidden = false;
        titulo.textContent = "Pedidos " + estado.toLowerCase();
        tabla.innerHTML = "";

        if (pedidosFiltrados.length === 0) {
            mensaje.hidden = false;
            mensaje.textContent = "No hay pedidos en este estado.";
            return;
        }

        mensaje.hidden = true;

        pedidosFiltrados.forEach(pedido => {
            const fila = document.createElement("tr");

            fila.innerHTML = `
                <td>${escapar(pedido.numero)}</td>
                <td>${escapar(pedido.cliente)}</td>
                <td>${escapar(pedido.fecha)}</td>
                <td>${formatoDinero(pedido.total)}</td>
                <td>${escapar(pedido.estado)}</td>
            `;

            tabla.appendChild(fila);
        });
    }

    function configurarTarjeta(tarjeta, estado) {
        tarjeta.addEventListener("click", function() {
            mostrarPedidosEstado(estado);
        });

        tarjeta.addEventListener("keydown", function(evento) {
            if (evento.key === "Enter" || evento.key === " ") {
                evento.preventDefault();
                mostrarPedidosEstado(estado);
            }
        });
    }

    configurarTarjeta(tarjetaPendientes, "Pendiente");
    configurarTarjeta(tarjetaPreparacion, "En preparación");
}

// ======================================
// CATÁLOGO DE ARREGLOS
// ======================================

function llenarSelectorArreglos(pedidoEditar = null) {
    const selector = document.getElementById("arreglo");

    if (!selector) return;

    selector.innerHTML = '<option value="">Selecciona un arreglo</option>';

    catalogo
        .filter(arreglo => arreglo.activo !== false)
        .forEach(arreglo => {
            const opcion = document.createElement("option");

            opcion.value = arreglo.id;
            opcion.textContent = arreglo.nombre;

            selector.appendChild(opcion);
        });

    // Mantener disponible el arreglo de un pedido anterior,
    // aunque ya no esté activo en el catálogo.
    if (pedidoEditar && pedidoEditar.arregloId) {
        const existe = catalogo.some(
            arreglo => arreglo.id === pedidoEditar.arregloId
        );

        if (!existe) {
            const opcion = document.createElement("option");

            opcion.value = pedidoEditar.arregloId;
            opcion.textContent = pedidoEditar.arreglo || "Arreglo anterior";

            selector.appendChild(opcion);
        }
    }
}

function obtenerArreglo(id) {
    return catalogo.find(arreglo => arreglo.id === id);
}

// ======================================
// PÁGINA DE REGISTRO DE PEDIDOS
// ======================================


    async function configurarFormulario() {

    const formulario = document.getElementById("formularioPedido");

    if (!formulario) return;

    // Consultar los arreglos actualizados desde Supabase.
try {
    const respuesta = await fetch(
        "https://floridulce-backend.onrender.com/api/catalogo"
    );

    if (!respuesta.ok) {
        throw new Error("No se pudo consultar el catálogo.");
    }

    const catalogoActualizado = await respuesta.json();

    if (!Array.isArray(catalogoActualizado)) {
        throw new Error("La respuesta del catálogo no es válida.");
    }

    catalogo = catalogoActualizado;

} catch (error) {
    console.error("Error al cargar el catálogo:", error);

    alert(
        "No se pudo cargar el catálogo. Verifica que el servidor esté funcionando."
    );

    return;
}

    const campos = [
        "arreglo",
        "cliente",
        "telefono",
        "direccion",
        "descripcion",
        "comentario",
        "fecha",
        "hora",
        "precio",
        "descuento",
        "costo",
        "empleado",
        "estado",
        "metodoPago",
        "estadoPago"
    ];

    const parametros = new URLSearchParams(window.location.search);
    const idEditar = parametros.get("editar");

    const pedidoEditar = pedidos.find(p => p.id === idEditar);

    const titulo = document.getElementById("tituloFormulario");
    const botonGuardar = document.getElementById("botonGuardar");
    const estadoPago = document.getElementById("estadoPago");
    const grupoAbono = document.getElementById("grupoAbono");
    const montoAbono = document.getElementById("montoAbono");

    llenarSelectorArreglos(pedidoEditar);

    // La empleada no puede editar pedidos que ya están cancelados.
if (
    pedidoEditar &&
    pedidoEditar.estado === "Cancelado" &&
    !esPropietario()
) {
    alert("Solamente la propietaria puede administrar pedidos cancelados.");
    window.location.href = "pedidos.html";
    return;
}

    if (pedidoEditar) {
        titulo.textContent = "Editar pedido " + pedidoEditar.numero;
        botonGuardar.textContent = "Actualizar pedido";

        campos.forEach(campo => {
            const elemento = document.getElementById(campo);

            if (
                elemento &&
                pedidoEditar[campo] !== undefined &&
                campo !== "costo"
            ) {
                elemento.value = pedidoEditar[campo];
            }
        });

        // Recuperar el arreglo que tenía seleccionado el pedido.
const selectorArregloEditar = document.getElementById("arreglo");

if (selectorArregloEditar) {
    const arregloGuardado = catalogo.find(
        arreglo =>
            arreglo.id === pedidoEditar.arregloId ||
            arreglo.nombre === pedidoEditar.arreglo
    );

    if (arregloGuardado) {
        selectorArregloEditar.value = arregloGuardado.id;
    } else if (pedidoEditar.arregloId) {
        selectorArregloEditar.value = pedidoEditar.arregloId;
    }
}

         // Solo la propietaria puede seleccionar Cancelado.
const selectorEstado = document.getElementById("estado");

if (selectorEstado && !esPropietario()) {
    const opcionCancelado = Array.from(
        selectorEstado.options
    ).find(opcion => opcion.value === "Cancelado");

    if (opcionCancelado) {
        opcionCancelado.remove();
    }

}

        document.getElementById("precio").value = pedidoEditar.precio;
        document.getElementById("costo").value = pedidoEditar.costo || 0;

        // No modificar los pagos desde el formulario de pedidos.
        estadoPago.disabled = true;
        document.getElementById("metodoPago").disabled = true;
        grupoAbono.style.display = "none";

        const aviso = document.createElement("p");
        aviso.className = "aviso-pago";
        aviso.textContent =
            "Los pagos de este pedido se administran desde Control de pagos.";

        estadoPago.parentElement.insertAdjacentElement("afterend", aviso);
    }

    const selectorArreglo = document.getElementById("arreglo");
    const campoPrecio = document.getElementById("precio");
    const campoCosto = document.getElementById("costo");
    const campoDescripcion = document.getElementById("descripcion");

    // Cargar el precio y costo del arreglo seleccionado.
    selectorArreglo.addEventListener("change", function() {
        const arreglo = obtenerArreglo(this.value);

        if (!arreglo) return;

        campoPrecio.value = arreglo.precio;
        campoCosto.value = arreglo.costo;

        if (campoDescripcion) {
    campoDescripcion.value = arreglo.descripcion || "";
}
        actualizarTotal();
    });

    function actualizarTotal() {
        const precio = Number(campoPrecio.value) || 0;
        const descuento = Number(
            document.getElementById("descuento").value
        ) || 0;

        const total = obtenerTotal(precio, descuento);

        document.getElementById("totalCalculado").textContent =
            formatoDinero(total);
    }

    function actualizarCampoAbono() {
        if (!pedidoEditar && estadoPago.value === "Abono") {
            grupoAbono.style.display = "flex";
            montoAbono.required = true;
        } else {
            grupoAbono.style.display = "none";
            montoAbono.required = false;
            montoAbono.value = "";
        }
    }

    campoPrecio.addEventListener("input", actualizarTotal);

    document.getElementById("descuento").addEventListener(
        "input",
        actualizarTotal
    );

    estadoPago.addEventListener("change", actualizarCampoAbono);

    actualizarTotal();
    actualizarCampoAbono();

formulario.addEventListener("submit", async function(evento) {
        evento.preventDefault();

        const datos = {};

        campos.forEach(campo => {
            const elemento = document.getElementById(campo);

            if (elemento) {
                datos[campo] = elemento.value.trim();
            }
        });

        // Impedir que la empleada cancele un pedido desde el formulario.
if (!esPropietario() && datos.estado === "Cancelado") {
    alert("Solamente la propietaria puede cancelar pedidos.");
    return;
}

        const precio = Number(datos.precio);
        const descuento = Number(datos.descuento);
        const costo = Number(datos.costo);

        const arregloSeleccionado = obtenerArreglo(datos.arreglo);

        if (!datos.arreglo) {
            alert("Selecciona un arreglo del catálogo.");
            return;
        }

        if (!arregloSeleccionado && !pedidoEditar) {
            alert("El arreglo seleccionado no está disponible.");
            return;
        }

        if (precio <= 0 || !Number.isFinite(precio)) {
            alert("El precio debe ser mayor que cero.");
            return;
        }

        if (
            descuento < 0 ||
            !Number.isFinite(descuento) ||
            descuento > precio
        ) {
            alert("El descuento no puede ser negativo ni superar el precio.");
            return;
        }

        if (costo < 0 || !Number.isFinite(costo)) {
            alert("El costo de elaboración no puede ser negativo.");
            return;
        }

        if (!/^[0-9+\-\s()]{7,20}$/.test(datos.telefono)) {
            alert("Introduce un número de teléfono válido.");
            return;
        }

        if (
            new Date(datos.fecha + "T00:00:00") <
            new Date(obtenerFechaActual() + "T00:00:00")
        ) {
            if (!pedidoEditar || datos.fecha !== pedidoEditar.fecha) {
                alert("La fecha de entrega no puede ser anterior a hoy.");
                return;
            }
        }

        const total = obtenerTotal(precio, descuento);

        if (!datos.cliente || !datos.direccion || !datos.fecha) {
            alert("Completa los datos obligatorios del pedido.");
            return;
        }

        if (!pedidoEditar) {
            let montoInicial = 0;

            if (datos.estadoPago === "Abono") {
                montoInicial = Number(montoAbono.value);

                if (
                    !Number.isFinite(montoInicial) ||
                    montoInicial <= 0 ||
                    montoInicial >= total
                ) {
                    alert(
                        "El abono debe ser mayor que cero y menor que el total."
                    );
                    return;
                }
            }

            if (datos.estadoPago === "Pagado") {
                montoInicial = total;
            }

            const nuevoPedido = {
                id: Date.now().toString(),
                numero: generarNumero(),

                ...datos,

                arregloId: arregloSeleccionado.id,
                arreglo: arregloSeleccionado.nombre,
                precio: precio,
                costo: costo,
                total: total,

                fechaRegistro: obtenerFechaActual()
            };

            pedidos.push(nuevoPedido);
            guardarPedidos();

            // Enviar una copia del pedido al backend.
            try {
                const respuesta = await fetch(
                    "https://floridulce-backend.onrender.com/api/pedidos",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify(nuevoPedido)
                    }
                );

                const resultado = await respuesta.json();

                if (!respuesta.ok) {
                    console.error(
                        "No se pudo enviar el pedido:",
                        resultado.mensaje
                    );
                } else {
                    console.log(
                        "Pedido enviado al backend:",
                        resultado.pedido
                    );
                }

            } catch (error) {
                console.error(
                    "Error al conectar con el backend:",
                    error
                );
            }

            if (montoInicial > 0) {
                registrarMovimientoPago(
                    nuevoPedido,
                    montoInicial,
                    datos.metodoPago,
                    obtenerFechaActual(),
                    datos.estadoPago === "Abono"
                        ? "Abono inicial del pedido"
                        : "Pago completo al registrar el pedido"
                );
            }

            alert("El pedido se registró correctamente.");

        } else {
            const indice = pedidos.findIndex(p => p.id === idEditar);

            if (indice === -1) {
                alert("No se encontró el pedido que deseas actualizar.");
                return;
            }
// Mantener los datos originales si no se cambia el arreglo.
const arregloNuevo = obtenerArreglo(datos.arreglo);

let precioFinal = Number(pedidoEditar.precio);
let costoFinal = Number(pedidoEditar.costo || 0);
let nombreArreglo = pedidoEditar.arreglo;
let arregloId = pedidoEditar.arregloId;

const mismoArreglo = pedidoEditar.arregloId
    ? datos.arreglo === pedidoEditar.arregloId
    : datos.arreglo === pedidoEditar.arreglo;

if (!mismoArreglo && arregloNuevo) {
    precioFinal = Number(arregloNuevo.precio);
    costoFinal = Number(arregloNuevo.costo);
    nombreArreglo = arregloNuevo.nombre;
    arregloId = arregloNuevo.id;
}
            const totalNuevo = obtenerTotal(precioFinal, descuento);

            pedidos[indice] = {
                ...pedidos[indice],
                ...datos,

                arregloId: arregloId,
                arreglo: nombreArreglo,
                precio: precioFinal,
                costo: costoFinal,
                total: totalNuevo,

                estadoPago: pedidos[indice].estadoPago,
                metodoPago: pedidos[indice].metodoPago
            };

           actualizarEstadoPago(pedidos[indice]);
guardarPedidos();

// Enviar los cambios del pedido al backend.
try {
    let respuesta = await fetch (
        `https://floridulce-backend.onrender.com/api/pedidos/${encodeURIComponent(idEditar)}`,
        {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(pedidos[indice])
        }
    );

    // Si el pedido todavía no existe en el backend,
    // registrarlo para mantenerlo sincronizado.
    if (respuesta.status === 404) {
        respuesta = await fetch(
            "https://floridulce-backend.onrender.com/api/pedidos",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(pedidos[indice])
            }
        );
    }

    if (!respuesta.ok) {
        const resultado = await respuesta.json();

        console.error(
            "No se pudo actualizar el pedido en el backend:",
            resultado.mensaje
        );
    }

} catch (error) {
    console.error(
        "Error al actualizar el pedido en el backend:",
        error
    );
}

alert("El pedido se actualizó correctamente.");

        }

        window.location.href = "pedidos.html";
    });

    document.getElementById("botonLimpiar").addEventListener(
        "click",
        function() {
            if (pedidoEditar) {
                const confirmar = confirm(
                    "¿Deseas dejar de editar este pedido?"
                );

                if (confirmar) {
                    window.location.href = "registrar.html";
                }
            } else {
                formulario.reset();

                document.getElementById("descuento").value = 0;
                document.getElementById("costo").value = 0;

                actualizarTotal();
                actualizarCampoAbono();
            }
        }
    );
}

// ======================================
// PÁGINA DE CONSULTA DE PEDIDOS
// ======================================
function cargarPedidos() {
    const tabla = document.getElementById("tablaPedidos");

    if (!tabla) return;

    const buscador = document.getElementById("buscador");
    const mensajeVacio = document.getElementById("mensajeVacio");

    const estados = [
        "Pendiente",
        "En preparación",
        "Listo",
        "Entregado"
    ];

    function mostrarPedidos() {
        const busqueda = buscador.value.toLowerCase().trim();

        const filtrados = pedidos.filter(pedido =>
            String(pedido.cliente).toLowerCase().includes(busqueda) ||
            String(pedido.numero).toLowerCase().includes(busqueda)
        );

        tabla.innerHTML = "";

        if (filtrados.length === 0) {
            mensajeVacio.hidden = false;

            mensajeVacio.textContent = pedidos.length === 0
                ? "No hay pedidos registrados."
                : "No se encontraron pedidos con esa búsqueda.";

            return;
        }

        mensajeVacio.hidden = true;

        filtrados.forEach(pedido => {
            const fila = document.createElement("tr");

            let controlEstado = "";

            if (pedido.estado === "Cancelado") {
                controlEstado = `
                    <span class="estado-etiqueta">
                        Cancelado
                    </span>
                `;
            } else {
                controlEstado = `
                    <select
                        class="selector-estado-pedido"
                        data-id="${escapar(pedido.id)}"
                        aria-label="Cambiar estado del pedido ${escapar(pedido.numero)}">

                        ${estados.map(estado => `
                            <option value="${estado}"
                                ${pedido.estado === estado ? "selected" : ""}>
                                ${estado}
                            </option>
                        `).join("")}

                    </select>
                `;
            }

            // El botón de cancelar solamente aparece para la propietaria.
            const botonCancelar = esPropietario()
                ? `
                    <button class="boton-pequeno cancelar"
                        data-accion="cancelar"
                        data-id="${escapar(pedido.id)}">
                        Cancelar
                    </button>
                `
                : "";

            fila.innerHTML = `
                <td>${escapar(pedido.numero)}</td>
                <td>${escapar(pedido.cliente)}</td>
                <td>${escapar(pedido.fecha)}</td>
                <td>${formatoDinero(pedido.total)}</td>

                <td>
                    ${controlEstado}
                </td>

                <td>
                    <div class="acciones">

                        <button class="boton-pequeno ver"
                            data-accion="ver"
                            data-id="${escapar(pedido.id)}">
                            Ver
                        </button>

                        <button class="boton-pequeno editar"
                            data-accion="editar"
                            data-id="${escapar(pedido.id)}">
                            Editar
                        </button>

                        ${botonCancelar}

                    </div>
                </td>
            `;

            tabla.appendChild(fila);
        });
    }

    // Cambiar el estado directamente desde la tabla.
    tabla.addEventListener("change", async function(evento) {
        const selector = evento.target.closest(
            ".selector-estado-pedido"
        );

        if (!selector) return;

        const pedido = pedidos.find(
            p => p.id === selector.dataset.id
        );

        if (!pedido || pedido.estado === "Cancelado") return;

        const estadoAnterior = pedido.estado;
const nuevoEstado = selector.value;

pedido.estado = nuevoEstado;

try {
    const respuesta = await fetch(
        `https://floridulce-backend.onrender.com/api/pedidos/${encodeURIComponent(pedido.id)}`,
        {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                estado: nuevoEstado
            })
        }
    );

    if (!respuesta.ok) {
        throw new Error("No se pudo actualizar el estado en Supabase.");
    }

    guardarPedidos();
    mostrarPedidos();

    alert("El estado del pedido se actualizó correctamente.");

} catch (error) {
    pedido.estado = estadoAnterior;
    mostrarPedidos();

    console.error("Error al actualizar el estado:", error);

    alert("No se pudo actualizar el estado. Inténtalo nuevamente.");
}

}); //Cierra el evento change

    buscador.addEventListener("input", mostrarPedidos);

    tabla.addEventListener("click", async function(evento) {
        const boton = evento.target.closest("button[data-accion]");

        if (!boton) return;

        const id = boton.dataset.id;
        const accion = boton.dataset.accion;
        const pedido = pedidos.find(p => p.id === id);

        if (!pedido) return;

        if (accion === "ver") {
            mostrarDetalles(pedido);
        }

        if (accion === "editar") {
            if (pedido.estado === "Cancelado") {
                alert("No se puede editar un pedido cancelado.");
                return;
            }

            window.location.href =
                "registrar.html?editar=" + encodeURIComponent(id);
        }

        if (accion === "cancelar") {

            // Protección: solamente la propietaria puede cancelar.
            if (!esPropietario()) {
                alert("Solamente la propietaria puede cancelar pedidos.");
                return;
            }

            if (pedido.estado === "Cancelado") {
                alert("Este pedido ya está cancelado.");
                return;
            }

            const confirmar = confirm(
                "¿Estás segura de que deseas cancelar el pedido " +
                pedido.numero + "?"
            );

            if (confirmar) {
    pedido.estado = "Cancelado";

    // Guardar la cancelación en el navegador.
    guardarPedidos();
    mostrarPedidos();

    // Enviar la cancelación al backend.
    try {
        let respuesta = await fetch(
            `https://floridulce-backend.onrender.com/api/pedidos/${encodeURIComponent(id)}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(pedido)
            }
        );

        // Si el pedido todavía no existe en Express,
        // registrarlo con su estado actual.
        if (respuesta.status === 404) {
            respuesta = await fetch(
                "https://floridulce-backend.onrender.com/api/pedidos",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(pedido)
                }
            );
        }

        if (!respuesta.ok) {
            throw new Error("No se pudo actualizar el pedido en el backend.");
        }

    } catch (error) {
        console.error(
            "Error al enviar la cancelación al backend:",
            error
        );
    }

    alert("El pedido fue cancelado.");
}
        }
    });

   // Mostrar primero los pedidos guardados en el navegador.
    mostrarPedidos();

    async function consultarPedidosBackend() {
    try {
        const respuesta = await fetch(
            "https://floridulce-backend.onrender.com/api/pedidos"
        );

        if (!respuesta.ok) {
            throw new Error("No se pudieron consultar los pedidos.");
        }

        const pedidosBackend = await respuesta.json();

        if (!Array.isArray(pedidosBackend)) {
            throw new Error("La respuesta de pedidos no es válida.");
        }

        // Supabase será la fuente principal de los pedidos.
        pedidos = pedidosBackend;

        // Actualizar la copia local del navegador.
        guardarPedidos();

        // Mostrar los pedidos recibidos desde Supabase.
        mostrarPedidos();

    } catch (error) {
        console.error(
            "No se pudieron consultar los pedidos de Supabase:",
            error
        );

        alert(
            "No se pudieron actualizar los pedidos. Verifica tu conexión con el servidor."
        );
    }
}

    consultarPedidosBackend();
}
// ======================================
// DETALLES DEL PEDIDO
// ======================================

function mostrarDetalles(pedido) {
    const dialogo = document.getElementById("dialogoDetalles");
    const contenido = document.getElementById("contenidoDetalles");

    const pagado = obtenerPagado(pedido);
    const saldo = obtenerSaldo(pedido);

    const detalles = [
        ["Número de pedido", pedido.numero],
        ["Cliente", pedido.cliente],
        ["Teléfono", pedido.telefono],
        ["Dirección", pedido.direccion],
        ["Arreglo", pedido.arreglo || "No especificado"],
        ["Descripción", pedido.descripcion],
        ["Comentario", pedido.comentario || "Sin comentarios"],
        ["Fecha de entrega", pedido.fecha],
        ["Hora de entrega", pedido.hora],
        ["Precio", formatoDinero(pedido.precio)],
        ["Descuento", formatoDinero(pedido.descuento)],
        ["Total", formatoDinero(pedido.total)],
        ["Empleado responsable", pedido.empleado],
        ["Estado del pedido", pedido.estado],
        ["Método de pago", pedido.metodoPago],
        ["Estado del pago", pedido.estadoPago],
        ["Dinero recibido", formatoDinero(pagado)],
        ["Saldo pendiente", formatoDinero(saldo)]
    ];

    // Solo la propietaria puede consultar el costo.
    if (esPropietario()) {
        detalles.splice(
            10,
            0,
            ["Costo de elaboración", formatoDinero(pedido.costo || 0)]
        );
    }

    contenido.innerHTML = detalles.map(([titulo, valor]) => `
        <div class="detalle-linea">
            <strong>${escapar(titulo)}:</strong>
            ${escapar(valor)}
        </div>
    `).join("");

    dialogo.showModal();
}

// ======================================
// ACCESO DE LA PROPIETARIA
// ======================================

function esPropietario() {
    return sessionStorage.getItem(CLAVE_SESION) === "activo";
}

function protegerPagina() {
    if (!esPropietario()) {
        alert("Debes iniciar sesión para acceder a esta sección.");

        window.location.href = "login.html";
        return false;
    }

    return true;
}

function configurarLogin() {
    const formulario = document.getElementById("formularioLogin");
    const contenedor = document.getElementById("contenedorLogin");

    if (!formulario) return;

    // Si ya existe una sesión, entrar directamente.
    if (esPropietario()) {
        window.location.replace("finanzas.html");
        return;
    }

    // Mostrar el formulario solamente si no hay sesión.
    if (contenedor) {
        contenedor.hidden = false;
    }

    formulario.addEventListener("submit", function(evento) {
        evento.preventDefault();

        const usuario = document.getElementById("usuario").value.trim();
        const clave = document.getElementById("clave").value;
        const error = document.getElementById("errorLogin");

        if (usuario === "Scarlin" && clave === "2006") {
            sessionStorage.setItem(CLAVE_SESION, "activo");
            window.location.href = "finanzas.html";
        } else {
            error.textContent =
                "El usuario o la contraseña son incorrectos.";

            error.hidden = false;
        }
    });
}

function cerrarSesion() {
    sessionStorage.removeItem(CLAVE_SESION);
    window.location.href = "login.html";
}

function mostrarCerrarSesionEnPaginasOperativas() {
    if (!esPropietario()) return;

    const menu = document.querySelector(".menu");

    if (!menu) return;
    
    // Ocultar el acceso del propietario cuando ya inició sesión.
const enlaceAcceso = menu.querySelector('a[href$="login.html"]');

if (enlaceAcceso) {
    enlaceAcceso.remove();
}

    const enlacesPropietario = [
        { texto: "Catálogo", pagina: "catalogo.html" },
        { texto: "Control de pagos", pagina: "pagos.html" },
        { texto: "Finanzas", pagina: "finanzas.html" }
    ];

    enlacesPropietario.forEach(function(item) {
        const yaExiste = Array.from(menu.querySelectorAll("a")).some(
            enlace => enlace.getAttribute("href")?.split("?")[0].endsWith(item.pagina)
        );

        if (yaExiste) return;

        const enlace = document.createElement("a");
        enlace.href = item.pagina;
        enlace.textContent = item.texto;

        menu.appendChild(enlace);
    });

    if (!document.getElementById("cerrarSesion")) {
        const enlace = document.createElement("a");

        enlace.href = "#";
        enlace.id = "cerrarSesion";
        enlace.textContent = "Cerrar sesión";

        menu.appendChild(enlace);
    }
}
// ======================================
// PÁGINA DE PAGOS
// ======================================

function cargarPagos() {
    console.log("PRUEBA: se ejecutó cargarPagos");
    const formulario = document.getElementById("formularioPago");

    if (!formulario) return;

    const selector = document.getElementById("pedidoSeleccionado");
    const montoPago = document.getElementById("montoPago");
    const fechaPago = document.getElementById("fechaPago");

    fechaPago.value = obtenerFechaActual();

    function llenarPedidos() {
        selector.innerHTML =
            '<option value="">Selecciona un pedido</option>';

        pedidos.forEach(pedido => {
            if (pedido.estado === "Cancelado") return;

            const saldo = obtenerSaldo(pedido);

            if (saldo <= 0) return;

            const opcion = document.createElement("option");

            opcion.value = pedido.id;
            opcion.textContent =
                pedido.numero + " - " + pedido.cliente +
                " (Saldo: " + formatoDinero(saldo) + ")";

            selector.appendChild(opcion);
        });
    }

    function mostrarResumen() {
        const pedido = pedidos.find(p => p.id === selector.value);

        if (!pedido) {
            document.getElementById("totalPedido").textContent =
                formatoDinero(0);

            document.getElementById("totalAbonado").textContent =
                formatoDinero(0);

            document.getElementById("saldoPendiente").textContent =
                formatoDinero(0);

            montoPago.max = "";
            return;
        }

        const pagado = obtenerPagado(pedido);
        const saldo = obtenerSaldo(pedido);

        document.getElementById("totalPedido").textContent =
            formatoDinero(pedido.total);

        document.getElementById("totalAbonado").textContent =
            formatoDinero(pagado);

        document.getElementById("saldoPendiente").textContent =
            formatoDinero(saldo);

        montoPago.max = saldo.toFixed(2);
    }

    function mostrarHistorial() {
        const tabla = document.getElementById("tablaPagos");
        const mensaje = document.getElementById("mensajePagosVacio");

        tabla.innerHTML = "";

        const pagosOrdenados = [...pagos].sort((a, b) =>
            String(b.fecha).localeCompare(String(a.fecha))
        );

        if (pagosOrdenados.length === 0) {
            mensaje.hidden = false;
            return;
        }

        mensaje.hidden = true;

        pagosOrdenados.forEach(pago => {
            const fila = document.createElement("tr");

            fila.innerHTML = `
                <td>${escapar(pago.numeroPedido)}</td>
                <td>${escapar(pago.cliente)}</td>
                <td>${escapar(pago.fecha)}</td>
                <td>${formatoDinero(pago.monto)}</td>
                <td>${escapar(pago.metodo)}</td>
                <td>${escapar(pago.nota || "")}</td>
            `;

            tabla.appendChild(fila);
        });
    }

    selector.addEventListener("change", mostrarResumen);

    formulario.addEventListener("submit", async function(evento) {
        evento.preventDefault();

        const pedido = pedidos.find(p => p.id === selector.value);

        if (!pedido) {
            alert("Selecciona un pedido válido.");
            return;
        }

        const monto = Number(montoPago.value);
        const saldo = obtenerSaldo(pedido);
        const metodo = document.getElementById("metodoPagoRegistro").value;
        const fecha = fechaPago.value;
        const nota = document.getElementById("notaPago").value.trim();

        if (!Number.isFinite(monto) || monto <= 0) {
            alert("El monto debe ser mayor que cero.");
            return;
        }

        if (monto > saldo) {
            alert("El monto no puede superar el saldo pendiente.");
            return;
        }

        if (!fecha) {
            alert("Selecciona la fecha del pago.");
            return;
        }

       const registrado = await registrarMovimientoPago(
    pedido,
    monto,
    metodo,
    fecha,
    nota
);

if (!registrado) return;

alert("El pago se registró correctamente.");

        formulario.reset();
        fechaPago.value = obtenerFechaActual();

        llenarPedidos();
        mostrarResumen();
        mostrarHistorial();
    });

    llenarPedidos();
    mostrarResumen();
    mostrarHistorial();

    // Consultar pedidos y pagos desde Supabase.
    async function consultarDatosBackend() {
        try {
            // Consultar pedidos.
            const respuestaPedidos = await fetch(
                "https://floridulce-backend.onrender.com/api/pedidos"
            );

            if (!respuestaPedidos.ok) {
                throw new Error("No se pudieron consultar los pedidos.");
            }

            const pedidosBackend = await respuestaPedidos.json();

            // Consultar pagos.
            const respuestaPagos = await fetch(
                "https://floridulce-backend.onrender.com/api/pagos"
            );

            if (!respuestaPagos.ok) {
                throw new Error("No se pudieron consultar los pagos.");
            }

            const pagosBackend = await respuestaPagos.json();

            if (
                !Array.isArray(pedidosBackend) ||
                !Array.isArray(pagosBackend)
            ) {
                throw new Error("La información recibida no es válida.");
            }

            // Supabase será la fuente principal de los datos.
            pedidos = pedidosBackend;
            pagos = pagosBackend;

            guardarPedidos();
            guardarPagos();

            // Actualizar la información de la página.
            llenarPedidos();
            mostrarResumen();
            mostrarHistorial();

            console.log("Pedidos y pagos consultados correctamente.");

        } catch (error) {
            console.error(
                "Error al consultar los datos desde Supabase:",
                error
            );

            alert(
                "No se pudieron consultar los pedidos y pagos. Verifica el servidor."
            );
        }
    }

    consultarDatosBackend();

}

// ======================================
// PÁGINA DE FINANZAS
// ======================================

async function cargarFinanzas() {
    const filtro = document.getElementById("filtroFinanzas");
    const tabla = document.getElementById("tablaFinanzas");
    const mensaje = document.getElementById("mensajeFinanzasVacio");

    const tipoConsulta = document.getElementById("tipoConsultaFinanzas");

    const grupoMensual = document.getElementById("grupoFiltroMensual");
    const grupoDiario = document.getElementById("grupoFiltroDiario");
    const grupoPeriodo = document.getElementById("grupoFiltroPeriodo");

    const fechaDiaria = document.getElementById("fechaFinanzas");
    const fechaInicio = document.getElementById("fechaInicioFinanzas");
    const fechaFinal = document.getElementById("fechaFinPeriodo");

    if (!filtro || !tabla || !tipoConsulta) return;

    const hoy = obtenerFechaActual();

    filtro.value = hoy.substring(0, 7);
    fechaDiaria.value = hoy;
    fechaInicio.value = hoy.substring(0, 8) + "01";
    fechaFinal.value = hoy;

    function actualizarTipoConsulta() {
        grupoMensual.hidden = tipoConsulta.value !== "mensual";
        grupoDiario.hidden = tipoConsulta.value !== "diaria";
        grupoPeriodo.hidden = tipoConsulta.value !== "periodo";

        actualizarFinanzas();
    }

    function actualizarFinanzas() {
        const tipo = tipoConsulta.value;

        let fechaDesde = "";
        let fechaHasta = "";

        if (tipo === "mensual") {
            const mes = filtro.value;

            if (!mes) return;

            fechaDesde = mes + "-01";

            const partes = mes.split("-");
            const ultimoDia = new Date(
                Number(partes[0]),
                Number(partes[1]),
                0
            ).getDate();

            fechaHasta = mes + "-" +
                String(ultimoDia).padStart(2, "0");
        }

        if (tipo === "diaria") {
            fechaDesde = fechaDiaria.value;
            fechaHasta = fechaDiaria.value;
        }

        if (tipo === "periodo") {
            fechaDesde = fechaInicio.value;
            fechaHasta = fechaFinal.value;
        }

        if (!fechaDesde || !fechaHasta) return;

        if (fechaDesde > fechaHasta) {
            alert("La fecha inicial no puede ser posterior a la fecha final.");
            return;
        }

        // 1. PAGOS RECIBIDOS
        // Se cuentan por la fecha en que se recibió el dinero.
        // No importa si el pedido está pendiente o entregado.

        const pagosDelPeriodo = pagos.filter(pago =>
            String(pago.fecha).substring(0, 10) >= fechaDesde &&
            String(pago.fecha).substring(0, 10) <= fechaHasta
        );

        const ingresos = pagosDelPeriodo.reduce(
            (suma, pago) => suma + Number(pago.monto || 0),
            0
        );

        // 2. DINERO RETENIDO DE PEDIDOS CANCELADOS

        const pedidosCancelados = pedidos.filter(
            pedido => pedido.estado === "Cancelado"
        );

        const idsPedidosCancelados = pedidosCancelados.map(
            pedido => String(pedido.id)
        );

        const dineroCancelados = pagosDelPeriodo
            .filter(pago =>
                idsPedidosCancelados.includes(String(pago.pedidoId))
            )
            .reduce(
                (suma, pago) => suma + Number(pago.monto || 0),
                0
            );

        // 3. PEDIDOS REGISTRADOS EN EL PERÍODO
        // Se incluyen todos los estados, excepto Cancelado.

        const pedidosDelPeriodo = pedidos.filter(pedido => {
            const fechaVenta = pedido.fechaRegistro
                ? String(pedido.fechaRegistro).substring(0, 10)
                : "";

            return (
                pedido.estado !== "Cancelado" &&
                fechaVenta >= fechaDesde &&
                fechaVenta <= fechaHasta
            );
        });

        // 4. TOTAL DE VENTAS

        const ventas = pedidosDelPeriodo.reduce(
            (suma, pedido) => suma + Number(pedido.total || 0),
            0
        );

        // 5. COSTOS DE ELABORACIÓN

        const costos = pedidosDelPeriodo.reduce(
            (suma, pedido) => suma + Number(pedido.costo || 0),
            0
        );

        // 6. GANANCIA O PÉRDIDA

        const resultado = ventas - costos;

        document.getElementById("ingresosFinanzas").textContent =
            formatoDinero(ingresos);

        const dineroCanceladosElemento = document.getElementById(
            "dineroCanceladosFinanzas"
        );

        if (dineroCanceladosElemento) {
            dineroCanceladosElemento.textContent =
                formatoDinero(dineroCancelados);
        }

        document.getElementById("ventasFinanzas").textContent =
            formatoDinero(ventas);

        document.getElementById("costosFinanzas").textContent =
            formatoDinero(costos);

        const campoResultado =
            document.getElementById("gananciaFinanzas");

        if (resultado > 0) {
            campoResultado.textContent =
                "Ganancia: " + formatoDinero(resultado);
        } else if (resultado < 0) {
            campoResultado.textContent =
                "Pérdida: " + formatoDinero(Math.abs(resultado));
        } else {
            campoResultado.textContent =
                "Sin ganancia ni pérdida: " + formatoDinero(0);
        }

        document.getElementById("cantidadEntregados").textContent =
            pedidosDelPeriodo.length;

        // 7. MOSTRAR LOS PEDIDOS REGISTRADOS

        tabla.innerHTML = "";

        if (pedidosDelPeriodo.length === 0) {
            mensaje.hidden = false;
        } else {
            mensaje.hidden = true;
        }

        pedidosDelPeriodo.forEach(pedido => {
            const costo = Number(pedido.costo || 0);
            const resultadoPedido = Number(pedido.total || 0) - costo;

            const fechaVenta = pedido.fechaRegistro
                ? String(pedido.fechaRegistro).substring(0, 10)
                : "";

            const fila = document.createElement("tr");

            fila.innerHTML = `
                <td>${escapar(pedido.numero)}</td>
                <td>${escapar(pedido.cliente)}</td>
                <td>${escapar(fechaVenta)}</td>
                <td>${formatoDinero(pedido.total)}</td>
                <td>${formatoDinero(costo)}</td>
                <td>
                    ${resultadoPedido < 0 ? "Pérdida: " : "Ganancia: "}
                    ${formatoDinero(Math.abs(resultadoPedido))}
                </td>
            `;

            tabla.appendChild(fila);
        });
    }

    tipoConsulta.addEventListener("change", actualizarTipoConsulta);
    filtro.addEventListener("change", actualizarFinanzas);
    fechaDiaria.addEventListener("change", actualizarFinanzas);
    fechaInicio.addEventListener("change", actualizarFinanzas);
    fechaFinal.addEventListener("change", actualizarFinanzas);

    // Consultar los pagos actuales desde Supabase.
    try {
        const respuesta = await fetch(
            "https://floridulce-backend.onrender.com/api/pagos"
        );

        if (!respuesta.ok) {
            throw new Error("No se pudieron consultar los pagos.");
        }

        const pagosBackend = await respuesta.json();

        if (!Array.isArray(pagosBackend)) {
            throw new Error("La información de pagos no es válida.");
        }

        // Reemplazar los pagos antiguos por los de Supabase.
        pagos = pagosBackend;
        guardarPagos();

        actualizarTipoConsulta();

    } catch (error) {
        console.error("Error al consultar los pagos:", error);

        alert("No se pudieron actualizar los pagos desde Supabase.");
    }
}
// ======================================
// ADMINISTRAR CATÁLOGO
// ======================================
async function cargarCatalogo() {
    const formulario = document.getElementById("formularioArreglo");

    if (!formulario) return;

    const nombre = document.getElementById("nombreArreglo");
    const descripcion = document.getElementById("descripcionArreglo");
    const precio = document.getElementById("precioArreglo");
    const costo = document.getElementById("costoArreglo");
    const tabla = document.getElementById("tablaCatalogo");
    const mensaje = document.getElementById("mensajeCatalogoVacio");
    const botonGuardar = document.getElementById("botonGuardarArreglo");

    let idEditar = null;

    // Consultar el catálogo directamente desde Supabase mediante Express.
    async function consultarCatalogo() {
        const respuesta = await fetch("https://floridulce-backend.onrender.com/api/catalogo");

        if (!respuesta.ok) {
            throw new Error("No se pudo consultar el catálogo.");
        }

        catalogo = await respuesta.json();

        mostrarCatalogo();
    }

    function mostrarCatalogo() {
        tabla.innerHTML = "";

        if (catalogo.length === 0) {
            mensaje.hidden = false;
            return;
        }

        mensaje.hidden = true;

        catalogo.forEach(arreglo => {
            const fila = document.createElement("tr");

            fila.innerHTML = `
                <td>${escapar(arreglo.nombre)}</td>
                <td>${escapar(arreglo.descripcion || "")}</td>
                <td>${formatoDinero(arreglo.precio)}</td>
                <td>${formatoDinero(arreglo.costo)}</td>
                <td>${arreglo.activo === false ? "Inactivo" : "Activo"}</td>
                <td>
                    <button type="button"
                        class="boton-pequeno editar"
                        data-accion="editar"
                        data-id="${escapar(arreglo.id)}">
                        Editar
                    </button>

                    <button type="button"
                        class="boton-pequeno cancelar"
                        data-accion="estado"
                        data-id="${escapar(arreglo.id)}">
                        ${arreglo.activo === false ? "Activar" : "Desactivar"}
                    </button>
                </td>
            `;

            tabla.appendChild(fila);
        });
    }

    function limpiarFormulario() {
        formulario.reset();
        idEditar = null;

        if (botonGuardar) {
            botonGuardar.textContent = "Guardar arreglo";
        }
    }

    formulario.addEventListener("submit", async function(evento) {
        evento.preventDefault();

        const precioValor = Number(precio.value);
        const costoValor = Number(costo.value);

        if (!nombre.value.trim()) {
            alert("Escribe el nombre del arreglo.");
            return;
        }

        if (!Number.isFinite(precioValor) || precioValor <= 0) {
            alert("El precio debe ser mayor que cero.");
            return;
        }

        if (!Number.isFinite(costoValor) || costoValor < 0) {
            alert("El costo no puede ser negativo.");
            return;
        }

        if (costoValor > precioValor) {
            const continuar = confirm(
                "El costo de elaboración supera el precio de venta. ¿Deseas continuar?"
            );

            if (!continuar) return;
        }

        const datosArreglo = {
            nombre: nombre.value.trim(),
            descripcion: descripcion.value.trim(),
            precio: precioValor,
            costo: costoValor,
            activo: true
        };

        try {
            let respuesta;

            if (idEditar) {
                const arregloActual = catalogo.find(
                    arreglo => arreglo.id === idEditar
                );

                if (!arregloActual) {
                    throw new Error("No se encontró el arreglo.");
                }

                datosArreglo.activo = arregloActual.activo !== false;

                respuesta = await fetch(
                    `https://floridulce-backend.onrender.com/api/catalogo/${encodeURIComponent(idEditar)}`,
                    {
                        method: "PUT",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify(datosArreglo)
                    }
                );

                if (!respuesta.ok) {
                    throw new Error("No se pudo actualizar el arreglo.");
                }

                alert("El arreglo se actualizó correctamente.");

            } else {
                datosArreglo.id = Date.now().toString();

                respuesta = await fetch(
                    "https://floridulce-backend.onrender.com/api/catalogo",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify(datosArreglo)
                    }
                );

                if (!respuesta.ok) {
                    const resultado = await respuesta.json();
                    throw new Error(
                        resultado.mensaje || "No se pudo registrar el arreglo."
                    );
                }

                alert("El arreglo se agregó correctamente.");
            }

            await consultarCatalogo();

            limpiarFormulario();

        } catch (error) {
            console.error("Error al guardar el arreglo:", error);
            alert(error.message || "Ocurrió un error al guardar el arreglo.");
        }
    });

    tabla.addEventListener("click", async function(evento) {
        const boton = evento.target.closest("button[data-accion]");

        if (!boton) return;

        const id = boton.dataset.id;
        const accion = boton.dataset.accion;

        const arreglo = catalogo.find(a => a.id === id);

        if (!arreglo) return;

        if (accion === "editar") {
            idEditar = id;

            nombre.value = arreglo.nombre;
            descripcion.value = arreglo.descripcion || "";
            precio.value = arreglo.precio;
            costo.value = arreglo.costo;

            if (botonGuardar) {
                botonGuardar.textContent = "Actualizar arreglo";
            }
        }

        if (accion === "estado") {
            const nuevoEstado = arreglo.activo === false;

            try {
                const respuesta = await fetch(
                    `https://floridulce-backend.onrender.com/api/catalogo/${encodeURIComponent(id)}`,
                    {
                        method: "PUT",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            nombre: arreglo.nombre,
                            descripcion: arreglo.descripcion || "",
                            precio: arreglo.precio,
                            costo: arreglo.costo,
                            activo: nuevoEstado
                        })
                    }
                );

                if (!respuesta.ok) {
                    throw new Error("No se pudo cambiar el estado del arreglo.");
                }

                await consultarCatalogo();

            } catch (error) {
                console.error("Error al cambiar el estado:", error);
                alert(error.message);
            }
        }
    });

    // Al abrir la página, cargar los arreglos guardados en Supabase.
    try {
        await consultarCatalogo();
        console.log("Catálogo cargado desde Supabase.");
    } catch (error) {
        console.error("Error al cargar el catálogo:", error);
        alert("No se pudo cargar el catálogo. Verifica que el servidor esté funcionando.");
    }
}

// ======================================
// INICIAR FUNCIONES SEGÚN LA PÁGINA
// ======================================

document.addEventListener("DOMContentLoaded", function() {
    const pagina = document.body.dataset.page;

    if (pagina === "inicio") {
        cargarInicio();
    }

    if (pagina === "registrar") {
        configurarFormulario();
    }

    if (pagina === "pedidos") {
        cargarPedidos();

        const cerrarDetalles = document.getElementById("cerrarDetalles");

        if (cerrarDetalles) {
            cerrarDetalles.addEventListener("click", function() {
                document.getElementById("dialogoDetalles").close();
            });
        }
    }

    if (pagina === "login") {
        configurarLogin();
    }

    if (pagina === "pagos") {
        if (protegerPagina()) {
            cargarPagos();
        }
    }

    if (pagina === "finanzas") {
        if (protegerPagina()) {
            cargarFinanzas();
        }
    }

    if (pagina === "catalogo") {
        if (protegerPagina()) {
            cargarCatalogo();
        }
    }

    mostrarCerrarSesionEnPaginasOperativas();

    const botonCerrarSesion = document.getElementById("cerrarSesion");

    if (botonCerrarSesion) {
        botonCerrarSesion.addEventListener("click", cerrarSesion);
    }
});
