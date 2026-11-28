import type { MetricsRequest, MetricsResponse, RoutingMetricsProvider } from '../routing';

// One active request per exploration. Termination interrupts both graph loading and CPU work.
export class RoadClient implements RoutingMetricsProvider {
  private worker: Worker | null = null;
  private cancel: ((reason: unknown) => void) | null = null;

  close() {
    this.cancel?.(new DOMException('Exploration closed', 'AbortError'));
    this.worker?.terminate();
    this.worker = null;
  }

  async measure(request: MetricsRequest, signal: AbortSignal): Promise<MetricsResponse> {
    signal.throwIfAborted();
    this.cancel?.(new DOMException('Superseded road request', 'AbortError'));
    const worker = this.worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    return new Promise((resolve,reject) => {
      const cleanup = () => {
        worker.onmessage = null;
        worker.onerror = null;
        worker.onmessageerror = null;
        signal.removeEventListener('abort',abort);
        this.cancel = null;
      };
      const fail = (reason: unknown) => {
        cleanup();
        worker.terminate();
        this.worker = null;
        reject(reason);
      };
      const abort = () => fail(signal.reason);
      this.cancel = fail;
      signal.addEventListener('abort',abort,{ once:true });
      worker.onerror = worker.onmessageerror = () => fail(Error('Road worker unavailable'));
      worker.onmessage = ({data}) => {
        if (!data?.result || data.result.requestId !== request.id) return fail(Error('Road evaluation failed'));
        cleanup();
        resolve(data.result);
      };
      try { worker.postMessage(request); }
      catch (error) { fail(error); }
    });
  }
}
