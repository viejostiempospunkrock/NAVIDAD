# NAVIDAD · Trivia familiar local

Aplicación para organizar un concurso familiar desde una computadora y permitir que los participantes respondan desde sus celulares conectados a la misma red Wi-Fi.

## Cómo funciona
- La computadora ejecuta el servidor local y muestra el panel del presentador.
- Los celulares se conectan a la dirección local de esa computadora.
- La comunicación en vivo utiliza Socket.IO.
- La sala y los participantes viven en memoria mientras el servidor está encendido. La persistencia de partidas se agregará en una etapa posterior.
- No hace falta publicar el juego en Internet ni usar Vercel.

## Requisitos
- Windows 10/11 (o macOS/Linux para desarrollo).
- Node.js 20 o superior.
- Todos los dispositivos conectados a la misma red Wi-Fi.

## Preparar el proyecto
1. Instalar Node.js desde https://nodejs.org/.
2. Descargar o clonar este repositorio.
3. Abrir una terminal dentro de la carpeta del proyecto.
4. Ejecutar:

```bash
npm install
npm run dev
```

En desarrollo, Vite abre el panel en `http://localhost:5173`; el servidor de sala escucha en el puerto 3001.

Para iniciar la versión compilada:

```bash
npm start
```

El servidor informa en la terminal las direcciones locales disponibles, por ejemplo `http://192.168.1.20:3001`. Esa dirección será la que se convierta en QR para los celulares.

## Red Wi-Fi
La PC y los celulares deben estar en la misma red. Si Windows pregunta si se permite el acceso de Node.js a la red privada, permitirlo. No es necesario abrir puertos en el router ni exponer el juego a Internet.

## Estado del desarrollo
- [x] Base React + Vite.
- [x] Servidor local Express.
- [x] Comunicación en tiempo real con Socket.IO.
- [x] Creación de salas con código y gestión básica de participantes.
- [ ] Conectar el panel del presentador a la sala real.
- [ ] QR dinámico y pantalla de ingreso para celulares.
- [ ] Preguntas configurables, respuestas, puntajes y podio reales.
- [ ] Música, sonidos y empaquetado como aplicación de Windows.

La interfaz existente todavía contiene datos de demostración; la conexión de sus pantallas al servidor se implementará en el siguiente paso.
