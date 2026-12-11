# 3D Art Gallery

The [gallery homepage](index.html) links to the ARRA Residences showroom and the Ah Cheng Laksa landmark photo walk.

## ARRA Residences

[Enter the Type C1 virtual showroom](arra/floorplan-1058/) to explore the 1,058 sq ft apartment in Ara Damansara. See the [showroom README](arra/floorplan-1058/README.md) for controls and model details.

| Floor plan | Preview |
| --- | --- |
| Type C1, 1,058 sq ft | [Floor plan image](arra/floorplan-1058/arra-residences-type-c1-1058-sqft.webp) |
| 721 sq ft | [Floor plan image](arra/floorplan-721/arra-residences-721-sqft.webp) |
| 938 sq ft | [Floor plan image](arra/floorplan-938/arra-residences-938-sqft.webp) |

## Ah Cheng Laksa

[Start the Pakat Mai Alor Setar photo walk](ah-cheng-laksa/). Visit five landmarks, choose a food postcard at each stop, and collect five chops in your photo passport.

- Use **W/S** or **↑/↓** to walk and **A/D** or **←/→** to steer. The touchscreen joystick works the same way. Drag the view to look around.
- Select a map pin or **Ride there** to follow a route by cow. Open **Guide** for a walkthrough of the controls.
- After five chops, **Share Postcard** opens the device’s share menu or downloads the image when sharing is unavailable. **Claim Voucher** is a prototype for sample details, stored only in your browser.
- Clearing the gallery’s site data removes your saved progress and brings back the tutorial.

## Preview locally

From the repository root, start a static server.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open the [gallery homepage](http://127.0.0.1:8000/) and choose an experience. The 3D experiences need a browser with WebGL support.

## Static hosting

Publish the repository root on GitHub Pages or another static host to include the homepage and both projects. The page links and asset paths are relative, so they also work under a repository subpath.
