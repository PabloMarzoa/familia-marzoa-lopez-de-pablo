# Árbol Genealógico · Marzoa López de Pablo

Aplicación web interactiva para gestionar y explorar el árbol genealógico **Marzoa López de Pablo** de **abajo a arriba**, con **zoom semántico** (el nivel de detalle de las tarjetas cambia según te acercas o alejas), edición de fichas, notas históricas y documentos adjuntos persistidos en volumen Docker.

## Características principales

- **Árbol de abajo a arriba**: la persona inicial se sitúa en la parte inferior y las generaciones de ascendencia crecen hacia arriba (`01 | PERSONA INICIAL`, `02 | PADRES`, `03 | ABUELOS`, `04 | BISABUELOS`, etc.).
- **Zoom semántico en 5 niveles**:
  - `≤ 35%` (**Vista general**): bloques de color con etiquetas flotantes por rama (`Persona inicial`, `Rama paterna`, `Rama materna`).
  - `36% – 55%` (**Apellidos**): tarjetas oscuras centradas con el apellido principal.
  - `56% – 75%` (**Nombres**): nombre completo y cabeceras numeradas de generación.
  - `76% – 115%` (**Estándar**): retrato/silueta, nombre completo, fechas, ubicación en generaciones principales e indicadores de notas y documentos.
  - `> 115%` (**Detalle máximo**): ubicación y profesión en todas las generaciones + minimapa interactivo automático.
- **Panel lateral de perfil**: al pulsar cualquier tarjeta se abre en el lado opuesto para editar datos, vincular o crear familiares, añadir notas con fuentes y subir fotografías o documentos (PDF, PNG, JPG, WEBP, GIF, TXT).
- **Persistencia en Volumen (PV)**: todos los datos (`family-tree.json`) y archivos adjuntos (`uploads/`) se guardan en `/app/data`, de modo que sobreviven intactos a actualizaciones del contenedor o de la imagen Docker.

## Desarrollo local

```bash
npm install
npm run build
npm run dev:server
```

Abre `http://127.0.0.1:9100`.

## Despliegue en MiniPC (Puerto 9100 + Volumen Persistente)

```bash
docker compose up -d --build
```

Para actualizar a una nueva versión desde Docker Hub sin perder ningún dato ni documento subido:

```bash
docker compose pull
docker compose up -d
```

La aplicación estará disponible en `http://<IP-MINI-PC>:9100`.

> **Nota sobre el volumen persistente**: `docker-compose.yml` monta la carpeta `/DATA/AppData/marzoa-lopez-de-pablo:/app/data` para acceder directamente a `family-tree.json` y `uploads/` desde el host (por ejemplo en CasaOS). Si prefieres usar un volumen nombrado de Docker, puedes cambiarlo a `- marzoa_lopez_de_pablo_data:/app/data`.

## Publicación en Docker Hub

El workflow [.github/workflows/docker-publish.yml](.github/workflows/docker-publish.yml) construye imágenes multi-arquitectura (`linux/amd64`, `linux/arm64`) y las publica automáticamente en `${DOCKERHUB_USERNAME}/marzoa-lopez-de-pablo` en cada `push` a `main`/`master`.
