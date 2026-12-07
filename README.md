# Twelve Days

A 3D postcard advent calendar. Vite + React + React Three Fiber.

    npm install
    npm run dev

- `public/art/day-NN.jpg`: art side for each day (portrait 2:3, e.g. 1024x1536). Register it in `src/lib/days.js`.
- `public/art/paper-fibre.jpg`: Texturelabs Paper 178, blended into the writing side and used as a bump map.
- `src/lib/days.js`: unlock dates (guess: Dec 14 to 25) and the `PREVIEW_ALL` switch.
- `src/lib/share.js`: the whole card lives in the link (`#c-...`), no backend.
- `src/Postcard.jsx`: card, paper flex, polaroid, mailbox flight. `src/World.jsx`: tree, mailbox, snow.
