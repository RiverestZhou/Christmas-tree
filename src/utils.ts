import * as THREE from 'three';

const randomRange = (min: number, max: number) =>
  Math.random() * (max - min) + min;

export type ParticleData = {
  id: string;
  scatterPosition: THREE.Vector3;
  treePosition: THREE.Vector3;
  textPosition: THREE.Vector3;
  color: string;
  scale: number;
  isSparkle: boolean;
};

// --- 文字采样逻辑 (保持不变) ---
const getTextCoordinates = (text: string, count: number): THREE.Vector3[] => {
  const canvas = document.createElement('canvas');
  const width = 2000;
  const height = 1000;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.fillStyle = 'white';
  ctx.font = 'bold 200px "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MERRY', width / 2, height / 2 - 120);
  ctx.fillText('CHRISTMAS', width / 2, height / 2 + 120);
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const validPoints: { x: number; y: number }[] = [];
  for (let y = 0; y < height; y += 5) {
    for (let x = 0; x < width; x += 5) {
      if (data[(y * width + x) * 4 + 3] > 128) validPoints.push({ x, y });
    }
  }
  const result: THREE.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const p = validPoints[Math.floor(Math.random() * validPoints.length)];
    const x = (p.x - width / 2) * 0.025;
    const y = -(p.y - height / 2) * 0.025;
    result.push(new THREE.Vector3(x, y, 0));
  }
  return result;
};

export const generateParticles = (count: number): ParticleData[] => {
  const particles: ParticleData[] = [];
  const textPositions = getTextCoordinates('MERRY CHRISTMAS', count);

  for (let i = 0; i < count; i++) {
    // 1. SCATTERED
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 2 - 1);
    const radius = Math.cbrt(Math.random()) * 20;
    const scatterPos = new THREE.Vector3(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.sin(phi) * Math.sin(theta),
      radius * Math.cos(phi)
    );

    // --- 2. TREE_SHAPE (微调宽度) ---
    const y = randomRange(-7, 7);
    const heightFactor = (7 - y) / 14;

    // **关键修改**：
    // - 系数改为 4.2 (比刚才的2.8宽，比最早的6.5窄)，这是黄金比例。
    // - 指数改为 1.1，让线条保持自然的圆锥直线感。
    const treeRadius =
      Math.pow(heightFactor, 1.1) * 4.2 * randomRange(0.8, 1.2);

    // 稍微调整螺旋密度，适配新的宽度
    const angle = y * 9 + randomRange(0, Math.PI * 2);

    const treePos = new THREE.Vector3(
      Math.cos(angle) * treeRadius,
      y - 0.5,
      Math.sin(angle) * treeRadius
    );

    // 3. TEXT_SHAPE
    const textPos = textPositions[i] || new THREE.Vector3(0, 0, 0);
    textPos.z += (Math.random() - 0.5) * 0.5;

    // --- 颜色逻辑 ---
    const rand = Math.random();
    let color;
    let scaleMultiplier = 1;
    let isSparkle = false;
    if (rand > 0.85) {
      color = '#ffd700';
      scaleMultiplier = 1.3;
      isSparkle = true;
    } else if (rand > 0.75) {
      color = '#d42426';
      scaleMultiplier = 1.1;
    } else {
      color = rand > 0.4 ? '#1a472a' : '#2d5a27';
      scaleMultiplier = 0.8;
    }
    const baseScale = randomRange(0.05, 0.12) * scaleMultiplier;

    particles.push({
      id: THREE.MathUtils.generateUUID(),
      scatterPosition: scatterPos,
      treePosition: treePos,
      textPosition: textPos,
      color: color,
      scale: baseScale * (1 - ((y + 7) / 14) * 0.2),
      isSparkle: isSparkle,
    });
  }
  return particles;
};
