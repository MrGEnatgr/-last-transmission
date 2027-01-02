import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRecognitionSubmission } from './recognitionSubmission.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('createRecognitionSubmission', () => {
  it('waits for a delayed final transcript after stop', () => {
    const onSubmit = vi.fn();
    const controller = createRecognitionSubmission({ onSubmit, onEmpty: vi.fn(), timeoutMs: 1000 });

    controller.update('Go to the', false);
    controller.stop();
    expect(onSubmit).not.toHaveBeenCalled();

    controller.update('Go to the generator.', true);
    expect(onSubmit).toHaveBeenCalledWith('Go to the generator.');
  });

  it('submits once from onend when no final result event arrives', () => {
    const onSubmit = vi.fn();
    const controller = createRecognitionSubmission({ onSubmit, onEmpty: vi.fn(), timeoutMs: 1000 });

    controller.update('Go to the generator.', false);
    controller.stop();
    controller.end();
    controller.end();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('falls back to the latest interim transcript after a bounded timeout', () => {
    vi.useFakeTimers();
    const onSubmit = vi.fn();
    const controller = createRecognitionSubmission({ onSubmit, onEmpty: vi.fn(), timeoutMs: 1000 });

    controller.update('Go to the generator.', false);
    controller.stop();
    vi.advanceTimersByTime(1001);
    expect(onSubmit).toHaveBeenCalledWith('Go to the generator.');
  });

  it('reports empty recognition without submitting', () => {
    const onSubmit = vi.fn();
    const onEmpty = vi.fn();
    const controller = createRecognitionSubmission({ onSubmit, onEmpty, timeoutMs: 1000 });

    controller.stop();
    controller.end();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onEmpty).toHaveBeenCalledTimes(1);
  });

  it('waits for recognition initialization before starting the finalization timeout', async () => {
    vi.useFakeTimers();
    const onSubmit = vi.fn();
    const onEmpty = vi.fn();
    let initialize: () => void = () => undefined;
    const initialization = new Promise<void>((resolve) => { initialize = resolve; });
    const controller = createRecognitionSubmission({
      onSubmit,
      onEmpty,
      timeoutMs: 1000,
      initializationTimeoutMs: 10_000,
    });

    controller.update('Go to the generator.', false);
    controller.stop(() => initialization);
    await vi.advanceTimersByTimeAsync(2000);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onEmpty).not.toHaveBeenCalled();

    initialize();
    await vi.advanceTimersByTimeAsync(0);
    controller.update('Go to the generator.', true);
    expect(onSubmit).toHaveBeenCalledWith('Go to the generator.');
    expect(onEmpty).not.toHaveBeenCalled();
  });

  it('bounds initialization wait and cancels an empty submission', async () => {
    vi.useFakeTimers();
    const onSubmit = vi.fn();
    const onEmpty = vi.fn();
    const controller = createRecognitionSubmission({
      onSubmit,
      onEmpty,
      timeoutMs: 1000,
      initializationTimeoutMs: 10_000,
    });

    controller.stop(() => new Promise<void>(() => undefined));
    await vi.advanceTimersByTimeAsync(2000);
    expect(onEmpty).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(8001);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onEmpty).toHaveBeenCalledTimes(1);
  });

  it('uses a transcript that arrives with onend during initialization', async () => {
    const onSubmit = vi.fn();
    const onEmpty = vi.fn();
    let initialize: () => void = () => undefined;
    const initialization = new Promise<void>((resolve) => { initialize = resolve; });
    const controller = createRecognitionSubmission({ onSubmit, onEmpty, timeoutMs: 1000 });

    controller.stop(() => initialization);
    controller.update('Go to the generator.', true);
    controller.end();
    expect(onSubmit).not.toHaveBeenCalled();

    initialize();
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledWith('Go to the generator.'));
    expect(onEmpty).not.toHaveBeenCalled();
  });
});
