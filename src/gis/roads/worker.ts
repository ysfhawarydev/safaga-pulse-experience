import { RoadNetwork, type RoadData } from './network';
import type { MetricsRequest } from '../routing';
import graphUrl from './safaga.json.gz?url';

async function load() {
  const response = await fetch(graphUrl);
  if (!response.ok) throw Error('Road graph unavailable');
  const blob = await response.blob();
  const signature = new Uint8Array(await blob.slice(0,2).arrayBuffer());
  const stream = signature[0] === 31 && signature[1] === 139
    ? blob.stream().pipeThrough(new DecompressionStream('gzip')) : blob.stream();
  return new RoadNetwork(await new Response(stream).json() as RoadData);
}

let network: Promise<RoadNetwork> | undefined;
self.onmessage = async ({ data }: MessageEvent<MetricsRequest>) => {
  try {
    network ??= load();
    const engine = await network;
    self.postMessage({ result: engine.measure(data) });
  } catch {
    network = undefined;
    self.postMessage({ failed: true });
  }
};
