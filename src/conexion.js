async function probarConexion() {
    try {
        const respuesta = await fetch("https://floridulce-backend.onrender.com/api/estado");

        const datos = await respuesta.json();

        console.log("Conexión con Floridulce:", datos);

    } catch (error) {
        console.error("Error al conectar con el backend:", error);
    }
}

probarConexion();