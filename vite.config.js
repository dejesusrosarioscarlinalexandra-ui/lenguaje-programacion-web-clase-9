import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        inicio: resolve(process.cwd(), "index.html"),
        registrar: resolve(process.cwd(), "registrar.html"),
        pedidos: resolve(process.cwd(), "pedidos.html"),
        login: resolve(process.cwd(), "login.html"),
        pagos: resolve(process.cwd(), "pagos.html"),
        finanzas: resolve(process.cwd(), "finanzas.html"),
        catalogo: resolve(process.cwd(), "catalogo.html")
      }
    }
  }
});