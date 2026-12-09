// Draws the visible part of a picture on a canvas and animates the zoom-out.
(function (global) {
  'use strict';

  class Viewer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.picture = null;
      this.rect = null; // current source rectangle {x, y, w, h}
      this.anim = null;
      new ResizeObserver(() => this.fit()).observe(canvas.parentElement);
    }

    // Source rectangle for a zoom level, centred on the focus point and kept
    // inside the picture.
    rectFor(level, focus) {
      const p = this.picture;
      const w = p.width * level;
      const h = p.height * level;
      const x = Math.min(Math.max(focus.x * p.width - w / 2, 0), p.width - w);
      const y = Math.min(Math.max(focus.y * p.height - h / 2, 0), p.height - h);
      return { x, y, w, h };
    }

    setPicture(picture, level, focus) {
      this.picture = picture;
      this.cancel();
      this.rect = this.rectFor(level, focus);
      this.fit();
    }

    // Smoothly zoom to a new level. Resolves when done.
    zoomTo(level, focus, duration = 1100) {
      const from = this.rect;
      const to = this.rectFor(level, focus);
      this.cancel();
      if (!from || duration <= 0) {
        this.rect = to;
        this.draw();
        return Promise.resolve();
      }
      return new Promise((resolve) => {
        const start = performance.now();
        const step = (now) => {
          const t = Math.min(1, (now - start) / duration);
          const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // ease in-out
          // Interpolate size geometrically so zooming feels even.
          const w = from.w * Math.pow(to.w / from.w, e);
          const h = from.h * Math.pow(to.h / from.h, e);
          const k = (from.w - w) / (from.w - to.w || 1); // how far the size has moved
          const cx = from.x + from.w / 2 + (to.x + to.w / 2 - from.x - from.w / 2) * k;
          const cy = from.y + from.h / 2 + (to.y + to.h / 2 - from.y - from.h / 2) * k;
          this.rect = { x: cx - w / 2, y: cy - h / 2, w, h };
          this.draw();
          if (t < 1) {
            this.anim = { id: requestAnimationFrame(step), resolve };
          } else {
            this.rect = to;
            this.draw();
            this.anim = null;
            resolve();
          }
        };
        this.anim = { id: requestAnimationFrame(step), resolve };
      });
    }

    cancel() {
      if (this.anim) {
        cancelAnimationFrame(this.anim.id);
        this.anim.resolve();
        this.anim = null;
      }
    }

    // Size the canvas to the largest box with the picture's shape that fits.
    fit() {
      if (!this.picture) return;
      const box = this.canvas.parentElement.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      const aspect = this.picture.width / this.picture.height;
      let w = box.width;
      let h = w / aspect;
      if (h > box.height) {
        h = box.height;
        w = h * aspect;
      }
      const dpr = window.devicePixelRatio || 1;
      this.canvas.style.width = Math.floor(w) + 'px';
      this.canvas.style.height = Math.floor(h) + 'px';
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.draw();
    }

    draw() {
      if (!this.picture || !this.rect) return;
      const { ctx, canvas, rect } = this;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      this.picture.draw(ctx, rect.x, rect.y, rect.w, rect.h, canvas.width, canvas.height);
    }
  }

  global.Viewer = Viewer;
})(window);
