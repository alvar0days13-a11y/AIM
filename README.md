# Mensajero Instantáneo (clon de AIM)

Chat con salas, chats privados, emoticonos y sonido de puerta.
No necesita instalar nada: solo Node.js 18 o superior.

## Probarlo en tu computadora
    node server.js
Abre http://localhost:3000 en varias pestañas.

## Ponerlo en internet gratis (ejemplo con Render)
1. Crea una cuenta en https://github.com y sube esta carpeta a un repositorio nuevo.
2. Crea una cuenta en https://render.com y elige New > Web Service.
3. Conecta el repositorio. Runtime: Node. Build command: (vacío). Start command: `node server.js`.
4. Elige el plan gratuito y crea el servicio. Render te da un enlace público: compártelo.

Railway, Fly.io o cualquier VPS con Node también sirven.

## Cosas a tener en cuenta
- Los mensajes viven en la memoria del servidor: si se reinicia, se borran.
- En el plan gratuito de Render el servicio se duerme tras unos minutos sin uso y tarda en despertar.
- No hay contraseñas ni cifrado. Los chats privados solo los reciben las dos personas, pero el administrador del servidor podría verlos. Usa HTTPS (los hostings lo dan por defecto).
- Cualquiera con el enlace puede entrar y crear salas (máximo 50).
