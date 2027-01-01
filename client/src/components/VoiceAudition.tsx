import { useEffect, useRef, useState } from 'react';
import type { AudioDiagnostics, SurvivorId } from '@dead-air/shared';
import { getAudioDiagnostics, synthesizeAudio } from '../api/audio.js';
import { createSession } from '../api/client.js';
import { getAuditionInstruction } from '../audio/audition.js';
import { RadioAudio } from '../audio/RadioAudio.js';
import { BrowserSpeechSynthesisProvider } from '../speech/BrowserSpeechSynthesisProvider.js';
import { OperationTracker } from '../hooks/operationTracker.js';

const CHARACTERS: Array<{ id: SurvivorId; name: string }> = [
  { id: 'ward', name: 'Dr. Evelyn Ward' },
  { id: 'mercer', name: 'Daniel Mercer' },
  { id: 'park', name: 'Naomi Park' },
  { id: 'sokolov', name: 'Viktor Sokolov' },
  { id: 'vale', name: 'Dr. Adrian Vale' },
];

const DEFAULT_LINE = "Control, this is Vesper. I can hear you. Tell me what you need me to do.";

type GeneratedAudio = Awaited<ReturnType<typeof synthesizeAudio>>;

export function VoiceAudition() {
  const [diagnostics, setDiagnostics] = useState<AudioDiagnostics | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [selected, setSelected] = useState<SurvivorId>('mercer');
  const [text, setText] = useState(DEFAULT_LINE);
  const [instruction, setInstruction] = useState(getAuditionInstruction('mercer'));
  const [generated, setGenerated] = useState<GeneratedAudio | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playbackSource, setPlaybackSource] = useState<string | null>(null);
  const radio = useRef<RadioAudio | null>(null);
  const browserSpeech = useRef(new BrowserSpeechSynthesisProvider());
  const audioElement = useRef<HTMLAudioElement | null>(null);
  const objectUrl = useRef<string | null>(null);
  const operations = useRef(new OperationTracker());

  const invalidatePlayback = () => {
    operations.current.cancel();
    audioElement.current?.pause();
    radio.current?.cancelSpeech();
    browserSpeech.current.cancel();
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    setGenerated(null);
    setPlaybackSource(null);
  };

  useEffect(() => {
    void Promise.all([getAudioDiagnostics(), createSession()]).then(([nextDiagnostics, state]) => {
      setDiagnostics(nextDiagnostics);
      setSessionId(state.sessionId);
    }).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : 'Could not load audio diagnostics.');
    });
  }, []);

  useEffect(() => {
    invalidatePlayback();
    setInstruction(getAuditionInstruction(selected));
  }, [selected]);

  useEffect(() => () => {
    operations.current.cancel();
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    radio.current?.dispose();
    browserSpeech.current.cancel();
  }, []);

  const getRadio = () => {
    if (!radio.current) radio.current = new RadioAudio();
    return radio.current;
  };

  const stopAll = () => {
    operations.current.cancel();
    audioElement.current?.pause();
    radio.current?.cancelSpeech();
    browserSpeech.current.cancel();
  };

  const generate = async () => {
    if (!diagnostics || !sessionId || !text.trim()) return;
    setError(null);
    if (diagnostics.mode !== 'stepaudio') {
      setGenerated(null);
      return;
    }
    setLoading(true);
    stopAll();
    const operation = operations.current.begin();
    try {
      const result = await synthesizeAudio({ text, survivorId: selected, instruction, sessionId }, operation.signal);
      if (!operations.current.isCurrent(operation.generation)) return;
      setGenerated(result);
      setPlaybackSource(result.provider);
    } catch (cause) {
      if (!operations.current.isCurrent(operation.generation)) return;
      setGenerated(null);
      setPlaybackSource(null);
      setError(cause instanceof Error ? cause.message : 'Voice generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const playClean = async () => {
    stopAll();
    setError(null);
    if (!generated) {
      setPlaybackSource('BROWSER SPEECH');
      browserSpeech.current.speak(text, selected);
      return;
    }
    setPlaybackSource(generated.provider);
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(new Blob([generated.audio], { type: generated.contentType }));
    const audio = audioElement.current ?? new Audio();
    audioElement.current = audio;
    audio.src = objectUrl.current;
    await audio.play().catch(() => setError('Clean playback failed.'));
  };

  const playRadio = async () => {
    stopAll();
    setError(null);
    const operation = operations.current.begin();
    const player = getRadio();
    await player.unlock();
    if (!operations.current.isCurrent(operation.generation)) return;
    if (!generated) {
      setPlaybackSource('BROWSER SPEECH + RADIO TEXTURE');
      player.speak(text, selected);
      return;
    }
    setPlaybackSource(generated.provider);
    player.playAudioBuffer(generated.audio, selected);
  };

  return (
    <main className="audition-shell">
      <header className="audition-header">
        <div>
          <span>STUDIO RESERVE PRODUCTION // DEVELOPMENT</span>
          <h1>VOICE AUDITION</h1>
        </div>
        <a href="/">RETURN TO DEAD AIR</a>
      </header>

      <section className="audition-grid">
        <div className="audition-controls">
          <label>
            CHARACTER
            <select value={selected} onChange={(event) => setSelected(event.target.value as SurvivorId)}>
              {CHARACTERS.map((character) => <option key={character.id} value={character.id}>{character.name}</option>)}
            </select>
          </label>
          <label>
            AUDITION LINE
            <textarea value={text} onChange={(event) => { invalidatePlayback(); setText(event.target.value); }} maxLength={1000} />
          </label>
          <label>
            DELIVERY INSTRUCTION
            <textarea value={instruction} onChange={(event) => { invalidatePlayback(); setInstruction(event.target.value); }} maxLength={500} />
          </label>
          <button type="button" className="audition-generate" onClick={() => void generate()} disabled={loading || !diagnostics || !sessionId}>
            {loading ? 'GENERATING…' : diagnostics?.mode === 'stepaudio' ? 'GENERATE ONCE' : 'USE BROWSER FALLBACK'}
          </button>
          <div className="audition-actions">
            <button type="button" onClick={() => void playClean()}>PLAY CLEAN</button>
            <button type="button" onClick={() => void playRadio()}>PLAY RADIO</button>
            <button type="button" onClick={stopAll}>STOP</button>
          </div>
          {error && <p className="audition-error" role="alert">{error}</p>}
        </div>

        <div className="audition-preview">
          <div className="audition-monitor">
            <span>{selected.toUpperCase()} // {playbackSource ?? (diagnostics?.mode === 'stepaudio' ? 'STEPFUN AUDIO READY' : 'BROWSER FALLBACK')}</span>
            <p>{text}</p>
            <small>{generated ? `${generated.provider} // ${generated.latencyMs} ms // ${generated.cached ? 'CACHED' : 'LIVE'}` : 'No generated buffer. Clean/radio buttons use browser speech.'}</small>
          </div>
          {diagnostics?.mode !== 'stepaudio' && (
            <p className="audition-notice">
              Mock mode is active. The server TTS mock is a silent placeholder and is not used here. Browser speech provides clean playback; the radio button adds static and relay texture but cannot route browser speech through the full DSP graph.
            </p>
          )}
        </div>

        <aside className="audition-diagnostics">
          <h2>PROVIDER DIAGNOSTICS</h2>
          {diagnostics ? (
            <>
              <div><span>MODE</span><strong>{diagnostics.providerLabel}</strong></div>
              <div><span>TTS</span><strong>{diagnostics.models.tts}</strong></div>
              <div><span>ASR</span><strong>{diagnostics.models.asr}</strong></div>
              <div><span>GEN</span><strong>{diagnostics.models.gen}</strong></div>
              <div><span>VOICE</span><strong>{diagnostics.voices[selected]}</strong></div>
              <div><span>TTS P95</span><strong>{diagnostics.latency.tts.p95Ms} ms</strong></div>
              <div><span>SPEND</span><strong>¥{diagnostics.spend.spentCny.toFixed(4)} / ¥{diagnostics.spend.maxTotalCny.toFixed(2)}</strong></div>
              <div><span>CACHE</span><strong>{diagnostics.cache.entries} / {diagnostics.cache.maxEntries}</strong></div>
            </>
          ) : <p>Loading diagnostics…</p>}
        </aside>
      </section>
      <audio ref={audioElement} onEnded={() => undefined} />
    </main>
  );
}
