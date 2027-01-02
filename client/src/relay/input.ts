export type InputAction =
  | 'forward'
  | 'backward'
  | 'left'
  | 'right'
  | 'hurry'
  | 'lookLeft'
  | 'lookRight'
  | 'lookUp'
  | 'lookDown'
  | 'interact'
  | 'flashlight'
  | 'halfTurn'
  | 'workstation'
  | 'pause';

export type LookMethod = 'pointer' | 'drag' | 'keyboard';

const KEY_ACTIONS: Record<string, InputAction> = {
  KeyW: 'forward',
  KeyS: 'backward',
  KeyA: 'left',
  KeyD: 'right',
  ShiftLeft: 'hurry',
  ShiftRight: 'hurry',
  ArrowLeft: 'lookLeft',
  ArrowRight: 'lookRight',
  ArrowUp: 'lookUp',
  ArrowDown: 'lookDown',
  KeyE: 'interact',
  KeyF: 'flashlight',
  KeyQ: 'halfTurn',
  Tab: 'workstation',
  Escape: 'pause',
};

const EDGE_ACTIONS = new Set<InputAction>(['interact', 'flashlight', 'halfTurn', 'workstation', 'pause']);
export function actionForCode(code: string): InputAction | null {
  return KEY_ACTIONS[code] ?? null;
}

function isEditableTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement &&
    Boolean(target.closest('input, textarea, select, button, [contenteditable="true"]'));
}

export class InputManager {
  lookMethod: LookMethod = 'keyboard';
  private readonly held = new Set<InputAction>();
  private readonly pressed = new Set<InputAction>();
  private readonly canvas: HTMLCanvasElement;
  private readonly onPause: () => void;
  private dragging = false;
  private lastPointer = { x: 0, y: 0 };
  private lookX = 0;
  private lookY = 0;
  private enabled = true;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement, onPause: () => void) {
    this.canvas = canvas;
    this.onPause = onPause;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  isHeld(action: InputAction): boolean {
    return this.held.has(action);
  }

  consumePressed(action: InputAction): boolean {
    const had = this.pressed.has(action);
    this.pressed.delete(action);
    return had;
  }

  consumeLookDelta(): { x: number; y: number } {
    const delta = { x: this.lookX, y: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return delta;
  }

  poll(dt: number): void {
    if (!this.enabled) return;
    const speed = 1.8 * dt;
    if (this.held.has('lookLeft')) this.lookX -= speed * 450;
    if (this.held.has('lookRight')) this.lookX += speed * 450;
    if (this.held.has('lookUp')) this.lookY -= speed * 450;
    if (this.held.has('lookDown')) this.lookY += speed * 450;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.clear();
  }

  async requestPointerLock(): Promise<void> {
    if (document.pointerLockElement === this.canvas) {
      this.lookMethod = 'pointer';
      return;
    }
    try {
      const result = this.canvas.requestPointerLock();
      if (result && typeof result.then === 'function') await result;
      if (document.pointerLockElement === this.canvas) this.lookMethod = 'pointer';
      else this.lookMethod = 'drag';
    } catch {
      this.lookMethod = 'drag';
    }
  }

  releasePointerLock(): void {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  clear(): void {
    this.held.clear();
    this.pressed.clear();
    this.dragging = false;
    this.lookX = 0;
    this.lookY = 0;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.releasePointerLock();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
  }

  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (!this.enabled || isEditableTarget(event.target)) return;
    const action = actionForCode(event.code);
    if (!action) return;
    if (event.code === 'Tab' && document.querySelector('[role="dialog"]')) return;
    event.preventDefault();
    if (event.repeat) return;
    this.held.add(action);
    if (EDGE_ACTIONS.has(action)) this.pressed.add(action);
    if (action === 'pause') this.onPause();
  };

  private readonly onKeyUp = (event: KeyboardEvent) => {
    const action = actionForCode(event.code);
    if (action) this.held.delete(action);
  };

  private readonly onBlur = () => {
    this.clear();
    this.releasePointerLock();
    this.onPause();
  };

  private readonly onVisibilityChange = () => {
    if (document.hidden) this.onBlur();
  };

  private readonly onPointerLockChange = () => {
    this.lookMethod = document.pointerLockElement === this.canvas ? 'pointer' : 'drag';
    if (document.pointerLockElement !== this.canvas) this.clear();
  };

  private readonly onPointerLockError = () => {
    this.lookMethod = 'drag';
  };

  private readonly onPointerDown = (event: PointerEvent) => {
    if (!this.enabled || (event.button !== 0 && event.button !== 2)) return;
    this.dragging = true;
    this.lastPointer = { x: event.clientX, y: event.clientY };
    void this.requestPointerLock();
  };

  private readonly onPointerMove = (event: PointerEvent) => {
    if (!this.enabled) return;
    if (document.pointerLockElement === this.canvas) {
      this.lookX += event.movementX;
      this.lookY += event.movementY;
      return;
    }
    if (!this.dragging) return;
    this.lookX += event.clientX - this.lastPointer.x;
    this.lookY += event.clientY - this.lastPointer.y;
    this.lastPointer = { x: event.clientX, y: event.clientY };
    this.lookMethod = 'drag';
  };

  private readonly onPointerUp = () => {
    this.dragging = false;
  };

  private readonly onContextMenu = (event: MouseEvent) => {
    event.preventDefault();
  };
}
