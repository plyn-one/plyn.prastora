# A place: route link first, interactive map optional

The default for a site's address is a picture of the place (the site's own, local) and one route link under it.
The link's `href` is Google Maps directions, which work in any browser and without JavaScript; the optional
`route.js` (an ES module, no requests of its own) changes it where the system has maps of its own: Apple Maps on
iPhone, iPad and Mac, the `geo:` address on Android, which opens the maps app the visitor chose (or asks which).
A web page cannot learn the default maps app of iOS, macOS or Windows; on Windows and Linux the link stays as written.

```html
<a data-pr-route="51.76068,19.44539" data-pr-route-name="Office"
   href="https://www.google.com/maps/dir/?api=1&amp;destination=51.76068%2C19.44539">Get directions</a>
<script type="module" src="/assets/prastora/<version>/route.js"></script>
```

The name is the label of the pin on Android; keep it without parentheses. The script needs nothing beyond
`script-src 'self'` of a Content-Security-Policy.

## Optional MapLibre map module

An interactive map loads a library and a tile service from elsewhere; use it only where visitors need to explore
the surroundings, not to find one address. It does not run under Trusted Types: `map.js` adds MapLibre's script by
its src and MapLibre writes markup itself, so a site that uses it turns them off for itself (Ramonak config
`trusted_types` by site key) or gives them a policy of its own.

Load `map.css` and the optional `map.js` module only on a page with
a map. MapLibre itself, map styles and tiles are not loaded until the
visitor chooses to activate the interactive map.

```html
<section data-pr-map data-pr-map-lat="50.08" data-pr-map-lng="14.42"
         data-pr-map-zoom="12" data-pr-map-js="/assets/maplibre-gl.js"
         data-pr-map-css="/assets/maplibre-gl.css"
         data-pr-map-style="/assets/map-style.json">
  <div class="pr-map__stage">
    <button type="button" class="pr-map__preview pr-map__enable"
            data-pr-map-enable data-pr-map-preview aria-label="Activate interactive map">
      <img src="/assets/map-preview.webp" alt="">
      <span class="pr-map__hint">Click map to explore</span>
    </button>
    <div class="pr-map__canvas" data-pr-map-canvas hidden></div>
  </div>
  <p class="pr-map__status" data-pr-map-status role="status"></p>
  <a href="https://www.openstreetmap.org/?mlat=50.08&mlon=14.42">
    View address without the map
  </a>
</section>
```

Replace the example coordinates and addresses with verified site data.
The site must pin compatible MapLibre assets and a style with correct
source attribution. The preview contains a local raster style in `map-style.json`, using public OpenStreetMap tiles and explicit attribution only for limited demonstration traffic; production sites should select their own licensed, reliable tile service. The map link works without JavaScript and remains
available when the interactive map fails. No geocoding is performed.

The local preview and address link remain visible when JavaScript is disabled or MapLibre fails; an explicit status reports load errors.

The module itself contains no MapLibre code and has no dependency on
Ramonak. It only loads a site-provided MapLibre bundle after interaction.
