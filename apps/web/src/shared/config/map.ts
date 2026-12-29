// The standard OpenStreetMap map pictures. Their rules:
// https://operations.osmfoundation.org/policies/tiles/
// Only what the person is looking at may be loaded, with our address as Referer and a visible credit.
export const TILE_ORIGIN = 'https://tile.openstreetmap.org';
export const TILE_URL = `${TILE_ORIGIN}/{z}/{x}/{y}.png`;
export const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';
export const OSM_CREDIT = '© OpenStreetMap contributors';
