# UrbantIA — Sitio web (landing)

Landing page de marketing de **UrbantIA**, gestión inteligente de condominios y edificios residenciales: paquetería, visitas con QR, amenidades, comunidad, cuotas, asambleas y operación.

Publicada en GitHub Pages: https://ferrusca08.github.io/packtrack-landing/

## Contenido del repo

| Archivo | Qué es |
|---|---|
| `index.html` | Landing completa en un solo archivo (HTML/CSS/JS, sin build ni dependencias). |
| `assets/` | Logo de UrbantIA (`logo.png`, `logo-mark.png`), el mismo de la app. |
| `PRICING.md` | Propuesta de precios: costos de infraestructura + cobro por residente activo. |

## Diseño

Usa el mismo sistema de diseño que la app móvil (`mobile/lib/theme.ts`):

- **Colores:** navy `#0B2545` (superficies hero), cian `#4FB8CC` (solo decorativo) / `#0E7C8A` (texto), azul de acción `#155EEF`.
- **Tipografía:** Plus Jakarta Sans para títulos, Inter para texto.
- **Estilo:** hero navy con brillo cian y tarjetas glass, como el `HeroHeader` de la app; íconos Feather (los mismos de la app).
- **Accesibilidad:** contraste ≥ 4.5:1, foco visible, enlace "saltar al contenido", menú y FAQ con `aria-expanded`, objetivos táctiles ≥ 44 px, respeta `prefers-reduced-motion`.
- **Responsiva:** probada a 390, 1080 y 1440 px.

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
