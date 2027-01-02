import { describe, expect, it } from 'vitest';
import { PlayerStateMachine } from './PlayerStateMachine.js';

const advance = (machine: PlayerStateMachine, seconds: number) => {
  for (let elapsed = 0; elapsed < seconds; elapsed += 1 / 60) machine.update(1 / 60);
};

describe('PlayerStateMachine', () => {
  it('moves through approach, sitting and seated without an abrupt pose change', () => {
    const machine = new PlayerStateMachine({ reducedMotion: false });
    machine.requestSit();
    expect(machine.state).toBe('APPROACHING_CHAIR');
    advance(machine, 0.3);
    expect(machine.state).toBe('SITTING_DOWN');
    expect(machine.pose.eyeHeight).toBeLessThan(1.62);
    expect(machine.pose.eyeHeight).toBeGreaterThan(1.12);
    advance(machine, 0.8);
    expect(machine.state).toBe('SEATED');
    expect(machine.pose.eyeHeight).toBeCloseTo(1.16, 2);
    expect(machine.pose.x).toBeCloseTo(-0.9, 2);
  });

  it('allows unrestricted seated look and returns from radio or inspection', () => {
    const machine = new PlayerStateMachine();
    machine.requestSit();
    advance(machine, 1.2);
    machine.beginTransmission();
    expect(machine.state).toBe('OPERATING_RADIO');
    machine.endTransmission();
    expect(machine.state).toBe('SEATED');
    machine.beginInspection();
    expect(machine.state).toBe('INSPECTING');
    machine.endInspection();
    expect(machine.state).toBe('SEATED');
    expect(machine.canLookBehind).toBe(true);
  });

  it('stands at the saved collision-safe position and rejects sitting while paused', () => {
    const machine = new PlayerStateMachine({ standPosition: { x: -0.9, z: 2.3 } });
    machine.requestSit();
    advance(machine, 1.2);
    machine.requestStand();
    expect(machine.state).toBe('STANDING_UP');
    advance(machine, 0.8);
    expect(machine.state).toBe('STANDING');
    expect(machine.pose.z).toBeCloseTo(2.3, 2);
    machine.pause();
    machine.requestSit();
    expect(machine.state).toBe('PAUSED');
    machine.resume();
    expect(machine.state).toBe('STANDING');
  });

  it('shortens transitions for reduced motion', () => {
    const normal = new PlayerStateMachine();
    const reduced = new PlayerStateMachine({ reducedMotion: true });
    normal.requestSit();
    reduced.requestSit();
    advance(normal, 0.5);
    advance(reduced, 0.5);
    expect(reduced.pose.eyeHeight).toBeLessThan(normal.pose.eyeHeight);
  });

  it('can interrupt sitting and return from the current pose without snapping', () => {
    const machine = new PlayerStateMachine({ standPosition: { x: -0.9, z: 2.3 } });
    machine.requestSit();
    advance(machine, 0.55);
    const interrupted = machine.pose;
    machine.requestStand();
    expect(machine.state).toBe('STANDING_UP');
    machine.update(1 / 60);
    expect(machine.pose.eyeHeight).toBeGreaterThanOrEqual(interrupted.eyeHeight);
    advance(machine, 0.8);
    expect(machine.state).toBe('STANDING');
    expect(machine.pose.z).toBeCloseTo(2.3, 2);
  });

  it('resets to an explicitly supplied spawn instead of the previous approach pose', () => {
    const machine = new PlayerStateMachine({ standPosition: { x: 1.4, z: 4.2 } });
    machine.reset({ x: -0.9, z: 2.3 });
    expect(machine.state).toBe('STANDING');
    expect(machine.pose.x).toBeCloseTo(-0.9, 2);
    expect(machine.pose.z).toBeCloseTo(2.3, 2);
  });
});
