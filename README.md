# TRIVIA NAVIDAD

Aplicación web para un concurso familiar de trivia en vivo.

## Tecnología
- React + Vite
- Supabase (base de datos y sincronización en tiempo real; pendiente de configurar)
- Vercel (despliegue recomendado)
- GitHub (código fuente)

## Desarrollo local
~~~bash
npm install
npm run dev
~~~

## Variables de entorno previstas
Crear un archivo .env.local cuando se configure Supabase:
~~~env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
~~~

## Estado actual
Primera maqueta navegable del panel del presentador y la vista de participante. Los datos de participantes y puntajes son de demostración. La conexión multi-dispositivo, sala con QR, persistencia, música y biblioteca de efectos se implementarán en las siguientes etapas.

## Flujo del presentador
1. Pregunta y temporizador.
2. Cierre de respuestas.
3. Revelación A, B, C y D con cinco segundos entre cada opción.
4. El presentador avanza manualmente al marcador.
5. El presentador avanza manualmente a la siguiente pregunta.
6. Podio final al terminar diez preguntas.
~~~