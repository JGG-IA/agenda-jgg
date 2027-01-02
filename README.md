# AGENDA JGG

Agenda para celular con el Evangelio de cada día de 2027 en Colombia, tareas de hoy, tareas pendientes, notas importantes, eventos de una hora o de varios días y una frase diaria del Tratado de la Verdadera Devoción a María.

- La app no contiene datos personales: las tareas y los eventos se guardan en el repositorio privado `agenda-jgg-datos`.
- Cada dispositivo se conecta una vez desde **Ajustes** con una clave de GitHub limitada a ese repositorio (permiso Contents: Read and write).
- Notificaciones: cada mañana el repositorio privado ejecuta `enviar.js`, que avisa 2 días y 1 día antes de cada evento a los dispositivos que las activaron en **Ajustes**. La llave privada es el secreto `VAPID_PRIVATE` de ese repositorio; la pública está en `core.js`.
- Pruebas: `node --test`
