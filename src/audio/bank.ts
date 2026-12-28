import { renderImpact, SAMPLE_RATE, type ImpactSound } from './synth';

/**
 * How one part of a switch sounds: either settings for the synth, or a list of recordings
 * in public/sounds. The player treats both the same.
 */
export type SoundSource = ImpactSound | { files: string[] };

export interface SwitchSound {
  press: SoundSource;
  release: SoundSource;
}

export interface SoundBank {
  press: AudioBuffer[];
  release: AudioBuffer[];
}

const VARIANTS = 6;

async function load(source: SoundSource, seed: number): Promise<AudioBuffer[]> {
  if ('files' in source) {
    // An offline context can decode before the browser allows sound to start.
    const decoder = new OfflineAudioContext(1, 1, SAMPLE_RATE);
    return Promise.all(
      source.files.map(async (file) => {
        const response = await fetch(`${import.meta.env.BASE_URL}sounds/${file}`);
        if (!response.ok) throw new Error(`Could not load sound ${file}`);
        return decoder.decodeAudioData(await response.arrayBuffer());
      }),
    );
  }
  return Array.from({ length: VARIANTS }, (_, i) => {
    const samples = renderImpact(source, seed + i);
    const buffer = new AudioBuffer({ length: samples.length, sampleRate: SAMPLE_RATE });
    buffer.copyToChannel(samples, 0);
    return buffer;
  });
}

export async function loadSoundBank(sound: SwitchSound): Promise<SoundBank> {
  const [press, release] = await Promise.all([load(sound.press, 100), load(sound.release, 200)]);
  return { press, release };
}
