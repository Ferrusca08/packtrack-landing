# UrbantIA — Sitio web (landing)

Landing page de marketing de **UrbantIA**, gestión inteligente de condominios y edificios residenciales: paquetería, visitas con QR, amenidades, comunidad, cuotas, asambleas y operación.

Publicada en GitHub Pages: https://ferrusca08.github.io/packtrack-landing/

## Contenido del repo

| Archivo | Qué es |
|---|---|
| `index.html` | Portada: maqueta 3D, recorrido por funciones, cotizador, preguntas y contacto. |
| `assets/site.css`, `assets/site.js` | Estilos y comportamiento de todas las páginas. |
| `src/maqueta.js` → `assets/maqueta.js` | Maqueta 3D (three.js). El segundo se genera con el comando de abajo. |
| `paquetes`, `visitas`, `comunidad`, `cuotas`, `asistente`, `administracion`, `preguntas` `.html` | Una página por tema, con el mismo patrón. `data-route` en `#world` define qué enfoca la cámara en la portada y en cada tarjeta. |
| `assets/app/*.webp` | Pantallas reales de la app con datos ficticios. |
| `assets/maqueta/*.webp` | Imágenes de la maqueta para la primera carga y para equipos sin 3D. |
| `assets/` | Logo de UrbantIA (`logo.png`, `logo-mark.png`), el mismo de la app. |
| `PRICING.md` | Propuesta de precios: costos de infraestructura + cobro por residente activo. |

## Diseño

Usa el mismo sistema de diseño que la app móvil (`mobile/lib/theme.ts`):

- **Colores:** navy `#0B2545` (superficies hero), cian `#4FB8CC` (solo decorativo) / `#0E7C8A` (texto), azul de acción `#155EEF`.
- **Tipografía:** Plus Jakarta Sans para títulos, Inter para texto.
- **Estilo:** hero navy con brillo cian y tarjetas glass, como el `HeroHeader` de la app; íconos Feather (los mismos de la app).
- **Accesibilidad:** contraste ≥ 4.5:1, foco visible, enlace "saltar al contenido", menú y FAQ con `aria-expanded`, objetivos táctiles ≥ 44 px, respeta `prefers-reduced-motion`.
- **Responsiva:** probada a 390, 1080 y 1440 px.

## Maqueta 3D

Se edita en `src/maqueta.js` y se compila con:

```bash
npm i --no-save three@0.170.0 esbuild
npx esbuild src/maqueta.js --bundle --minify --format=esm --target=es2020 --outfile=assets/maqueta.js
```

No se carga con `prefers-reduced-motion`, ahorro de datos o equipos muy limitados: ahí se usan las imágenes.

## Cómo verla

```bash
python3 -m http.server 8000
# abre http://localhost:8000
```

## Pendientes antes de lanzar

- Confirmar el correo de contacto (`hola@urbantia.mx` es provisional) o conectar un formulario/agenda.
- Aviso de privacidad y términos (los enlaces del footer son provisionales).
- Ajustar precios finales según `PRICING.md`.
- Cambiar el nombre del repositorio/URL si se quiere `urbantia` en lugar de `packtrack-landing`.
