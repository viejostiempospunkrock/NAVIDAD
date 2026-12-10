# NAVIDAD · Trivia familiar portable

NAVIDAD se prepara como aplicación portable para Windows. La PC ejecuta el servidor local y los celulares se conectan a través de la misma red Wi-Fi.

## Ejecutar la versión portable

1. Descargá el archivo `NAVIDAD-Portable-0.2.0.exe` desde el artefacto **NAVIDAD-Windows-Portable** de GitHub Actions.
2. Copialo a una carpeta de tu PC o pendrive y abrilo con doble clic.
3. Permití el acceso en el Firewall de Windows para redes privadas.
4. La aplicación abrirá el panel en la computadora. El servidor local escucha en el puerto 3001.
5. Los celulares deben estar conectados a la misma Wi-Fi. En esta primera entrega el panel muestra la base del juego; la conexión real de participantes todavía está en desarrollo.

## Datos y portabilidad

La aplicación guarda las preguntas, fotos y sonidos en una carpeta `NAVIDAD-data` junto al ejecutable portable. Para mover la trivia a otra computadora, copiá el ejecutable y esa carpeta juntos. No borres `NAVIDAD-data` si querés conservar tus preguntas y archivos.

## Crear y editar preguntas

El botón **CREAR / EDITAR TRIVIA** abre un asistente de cuatro pasos:
1. Escribir la pregunta y cargar una foto opcional.
2. Escribir cuatro respuestas y marcar la correcta.
3. Cargar una imagen y un sonido para cada respuesta, más un sonido especial para la correcta.
4. Revisar y guardar.

## Desarrollo desde el código

Requisitos: Windows 10/11 y Node.js 20 o superior.

```bash
npm install
npm run dev
```

Para generar el ejecutable portable desde Windows:

```bash
npm install
npm run dist:portable
```

El archivo se genera en `release/`.

## Estado del proyecto

- [x] Interfaz React y servidor local Express.
- [x] Asistente para crear y editar preguntas.
- [x] Carga de fotos y sonidos.
- [x] Guardado local de preguntas y archivos.
- [x] Configuración de empaquetado portable para Windows.
- [ ] Conectar las preguntas creadas con el juego en vivo.
- [ ] QR real y conexión de los celulares.
- [ ] Puntajes reales, revelación de imágenes y sonidos.
- [ ] Podio final con resultados reales.
