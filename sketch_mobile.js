let faceapi;
let detections = [];
let video;
let gfx;

const labels = [
  "neutral",
  "happy",
  "angry",
  "sad",
  "disgusted",
  "surprised",
  "fearful"
];

const MIRROR_CAMERA = true;

const REQUEST_W = 360;
const REQUEST_H = 640;

let started = false;
let modelsReady = false;

let detectIntervalMs = 320;
let duotoneEveryNFrames = 3;

let scaleContain = 1;
let offX = 0;
let offY = 0;

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("Courier New");

  video = createCapture({
    video: {
      facingMode: "user",
      width: { ideal: REQUEST_W },
      height: { ideal: REQUEST_H }
    },
    audio: false
  });

  video.hide();

  const v = video.elt;
  v.setAttribute("playsinline", "");
  v.setAttribute("webkit-playsinline", "");
  v.muted = true;

  v.onloadedmetadata = () => {
    const vw = v.videoWidth || REQUEST_W;
    const vh = v.videoHeight || REQUEST_H;

    video.size(vw, vh);

    gfx = createGraphics(vw, vh);
    gfx.pixelDensity(1);

    updateContainTransform();
  };

  const faceOptions = {
    withLandmarks: true,
    withExpressions: true,
    withDescriptors: false,
    minConfidence: 0.6
  };

  faceapi = ml5.faceApi(video, faceOptions, () => {
    modelsReady = true;
  });
}

function draw() {
  background(0);

  if (!started) {
    drawStartScreen();
    return;
  }

  if (!gfx || video.width === 0) {
    drawLoading("Loading camera…");
    return;
  }

  if (frameCount % duotoneEveryNFrames === 0) {
    drawDuotoneVideo();
  }

  push();
  translate(offX, offY);
  scale(scaleContain);

  if (MIRROR_CAMERA) {
    translate(video.width, 0);
    scale(-1, 1);
  }

  image(gfx, 0, 0);
  pop();

  if (modelsReady) {
    drawBottomText();
  } else {
    drawLoading("Loading FaceAPI…");
  }
}

function drawStartScreen() {
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(22);
  text("TAP TO START", width / 2, height / 2);
}

function drawLoading(msg) {
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(16);
  text(msg, width / 2, height / 2);
}

function touchStarted() {
  return start();
}

function mousePressed() {
  return start();
}

function start() {
  if (started) return false;

  started = true;

  try {
    video.elt.play();
  } catch (e) {}

  waitForModels();
  return false;
}

function waitForModels() {
  if (!modelsReady) {
    setTimeout(waitForModels, 100);
    return;
  }
  detectFaces();
}

function detectFaces() {
  faceapi.detect((err, result) => {
    if (!err) detections = result || [];
    setTimeout(detectFaces, detectIntervalMs);
  });
}

function updateContainTransform() {
  const vw = video.width;
  const vh = video.height;

  scaleContain = Math.min(width / vw, height / vh);
  offX = (width - vw * scaleContain) * 0.5;
  offY = (height - vh * scaleContain) * 0.5;
}

function toScreenX(x) {
  return offX + x * scaleContain;
}

function toScreenY(y) {
  return offY + y * scaleContain;
}

function drawDuotoneVideo() {
  gfx.loadPixels();
  video.loadPixels();

  if (!video.pixels.length) return;

  for (let y = 0; y < video.height; y++) {
    for (let x = 0; x < video.width; x++) {
      const i = (x + y * video.width) * 4;
      const avg =
        (video.pixels[i] +
          video.pixels[i + 1] +
          video.pixels[i + 2]) /
        3;

      gfx.pixels[i] = map(avg, 0, 255, 0, 255);
      gfx.pixels[i + 1] = map(avg, 0, 255, 0, 255);
      gfx.pixels[i + 2] = map(avg, 0, 255, 255, 255);
      gfx.pixels[i + 3] = 255;
    }
  }

  gfx.updatePixels();
}

function drawBottomText() {
  const margin = 18;
  const lineH = 22;
  const blockH = (labels.length + 1) * lineH;
  const yBase = height - margin - blockH;

  textSize(18);
  fill(255);
  noStroke();

  if (detections.length === 0) {
    textAlign(CENTER, TOP);
    text("No face detected", width / 2, yBase);
    return;
  }

  drawExpressions(0, margin, yBase, LEFT);

  if (detections.length > 1) {
    drawExpressions(1, width - margin, yBase, RIGHT);
  }
}

function drawExpressions(index, x, y, align) {
  const det = detections[index];
  if (!det) return;

  textAlign(align, TOP);
  text(`FACE ${index + 1}`, x, y);
  y += 22;

  for (let i = 0; i < labels.length; i++) {
    const v = det.expressions[labels[i]] || 0;
    text(`${labels[i]}: ${nf(v * 100, 2, 2)}%`, x, y + i * 22);
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  updateContainTransform();
}
