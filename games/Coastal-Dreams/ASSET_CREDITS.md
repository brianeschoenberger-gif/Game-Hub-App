# Asset credits
Scanned texture maps from Poly Haven, under CC0 1.0: https://polyhaven.com/license and https://creativecommons.org/publicdomain/zero/1.0/ .

- Asphalt 02: https://polyhaven.com/a/asphalt_02
- Concrete Floor: https://polyhaven.com/a/concrete_floor
- Aerial Grass Rock: https://polyhaven.com/a/aerial_grass_rock
- White Plaster Rough 01: https://polyhaven.com/a/white_plaster_rough_01 (normal and roughness used on painted walls)
- Grey Roof Tiles: https://polyhaven.com/a/grey_roof_tiles

Downloaded through the Poly Haven API. Powered by Poly Haven. Exact files and URLs are recorded in assets/sources.json. No runtime external texture requests.

- Clean Asphalt: https://polyhaven.com/a/clean_asphalt (CC0 1.0; current road surface)

Terrain: USGS 3DEP Elevation Point Query Service. Original responses and location queries are retained in terrain-source.json; interpolated field in terrain-data.js. Federal public-domain geographic data; source https://epqs.nationalmap.gov/v1/docs .

Additional Poly Haven CC0 materials, lighting and models:
- https://polyhaven.com/a/palm_tree_bark
- https://polyhaven.com/a/bark_brown_01
- https://polyhaven.com/a/wood_planks
- https://polyhaven.com/a/sandstone_blocks_04
- https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky
- https://polyhaven.com/a/island_tree_01
- https://polyhaven.com/a/painted_wooden_bench

Exact downloaded file provenance is retained in assets/sources.json and assets/models/sources.json. These assets are CC0, separate from the MIT original game code. Expanded map extract: https://www.openstreetmap.org/api/0.6/map?bbox=-117.285,33.032,-117.268,33.041 ; district-source.xml and district-data.js are © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright).

Twilight HDRI: Poly Haven Qwantani Dusk 2 (Pure Sky), CC0 1.0. https://polyhaven.com/a/qwantani_dusk_2_puresky ; exact download in assets/sources.json.

Foliage alpha texture assets/leaf-cluster-v1.png: original generated game asset using the built-in image-generation tool. Generated for this game; no third-party imagery included.

## Golden Road block

- City of Encinitas, [Building Footprint layer](https://coemapservices.encinitasca.gov/hypegis/rest/services/publicservices/Building_Footprint/MapServer/0), retrieved December 21, 2026. Approximate frontage extents, setbacks and single-story massing for twelve neighboring homes, rounded in local meters. For game scenery only. The City provides these data as-is, without a guarantee of accuracy. They are unsuitable for surveying or property boundaries.
- U.S. Geological Survey, [3D Elevation Program](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer), retrieved December 21, 2026. Bilinear samples at 5 m intervals near the center of the road and 10 m intervals to either side. The renderer smooths the cross-slope and grades the yards to keep the road playable. The surrounding district uses the original coarser grid.
- The playable bungalow retains a fictional location and its upgrade path. Building finishes, rear volumes, garden plants, utility lines, fences, pavement wear and driveways are game art. No Google Maps or Street View textures, addresses or resident data are included.
