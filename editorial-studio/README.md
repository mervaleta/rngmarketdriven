# Taller editorial

Aplicación estática en castellano para diseñar crucigramas de cruce libre y sopas de letras. Funciona localmente en el navegador y no envía el banco de palabras a servicios externos.

## Probar

Desde la raíz del repositorio:

    python3 -m http.server 8080 --bind 127.0.0.1

Abrir http://127.0.0.1:8080/editorial-studio/ . Para ejecutar las pruebas se necesita Node.js 18 o posterior:

    node --test editorial-studio/engine.test.js

## Uso editorial

1. Elegir juego, tamaño de grilla, página y margen.
2. Pegar entradas con el formato PALABRA | Pista, o importar un archivo UTF-8 separado por punto y coma o tabulación.
3. Generar el diseño. Si faltan palabras, el editor informa cuáles quedaron afuera y bloquea la generación de ese diseño para exportación.
4. Alternar entre lector y solución. Descargar SVG por página o PNG con dimensiones equivalentes a 300 o 600 píxeles por pulgada. La resolución física del PNG puede requerir ajuste al importar en el programa de maquetación.
5. Usar Imprimir / guardar PDF para obtener todas las páginas de la versión seleccionada. Desactivar encabezados y pies del navegador y usar escala 100 %. Verificar fuentes, márgenes y tamaño en el PDF resultante.

El crucigrama actual es de cruce libre, con numeración y pistas. Las casillas negras ocupan los espacios sin letras. El motor busca diseños conectados mediante intentos aleatorios y puede necesitar ajustes en bancos difíciles. No genera todavía una grilla editorial simétrica con relleno automático desde un diccionario general. Tampoco incluye sincronización de bancos, cuentas ni generación por lotes.

Las tildes se eliminan en las respuestas de la grilla y se conserva la Ñ. Las pistas se conservan tal como se escriben. Se rechazan números y respuestas duplicadas después de normalizar.

## Alojamiento privado

El módulo se mantiene fuera de public/ y no se integra al proceso de publicación actual. Para alojarlo, configurar una ruta o subdominio con autenticación en el servidor o proxy, copiar los archivos del módulo a esa ubicación y restringir también el acceso directo a sus recursos. Una URL difícil de adivinar no proporciona privacidad. GitLab Pages y otros alojamientos estáticos necesitan un mecanismo de control de acceso compatible con la instalación.

No guardar bancos privados ni soluciones en el repositorio o en archivos públicos. El editor procesa el contenido ingresado en el navegador. Cualquier persona con acceso a una página generada puede obtener sus soluciones desde la memoria del navegador.

## Archivos

- index.html, studio.css y studio.js contienen la interfaz y la exportación.
- engine.js contiene los generadores y la normalización.
- engine.test.js contiene las pruebas del motor.
