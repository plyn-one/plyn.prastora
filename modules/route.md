# A place: a picture and one route link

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

An interactive map (a library and a tile service from elsewhere) is not part of Prastora: the one site that had
one kept a picture and this link instead, and such a library writes markup no Trusted Types policy allows.
