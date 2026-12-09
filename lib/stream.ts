export function stream<T>(request: Request, snapshot: () => Promise<T>) {
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let last = '';
      function close() {
        if (closed) return;
        closed = true;
        clearTimeout(timer);
        controller.close();
      }
      request.signal.addEventListener('abort', close, { once: true });
      const started = Date.now();
      async function poll() {
        if (closed || request.signal.aborted) return close();
        if (Date.now() - started > 55_000) return close();
        try {
          const current = JSON.stringify(await snapshot());
          if (closed) return;
          controller.enqueue(encoder.encode(current === last ? ': keep-alive\n\n' : 'data: ' + current + '\n\n'));
          last = current;
          timer = setTimeout(poll, 2500);
        } catch { close(); }
      }
      void poll();
    },
    cancel() {
      closed = true;
      clearTimeout(timer);
    }
  });
  return new Response(body, { headers: {
    'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-store, no-transform',
    'X-Accel-Buffering': 'no', 'X-Robots-Tag': 'noindex'
  } });
}

