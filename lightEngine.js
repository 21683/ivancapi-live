export class LightPainterEngine {
  constructor(videoEl, outputCanvas) {
    this.video = videoEl;
    this.output = outputCanvas;
    this.ctx = outputCanvas.getContext('2d', { willReadFrequently: true });

    this.baseCanvas = document.createElement('canvas');
    this.baseCtx = this.baseCanvas.getContext('2d', { willReadFrequently: true });

    this.trailCanvas = document.createElement('canvas');
    this.trailCtx = this.trailCanvas.getContext('2d', { willReadFrequently: true });

    this.tempCanvas = document.createElement('canvas');
    this.tempCtx = this.tempCanvas.getContext('2d', { willReadFrequently: true });

    this.isRecording = false;
    this.hasBaseFrame = false;
    this.threshold = 0.45;
    this.exposure = 1.0;
    this.persistence = 1.0;
  }

  resize(width, height) {
    [this.output, this.baseCanvas, this.trailCanvas, this.tempCanvas].forEach((c) => {
      c.width = width;
      c.height = height;
    });
    this.clearTrails();
  }

  clearTrails() {
    this.trailCtx.fillStyle = '#000000';
    this.trailCtx.fillRect(0, 0, this.trailCanvas.width, this.trailCanvas.height);
  }

  startSession() {
    this.hasBaseFrame = false;
    this.clearTrails();
    this.isRecording = true;
  }

  stopSession() {
    this.isRecording = false;
  }

  processFrame() {
    if (this.video.readyState < 2) return;
    const w = this.output.width;
    const h = this.output.height;

    this.tempCtx.filter = `brightness(${this.exposure})`;
    this.tempCtx.drawImage(this.video, 0, 0, w, h);
    this.tempCtx.filter = 'none';

    if (this.isRecording && !this.hasBaseFrame) {
      this.baseCtx.drawImage(this.tempCanvas, 0, 0);
      this.hasBaseFrame = true;
    }

    if (this.isRecording && this.hasBaseFrame) {
      const liveData = this.tempCtx.getImageData(0, 0, w, h);
      const baseData = this.baseCtx.getImageData(0, 0, w, h);
      const trailData = this.trailCtx.getImageData(0, 0, w, h);

      const live = liveData.data;
      const base = baseData.data;
      const trail = trailData.data;
      const minLum = this.threshold * 255;

      for (let i = 0; i < live.length; i += 4) {
        const liveLum = 0.299 * live[i] + 0.587 * live[i + 1] + 0.114 * live[i + 2];
        const baseLum = 0.299 * base[i] + 0.587 * base[i + 1] + 0.114 * base[i + 2];

        let tr = trail[i] * this.persistence;
        let tg = trail[i + 1] * this.persistence;
        let tb = trail[i + 2] * this.persistence;

        if (liveLum > minLum && (liveLum - baseLum) > minLum * 0.5) {
          tr = Math.max(tr, live[i]);
          tg = Math.max(tg, live[i + 1]);
          tb = Math.max(tb, live[i + 2]);
        }

        trail[i] = tr;
        trail[i + 1] = tg;
        trail[i + 2] = tb;
        trail[i + 3] = 255;
      }

      this.trailCtx.putImageData(trailData, 0, 0);
    }

    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.drawImage(this.tempCanvas, 0, 0);

    if (this.isRecording || this.hasBaseFrame) {
      this.ctx.globalCompositeOperation = 'lighten';
      this.ctx.drawImage(this.trailCanvas, 0, 0);
    }
  }

  generateFinalPhotoDataUrl() {
    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = this.output.width;
    finalCanvas.height = this.output.height;
    const fCtx = finalCanvas.getContext('2d');

    fCtx.drawImage(this.baseCanvas, 0, 0);
    fCtx.globalCompositeOperation = 'lighten';
    fCtx.drawImage(this.trailCanvas, 0, 0);

    return finalCanvas.toDataURL('image/png');
  }
}
