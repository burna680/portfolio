# Validación de la actualización del porfolio

Fecha: 8 de diciembre de 2026. Referencia anterior: `01b4f5e2d47260e4c5ba253f22a362b082b3991d`.

## Alcance

Se mantienen Hugo, Toha y las seis secciones del porfolio. El contenido público queda en inglés (`/`), español (`/es/`) y francés (`/fr/`), con un CV distinto por idioma. FIUBA no muestra fechas ni afirma graduación. Mutt Data figura desde enero de 2025 hasta la actualidad. Los PDF mantienen exactamente los bytes recibidos y los enlaces de certificados conservan sus destinos originales.

Se retiraron artículos, notas, búsqueda, contenido de demostración, el idioma bengalí, widgets de GitHub, animación continua del encabezado, analítica y los flujos de publicación alternativos. Las rutas retiradas deben devolver 404.

## Entorno reproducible

| Herramienta | Versión |
|---|---|
| Toha | 4.17.0 |
| Hugo | 0.171.2 |
| Dart Sass | 1.108.2 |
| Go | 1.27.4 |
| Node | 24.23.0 |
| npm | 11.21.3 |

Las distribuciones se verificaron con SHA-256 oficial. Se comprobó también un bootstrap desde una caché vacía y la corrección de una instalación con Node correcto pero npm diferente. `npm ci` utiliza el lockfile propio; el build no modifica manifiestos.

## Integridad de los CV

| URL | SHA-256 |
|---|---|
| `/files/resume_en.pdf` | `8b00467c61e49c6902d1ba520f4f3901ad770281ee526f8266cb39f10fde5546` |
| `/files/resume_es.pdf` | `d9275773fcf7a23df6f081e4a562ffde52f4b26ec97828f8a4d287d4f3492638` |
| `/files/resume_fr.pdf` | `261fa4a52e5dc593705b6264fca6d074fbdc9a8098f2bffab04dd22bbc0fdae5` |

## Revisión local

`npm run check` compila producción y preview, comprueba archivos, enlaces internos, SEO, idiomas, jerarquía de encabezados, IDs y PDF. Ejecuta 30 combinaciones de idioma, tamaño y tema, seis auditorías axe de accesibilidad y un control de respuestas 404. Las capturas completas y mediciones se generan en `test-results/screenshots/`; el informe reproducible queda en `playwright-report/`.

Se revisaron específicamente los problemas detectados durante la integración: alineación del retrato, indicadores circulares en móviles, espacio de las fechas, ancho del texto de experiencia, logos y texto en tema oscuro, contraste de botones y enlaces, y foco visible en menús y filtros.

La ejecución completa terminó correctamente: **37 pruebas aprobadas**, en Google Chrome 158.0.8127.36. Las seis pruebas de axe revisaron tanto el estado normal como el selector de idioma abierto y enfocado, sin violaciones detectadas. La auditoría npm informó **0 vulnerabilidades**.

| Medida del peor caso | Resultado | Límite |
|---|---:|---:|
| JavaScript, bibliotecas e inline | 16.04 KiB gzip | 250 KiB gzip |
| Página completa tras recorrerla | 278.51 KiB | 1 MiB |

El JavaScript de producción anterior ocupaba 1,884,856 bytes gzip; el nuevo conjunto medido ocupa 16,422 bytes, una reducción aproximada del 99.1 %. Los textos se contabilizan con gzip y las imágenes/fuentes con sus bytes originales. No se cuenta la descarga voluntaria del CV.

Después de esa corrida se ajustó exclusivamente la media query de 992–1199 px para que «Communication» quepa dentro de su círculo. Se ejecutó una comprobación adicional de los seis casos a 1024 px, con **6/6 pruebas aprobadas**; las otras 24 disposiciones permanecen sin cambios. El control de regresión comprueba también que el texto de esos indicadores no quede recortado.

Lighthouse 13.7.0 se ejecutó como informe complementario: rendimiento 95/100 en móvil y 100/100 en escritorio; accesibilidad, buenas prácticas y SEO 100/100 en ambos. Sus tiempos son mediciones locales con CPU compartida y no sustituyen los presupuestos ni las pruebas funcionales. Una observación sobre el nombre accesible del selector de idioma se corrigió incluyendo también el idioma visible en su etiqueta.

## Enlaces externos

Se revisaron por separado 25 URLs públicas únicas: 23 respondieron HTTP 200. LinkedIn devolvió 999, una restricción a solicitudes automatizadas. Streamlit redirigió a su servicio de autenticación; se conserva su dirección original y no se afirma que la aplicación haya funcionado durante esta revisión. No hubo 404/410 confirmados.

La invitación del certificado Databricks y su URL de organización se excluyeron de las solicitudes. Sus destinos permanecen intactos en los tres idiomas. El informe externo no reproduce sus parámetros.

## Publicación y reversión

Netlify es el único destino configurado por el proyecto. El deploy de producción anterior identificado es `686ecc47d3067500084c76d5`, asociado al commit de referencia y al sitio `71c31e56-6f64-4c2f-bfd8-ff7b6adf9b6c`.

Para una reversión inmediata, Netlify permite volver a publicar ese deploy desde su panel. Para reconstruir la versión anterior, conservar el commit de referencia; no reactivar sus flujos de GitHub/GitLab Pages. Se guardó además un archivo local del código anterior antes de publicar.

Eliminar un workflow no despublica una instalación previa de GitHub Pages. La desactivación administrativa y la comprobación posterior de Netlify se registran por separado de los resultados locales.
