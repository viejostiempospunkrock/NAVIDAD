# NAVIDAD · Trivia familiar portable

Aplicación para crear trivias editables y organizar concursos familiares desde una computadora. Los participantes se conectan desde sus celulares por la misma red Wi-Fi.

## Crear y editar preguntas
El botón **CREAR / EDITAR TRIVIA** abre un asistente de cuatro pasos:
1. Escribir la pregunta y cargar una foto opcional.
2. Escribir las cuatro respuestas y marcar la correcta.
3. Cargar una imagen y un sonido para cada respuesta, más un sonido especial para revelar la correcta.
4. Revisar y guardar.

Las preguntas y los archivos multimedia se guardan localmente en `data/questions.json` y `data/media/`. No se suben a Internet ni se guardan dentro de GitHub.

## Requisitos actuales para ejecutar desde el código
- Windows 10/11.
- Node.js 20 o superior.
- Todos los dispositivos conectados a la misma red Wi-Fi.

```bash
npm install
npm run dev
```

El panel de edición se abre en la dirección local que informa Vite (habitualmente `http://localhost:5173`). El servidor local usa el puerto 3001.

Para iniciar la versión compilada:

```bash
npm start
```

El servidor muestra las direcciones de red para que los celulares puedan conectarse, por ejemplo `http://192.168.1.20:3001`.

## Portabilidad
El objetivo es entregar NAVIDAD como una carpeta portable para Windows, que pueda copiarse a otra PC o pendrive y abrirse sin instalar Node.js. El empaquetado portable todavía está pendiente; por ahora esta versión es ejecutable desde el proyecto con Node.js.

**Importante:** conservar la carpeta `data` al copiar o mover la aplicación. Ahí están las trivias, imágenes y sonidos creados.

## Estado del desarrollo
- [x] Base React + Vite.
- [x] Servidor local Express y comunicación Socket.IO.
- [x] Asistente visual para crear y editar preguntas.
- [x] Carga de foto para la pregunta.
- [x] Cuatro respuestas y selección de la correcta.
- [x] Imagen y sonido por respuesta.
- [x] Sonido especial para la respuesta correcta.
- [x] Guardado local de preguntas y archivos.
- [ ] Conectar las preguntas creadas con el juego en vivo.
- [ ] QR real y conexión de los celulares.
- [ ] Puntajes reales, revelación de imágenes y sonidos en la partida.
- [ ] Empaquetar como carpeta portable de Windows (sin instalar Node.js).
- [ ] Importar y exportar trivias para hacer copias de seguridad.
