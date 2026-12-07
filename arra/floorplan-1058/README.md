# ARRA Residences Type C1

A first-person virtual showroom for the 1,058 sq ft, 3+1-room, two-bathroom Type C1 apartment in Ara Damansara. The tour opens at the entrance.

## Local preview

From this folder, start a static server and open **http://127.0.0.1:8000/arra/floorplan-1058/**.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

On desktop, walk with **W A S D** and drag to look. Select **Mouse look** to capture the pointer and press **Esc** to release it. On a touchscreen, hold the left joystick to walk while dragging the view with your right thumb.

Use **Quick view** to jump straight to the main rooms. The minimap follows your position and heading. Expand **Floor plan** for every room and the original plan, or select the reset arrow to return to the entrance. If the 3D view fails, the original floor plan opens automatically.

The site runs directly from [index.html](index.html) with [Three.js r180](assets/vendor/LICENSE), its GLB loader, and all display assets served locally. [Three.js installation guide](https://threejs.org/manual/pages/installation.html)

## GitHub Pages setup

1. Put the project files at the root of the repository branch you intend to publish. Keep the folder structure intact when copying this project into a repository.
2. In the repository, go to **Settings → Pages**, choose **Deploy from a branch**, select that branch and **/ (root)**, and save.
3. Open the URL GitHub shows under **Pages**. All site assets use relative URLs, including when the site is hosted at `https://USERNAME.github.io/REPOSITORY/`.

Publication is deferred. [GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Model and verification

The [Type C1 plan, 1,058 sq ft](arra-residences-type-c1-1058-sqft.webp) defines the layout. Its 9.00 × 12.15 m dimensions establish the tracing scale. Interior dimensions without measurements are estimated, and the ceiling is modeled at 2.75 m. The [top-down Forma render](model/type-c1-top.png) exposes the openings so they can be compared with the plan. Showroom photos guided the finishes, and furniture in areas without photo coverage follows the same palette. [Kýros Maison showroom reference photos](https://kyrosmaison.com/projects/arra-residences/#show-unit)

[Layout data](model/layout.mjs) drives the [apartment model](assets/type-c1.glb), navigation, and the live floor plan. The renderer applies the local ImageGen textures to Forma's exported materials. Rebuild the model and check navigation with Node.js and Forma 0.4.5 on the path.

```sh
node model/build.mjs
node model/check.mjs
```

The strict Forma export validated 823 apartment solids. The movement check walks from the entrance to every destination and checks collisions against walls, glazing, railings, and major furniture. The skyline is illustrative.

The direct-entry tour was checked in desktop Chrome and Chrome's mobile portrait and landscape emulation. Tests covered walking, simultaneous move and look, quick room shortcuts, the minimap, reset, and the original plan fallback after a forced model load failure.

<details>
<summary>Image prompts</summary>

Material textures were created with built-in ImageGen. The showroom uses a first-person view without a character model.

- **Timber.** Square seamless PBR albedo texture of warm natural smoked oak, refined medium honey taupe, very subtle fine straight wood grain running vertically across the whole swatch. Close orthographic scan, unbroken single wood surface, perfectly even diffuse illumination. Edges wrap seamlessly on both axes. No border, seams, objects, lettering, strong knots, shadows, or specular highlights.
- **Stone.** Square seamless PBR albedo texture of pale warm ivory limestone with subtle fine travertine mottling, cream and sand undertones, honed matte finish. Flat orthographic material scan, perfectly diffuse neutral even illumination. Edges wrap seamlessly on both axes. Single slab, no grout, border, cracks, highlights, text, or objects.

</details>
