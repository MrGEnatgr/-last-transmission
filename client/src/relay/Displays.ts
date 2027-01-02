import * as THREE from 'three';
import { RELAY_LAYOUT } from './layout.js';

export type RelayPowerState = 'normal' | 'unstable' | 'brownout' | 'blackout' | 'emergency' | 'restored' | 'failed';

export interface RelayDisplayState {
  power: RelayPowerState;
  frequency: number;
  signal: number;
  shutterOpen: boolean;
  radioActive: boolean;
  channel: string;
}

interface Screen {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
}

function createScreen(width: number, height: number): Screen {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable.');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return { canvas, context, texture };
}

function scanlines(context: CanvasRenderingContext2D, width: number, height: number): void {
  context.fillStyle = 'rgba(0,0,0,0.16)';
  for (let y = 0; y < height; y += 4) context.fillRect(0, y, width, 1);
}

function grid(context: CanvasRenderingContext2D, width: number, height: number, step = 24): void {
  context.strokeStyle = 'rgba(120,180,95,0.10)';
  context.lineWidth = 1;
  for (let x = 0; x <= width; x += step) {
    context.beginPath(); context.moveTo(x, 0); context.lineTo(x, height); context.stroke();
  }
  for (let y = 0; y <= height; y += step) {
    context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke();
  }
}

export class RelayDisplays {
  private readonly main = createScreen(640, 480);
  private readonly scope = createScreen(480, 240);
  private readonly cctv = createScreen(480, 300);
  private readonly power = createScreen(420, 240);

  get textures(): THREE.Texture[] {
    return [this.main.texture, this.scope.texture, this.cctv.texture, this.power.texture];
  }

  update(state: RelayDisplayState): void {
    this.drawMain(state);
    this.drawScope(state);
    this.drawCctv(state);
    this.drawPower(state);
    for (const screen of [this.main, this.scope, this.cctv, this.power]) screen.texture.needsUpdate = true;
  }

  dispose(): void {
    for (const screen of [this.main, this.scope, this.cctv, this.power]) screen.texture.dispose();
  }

  private drawMain(state: RelayDisplayState): void {
    const { context, canvas } = this.main;
    const { width, height } = canvas;
    context.fillStyle = '#061006';
    context.fillRect(0, 0, width, height);
    grid(context, width, height);
    context.fillStyle = '#8fbd78';
    context.font = '18px monospace';
    context.fillText('VESPER LINK // RELAY 04', 24, 32);
    context.fillStyle = '#4f7043';
    context.font = '12px monospace';
    context.fillText(`CH ${state.channel}  ${state.frequency.toFixed(3)} MHz  SIGNAL ${Math.round(state.signal * 100)}%`, 24, 54);

    const scale = 34;
    const offsetX = 70;
    const offsetY = 100;
    context.strokeStyle = '#658b52';
    context.lineWidth = 3;
    context.strokeRect(offsetX, offsetY, RELAY_LAYOUT.width * scale, RELAY_LAYOUT.depth * scale);
    context.lineWidth = 1;
    context.strokeStyle = '#3e5d34';
    for (const wall of RELAY_LAYOUT.walls) {
      context.beginPath();
      context.moveTo(offsetX + wall.x1 * scale, offsetY + wall.z1 * scale);
      context.lineTo(offsetX + wall.x2 * scale, offsetY + wall.z2 * scale);
      context.stroke();
    }
    context.strokeStyle = state.shutterOpen ? '#385234' : '#c08a3e';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(offsetX + RELAY_LAYOUT.shutter.x1 * scale, offsetY + RELAY_LAYOUT.shutter.z1 * scale);
    context.lineTo(offsetX + RELAY_LAYOUT.shutter.x2 * scale, offsetY + RELAY_LAYOUT.shutter.z2 * scale);
    context.stroke();

    context.fillStyle = '#bad99f';
    context.beginPath();
    context.arc(offsetX + RELAY_LAYOUT.points.radio.x * scale, offsetY + RELAY_LAYOUT.points.radio.z * scale, 6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#6f9360';
    context.font = '11px monospace';
    context.fillText('RELAY', offsetX + RELAY_LAYOUT.points.radio.x * scale + 10, offsetY + RELAY_LAYOUT.points.radio.z * scale + 4);
    context.fillStyle = state.power === 'normal' || state.power === 'restored' ? '#7fa66a' : '#b45c45';
    context.fillText(`POWER ${state.power.toUpperCase()}`, 24, height - 28);
    context.fillText(`SHUTTER ${state.shutterOpen ? 'OPEN' : 'CLOSED'}`, 220, height - 28);
    scanlines(context, width, height);
  }

  private drawScope(state: RelayDisplayState): void {
    const { context, canvas } = this.main === this.scope ? this.scope : this.scope;
    const { width, height } = canvas;
    context.fillStyle = '#041005';
    context.fillRect(0, 0, width, height);
    grid(context, width, height, 30);
    context.strokeStyle = state.radioActive ? '#b5dc91' : '#4f7043';
    context.lineWidth = 2;
    context.beginPath();
    for (let x = 0; x < width; x += 2) {
      const envelope = state.radioActive ? 0.55 : 0.08;
      const y = height / 2 +
        Math.sin(x * 0.08 + performance.now() * 0.004) * height * 0.18 * envelope +
        Math.sin(x * 0.31) * height * 0.05 * envelope;
      if (x === 0) context.moveTo(x, y); else context.lineTo(x, y);
    }
    context.stroke();
    context.fillStyle = '#6f9360';
    context.font = '12px monospace';
    context.fillText('AUDIO / CARRIER', 14, 22);
    scanlines(context, width, height);
  }

  private drawCctv(state: RelayDisplayState): void {
    const { context, canvas } = this.cctv;
    const { width, height } = canvas;
    const powered = state.power === 'normal' || state.power === 'restored';
    context.fillStyle = powered ? '#0a100b' : '#050706';
    context.fillRect(0, 0, width, height);
    if (powered) {
      context.strokeStyle = '#3d5236';
      context.lineWidth = 2;
      context.strokeRect(70, 50, 340, 200);
      context.beginPath();
      context.moveTo(70, 50); context.lineTo(240, 150); context.lineTo(410, 50);
      context.moveTo(240, 150); context.lineTo(240, 250);
      context.stroke();
      context.fillStyle = 'rgba(150,190,130,0.08)';
      context.fillRect(70, 50, 340, 200);
      for (let index = 0; index < 60; index += 1) {
        context.fillStyle = `rgba(190,220,180,${Math.random() * 0.08})`;
        context.fillRect(Math.random() * width, Math.random() * height, 2, 2);
      }
    }
    context.fillStyle = '#6f9360';
    context.font = '12px monospace';
    context.fillText(powered ? 'CCTV 02 // SPINE' : 'CCTV // NO SIGNAL', 14, 22);
    scanlines(context, width, height);
  }

  private drawPower(state: RelayDisplayState): void {
    const { context, canvas } = this.power;
    const { width, height } = canvas;
    context.fillStyle = '#0b0d08';
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#a9bd94';
    context.font = '16px monospace';
    context.fillText('RELAY POWER', 18, 30);
    const labels = ['HEATING', 'COMMS', 'CORRIDOR', 'SHUTTER'];
    labels.forEach((label, index) => {
      const y = 68 + index * 36;
      const active = state.power === 'normal' || state.power === 'restored' || (state.power === 'emergency' && index < 2);
      context.fillStyle = active ? '#8fbd78' : '#593a2e';
      context.fillRect(18, y - 12, 12, 12);
      context.fillStyle = '#75866a';
      context.fillText(label, 44, y);
      context.fillStyle = active ? '#a4ce8b' : '#6b4436';
      context.fillText(active ? 'ON' : 'OFF', width - 60, y);
    });
    scanlines(context, width, height);
  }
}
