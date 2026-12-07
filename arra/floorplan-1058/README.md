# ARRA Residences Type C1

A first-person virtual showroom for the 1,058 sq ft, 3+1-room, two-bathroom Type C1 apartment in Ara Damansara.

## Local preview

From the repository root, start a static server and open **http://127.0.0.1:8000/arra/floorplan-1058/**.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

On desktop, walk with **W A S D** and drag to look. Select **Mouse look** to capture the pointer and press **Esc** to release it. On a touchscreen, hold the left joystick to walk while dragging the view with your right thumb.

Use **Quick view** to jump straight to the main rooms. The minimap follows your position and heading. Expand **Floor plan** for every room and the original plan, or select the reset arrow to return to the entrance. If the 3D view fails, the original floor plan opens automatically.

The site runs directly from [index.html](index.html) with [Three.js r180](assets/vendor/LICENSE), its GLB loader, and all display assets served locally. [Three.js installation guide](https://threejs.org/manual/pages/installation.html)

## GitHub Pages

All site assets use relative URLs and work at repository subpaths. Configure Pages with a GitHub Actions workflow whose published artifact contains this folder, or copy the folder contents into the root of a Pages source branch. Publication is deferred. [GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-GitHub-Site)

## Model

The [Type C1 plan, 1,058 sq ft](arra-residences-type-c1-1058-sqft.webp) defines the layout. Its 9.00 × 12.15 m dimensions establish the tracing scale. Unmarked dimensions are estimated, and the ceiling is modeled at 2.75 m. The [top-down Forma render](model/type-c1-top.png) shows the traced openings. Showroom photos guided the finishes. [Kýros Maison showroom references](https://kyrosmaison.com/projects/arra-residences/#show-unit)

[Layout data](model/layout.mjs) drives the [apartment GLB](assets/type-c1.glb), navigation, and live floor plan. Rebuild the model and verify walking routes with Node.js and Forma 0.4.5.

```sh
node arra/floorplan-1058/model/build.mjs
node arra/floorplan-1058/model/check.mjs
```

The strict Forma export validates 823 apartment solids. The route check confirms each room, bathrooms, balcony, and utility yard are reachable, with collision checks for walls, glazing, railings, and major furniture.
