// Keyboard and mouse input for Embervale. WASD or arrows to walk,
// Shift to sprint, mouse click to gather / chop / fight, C to craft,
// 1–2 to eat, M to mute, P to pause. Clicks are queued so the game loop
// consumes exactly one per frame.

export class Input {
  constructor(canvas) {
    this.up = false; this.down = false; this.left = false; this.right = false;
    this.sprint = false;
    this.clickQueue = []; // { x, y } in canvas pixels
    this.mouseX = 0; this.mouseY = 0;
    this.pressedKeys = new Set(); // keys currently held down
    this.taps = new Set(); // keys pressed since the last frame ended
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.taps.add(e.key.toLowerCase());
      this.pressedKeys.add(e.key.toLowerCase());
      this.updateHeld();
    });
    window.addEventListener('keyup', (e) => {
      this.pressedKeys.delete(e.key.toLowerCase());
      this.updateHeld();
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) * (canvas.width / r.width);
      const y = (e.clientY - r.top) * (canvas.height / r.height);
      this.clickQueue.push({ x, y });
    });
    window.addEventListener('blur', () => {
      this.up = this.down = this.left = this.right = this.sprint = false;
      this.pressedKeys.clear();
    });
  }

  updateHeld() {
    const k = this.pressedKeys;
    this.up = k.has('w') || k.has('arrowup');
    this.down = k.has('s') || k.has('arrowdown');
    this.left = k.has('a') || k.has('arrowleft');
    this.right = k.has('d') || k.has('arrowright');
    this.sprint = k.has('shift');
  }

  // True once, on the frame the key went down. A quick tap is recorded in
  // `taps`, so it survives even if keyup lands before the next frame.
  wasPressed(key) {
    const hit = this.taps.has(key.toLowerCase());
    if (hit) this.taps.delete(key.toLowerCase());
    return hit;
  }

  // Call at the end of each frame: taps nobody read expire.
  endFrame() { this.taps.clear(); }

  nextClick() { return this.clickQueue.shift() || null; }
  clearClicks() { this.clickQueue.length = 0; }
}
