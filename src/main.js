
const CLAVE_PEDIDOS = "floridulce_pedidos";
const CLAVE_PAGOS = "floridulce_pagos";
const CLAVE_SESION = "floridulce_propietario";

let pedidos = JSON.parse(localStorage.getItem(CLAVE_PEDIDOS)) || [];
let pagos = JSON.parse(localStorage.getItem(CLAVE_PAGOS)) || [];

// GUARDAR INFORMACIÓN

function guardarPedidos() {
    localStorage.setItem(CLAVE_PEDIDOS, JSON.stringify(pedidos));
}

function guardarPagos() {
    localStorage.setItem(CLAVE_PAGOS, JSON.stringify(pagos));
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

// HISTORIAL Y CÁLCULO DE PAGOS

function obtenerPagado(pedido) {
    return pagos
        .filter(pago => pago.pedidoId === pedido.id)
        .reduce((suma, pago) => suma + Number(pago.monto), 0);
}

function obtenerSaldo(pedido) {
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

function registrarMovimientoPago(pedido, monto, metodo, fecha, nota) {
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

    pagos.push(nuevoPago);
    guardarPagos();

    actualizarEstadoPago(pedido);
    guardarPedidos();
}

// ADAPTAR PEDIDOS ANTIGUOS

function migrarPedidosAntiguos() {
    pedidos.forEach(pedido => {
        const tienePagos = pagos.some(pago => pago.pedidoId === pedido.id);

        // Los pedidos antiguos marcados como pagados
        // se registran como pagados por su total.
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

// PÁGINA DE INICIO

function cargarInicio() {
    const total = pedidos.length;
    const pendientes = pedidos.filter(p => p.estado === "Pendiente").length;
    const preparacion = pedidos.filter(p => p.estado === "En preparación").length;
    const entregados = pedidos.filter(p => p.estado === "Entregado").length;

    document.getElementById("totalPedidos").textContent = total;
    document.getElementById("pedidosPendientes").textContent = pendientes;
    document.getElementById("pedidosPreparacion").textContent = preparacion;
    document.getElementById("pedidosEntregados").textContent = entregados;
}

// PÁGINA DE REGISTRO

function configurarFormulario() {
    const formulario = document.getElementById("formularioPedido");

    if (!formulario) return;

    const campos = [
        "cliente",
        "telefono",
        "direccion",
        "descripcion",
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

    if (pedidoEditar) {
        titulo.textContent = "Editar pedido " + pedidoEditar.numero;
        botonGuardar.textContent = "Actualizar pedido";

        campos.forEach(campo => {
            const elemento = document.getElementById(campo);

            if (elemento && pedidoEditar[campo] !== undefined) {
                elemento.value = pedidoEditar[campo];
            }
        });

        document.getElementById("costo").value = pedidoEditar.costo || 0;

        // Los pagos se administran desde Control de pagos.
        // Así evitamos modificar el historial al editar un pedido.
        estadoPago.disabled = true;
        document.getElementById("metodoPago").disabled = true;
        grupoAbono.style.display = "none";

        const aviso = document.createElement("p");
        aviso.className = "aviso-pago";
        aviso.textContent =
            "Para registrar o modificar pagos de este pedido, utiliza el apartado Control de pagos.";

        estadoPago.parentElement.insertAdjacentElement("afterend", aviso);
    }

    function actualizarTotal() {
        const precio = Number(document.getElementById("precio").value) || 0;
        const descuento = Number(document.getElementById("descuento").value) || 0;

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

    document.getElementById("precio").addEventListener("input", actualizarTotal);
    document.getElementById("descuento").addEventListener("input", actualizarTotal);
    estadoPago.addEventListener("change", actualizarCampoAbono);

    actualizarTotal();
    actualizarCampoAbono();

    formulario.addEventListener("submit", function(evento) {
        evento.preventDefault();

        const datos = {};

        campos.forEach(campo => {
            datos[campo] = document.getElementById(campo).value.trim();
        });

        const precio = Number(datos.precio);
        const descuento = Number(datos.descuento);
        const costo = Number(datos.costo);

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
            new Date(new Date().toDateString())
        ) {
            if (!pedidoEditar || datos.fecha !== pedidoEditar.fecha) {
                alert("La fecha de entrega no puede ser anterior a hoy.");
                return;
            }
        }

        const total = obtenerTotal(precio, descuento);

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
                        "El monto del abono debe ser mayor que cero y menor que el total del pedido."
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
                costo: costo,
                total: total,
                fechaRegistro: new Date().toISOString()
            };

            pedidos.push(nuevoPedido);
            guardarPedidos();

            // Guardar el pago inicial cuando sea abono o pago completo.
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

            pedidos[indice] = {
                ...pedidos[indice],
                ...datos,
                estadoPago: pedidos[indice].estadoPago,
                metodoPago: pedidos[indice].metodoPago,
                costo: costo,
                total: total
            };

            // Si cambia el total, se actualiza el estado según los pagos existentes.
            actualizarEstadoPago(pedidos[indice]);
            guardarPedidos();

            alert("El pedido se actualizó correctamente.");
        }

        window.location.href = "pedidos.html";
    });

    document.getElementById("botonLimpiar").addEventListener("click", function() {
        if (pedidoEditar) {
            const confirmar = confirm("¿Deseas dejar de editar este pedido?");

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
    });
}

// PÁGINA DE CONSULTAS

function cargarPedidos() {
    const tabla = document.getElementById("tablaPedidos");

    if (!tabla) return;

    const buscador = document.getElementById("buscador");
    const mensajeVacio = document.getElementById("mensajeVacio");

    function mostrarPedidos() {
        const busqueda = buscador.value.toLowerCase().trim();

        const filtrados = pedidos.filter(pedido =>
            pedido.cliente.toLowerCase().includes(busqueda) ||
            pedido.numero.toLowerCase().includes(busqueda)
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

            fila.innerHTML = `
                <td>${escapar(pedido.numero)}</td>
                <td>${escapar(pedido.cliente)}</td>
                <td>${escapar(pedido.fecha)}</td>
                <td>${formatoDinero(pedido.total)}</td>
                <td><span class="estado-etiqueta">${escapar(pedido.estado)}</span></td>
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

                        <button class="boton-pequeno cancelar"
                            data-accion="cancelar"
                            data-id="${escapar(pedido.id)}">
                            Cancelar
                        </button>
                    </div>
                </td>
            `;

            tabla.appendChild(fila);
        });
    }

    buscador.addEventListener("input", mostrarPedidos);

    tabla.addEventListener("click", function(evento) {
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
                guardarPedidos();
                mostrarPedidos();
                alert("El pedido fue cancelado.");
            }
        }
    });

    mostrarPedidos();
}

// DETALLES DEL PEDIDO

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
        ["Descripción", pedido.descripcion],
        ["Fecha de entrega", pedido.fecha],
        ["Hora de entrega", pedido.hora],
        ["Precio", formatoDinero(pedido.precio)],
        ["Descuento", formatoDinero(pedido.descuento)],
        ["Costo de elaboración", formatoDinero(pedido.costo || 0)],
        ["Total", formatoDinero(pedido.total)],
        ["Empleado responsable", pedido.empleado],
        ["Estado del pedido", pedido.estado],
        ["Método de pago", pedido.metodoPago],
        ["Estado del pago", pedido.estadoPago],
        ["Dinero recibido", formatoDinero(pagado)],
        ["Saldo pendiente", formatoDinero(saldo)]
    ];

    contenido.innerHTML = detalles.map(([titulo, valor]) => `
        <div class="detalle-linea">
            <strong>${escapar(titulo)}:</strong>
            ${escapar(valor)}
        </div>
    `).join("");

    dialogo.showModal();
}

// ACCESO DEL PROPIETARIO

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

    if (!formulario) return;

    formulario.addEventListener("submit", function(evento) {
        evento.preventDefault();

        const usuario = document.getElementById("usuario").value.trim();
        const clave = document.getElementById("clave").value;
        const error = document.getElementById("errorLogin");

        if (usuario === "Scarlin" && clave === "2006") {
            sessionStorage.setItem(CLAVE_SESION, "activo");
            window.location.href = "finanzas.html";
        } else {
            error.textContent = "El usuario o la contraseña son incorrectos.";
            error.hidden = false;
        }
    });
}

function cerrarSesion() {
    sessionStorage.removeItem(CLAVE_SESION);
    window.location.href = "login.html";
}

// PÁGINA DE PAGOS

function cargarPagos() {
    const formulario = document.getElementById("formularioPago");

    if (!formulario) return;

    const selector = document.getElementById("pedidoSeleccionado");
    const montoPago = document.getElementById("montoPago");
    const fechaPago = document.getElementById("fechaPago");

    fechaPago.value = obtenerFechaActual();

    function llenarPedidos() {
        selector.innerHTML = '<option value="">Selecciona un pedido</option>';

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
            document.getElementById("totalPedido").textContent = formatoDinero(0);
            document.getElementById("totalAbonado").textContent = formatoDinero(0);
            document.getElementById("saldoPendiente").textContent = formatoDinero(0);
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

    formulario.addEventListener("submit", function(evento) {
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

        registrarMovimientoPago(pedido, monto, metodo, fecha, nota);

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
}

// PÁGINA DE FINANZAS

function cargarFinanzas() {
    const filtro = document.getElementById("filtroFinanzas");
    const tabla = document.getElementById("tablaFinanzas");
    const mensaje = document.getElementById("mensajeFinanzasVacio");

    if (!filtro || !tabla) return;

    const fechaActual = obtenerFechaActual();
    filtro.value = fechaActual.substring(0, 7);

    function actualizarFinanzas() {
        const mesSeleccionado = filtro.value;

        // DINERO RECIBIDO DURANTE EL MES
        const ingresos = pagos
            .filter(pago =>
                String(pago.fecha).startsWith(mesSeleccionado)
            )
            .reduce((suma, pago) => {
                return suma + Number(pago.monto || 0);
            }, 0);

        // PEDIDOS ENTREGADOS DURANTE EL MES
        const pedidosEntregados = pedidos.filter(pedido =>
            pedido.estado === "Entregado" &&
            String(pedido.fecha).startsWith(mesSeleccionado)
        );

        // SUMAR EL TOTAL DE LAS VENTAS ENTREGADAS
        const ventas = pedidosEntregados.reduce(
            (suma, pedido) => suma + Number(pedido.total || 0),
            0
        );

        // SUMAR LOS COSTOS DE LOS PEDIDOS ENTREGADOS
        const costos = pedidosEntregados.reduce(
            (suma, pedido) => suma + Number(pedido.costo || 0),
            0
        );

        // CALCULAR GANANCIA O PÉRDIDA
        const ganancia = ventas - costos;

        // MOSTRAR LOS RESULTADOS
        document.getElementById("ingresosFinanzas").textContent =
            formatoDinero(ingresos);

        document.getElementById("ventasFinanzas").textContent =
            formatoDinero(ventas);

        document.getElementById("costosFinanzas").textContent =
            formatoDinero(costos);

        document.getElementById("gananciaFinanzas").textContent =
            formatoDinero(ganancia);

        document.getElementById("cantidadEntregados").textContent =
            pedidosEntregados.length;

        // MOSTRAR DETALLE DE PEDIDOS
        tabla.innerHTML = "";

        if (pedidosEntregados.length === 0) {
            mensaje.hidden = false;
        } else {
            mensaje.hidden = true;
        }

        pedidosEntregados.forEach(pedido => {
            const costo = Number(pedido.costo || 0);
            const resultado = Number(pedido.total || 0) - costo;

            const fila = document.createElement("tr");

            fila.innerHTML = `
                <td>${escapar(pedido.numero)}</td>
                <td>${escapar(pedido.cliente)}</td>
                <td>${escapar(pedido.fecha)}</td>
                <td>${formatoDinero(pedido.total)}</td>
                <td>${formatoDinero(costo)}</td>
                <td>${formatoDinero(resultado)}</td>
            `;

            tabla.appendChild(fila);
        });
    }

    filtro.addEventListener("change", actualizarFinanzas);

    actualizarFinanzas();
}

// INICIAR FUNCIONES SEGÚN LA PÁGINA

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

        document.getElementById("cerrarDetalles").addEventListener("click", function() {
            document.getElementById("dialogoDetalles").close();
        });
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

    const botonCerrarSesion = document.getElementById("cerrarSesion");

    if (botonCerrarSesion) {
        botonCerrarSesion.addEventListener("click", cerrarSesion);
    }
});