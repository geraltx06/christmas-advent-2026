# Twelve Days

A 3D postcard advent calendar. Vite + React + React Three Fiber.

    npm install
    npm run dev

- `public/art/day-NN.jpg`: art side for each day, landscape 16:9 at 3200x1800 (the design's 2x export). Register it in `src/lib/days.js`. Day 1 is Mayank's "Ho Ho Hopefully You're Having Fun" airmail design.
- `public/art/card/`: the card stock. `stock.jpg` is Texturelabs Paper 234 at 50% over #FBF3EB (how the design composes it), `relief.jpg` is the same paper as a bump map, `stamp-cat.png` is the cat stamp's picture panel.
- `src/lib/card.js`: the writing side, measured off the design in its 3200x1800 pixels: lines, labels, field boxes, the three stamp slots and their tilt, and fonts (stand-ins: Coming Soon for handwriting, Courier Prime for the labels; swap `HAND` / `TYPE` once the real ones are in). The message limit is `LIMIT.m` in `src/App.jsx` (100 characters, from the design).
- `src/lib/bend.js`: paper flex in the vertex shader, shared by every mesh on the card, plus the sharper texture sampling.
- `src/lib/days.js`: unlock dates (guess: Dec 14 to 25) and the `PREVIEW_ALL` switch. `?day=N` opens a blank card on day N.
- `src/lib/share.js`: the whole card lives in the link (`#c-...`), no backend.
- `src/Postcard.jsx`: the card, stamps (tap the empty corner to stick one on, tap a stamp to peel it off, up to three), mailbox flight. `src/World.jsx`: tree, mailbox, snow for `?world=3d`.
- `src/paper/`: the paper-cut theatre behind the card (SVG layers, no WebGL). It is the default world; `?world=3d` brings back the 3D night scene. `paper.html` shows the diorama on its own; `?parallax=off` holds it still.

## Credits

- `public/models/wooden-tree.glb`: [Wooden Christmas Tree Decoration with Lights](https://sketchfab.com/3d-models/wooden-christmas-tree-decoration-with-lights-c59b8862339f45a29162049af7856c3d) by kons127, [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/). Credited in the app's corner too; keep that line if you change the UI.

## Stamp book

A spiral-bound leather album with clear sleeve pages that holds every stamp. Tap "Stamps" in the corner of the scene, or open `#album`.

- `src/album/stamps.js`: all 36 slots (12 days, kind acts, secret words, doodles, guest stamps) and the dummy collection. Set `art` on a slot to an image path (portrait 4:5) to replace the placeholder drawing.
- `src/album/StampBook.jsx`: the binder. Leaves turn around a spiral wire coil (drag, swipe, tap a side, or the thumbnails).
- `src/album/Inspector.jsx`: the inspect view with the stamp's note, date, sender, serial and guest-artist credit.
- `?leather=red|holly|midnight|rose` picks the leather (deep red by default; the round button top right cycles it).
- It is a CSS 3D layer above the canvas, and the scene pauses while it is open.

## Post office

A paper-theatre post office behind the village's cottage. Tap the cottage with the green "POST OFFICE" board, or the "Post office" button; the room's door or "Outside" takes you back. `mailroom.html` shows the room on its own (`?fps` adds a frame-rate meter, `?painttime` logs how long each sheet takes to paint).

- Four departments: Postcard Gallery (a card for each day; tap one to write it at the desk), Royal Stamp Registry (every stamp in the book; tap one to open the book at it), Dispatch Desk (write, then tap the red pillar box to post) and Incoming Mail (received cards wait in the pigeonhole for their day).
- `src/paper/room.js`: the room camera. Every wall, floor strip and object is a flat sheet of card at its own depth, painted once to a canvas and only moved by transforms.
- `src/paper/mailroom.js`: lays the room out: back wall and window, side wings, floor ground rows, ceiling borders, then the furniture front to back.
- `src/paper/mailroom-objects.js`: every object, built from separate hand-cut pieces of card, each with its own shadow. No painted shading or light washes; only flames glow.
