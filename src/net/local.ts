import { Emitter } from './emitter';
import type { ClientLink, ClientMsg, HostLink, HostMsg } from './protocol';

/**
 * LocalTransport: en förbindelse i minnet mellan värd och klient på samma enhet.
 * Används för botar och pass-and-play. Meddelanden kopieras och levereras
 * asynkront, precis som över nätverket.
 */
export function createLocalLink(): { host: HostLink; client: ClientLink } {
  const toHost = new Emitter<ClientMsg>();
  const toClient = new Emitter<HostMsg>();
  const closed = new Emitter<void>();
  let open = true;

  const deliver = <T>(emitter: Emitter<T>, msg: T) => {
    if (!open) return;
    const copy = structuredClone(msg);
    queueMicrotask(() => open && emitter.emit(copy));
  };
  const close = () => {
    if (!open) return;
    open = false;
    closed.emit();
    toHost.clear();
    toClient.clear();
    closed.clear();
  };

  return {
    host: {
      send: (msg) => deliver(toClient, msg),
      onMessage: (cb) => toHost.on(cb),
      onClose: (cb) => closed.on(cb),
      close,
    },
    client: {
      send: (msg) => deliver(toHost, msg),
      onMessage: (cb) => toClient.on(cb),
      close,
    },
  };
}
