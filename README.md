# ARRA Residences Floor Plans

This repository contains three standalone floor plan folders. Each folder contains its own preview website and required local assets.

| Folder | Plan |
| --- | --- |
| [floorplan-1058](arra/floorplan-1058/) | Type C1, 1,058 sq ft |
| [floorplan-721](arra/floorplan-721/) | 721 sq ft plan |
| [floorplan-938](arra/floorplan-938/) | 938 sq ft plan |

## Preview the Type C1 showroom

From the repository root, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open <http://127.0.0.1:8000/arra/floorplan-1058/>. The showroom runs as a static site, with the Three.js renderer, apartment model, textures, and floor plan stored in the repository. Controls and model details are in [the Type C1 README](arra/floorplan-1058/README.md).

## GitHub Pages

To serve the Type C1 showroom from GitHub Pages, set the publishing source to the `arra/floorplan-1058` folder using a GitHub Actions workflow, or copy that folder's contents to the root of a dedicated Pages source. All app asset references are relative, so they work at repository subpaths.
