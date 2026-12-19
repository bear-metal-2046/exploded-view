Bear Metal 2046 Exploded View - Release V1.1 (December 18, 2026)

VERSION
The version shows in small grey text after the title in the header. What changed in each release is in CHANGELOG.txt.
When you make a new release, change the label in index.html (search for "V1.1", two places) and add a section at the
top of CHANGELOG.txt.

SELF-HOSTING (for example GitHub Pages)
1. Unzip this folder.
2. Put every file in the repository (or any static web host) as is, keeping the fonts/ folder.
   On GitHub: Settings > Pages > Deploy from a branch, pick the branch and the folder that holds index.html.
3. Open the site. To try it on your own computer first: python3 -m http.server 8000, then http://localhost:8000
Opening index.html straight from disk (file://) will not work: browsers block the CAD kernel (WebAssembly) there.
STEP files are read inside the browser and never uploaded anywhere.

USING IT
Drag a STEP assembly onto the page, or click "Open STEP file". Export the STEP from Inventor as usual; no settings change.
Links: index.html#ab-pivot opens the AB Pivot exploded view, index.html#ab-pivot-build plays its build animation.

EXAMPLES
The Examples menu lists the models in the SAMPLES list in index.html (search for "const SAMPLES") and in the
<optgroup label="Examples"> in the header: model.* for HBCOPI, ab-pivot.* for AB Pivot, small-engine-driver.* for the
Small Engine Driver, gearbox.* for the Gearbox, flyreel.* for
FlyReel Rev1. Each is packed from a STEP file into a .json and a .bin.txt so it opens fast.

RECENT FILES
The Recent menu keeps the last 10 STEP files opened in this browser (IndexedDB, nothing is uploaded).
Each browser and computer has its own list; clearing site data empties it.
