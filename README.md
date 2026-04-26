# Sevilla Explorer

Aplicacion web turistica para descubrir Sevilla segun tu tiempo, presupuesto e intereses. Permite buscar lugares, ver detalles utiles y crear rutas aproximadas con coste y duracion estimados.

## Paginas

- `frontend/index.html`: inicio visual de la app.
- `frontend/search.html`: buscador "Descubre Sevilla" con filtros, tarjetas y detalle enriquecido.
- `frontend/route.html`: planificador de rutas segun preferencias.

## Funcionalidades

- Busqueda de lugares turisticos por nombre.
- Filtros por categoria, barrio o zona, gratuidad, tiempo maximo, interes turistico y eventos cercanos.
- Tarjetas con imagen, precio, direccion, tiempo estimado y badges turisticos.
- Detalle del lugar con tarifas, horario de visita, web oficial, eventos en la zona, lugares cercanos y recomendaciones.
- Boton "Anadir a mi ruta" guardado en `localStorage`.
- Ruta inteligente con duracion total, coste estimado, distancia aproximada, explicacion y advertencias amigables.
- Modos rapidos: primera vez en Sevilla, low cost, cultural, paseo corto y planes con eventos.

## Manual de instalacion y despliegue

### Requisitos previos

Para ejecutar la aplicacion es necesario disponer del siguiente software instalado en el sistema:

| Requisito | Version minima | Notas |
|---|---:|---|
| Python | 3.11 | Necesario para ejecutar el backend y servir el frontend |
| pip | Incluido con Python | Gestor de paquetes de Python |
| PowerShell | 5.1 en Windows | Necesario para ejecutar los scripts de arranque |

No se requiere ningun servidor de bases de datos, servidor de tripletas externo ni herramienta adicional de infraestructura. La aplicacion es completamente autocontenida: el grafo RDF se carga directamente desde el archivo `data/turismoSevilla_final.ttl` en memoria al arrancar el backend.

Las dependencias principales del proyecto son las siguientes:

```text
fastapi==0.115.12
uvicorn[standard]==0.34.2
rdflib==7.1.4
pyparsing==3.2.3
```

Estas dependencias se encuentran recogidas en el archivo `backend/requirements.txt`.

### Instalacion

Se recomienda instalar las dependencias dentro de un entorno virtual de Python para aislarlas del interprete global del sistema. Esta practica evita conflictos con otras instalaciones y garantiza que la aplicacion utilice las versiones concretas de las bibliotecas definidas en el proyecto.

**Paso 1. Crear el entorno virtual**

Desde la raiz del proyecto, ejecutar en PowerShell:

```powershell
python -m venv .venv
```

Este comando crea el directorio `.venv/`, que contiene un interprete Python aislado y sus dependencias asociadas.

**Paso 2. Actualizar pip e instalar dependencias**

Una vez creado el entorno virtual, se actualiza `pip` y se instalan las dependencias del backend:

```powershell
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

Tras completar este paso, el entorno queda preparado para ejecutar el backend de la aplicacion. No es necesario instalar dependencias adicionales para el frontend, ya que este esta desarrollado unicamente con HTML, CSS y JavaScript estandar.

Si se desea ejecutar tareas adicionales, como pruebas o validacion SHACL del grafo, pueden instalarse las dependencias de desarrollo:

```powershell
.\.venv\Scripts\python.exe -m pip install -r backend\requirements-dev.txt
```

### Ejecucion

La aplicacion consta de dos procesos independientes que deben ejecutarse simultaneamente en terminales separadas:

- El servidor del backend.
- El servidor del frontend.

**Ejecucion del backend**

El backend se arranca mediante el script `start-backend.ps1`, situado en la raiz del proyecto:

```powershell
.\start-backend.ps1
```

Este script lanza Uvicorn apuntando al modulo principal del backend. Antes de iniciar el servidor, comprueba que el puerto `8000` no este ocupado. Si detecta que otro proceso esta utilizando dicho puerto, muestra un aviso con el identificador del proceso y finaliza sin arrancar el servicio.

Una vez iniciado correctamente, la API queda disponible en las siguientes direcciones:

| Servicio | URL |
|---|---|
| API REST | `http://127.0.0.1:8000` |
| Documentacion interactiva | `http://127.0.0.1:8000/docs` |

Durante el arranque, el backend carga el archivo `data/turismoSevilla_final.ttl` en memoria mediante RDFLib. El primer acceso a algunos endpoints puede tardar unos instantes, ya que el grafo debe parsearse y quedar disponible para las consultas SPARQL. Una vez cargado, las consultas se resuelven directamente sobre el grafo en memoria.

Para detener el backend de forma limpia se puede utilizar el script:

```powershell
.\stop-backend.ps1
```

**Ejecucion del frontend**

En una segunda terminal, se debe ejecutar el script de arranque del frontend:

```powershell
.\start-frontend.ps1
```

Este script lanza el servidor HTTP integrado de Python (`http.server`) en el puerto `5500`, sirviendo los archivos estaticos del directorio `frontend/`.

Una vez iniciado, la aplicacion puede abrirse desde el navegador en la siguiente direccion:

```text
http://127.0.0.1:5500/frontend/index.html
```

Aunque tecnicamente es posible abrir el archivo `frontend/index.html` directamente desde el explorador de archivos, se recomienda acceder siempre a traves del servidor HTTP local. Abrir la pagina como archivo local puede producir problemas con las rutas relativas de los archivos CSS y JavaScript, especialmente en algunos navegadores.

### Verificacion del despliegue

Para comprobar que el backend esta funcionando correctamente, puede consultarse el endpoint de salud:

```text
GET http://127.0.0.1:8000/health
```

La respuesta esperada es:

```json
{
  "status": "ok"
}
```

Si el endpoint responde correctamente y el frontend se muestra en el navegador, la aplicacion esta desplegada y lista para su uso.

El flujo de comprobacion recomendado es el siguiente:

1. Ejecutar `.\start-backend.ps1`.
2. Comprobar `http://127.0.0.1:8000/health`.
3. Ejecutar `.\start-frontend.ps1`.
4. Abrir `http://127.0.0.1:5500/frontend/index.html`.
5. Acceder a las secciones Descubre Sevilla y Crear ruta para verificar que el frontend consume correctamente la API.

Con ambos servidores en ejecucion, la aplicacion queda completamente operativa en entorno local.

## Validacion SHACL

La validacion SHACL usa dependencias de `data/requirements.txt`. Si instalaste `backend/requirements-dev.txt`, ya estan incluidas:

```powershell
.\.venv\Scripts\python.exe data\scripts\validate_shacl.py
```

## Limitaciones

- Las rutas son aproximadas.
- La distancia se calcula en linea recta, no por calles reales.
- Algunos lugares pueden no tener horario, coordenadas, tarifas o eventos disponibles.
- Las imagenes usan recursos locales cuando existen y una imagen generica de Sevilla como fallback.
- El coste se estima con la tarifa general cuando no hay una tarifa especifica para el tipo de visitante.

## Nota tecnica para evaluacion

La app consulta datos turisticos estructurados con FastAPI y RDFLib sobre el archivo local `data/turismoSevilla_final.ttl` cuando esta disponible. Las tarifas, horarios, eventos por zona, cercania, recomendaciones y rutas se generan a partir de las relaciones del dataset mediante consultas separadas en `backend/queries/`.

La interfaz oculta estos detalles tecnicos al visitante: el usuario solo ve una experiencia turistica centrada en lugares, precios, tiempos, zonas, planes y rutas.
