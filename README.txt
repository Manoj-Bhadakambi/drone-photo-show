DRONE PHOTO SHOW
================
Swarm -> rotating sphere -> scatter -> your photo made of glowing dots + your name, with fireworks and music.

HOW TO RUN (needs Python 3 + Chrome/Edge/Firefox)
  Windows  : double-click run.bat
  Mac/Linux: ./run.sh   (or: python3 run.py)
Browser opens automatically -> click "Start show".
(Don't just double-click index.html: browsers block reading photo pixels from local files.)

WHERE TO ADD YOUR PHOTO AND AUDIO
  assets/photo.jpg  <- replace with your photo (same name, or change it in config.js)
  assets/music.mp3  <- replace with your song  (same name, or change it in config.js)
  OR use the "Choose photo" / "Choose music" buttons on the start screen.

CHANGE NAME: enter it on the start screen before pressing Start.
CHANGE CAPTIONS / LOOK: edit config.js (caption1, caption2, timeline...)
The Kalki Instagram link at the bottom of the show opens the Instagram profile.

TIPS
  - Best photo: portrait, face on a plain dark or plain light background.
  - Too dense / too empty? change threshold (0.2-0.5) or photoMode ("bright"/"dark").
  - Slow PC? particleCount: 4000.
  - R = replay, F = fullscreen.
  - To make a video, screen-record the browser (Win+G / Cmd+Shift+5).
