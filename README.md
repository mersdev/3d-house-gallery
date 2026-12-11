# 3D House Gallery

This repository contains standalone browser experiences: three ARRA Residences floor plan previews and an interactive 3D gallery of Alor Setar landmarks.

## ARRA Residences floor plans

| Folder | Plan |
| --- | --- |
| [floorplan-1058](arra/floorplan-1058/) | Type C1, 1,058 sq ft |
| [floorplan-721](arra/floorplan-721/) | 721 sq ft plan |
| [floorplan-938](arra/floorplan-938/) | 938 sq ft plan |

## Alor Setar 3D gallery

[Open the gallery](alor-setar/) to explore 3D streets and landmarks and collect food postcards.

## Preview locally

From the repository root, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open either [the Type C1 showroom](http://127.0.0.1:8000/arra/floorplan-1058/) or [the Alor Setar gallery](http://127.0.0.1:8000/alor-setar/). Both are static sites with their required assets stored in the repository. See [the Type C1 README](arra/floorplan-1058/README.md) for its controls and model details.

## GitHub Pages

Publish an experience with a GitHub Actions workflow using its folder (`arra/floorplan-1058` or `alor-setar`) as the Pages content directory, or copy that folder's contents to the root of a dedicated Pages source. Asset references are relative, so they work at repository subpaths.
