let faceapi;
let detections = [];
let video;
let gfx;

const labels = ["neutral", "happy", "angry", "sad", "disgusted", "surprised", "fearful"];

// Toggle: mirror the camera (selfie-style)
const MIRROR_CAMERA = true;

// Performance tuning
let isMobile = false;
let detectIntervalMs = 200;
let duotoneEveryNFrames = 1;

// Video draw transform (cover, centred)
let drawScale = 1;
let drawOffX = 0;
let drawOffY = 0;

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
  textFont("Courier New");

  isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  // Mobile optimisation
  if (isMobile) {
    detectIntervalMs = 350;      // slower detection loop, lighter CPU
    duotoneEveryNFrames = 2;     // update duotone every 2nd frame
  }

  // Choose camera resolution based on screen size
  const useSmallCam = Math.min(windowWidth, windowHeight) < 700;
  const camW = useSmallCam ? 320 : 640;
  const camH = useSmallCam ? 240 : 480;

  video = createCapture({
    video: {
      width: { ideal: camW },
      height: { ideal: camH },
      facingMode: "user"
    },
    audio: false
  });

  video.size(camW, camH);
  video.hide();

  gfx = createGraphics(video.width, video.height);
  gfx.pixelDensity(1);

  const faceOptions = {
    withLandmarks: true,
    withExpressions: true,
    withDescriptors: false,
    minConfidence: 0.5
  };

  faceapi = ml5.faceApi(video, faceOptions, () => {
    console.log("✅ FaceAPI loaded");
    detectFaces();
  });

  updateVideoTransform();
}

function detectFaces() {
  faceapi.detect((err, result) => {
    if (err) {
      console.error(err);
      setTimeout(detectFaces, detectIntervalMs);
      return;
    }
    detections = result || [];
    setTimeout(detectFaces, detectIntervalMs);
  });
}

// Centre-cropped, aspect-preserving transform (like background-size: cover)
function updateVideoTransform() {
  const vw = video.width;
  const vh = video.height;

  drawScale = Math.max(width / vw, height / vh);
  const dw = vw * drawScale;
  const dh = vh * drawScale;

  drawOffX = (width - dw) * 0.5;
  drawOffY = (height - dh) * 0.5;
}

function toScreenX(x) {
  return drawOffX + x * drawScale;
}
function toScreenY(y) {
  return drawOffY + y * drawScale;
}

// If camera is mirrored, convert video-space X to mirrored video-space X
function mirrorX(x) {
  return video.width - x;
}

function draw() {
  background(0);

  // Only do the expensive duotone pixel pass every N frames (mobile speed-up)
  if (frameCount % duotoneEveryNFrames === 0) {
    drawDuotoneVideo();
  }

  // Draw the video to canvas with "cover" scaling, centred, optionally mirrored
  push();
  translate(drawOffX, drawOffY);
  scale(drawScale, drawScale);

  if (MIRROR_CAMERA) {
    translate(video.width, 0);
    scale(-1, 1);
  }

  image(gfx, 0, 0);
  pop();

  if (detections.length > 0) {
    drawFaceBoxes();
    drawLandmarks();

    // Text blocks: face 1 bottom-left, face 2 bottom-right
    drawExpressionsForFace(0, "left");
    if (detections.length > 1) drawExpressionsForFace(1, "right");
  }
}

function drawDuotoneVideo() {
  gfx.loadPixels();
  video.loadPixels();

  for (let y = 0; y < video.height; y++) {
    for (let x = 0; x < video.width; x++) {
      const index = (x + y * video.width) * 4;
      const r = video.pixels[index];
      const g = video.pixels[index + 1];
      const b = video.pixels[index + 2];
      const avg = (r + g + b) / 3;

      // Gradient map from dark blue to white
      const rMap = map(avg, 0, 255, 0, 255);
      const gMap = map(avg, 0, 255, 0, 255);
      const bMap = map(avg, 0, 255, 255, 255);

      gfx.pixels[index] = rMap;
      gfx.pixels[index + 1] = gMap;
      gfx.pixels[index + 2] = bMap;
      gfx.pixels[index + 3] = 255;
    }
  }

  gfx.updatePixels();
}

function drawFaceBoxes() {
  for (let det of detections) {
    const { _x, _y, _width, _height } = det.alignedRect._box;

    stroke(0, 255, 255);
    strokeWeight(2);
    noFill();

    // Mirror boxes if camera is mirrored
    let bx = _x;
    if (MIRROR_CAMERA) {
      bx = video.width - _x - _width;
    }

    rect(
      toScreenX(bx),
      toScreenY(_y),
      _width * drawScale,
      _height * drawScale
    );
  }
}

function drawLandmarks() {
  for (let det of detections) {
    const points = det.landmarks.positions;

    stroke(255);
    strokeWeight(2);

    for (let pt of points) {
      let lx = pt._x;
      if (MIRROR_CAMERA) lx = mirrorX(lx);

      point(toScreenX(lx), toScreenY(pt._y));
    }
  }
}

function drawExpressionsForFace(faceIndex, alignSide) {
  const det = detections[faceIndex];
  if (!det) return;

  const expr = det.expressions || {};

  const margin = 20;
  const lineH = 26;

  // Scale text a bit for small screens so it stays readable
  const baseSize = Math.min(width, height) < 500 ? 18 : 22;
  textSize(baseSize);

  noStroke();
  fill(255);

  const blockH = (labels.length + 2) * lineH; // title + lines

  let x, y;
  y = height - margin - blockH;

  if (alignSide === "left") {
    textAlign(LEFT, TOP);
    x = margin;
  } else {
    textAlign(RIGHT, TOP);
    x = width - margin;
  }

  text(`FACE ${faceIndex + 1}`, x, y);
  y += lineH + 6;

  for (let i = 0; i < labels.length; i++) {
    const key = labels[i];
    const val = expr[key] ?? 0;
    text(`${key}: ${nf(val * 100, 2, 2)}%`, x, y + i * lineH);
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  updateVideoTransform();
}
