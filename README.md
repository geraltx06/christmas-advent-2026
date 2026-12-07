# Twelve Days

A 3D postcard advent calendar. Vite + React + React Three Fiber.

    npm install
    npm run dev

- `public/art/day-NN.jpg`: art side for each day (portrait 2:3, e.g. 1024x1536). Register it in `src/lib/days.js`.
- `public/art/paper-fibre.jpg`: Texturelabs Paper 178, blended into the writing side and used as a bump map.
- `src/lib/days.js`: unlock dates (guess: Dec 14 to 25) and the `PREVIEW_ALL` switch.
- `src/lib/share.js`: the whole card lives in the link (`#c-...`), no backend.
- `src/Postcard.jsx`: card, paper flex, polaroid, mailbox flight. `src/World.jsx`: tree, mailbox, snow.
- `src/paper/`: the paper-cut theatre behind the card (SVG layers, no WebGL). It is the default world; `?world=3d` brings back the 3D night scene. `paper.html` shows the diorama on its own; `?parallax=off` holds it still.

## Credits

- `public/models/wooden-tree.glb`: [Wooden Christmas Tree Decoration with Lights](https://sketchfab.com/3d-models/wooden-christmas-tree-decoration-with-lights-c59b8862339f45a29162049af7856c3d) by kons127, [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/). Credited in the app's corner too; keep that line if you change the UI.
