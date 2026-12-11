// WebRTCTransport. All kod som rör Trystero finns i den här filen.
//
// Strategi: Nostr (Trystero-paketets standard). För att byta strategi,
// installera t.ex. '@trystero-p2p/mqtt' eller '@trystero-p2p/torrent' och
// ändra importen nedan – resten av spelet påverkas inte.
import { joinRoom, type JsonValue, type Room, type TurnServerConfig } from 'trystero';
import { Emitter } from './emitter';
import type { ClientLink, ClientMsg, HostLink, HostMsg, Unsubscribe } from './protocol';

export const STRATEGY = 'nostr';
const APP_ID = 'kille-enkortskille-v1';

const STUN: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
];

/** Valfri TURN via miljövariabler vid bygget (VITE_TURN_URLS kommaseparerad). */
function turnConfig(): TurnServerConfig[] | undefined {
  const urls = import.meta.env.VITE_TURN_URLS as string | undefined;
  if (!urls) return undefined;
  return [
    {
      urls: urls.split(',').map((u) => u.trim()),
      username: import.meta.env.VITE_TURN_USERNAME as string | undefined,
      credential: import.meta.env.VITE_TURN_CREDENTIAL as string | undefined,
    },
  ];
}

const HEARTBEAT_MS = 3000;
const HOST_TIMEOUT_MS = 8000;

type Wire = { k: 'host' } | { k: 'c'; m: ClientMsg } | { k: 'h'; m: HostMsg };

function open(code: string): { room: Room; send: (w: Wire, target: string) => void; onWire: (cb: (w: Wire, peer: string) => void) => void } {
  const room = joinRoom(
    { appId: APP_ID, password: `kille-${code}`, identity: 'none', rtcConfig: { iceServers: STUN }, turnConfig: turnConfig() },
    `rum-${code}`,
  );
  const action = room.makeAction<JsonValue>('kille');
  return {
    room,
    send: (w, target) => void action.send(w as unknown as JsonValue, { target }).catch(() => {}),
    onWire: (cb) => void action.onMessage((data, ctx) => cb(data as unknown as Wire, ctx.peerId)),
  };
}

export interface HostRoom {
  onLink(cb: (link: HostLink) => void): Unsubscribe;
  close(): void;
}

/** Värdens sida: varje ansluten webbläsare blir en HostLink. */
export function openHostRoom(code: string): HostRoom {
  const { room, send, onWire } = open(code);
  const peers = new Map<string, { msgs: Emitter<ClientMsg>; closed: Emitter<void> }>();
  const links = new Emitter<HostLink>();
  const pending: HostLink[] = [];
  let hasListener = false;

  room.onPeerJoin(({ peerId }) => {
    const msgs = new Emitter<ClientMsg>();
    const closed = new Emitter<void>();
    peers.set(peerId, { msgs, closed });
    const link: HostLink = {
      send: (m) => send({ k: 'h', m }, peerId),
      onMessage: (cb) => msgs.on(cb),
      onClose: (cb) => closed.on(cb),
      close: () => {
        closed.emit();
        peers.delete(peerId);
      },
    };
    if (hasListener) links.emit(link);
    else pending.push(link);
    send({ k: 'host' }, peerId);
  });

  onWire((w, peerId) => {
    if (w.k === 'c') peers.get(peerId)?.msgs.emit(w.m);
  });

  room.onPeerLeave(({ peerId }) => {
    peers.get(peerId)?.closed.emit();
    peers.delete(peerId);
  });

  // Hjärtslag så att klienter snabbt märker om värden försvinner.
  const heartbeat = setInterval(() => {
    for (const peerId of peers.keys()) send({ k: 'host' }, peerId);
  }, HEARTBEAT_MS);

  return {
    onLink(cb) {
      hasListener = true;
      const off = links.on(cb);
      pending.splice(0).forEach(cb);
      return off;
    },
    close() {
      clearInterval(heartbeat);
      for (const p of peers.values()) p.closed.emit();
      peers.clear();
      void room.leave();
    },
  };
}

export type ClientStatus = 'soker' | 'ansluten' | 'vard-borta';

export interface ClientRoom {
  link: ClientLink;
  onStatus(cb: (s: ClientStatus) => void): Unsubscribe;
  close(): void;
}

/** Klientens sida: hittar värden (den som säger "host") och pratar bara med den. */
export function openClientRoom(code: string): ClientRoom {
  const { room, send, onWire } = open(code);
  const msgs = new Emitter<HostMsg>();
  const status = new Emitter<ClientStatus>();
  let hostPeer: string | null = null;
  let lastSeen = 0;

  const lost = () => {
    if (!hostPeer) return;
    hostPeer = null;
    status.emit('vard-borta');
  };

  onWire((w, peerId) => {
    if (w.k === 'host') {
      lastSeen = Date.now();
      if (hostPeer !== peerId) {
        hostPeer = peerId;
        status.emit('ansluten');
      }
    } else if (w.k === 'h' && peerId === hostPeer) {
      lastSeen = Date.now();
      msgs.emit(w.m);
    }
  });
  room.onPeerLeave(({ peerId }) => peerId === hostPeer && lost());
  const watchdog = setInterval(() => {
    if (hostPeer && Date.now() - lastSeen > HOST_TIMEOUT_MS) lost();
  }, 1000);
  const close = () => {
    clearInterval(watchdog);
    void room.leave();
  };

  return {
    link: {
      send: (m) => hostPeer && send({ k: 'c', m }, hostPeer),
      onMessage: (cb) => msgs.on(cb),
      close,
    },
    onStatus: (cb) => status.on(cb),
    close,
  };
}

/** Rumskod utan tecken som är lätta att blanda ihop. */
export function newRoomCode(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}
