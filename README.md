# Porfolio de Lucas Burna

Sitio personal de Machine Learning e inteligencia artificial, construido con Hugo y el tema Toha. Disponible en inglés, español y francés en [burna680.netlify.app](https://burna680.netlify.app/). Netlify es el único destino de publicación configurado en este repositorio; GitHub Actions verifica el código sin publicar.

## Preparar el entorno

Se necesita Git, una versión inicial de Node.js 20 o posterior, conexión a Internet, `curl` y `tar`. En Linux/macOS x64 o arm64:

```sh
node scripts/bootstrap.mjs --run npm ci
node scripts/bootstrap.mjs --run npx playwright install chromium
```

`toolchain.json` declara las versiones exactas de Node, npm, Go, Hugo, Dart Sass y Toha. El bootstrap utiliza herramientas compatibles ya instaladas o descarga las distribuciones oficiales, verifica SHA-256 y las guarda en `~/.cache/portfolio-toolchain`; no modifica instalaciones del sistema. `PORTFOLIO_TOOLCHAIN_CACHE` permite elegir otra ubicación. En Windows se puede usar WSL.

Los ejemplos usan el bootstrap para asegurar que todos los comandos reciben las mismas herramientas. Con esas versiones ya en `PATH`, se pueden ejecutar directamente los scripts npm.

## Revisar localmente

```sh
node scripts/bootstrap.mjs --run npm run preview
```

Abrir [127.0.0.1:1313](http://127.0.0.1:1313/), [español](http://127.0.0.1:1313/es/) y [francés](http://127.0.0.1:1313/fr/). `Ctrl+C` detiene el servidor. La vista se recompila al iniciar; tras editar, reiniciar el comando. `PORTFOLIO_PORT` permite cambiar el puerto. El servidor escucha sólo en la computadora local y devuelve 404 para rutas inexistentes.

## Verificar antes de publicar

```sh
node scripts/bootstrap.mjs --run npm run check
node scripts/bootstrap.mjs --run npm run audit
```

`check` construye producción en `public/` y la vista local en `.cache/preview/`. Valida idiomas, SEO, jerarquía de encabezados, IDs únicos, archivos y anclas, ausencia de contenido de ejemplo, rutas retiradas y bibliotecas innecesarias. Comprueba que los tres CV originales mantengan sus hashes SHA-256.

Las pruebas de navegador recorren 30 combinaciones: tres idiomas, anchos de 320, 390, 768, 1024 y 1440 píxeles, en claro y oscuro. Comprueban menú y controles por teclado, foco visible, filtros, selector de idioma, CV, imágenes, recursos, ausencia de llamadas externas y desbordamiento horizontal. Guardan capturas completas y tamaños en `test-results/screenshots/`; el informe está en `playwright-report/`. Se puede usar Chrome/Chromium instalado con `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/ruta/al/binario`. Para ejecutar dos combinaciones aisladas a la vez, usar `PORTFOLIO_TEST_WORKERS=2`.

Además, seis controles axe-core revisan reglas WCAG A/AA en cada idioma y tema, incluyendo contraste y atributos ARIA, tanto con el menú de idioma cerrado como abierto y enfocado. Estas verificaciones automáticas acompañan la revisión visual de las capturas; no la reemplazan ni certifican conformidad completa con WCAG.

Presupuestos obligatorios por home:

- JavaScript total, incluidas bibliotecas e inline: **250 KiB gzip** como máximo.
- Página completa tras recorrer todas sus secciones: **1 MiB**, con HTML, CSS, JS, fuentes e imágenes; sin descargas voluntarias de PDF ni source maps.
- Los textos se miden individualmente con gzip nivel 9; fuentes e imágenes por sus bytes originales. El límite se aplica a cada combinación y no se incrementa automáticamente.

La auditoría npm corre por separado y falla ante avisos altos o críticos. Un aviso no demuestra por sí solo que exista una vía explotable en el sitio: se debe revisar la dependencia y actualizarla de forma compatible.

## Compilar y publicar

```sh
node scripts/bootstrap.mjs --run npm run build
```

El resultado de producción queda en `public/`. Los builds ordinarios no actualizan el tema ni regeneran manifiestos. En Netlify, el comando de `netlify.toml` prepara la misma toolchain, instala el lockfile y compila; no ejecuta pruebas de navegador ni publica en otros proveedores.

Flujo de trabajo: crear una rama `codex/...`, implementar, ejecutar los controles y revisar el sitio local. Luego abrir el PR y fusionarlo a `main` cuando esté listo para publicar. La integración Git de Netlify puede crear previews al abrir PR y publicar al actualizar su rama de producción; conservar los cambios localmente hasta terminar la revisión evita adelantar ese paso. Los checks de GitHub no dependen de esas previews ni de un token Netlify.

Los assets con huella en `/assets/` usan caché larga e inmutable. Los CV conservan nombres estables y deben revalidarse en cada uso. Netlify sirve `404.html` automáticamente con estado 404; no hay una regla que convierta URLs inexistentes en respuestas 200.

Eliminar un workflow no retira una copia ya publicada: si GitHub Pages sigue habilitado desde antes, deshabilitar su publicación en la configuración del repositorio al completar la migración a Netlify.

## Dónde editar

| Contenido | Ubicación |
|---|---|
| Configuración de Hugo, idiomas y funcionalidades | `hugo.yaml` |
| Presentación y contacto por idioma | `data/en`, `data/es`, `data/fr` |
| Experiencia, proyectos, skills y otras secciones | `data/<idioma>/sections/*.yaml` |
| Fotografías e iconos locales | `assets/images/` |
| CV originales | `static/files/resume_en.pdf`, `resume_es.pdf`, `resume_fr.pdf` |
| Personalizaciones de plantillas | `layouts/`, con prioridad sobre Toha |
| Estilos y comportamiento propios | `assets/` |
| Versiones de herramientas | `toolchain.json` |
| Dependencias npm congeladas | `package.json` y `package-lock.json` |

Las personalizaciones se realizan en los archivos del proyecto, sin editar la caché del módulo Toha. La base visual proviene de [Toha](https://github.com/hugo-toha/toha); Hugo combina sus plantillas con los datos y overrides locales. No se incluye blog, notas, búsqueda, analítica ni service worker.

Las atribuciones de fuentes, iconos y otras dependencias se conservan en `static/third-party-licenses.txt`, publicado como `/third-party-licenses.txt`.

## Actualizar dependencias

Dependabot propone cambios semanales de npm, módulos Go y GitHub Actions mediante PR, sin aprobación ni merge automáticos. Las actualizaciones del tema deben coordinar `go.mod`, `go.sum` y la versión Toha de `toolchain.json`; revisar también los overrides de `layouts/`.

Para cambiar herramientas, editar `toolchain.json` y repetir el bootstrap. Netlify necesita conocer Node/npm antes del comando de build: esos dos valores se replican en `netlify.toml` y `check` falla si no coinciden. Para cambiar dependencias npm, editar `package.json`, regenerar `package-lock.json` con la versión npm fijada y correr `check` y `audit`. No usar `hugo mod npm pack`, actualizaciones flotantes ni `npm audit fix --force` en el build. Revisar las 30 capturas cuando cambien el tema, estilos o componentes.

## Contacto

[GitHub](https://github.com/burna680) · [LinkedIn](https://www.linkedin.com/in/lucas-burna/) · [Correo](mailto:burna680@gmail.com)
