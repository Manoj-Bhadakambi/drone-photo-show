// ============================================================
//  EDIT THIS FILE to customise your show
// ============================================================
window.CONFIG = {
  // ---- Your files (put them inside the "assets" folder) ----
  photo: "",                       // choose a photo on the start screen
  audio: "assets/i/audio.mpeg",     // default audio

  // ---- Text ----
  name: "Name",             // dotted text shown under the photo
  caption1: "And somehow",       // top white text
  caption2: "it turned interesting..",  // green text under it
  showCaption: false,

  // ---- Look ----
  particleCount: 7000,           // lower (4000) if your PC is slow
  photoColumns: 120,             // dot detail of the photo (higher = more detail)
  photoMode: "auto",             // "auto" | "bright" | "dark"
                                 //   bright = dots where photo is bright
                                 //   dark   = dots where photo is dark (for light backgrounds)
  contrast: 1.0,                 // 0.6 - 1.6
  threshold: 0.30,               // 0.1 - 0.6  (higher = fewer dots, more gaps)
  photoColor: [255, 205, 165],   // dot tint (R,G,B) for the photo
  fireworks: true,

  // ---- Timeline (seconds after pressing Start) ----
  timeline: {
    swarm: 0,        // chaotic cloud
    sphere: 2.5,     // forms a rotating sphere
    scatter: 6.5,    // explodes / scatters
    photo: 8.2,      // forms your photo
    fireworks: 6.5   // fireworks start
  }
};
