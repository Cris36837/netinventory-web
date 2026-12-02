# NetInventory

Sistema web para gestión y monitoreo de infraestructura de red. El repositorio contiene una aplicación React/Vite, una API FastAPI y servicios PostgreSQL y Redis ejecutables con Docker Compose.

> El alcance actual incluye autenticación, usuarios/roles, gestión de activos, IPAM, diagnóstico manual, monitoreo periódico, reportes de auditoría y un sandbox de simulación de configuraciones. Redis está incluido en la infraestructura de desarrollo, pero aún no tiene una función conectada a la aplicación.

## Requisitos

- Docker Desktop (Windows/macOS) o Docker Engine y Docker Compose.
- En Windows, inicia Docker Desktop antes de ejecutar los comandos. Docker Desktop debe estar usando contenedores Linux (la opción predeterminada).
- Para desarrollo sin Docker: Python 3.12 o superior y Node.js 20 o superior.

## Llevar el proyecto a otro equipo

En el equipo de destino, instala y abre Docker Desktop (Windows/macOS) o instala Docker Engine y el complemento Docker Compose (Linux). No es necesario instalar Python, Node.js, PostgreSQL ni Redis para ejecutar el proyecto con Docker.

Clona el repositorio y entra a la carpeta que contiene `docker-compose.yml`:

```powershell
git clone https://github.com/Cris36837/netinventory-web.git
Set-Location netinventory-web
```

También se puede descargar el ZIP desde GitHub y extraerlo; en ese caso, abre una terminal en la carpeta extraída que contiene `docker-compose.yml`. La base de datos y los datos creados en otro equipo no vienen incluidos al clonar o descargar el código: cada instalación crea y conserva su propio volumen local de PostgreSQL.

## Inicio con Docker

Desde la raíz del repositorio, construye las imágenes e inicia los servicios en segundo plano:

```powershell
docker compose up --build -d
docker compose ps
```

Espera a que PostgreSQL y el backend aparezcan como `healthy` en `docker compose ps`. Después abre la aplicación:

| Servicio | URL/puerto |
| --- | --- |
| Frontend | http://localhost:5173 |
| API y documentación OpenAPI (opcional) | http://localhost:8000/docs |
| Salud de la API (opcional) | http://localhost:8000/health |
| Bandeja local de correos de prueba | http://localhost:8025 |

En desarrollo, el primer inicio de sesión de cada cuenta nueva genera un correo de bienvenida que queda capturado por Mailpit; no se envía a Internet. Las cuentas que ya existían antes de esta función se consideran notificadas. Puedes revisar el mensaje en la bandeja local de Mailpit.

La salida de `docker compose ps` permite verificar que los contenedores están activos. Para ver los registros del backend mientras funciona:

```powershell
docker compose logs -f backend
```

Pulsa `Ctrl+C` para dejar de ver los registros; esto no detiene los servicios. Para detenerlos:

```powershell
docker compose down
```

Para iniciarlos de nuevo sin reconstruir:

```powershell
docker compose up -d
```

### Abrir la aplicación desde otro equipo o una máquina virtual

Si el navegador está dentro del mismo equipo que ejecuta Docker, usa `http://localhost:5173`. Si está en otro equipo, averigua la dirección IP del equipo que ejecuta Docker y abre `http://<IP-del-equipo-con-Docker>:5173`. En Windows, la IP se puede consultar con `ipconfig`.

Para acceder desde otro equipo:

1. Asegúrate de que ambos equipos puedan comunicarse por la red.
2. Permite conexiones entrantes al puerto TCP `5173` en el firewall del equipo con Docker.
3. Si Docker se ejecuta dentro de una máquina virtual, configura su adaptador de red en modo puente o crea una regla de reenvío de puertos desde el equipo anfitrión al puerto `5173` de la VM. La configuración depende del programa de virtualización.
4. Abre `http://<IP-de-la-VM>:5173` desde el navegador del otro equipo. Si usaste reenvío de puertos, utiliza la dirección y el puerto configurados en el anfitrión.

El navegador usa el frontend como origen y este reenvía `/api` al backend por la red interna de Docker. Por eso no hay que poner la IP de la VM en el código ni configurar CORS para cada equipo. `localhost` siempre significa “este mismo equipo” desde la perspectiva del navegador. El puerto `8000` solo se necesita si se quiere abrir directamente la documentación de la API; no es necesario para usar la aplicación. No expongas PostgreSQL ni Redis a redes públicas.

Si un puerto publicado ya está ocupado, cambia el puerto en el equipo que ejecuta Docker. Por ejemplo, para usar `8080` en lugar de `5173`:

```powershell
$env:FRONTEND_PORT = "8080"
docker compose up --build -d
```

En ese caso, abre `http://localhost:8080` o `http://<IP-del-equipo-con-Docker>:8080`. También se pueden cambiar los puertos publicados con las variables `BACKEND_PORT`, `POSTGRES_PORT` y `REDIS_PORT`. Estas variables deben definirse en la misma terminal antes de ejecutar Compose.

`docker compose down` detiene y elimina los contenedores, pero conserva los datos de PostgreSQL en el volumen `postgres_data`. **No uses `docker compose down -v` salvo que quieras borrar permanentemente los datos locales de la base de datos.** El SQL de `database/init.sql` solo se ejecuta al crear por primera vez el volumen de PostgreSQL.

### Uso inicial y solución de problemas

En desarrollo, el primer arranque crea una cuenta local:

- Correo: `admin@netinventory.com`
- Contraseña: `NetInventoryLocalAdmin2026!`

Inicia sesión con esas credenciales y cambia la contraseña antes de cualquier uso fuera de una demostración local. La cuenta solicita actualizarla al iniciar sesión; el cambio se puede omitir en el entorno local. Admin puede gestionar usuarios y activos; Técnico puede gestionar activos y ejecutar diagnósticos; Auditor tiene acceso de consulta. Los cambios de datos se guardan en la base de datos local del equipo.

Si la página de login abre pero el dashboard no carga, comprueba los servicios y consulta los registros:

```powershell
docker compose ps
docker compose logs --tail=100 backend
docker compose logs --tail=100 frontend
docker compose logs --tail=100 postgres
```

También puedes comprobar la API desde el equipo con Docker abriendo `http://localhost:8000/health`. Si no responde, revisa que el backend esté `healthy` y los registros de `backend` y `postgres`. Si la aplicación abre localmente pero no desde otro equipo, revisa la IP, la conectividad entre equipos, el firewall y la configuración de red o reenvío de puertos de la VM. Si el puerto `5173` ya está en uso, prueba con `FRONTEND_PORT` como se describe arriba.

## Inicio de sesión y autenticación

En desarrollo, el primer arranque crea el usuario local:

- Correo: `admin@netinventory.com`
- Contraseña: `NetInventoryLocalAdmin2026!`

Inicia sesión desde el frontend con esas credenciales. El backend busca el correo en PostgreSQL, compara la contraseña con el hash bcrypt almacenado y solo entonces emite un JWT con vigencia de 60 minutos. El frontend guarda el token en `localStorage` y lo usa para permitir la navegación al dashboard; no hay renovación automática del token.

### Endpoints

`POST /api/v1/auth/login`

Petición:

```json
{
  "correo": "admin@netinventory.com",
  "password": "NetInventoryLocalAdmin2026!"
}
```

Respuesta satisfactoria (`200 OK`):

```json
{
  "access_token": "<jwt>",
  "token_type": "bearer"
}
```

Las credenciales incorrectas reciben `401 Unauthorized`.

`GET /api/v1/auth/me` requiere el token en el encabezado `Authorization: Bearer <jwt>` y devuelve los datos básicos de la cuenta autenticada. Sin token, con un token inválido o expirado, responde `401 Unauthorized`.

`GET /health` comprueba que la API está respondiendo. La especificación interactiva de los endpoints está en http://localhost:8000/docs.

## Sprint 3: usuarios, roles y activos de red

### Roles y permisos (RBAC)

La API aplica permisos en el backend; ocultar controles en la interfaz no se considera un control de seguridad.

| Operación | Admin | Técnico | Auditor |
| --- | --- | --- | --- |
| Consultar dispositivos y tipos | Sí | Sí | Sí |
| Crear o editar dispositivos | Sí | Sí | No |
| Eliminar dispositivos | Sí | No | No |
| Consultar y administrar usuarios/roles | Sí | No | No |
| Ejecutar ping o escaneo de puertos | Sí | Sí | No |
| Consultar estado e historial de monitoreo | Sí | Sí | Sí |

La gestión de cuentas permite crear usuarios, asignar uno de los tres roles y cambiar rol o estado activo. Las cuentas se desactivan, no se borran. La API impide desactivar o quitar el rol al último administrador activo. Las contraseñas se guardan como hashes bcrypt, nunca como texto claro.

### Endpoints de Sprint 3

Todas las rutas salvo `POST /api/v1/auth/login` requieren `Authorization: Bearer <JWT>`.

| Método | Ruta | Permiso | Uso |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/login` | Público | Valida credenciales y emite JWT |
| `GET` | `/api/v1/auth/me` | Usuario autenticado | Devuelve identidad y rol de la sesión |
| `GET` | `/api/v1/roles` | Admin | Lista los roles disponibles para asignación |
| `GET` | `/api/v1/users` | Admin | Lista usuarios sin exponer sus hashes |
| `POST` | `/api/v1/users` | Admin | Crea un usuario con contraseña y rol |
| `PATCH` | `/api/v1/users/{user_id}` | Admin | Actualiza nombre, correo, contraseña, rol o estado |
| `GET` | `/api/v1/device-types` | Usuario autenticado | Lista las categorías y tipos iniciales |
| `GET` | `/api/v1/racks` | Usuario autenticado | Lista racks disponibles para asignar (puede estar vacío) |
| `GET` | `/api/v1/devices` | Usuario autenticado | Lista dispositivos; admite filtro `?search=` |
| `GET` | `/api/v1/devices/{device_id}` | Usuario autenticado | Consulta un dispositivo |
| `POST` | `/api/v1/devices` | Admin o Técnico | Registra un dispositivo |
| `POST` | `/api/v1/devices/import/preview` | Admin o Técnico | Valida un archivo CSV y muestra filas válidas, duplicadas y con errores |
| `POST` | `/api/v1/devices/import` | Admin o Técnico | Importa filas válidas no duplicadas de un CSV |
| `PATCH` | `/api/v1/devices/{device_id}` | Admin o Técnico | Actualiza un dispositivo |
| `DELETE` | `/api/v1/devices/{device_id}` | Admin | Elimina un dispositivo |

Los dispositivos se almacenan en `DISPOSITIVOS` y se relacionan con `TIPOS_DISPOSITIVO`; se puede registrar un activo sin rack. El catálogo inicial ofrece las categorías Servidor, Switch, Router, PC e Impresora. Host, FQDN, número de serie e IP de gestión son únicos cuando se proporcionan; la IP se valida antes de guardarla.

La sección **Importar activos** acepta CSV UTF-8 de hasta 2 MB y 1,000 filas. El encabezado requiere `id_tipo` y `nombre_host`; también admite `id_rack`, `fqdn`, `numero_serie`, `ip_gestion`, `mac_address`, `ru_inicio` y `estado_operativo`. Primero se genera una vista previa; se agregan los registros válidos, se reportan y omiten filas incorrectas o duplicadas, y nunca se sobrescriben activos existentes. Las filas activas requieren confirmación porque entrarán al sondeo automático. La importación se registra en la bitácora.

El formulario del dashboard permite registrar y editar activos. Admin puede además crear usuarios, asignar roles y activar/desactivar cuentas. Técnico puede registrar y modificar dispositivos. Auditor únicamente puede consultar los dispositivos.

## Sprint 4: integridad de activos y gestión IPAM

El dashboard permite crear subredes CIDR sin traslapes, consultar sus direcciones utilizables en páginas, reservar una IP libre y liberar una reserva. Las IP configuradas en activos aparecen como ocupadas; las direcciones de red y broadcast IPv4 no se ofrecen como hosts. Técnicos y Admin pueden gestionar subredes y reservas; Auditor puede consultar la tabla IPAM.

La API expone `GET/POST /api/v1/ipam/subnets`, `GET /api/v1/ipam/subnets/{id}/addresses`, `POST /api/v1/ipam/subnets/{id}/reservations` y `DELETE /api/v1/ipam/reservations/{id_ip}`. La consulta de direcciones acepta `offset`, `limit` y búsqueda opcional por IP exacta o rango CIDR. El alta y edición de activos valida y normaliza IP y MAC, y rechaza IPs reservadas. Las restricciones únicas en la base de datos impiden repetir las IP y MAC entre activos, así como repetir una IP reservada.

## Sprint 5: diagnóstico manual y monitoreo

El dashboard incluye un menú lateral que organiza el resumen, activos, IPAM, diagnóstico y administración de usuarios según el rol autenticado. Admin y Técnico pueden probar conectividad ICMP y ejecutar escaneos manuales TCP/UDP contra dispositivos registrados con IP de gestión. Cada solicitud admite hasta 100 puertos únicos; UDP puede reportarse como `open|filtered` cuando no hay respuesta, porque un datagrama sin respuesta no permite afirmar que el puerto esté cerrado.

Las tablas de activos, usuarios, monitoreo, simulaciones y auditoría se presentan en páginas ajustables de 10, 20 o 50 filas, con búsqueda en los listados. El historial de monitoreo admite búsqueda y paginación en el servidor.

Un worker asíncrono inicia con la API y sondea por ICMP los dispositivos operativos que tienen IP de gestión. El intervalo predeterminado es de 60 segundos y puede ajustarse con `MONITORING_INTERVAL_SECONDS` (mínimo 15 segundos). Los resultados manuales y automáticos quedan en `resultados_sondeo`; las tablas faltantes se crean al iniciar, incluso si se conserva un volumen PostgreSQL.

| Método | Ruta | Permiso | Uso |
| --- | --- | --- | --- |
| `POST` | `/api/v1/devices/{device_id}/diagnostics/ping` | Admin o Técnico | Ejecuta y guarda un ping ICMP manual |
| `POST` | `/api/v1/devices/{device_id}/diagnostics/ports` | Admin o Técnico | Escanea hasta 100 puertos TCP o UDP del activo |
| `GET` | `/api/v1/monitoring/status` | Usuario autenticado | Consulta el último sondeo automático por activo |
| `GET` | `/api/v1/monitoring/results?limit=20` | Usuario autenticado | Consulta el historial reciente (máximo 100) |
| `GET` | `/api/v1/monitoring/results/page?offset=0&limit=20&search=` | Usuario autenticado | Busca y pagina el historial reciente |

El worker requiere que el ejecutor `ping` esté disponible. La imagen Docker instala `iputils-ping`; en ejecución local debe estar instalado en el sistema operativo. Los endpoints manuales solo aceptan el identificador de un activo existente, no una IP arbitraria. Auditor puede consultar estado e historial, pero no iniciar pruebas.

### Inicialización de la base de datos

`database/init.sql` define roles, usuarios y las tablas necesarias para el CRUD del sprint. Al arrancar, el backend crea de forma idempotente las tablas faltantes y asegura que existan los tres roles y tipos iniciales. Así el mismo arranque también prepara tablas nuevas cuando se conserva un volumen PostgreSQL de una ejecución anterior.

## Sprint 9: auditoría y sandbox de configuración

Admin y Auditor pueden consultar la bitácora con filtros por acción, usuario y rango de fechas, paginar resultados y exportar el filtro aplicado a CSV. La exportación limita cada archivo a 10,000 eventos y neutraliza celdas que podrían interpretarse como fórmulas en una hoja de cálculo. La API registra cambios de usuarios, activos, reservas IPAM y las operaciones del sandbox; los eventos existentes anteriores a esta versión no se reconstruyen retroactivamente.

Admin y Técnico pueden importar plantillas JSON, generar una plantilla genérica o tomar los valores iniciales de un activo registrado, y simular cambios sobre un objetivo etiquetado como container o virtual appliance. El sandbox compara cada parámetro, valida hostname, IP de gestión y VLAN cuando están presentes, y guarda resultados e historial. Los documentos JSON deben ser objetos de configuración, con un máximo de 100 claves principales y 32 KB.

**Importante:** es una simulación local de validación y diferencias; no se conecta a Docker, appliances ni dispositivos, y no aplica cambios a infraestructura real. Las plantillas, simulaciones y sus eventos de auditoría se conservan en PostgreSQL.

| Método | Ruta | Permiso | Uso |
| --- | --- | --- | --- |
| `GET` | `/api/v1/audit-logs?accion=&usuario=&desde=&hasta=&offset=&limit=` | Admin o Auditor | Filtra/pagina eventos |
| `GET` | `/api/v1/audit-logs/export?accion=&usuario=&desde=&hasta=` | Admin o Auditor | Exporta los eventos filtrados en CSV |
| `GET` | `/api/v1/sandbox/templates` | Usuario autenticado | Lista plantillas |
| `POST` | `/api/v1/sandbox/templates` | Admin o Técnico | Carga una plantilla JSON |
| `POST` | `/api/v1/sandbox/templates/generate` | Admin o Técnico | Genera una plantilla genérica o desde un activo |
| `GET` | `/api/v1/sandbox/simulations` | Usuario autenticado | Consulta las últimas 100 simulaciones |
| `POST` | `/api/v1/sandbox/simulations` | Admin o Técnico | Valida y compara una configuración sin aplicarla |

Ejemplo de simulación:

```json
{
  "tipo_objetivo": "container",
  "nombre_objetivo": "lab-netinventory",
  "id_plantilla": 1,
  "cambios": {
    "hostname": "edge-lab-01",
    "management_ip": "192.0.2.20",
    "vlan": 20
  }
}
```

La cuenta incluida en `docker-compose.yml` es **solo para desarrollo local**. `database/init.sql` no contiene credenciales ni crea usuarios; FastAPI crea un administrador inicial desde variables de entorno y exige una contraseña de al menos 16 bytes. En una base persistente, el administrador configurado no se reemplaza. Si actualizas una base que contiene la cuenta inicial antigua y su hash original, el arranque reemplaza esas credenciales por los valores de entorno y marca el cambio de contraseña como pendiente. No borres volúmenes con datos que quieras conservar.

Prueba del login desde una terminal:

```bash
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"correo":"admin@netinventory.com","password":"NetInventoryLocalAdmin2026!"}'
```

### Configuración y seguridad

En Docker Compose, `DATABASE_URL`, `JWT_SECRET_KEY` y `JWT_ALGORITHM` configuran la conexión a PostgreSQL y la firma de tokens. `API_PROXY_TARGET` apunta el proxy de desarrollo del frontend al servicio backend en la red interna de Docker; en ejecución local de Vite, el valor predeterminado es `http://localhost:8000`.

Las credenciales y la clave JWT incluidas en `docker-compose.yml` son exclusivamente valores locales de desarrollo. En producción, `docker-compose.prod.yml` requiere una clave JWT de al menos 32 bytes y el correo/contraseña del administrador inicial; no uses las credenciales de desarrollo ni publiques el archivo `.env`. La contraseña inicial debe tener al menos 16 bytes y se almacena como hash bcrypt. El inicio de sesión no precarga ni revela credenciales.

El correo de bienvenida se envía una sola vez, después del primer inicio de sesión exitoso de cada cuenta nueva. Para producción configura `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL` y `SMTP_STARTTLS` en `.env` con los datos de tu proveedor SMTP. El envío ocurre en segundo plano y un fallo se registra sin impedir el acceso; se volverá a intentar en el siguiente inicio de sesión. No guardes credenciales SMTP en el repositorio.

## CI/CD y despliegue en Ubuntu con Cloudflare Tunnel

El workflow `.github/workflows/ci-cd.yml` se ejecuta en Pull Requests y al subir cambios a `main`. Comprueba lint y compilación del frontend, sintaxis del backend, configuración Compose de producción y construcción de las imágenes. El paso de despliegue del workflow usa un runner autohospedado y permanece desactivado por defecto; no es necesario para desplegar manualmente en la VM.

`docker-compose.prod.yml` sirve el frontend compilado mediante Nginx, reenvía `/api` al backend y no publica PostgreSQL ni Redis. El puerto del frontend se enlaza solo a `127.0.0.1`; Cloudflare Tunnel será la única entrada pública. En Ubuntu, clona este repositorio y crea un archivo `.env` en la carpeta del proyecto con permisos restringidos:

```dotenv
POSTGRES_DB=netinventory_db
POSTGRES_USER=netuser
POSTGRES_PASSWORD=PEGAR_UN_SECRETO_HEX_DE_64_CARACTERES
DATABASE_URL=postgresql+asyncpg://netuser:PEGAR_EL_MISMO_SECRETO_HEX@postgres:5432/netinventory_db
JWT_SECRET_KEY=PEGAR_OTRO_SECRETO_HEX_DE_64_CARACTERES
JWT_ALGORITHM=HS256
INITIAL_ADMIN_NAME=Administrador
INITIAL_ADMIN_EMAIL=admin@netinventory.org
INITIAL_ADMIN_PASSWORD=PEGAR_UN_SECRETO_HEX_DE_64_CARACTERES
FRONTEND_PORT=8080
MONITORING_INTERVAL_SECONDS=60
SMTP_HOST=smtp.proveedor.example
SMTP_PORT=587
SMTP_USERNAME=USUARIO_SMTP
SMTP_PASSWORD=CONTRASENA_SMTP
SMTP_FROM_EMAIL="NetInventory Web <no-reply@netinventory.org>"
SMTP_STARTTLS=true
```

Genera cada valor privado por separado con `openssl rand -hex 32`; usa el mismo valor para `POSTGRES_PASSWORD` y en `DATABASE_URL`. La contraseña hexadecimal de 64 caracteres sirve como contraseña inicial del administrador y obliga a cambiarla al primer inicio de sesión. Guarda esa contraseña fuera de la VM para poder iniciar sesión. Protege el archivo y valida Compose antes de levantar servicios:

```bash
chmod 600 .env
docker compose --env-file .env -f docker-compose.prod.yml config --quiet
docker compose --env-file .env -f docker-compose.prod.yml up --build -d
docker compose --env-file .env -f docker-compose.prod.yml ps
```

Comprueba que los servicios estén `healthy`, que Nginx responda localmente y que la API esté sana:

```bash
curl -I http://127.0.0.1:8080/
docker compose --env-file .env -f docker-compose.prod.yml exec -T backend \
  python -c 'import urllib.request; print(urllib.request.urlopen("http://127.0.0.1:8000/health", timeout=5).read().decode())'
```

Cuando estas comprobaciones pasen, en Cloudflare Zero Trust abre **Networks → Tunnels → netinventory-ubuntu → Public Hostnames** y agrega:

- Subdominio: `app`
- Dominio: `netinventory.org`
- Tipo de servicio: `HTTP`
- URL de origen: `http://localhost:8080`

Cloudflare Tunnel crea la ruta DNS y entrega HTTPS en el borde; no abras puertos 80/443/8080 en UFW ni crees un registro A/AAAA público para la VM. El tráfico entre el navegador y Cloudflare usa el certificado administrado por Cloudflare, y el conector inicia una conexión saliente hacia Cloudflare. Confirma con el profesor que este TLS en el borde satisface el requisito del sprint si la rúbrica pide explícitamente instalar Let's Encrypt en el servidor. No crees el hostname público hasta comprobar el despliegue local. Este Compose usa un volumen de producción separado y no copia automáticamente la base de datos de desarrollo.

El backend conserva únicamente `NET_RAW` para el sondeo ICMP; PostgreSQL y el backend no publican puertos en el host. No escales el backend a varias réplicas: el monitor periódico se ejecuta dentro del proceso FastAPI y cada réplica duplicaría los sondeos.

## Desarrollo local sin Docker

Primero inicia PostgreSQL con los valores de desarrollo del servicio `postgres` en Compose y asegúrate de que la base `netinventory_db` ya fue inicializada con `database/init.sql`:

```powershell
docker compose up -d postgres
```

Después, en terminales separadas:

Backend:

```powershell
cd backend
python -m pip install -r requirements.txt
$env:DATABASE_URL = "postgresql+asyncpg://netuser:netpassword123@localhost:5432/netinventory_db"
$env:JWT_SECRET_KEY = "netinventory-local-development-key-change-before-deployment-2026"
$env:INITIAL_ADMIN_NAME = "Admin local"
$env:INITIAL_ADMIN_EMAIL = "admin@netinventory.com"
$env:INITIAL_ADMIN_PASSWORD = "NetInventoryLocalAdmin2026!"
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Frontend:

```powershell
cd frontend
npm install
npm run dev -- --host 0.0.0.0 --port 5173
```

Las llamadas a la API usan rutas relativas (`/api/...`). El proxy de Vite las reenvía a `http://localhost:8000` por defecto en desarrollo local; puedes cambiar el destino definiendo `API_PROXY_TARGET`.

## Compilar y revisar el frontend

Desde `frontend`:

```bash
npm run lint
npm run build
```

Vite escribe la compilación de producción en `frontend/dist`. Para servir esa compilación localmente:

```bash
npm run preview
```

El servicio frontend definido en Compose ejecuta el servidor de desarrollo de Vite, no el contenido de `dist`.

## ¿Qué son `frontend/dist` y `frontend/node_modules`?

- **`dist/`** contiene los archivos estáticos generados por `npm run build` (HTML, JavaScript, CSS y recursos optimizados). Se puede regenerar cuando sea necesario; no es el código fuente editable. Se ignora en Git y no es necesario conservarlo para ejecutar el modo de desarrollo de Compose.
- **`node_modules/`** contiene las dependencias JavaScript instaladas por `npm install` a partir de `package.json` y `package-lock.json`. Es específico del entorno, puede ocupar bastante espacio y no se debe subir a Git. Si se elimina, se puede reconstruir con `npm install`.
- **`package-lock.json`** sí debe conservarse y versionarse: fija las versiones resueltas de las dependencias para instalaciones reproducibles.

## Estructura principal

```text
backend/       API FastAPI, autenticación y dependencias Python
database/      SQL de inicialización de PostgreSQL
frontend/      Aplicación React/Vite
docker-compose.yml
```
