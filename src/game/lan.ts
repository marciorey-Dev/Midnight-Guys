import Peer, { DataConnection } from 'peerjs';
import { tx } from './i18n';
import { getDefaultMatchSetup, PLAYER_COLORS } from './settings';
import { normalizeInitialArmoryWeapon, normalizeRemoteArmoryWeapon } from './weapons';
import { packFastWorldSnapshot, unpackWorldSnapshot } from './netCodec';
import {
  DiscoveredLanRoom,
  Dlc2State,
  Dlc3State,
  LanClientInputFrame,
  LanConnectionQuality,
  LanConnectionRoute,
  LanFxEvent,
  LanLobbySlot,
  LanMapSelection,
  LanObstacleDelta,
  LanRoomState,
  LanSoundEvent,
  LanWorldSnapshot,
  MatchModifierId,
  MultiplayerTransport,
  PlayerColorId,
  WeaponId,
} from './types';

const ONLINE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ONLINE_PEER_PREFIX = 'midnightguys-v1-';

const PUBLIC_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:global.stun.twilio.com:3478' },
];

export function buildIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [...PUBLIC_STUN_SERVERS];
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const rawUrls = env?.VITE_TURN_URLS?.trim();
    if (rawUrls) {
      const urls = rawUrls
        .split(',')
        .map((u) => u.trim())
        .filter((u) => u.length > 0 && /^(turns?:)/i.test(u));
      if (urls.length > 0) {
        const turnServer: RTCIceServer = { urls };
        const username = env?.VITE_TURN_USERNAME?.trim();
        const credential = env?.VITE_TURN_CREDENTIAL?.trim();
        if (username) turnServer.username = username;
        if (credential) turnServer.credential = credential;
        servers.push(turnServer);
      }
    }
  } catch {
    // Fallback silently to public STUN servers
  }
  return servers;
}

export function isWebRtcSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof RTCPeerConnection !== 'undefined' &&
    typeof WebSocket !== 'undefined'
  );
}

export function generateOnlineRoomCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += ONLINE_CODE_ALPHABET[Math.floor(Math.random() * ONLINE_CODE_ALPHABET.length)];
  }
  return `MG-${code}`;
}

export function normalizeOnlineRoomCode(input: string): string {
  const cleaned = (input || '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .replace(/^-+|-+$/g, '');
  if (!cleaned) return '';
  const stripped = cleaned.startsWith('MG-') ? cleaned.slice(3) : cleaned.startsWith('MG') && cleaned.length >= 6 ? cleaned.slice(2) : cleaned;
  const alnum = stripped.replace(/[^A-Z0-9]/g, '');
  if (alnum.length < 4) return '';
  return `MG-${alnum.slice(0, 8)}`;
}

export function onlineCodeToPeerId(code: string): string {
  const normalized = normalizeOnlineRoomCode(code);
  return `${ONLINE_PEER_PREFIX}${normalized.toLowerCase()}`;
}

const FAST_CHANNEL_ID = 7;
const FAST_CHANNEL_MAX_MSG_BYTES = 14800;
const FAST_DC_MAX_BUFFER_BYTES = 24576;
const RELIABLE_DC_MAX_BUFFER_BYTES = 49152;

function decodeChannelPayload(data: unknown): string | null {
  if (typeof data === 'string') return data;
  if (data instanceof ArrayBuffer) {
    try {
      return new TextDecoder().decode(data);
    } catch {
      return null;
    }
  }
  return null;
}

function getPeerConnection(conn: DataConnection): RTCPeerConnection | undefined {
  return (conn as unknown as { peerConnection?: RTCPeerConnection }).peerConnection;
}

function getPeerJsQueueSize(conn: DataConnection): number {
  return (conn as unknown as { bufferSize?: number }).bufferSize ?? 0;
}

function createFastDataChannel(
  conn: DataConnection,
  onMessage: (raw: string) => void
): RTCDataChannel | null {
  const pc = getPeerConnection(conn);
  if (!pc || typeof pc.createDataChannel !== 'function') return null;
  try {
    const dc = pc.createDataChannel('mg-fast', {
      negotiated: true,
      id: FAST_CHANNEL_ID,
      ordered: false,
      maxRetransmits: 0,
    });
    dc.onmessage = (ev) => {
      const str = decodeChannelPayload(ev.data);
      if (str !== null) {
        onMessage(str);
      }
    };
    dc.onerror = () => {
      // Non-fatal: control DataConnection remains active as fallback
    };
    return dc;
  } catch {
    return null;
  }
}

interface TauriInternals {
  invoke?: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

function getTauriInvoke(): TauriInternals['invoke'] | null {
  if (typeof window === 'undefined') return null;
  const internals = (window as unknown as { __TAURI_INTERNALS__?: TauriInternals })
    .__TAURI_INTERNALS__;
  return typeof internals?.invoke === 'function' ? internals.invoke : null;
}

export function isNativeLanSupported(): boolean {
  return getTauriInvoke() !== null;
}

export interface LanHostStartedInfo {
  roomId: string;
  hostIps: string[];
  wsPort: number;
  discoveryPort: number;
}

export async function getLocalLanIps(): Promise<string[]> {
  const invoke = getTauriInvoke();
  if (!invoke) return [];
  try {
    return await invoke<string[]>('get_local_lan_ips');
  } catch {
    return [];
  }
}

export async function discoverLanHosts(timeoutMs = 800): Promise<DiscoveredLanRoom[]> {
  const invoke = getTauriInvoke();
  if (!invoke) return [];
  try {
    return await invoke<DiscoveredLanRoom[]>('discover_lan_hosts', { timeoutMs });
  } catch {
    return [];
  }
}

async function startLanHostNative(meta: {
  roomId: string;
  hostName: string;
  mapTitle: string;
  scenario: string;
  playerCount: number;
  maxPlayers: number;
  inMatch: boolean;
}): Promise<LanHostStartedInfo> {
  const invoke = getTauriInvoke();
  if (!invoke) {
    throw new Error(
      tx(
        'Hospedagem LAN disponível apenas no aplicativo PC (.exe) ou Android (.apk).',
        'LAN hosting is only available in the PC (.exe) or Android (.apk) app.'
      )
    );
  }
  return invoke<LanHostStartedInfo>('start_lan_host', { meta });
}

async function updateLanHostMetaNative(meta: {
  roomId: string;
  hostName: string;
  mapTitle: string;
  scenario: string;
  playerCount: number;
  maxPlayers: number;
  inMatch: boolean;
}): Promise<void> {
  const invoke = getTauriInvoke();
  if (!invoke) return;
  try {
    await invoke('update_lan_host_meta', { meta });
  } catch {
    // Ignore transient beacon metadata errors
  }
}

export async function stopLanHostNative(): Promise<void> {
  const invoke = getTauriInvoke();
  if (!invoke) return;
  try {
    await invoke('stop_lan_host');
  } catch {
    // Ignore stop errors
  }
}

const ALL_COLORS: PlayerColorId[] = ['red', 'blue', 'green', 'gold'];

function randomToken(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createInitialLanSlots(
  hostName: string,
  hostColor: PlayerColorId,
  weapon1: WeaponId,
  isMobile = false
): LanLobbySlot[] {
  const otherColors = ALL_COLORS.filter((c) => c !== hostColor);
  return [0, 1, 2, 3].map((idx) => {
    const slotIndex = idx as 0 | 1 | 2 | 3;
    const isHost = idx === 0;
    return {
      slotIndex,
      playerId: idx + 1,
      occupied: isHost,
      connected: isHost,
      ready: isHost,
      sessionToken: isHost ? `host-${randomToken()}` : '',
      name: isHost ? hostName : tx(`Jogador ${idx + 1}`, `Player ${idx + 1}`),
      colorId: isHost ? hostColor : otherColors[idx - 1] ?? ALL_COLORS[idx],
      weapon1: isHost ? normalizeInitialArmoryWeapon(weapon1, 'starter') : 'starter',
      isHost,
      isMobile: isHost ? Boolean(isMobile) : false,
    };
  });
}

export function getSavedPlayerNickname(): string {
  const fallback = tx('Sobrevivente', 'Survivor');
  if (typeof window === 'undefined') return fallback;
  try {
    const val = window.localStorage.getItem('midnight_guys_lan_nickname');
    if (val && val.trim().length > 0) return val.trim().slice(0, 14);
  } catch {
    // ignore storage failures
  }
  return fallback;
}

export function savePlayerNickname(name: string): string {
  const clean = (name || '').trim().slice(0, 14) || tx('Sobrevivente', 'Survivor');
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem('midnight_guys_lan_nickname', clean);
    } catch {
      // ignore
    }
  }
  return clean;
}

const RECONNECT_KEY = 'midnight_guys_lan_reconnect';

export interface SavedLanReconnectInfo {
  transport?: MultiplayerTransport;
  roomId: string;
  onlineCode?: string;
  hostName: string;
  hostIp: string;
  wsPort: number;
  sessionToken: string;
  savedAt: number;
}

export function loadLanReconnectInfo(): SavedLanReconnectInfo | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(RECONNECT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedLanReconnectInfo;
    if (!parsed?.sessionToken) return null;
    const isOnline = parsed.transport === 'online' && Boolean(parsed.onlineCode);
    const isLan = Boolean(parsed.hostIp && parsed.wsPort);
    if (!isOnline && !isLan) return null;
    if (Date.now() - (parsed.savedAt ?? 0) > 1000 * 60 * 60 * 3) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLanReconnectInfo(info: SavedLanReconnectInfo | null) {
  if (typeof window === 'undefined') return;
  try {
    if (!info) {
      window.sessionStorage.removeItem(RECONNECT_KEY);
    } else {
      window.sessionStorage.setItem(RECONNECT_KEY, JSON.stringify(info));
    }
  } catch {
    // ignore
  }
}

export interface LanHostCallbacks {
  onRoomChange: (room: LanRoomState) => void;
  onClientInput: (playerId: number, frame: LanClientInputFrame) => void;
  onPlayerDisconnected: (playerId: number) => void;
  onPlayerReconnected: (playerId: number) => void;
  onRequestSyncToConn: (connId: number, playerId: number) => void;
  onError: (msg: string) => void;
}

export class LanHostSession {
  public room: LanRoomState;
  private transport: MultiplayerTransport;
  private ws: WebSocket | null = null;
  private peer: Peer | null = null;
  private peerConns = new Map<number, DataConnection>();
  private peerFastConns = new Map<number, RTCDataChannel>();
  private nextOnlineConnId = 1;
  private signalingReconnectTimer: number | null = null;
  private connToSlot = new Map<number, number>();
  private slotToConn = new Map<number, number>();
  private clientAckObstacleRev = new Map<number, number>();
  private clientAckFxId = new Map<number, number>();
  private callbacks: LanHostCallbacks;
  private closed = false;

  constructor(initialRoom: LanRoomState, callbacks: LanHostCallbacks) {
    this.transport = initialRoom.transport ?? 'lan';
    this.room = {
      ...initialRoom,
      transport: this.transport,
    };
    this.callbacks = callbacks;
  }

  public async start(): Promise<LanRoomState> {
    if (this.transport === 'online') {
      return this.startOnline();
    }
    return this.startLan();
  }

  private async startLan(): Promise<LanRoomState> {
    const occupiedCount = this.room.slots.filter((s) => s.occupied).length;
    const started = await startLanHostNative({
      roomId: this.room.roomId,
      hostName: this.room.hostName,
      mapTitle: this.room.map.title,
      scenario: this.room.map.scenario,
      playerCount: occupiedCount,
      maxPlayers: 4,
      inMatch: this.room.inMatch,
    });

    this.room = {
      ...this.room,
      transport: 'lan',
      hostIps: started.hostIps,
      wsPort: started.wsPort,
    };

    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${started.wsPort}`);
      this.ws = ws;
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error(tx('Tempo esgotado ao iniciar relay local.', 'Timed out starting local relay.')));
        }
      }, 4500);

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: '__host_register' }));
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.type === '__host_registered') {
            if (!settled) {
              settled = true;
              window.clearTimeout(timer);
              this.callbacks.onRoomChange(this.cloneRoom());
              resolve();
            }
            return;
          }
          if (msg.type === '__client_msg') {
            this.handleClientMessage(Number(msg.connId), String(msg.raw || ''));
          } else if (msg.type === '__client_disconnected') {
            this.handleClientDisconnect(Number(msg.connId));
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          reject(new Error(tx('Erro no servidor WebSocket local.', 'Local WebSocket server error.')));
        }
      };

      ws.onclose = () => {
        if (!this.closed) {
          this.callbacks.onError(tx('Servidor LAN encerrado.', 'LAN server closed.'));
        }
      };
    });

    return this.cloneRoom();
  }

  private async startOnline(): Promise<LanRoomState> {
    if (!isWebRtcSupported()) {
      throw new Error(
        tx(
          'Este navegador ou dispositivo não suporta WebRTC para salas online.',
          'This browser or device does not support WebRTC for online rooms.'
        )
      );
    }

    let lastError: Error | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const code =
        attempt === 0 && this.room.onlineCode
          ? normalizeOnlineRoomCode(this.room.onlineCode) || generateOnlineRoomCode()
          : generateOnlineRoomCode();

      try {
        await this.openHostPeerWithCode(code);
        this.room = {
          ...this.room,
          transport: 'online',
          roomId: code,
          onlineCode: code,
          hostIps: [],
          wsPort: 0,
        };
        this.callbacks.onRoomChange(this.cloneRoom());
        return this.cloneRoom();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg === '__CODE_IN_USE__') {
          lastError = new Error(tx('Código em uso, tentando outro...', 'Code in use, trying another...'));
          continue;
        }
        throw err instanceof Error ? err : new Error(msg);
      }
    }

    throw lastError ?? new Error(tx('Não foi possível abrir sala online no momento.', 'Could not open an online room right now.'));
  }

  private openHostPeerWithCode(code: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const peerId = onlineCodeToPeerId(code);
      const peer = new Peer(peerId, {
        debug: 0,
        config: {
          iceServers: buildIceServers(),
        },
      });
      this.peer = peer;
      let settled = false;

      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            peer.destroy();
          } catch {
            // ignore
          }
          if (this.peer === peer) this.peer = null;
          reject(
            new Error(
              tx(
                'Tempo esgotado ao conectar ao servidor de salas online. Verifique sua internet.',
                'Timed out connecting to the online room server. Check your internet connection.'
              )
            )
          );
        }
      }, 10000);

      peer.on('open', () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve();
        }
      });

      peer.on('connection', (conn) => {
        this.attachOnlineClientConnection(conn);
      });

      peer.on('disconnected', () => {
        if (this.closed || peer.destroyed) return;
        if (this.signalingReconnectTimer !== null) {
          window.clearTimeout(this.signalingReconnectTimer);
        }
        this.signalingReconnectTimer = window.setTimeout(() => {
          this.signalingReconnectTimer = null;
          if (!this.closed && !peer.destroyed && peer.disconnected) {
            try {
              peer.reconnect();
            } catch {
              // ignore reconnect failures while existing P2P channels stay alive
            }
          }
        }, 1500);
      });

      peer.on('error', (err) => {
        const errType = (err as { type?: string })?.type || '';
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          try {
            peer.destroy();
          } catch {
            // ignore
          }
          if (this.peer === peer) this.peer = null;
          if (errType === 'unavailable-id') {
            reject(new Error('__CODE_IN_USE__'));
            return;
          }
          reject(
            new Error(
              tx(
                'Falha ao registrar sala online no servidor WebRTC. Confira sua conexão com a internet.',
                'Failed to register online room on the WebRTC server. Check your internet connection.'
              )
            )
          );
          return;
        }

        if (!this.closed && errType !== 'peer-unavailable') {
          if (this.peerConns.size === 0 && (errType === 'network' || errType === 'server-error')) {
            this.callbacks.onError(
              tx(
                'Conexão com o servidor de sinalização online perdida.',
                'Connection to the online signaling server was lost.'
              )
            );
          }
        }
      });
    });
  }

  private attachOnlineClientConnection(conn: DataConnection) {
    const connId = this.nextOnlineConnId++;
    let closedOnce = false;

    const fastDc = createFastDataChannel(conn, (str) => {
      if (this.closed) return;
      if (!this.peerConns.has(connId)) {
        this.peerConns.set(connId, conn);
      }
      this.handleClientMessage(connId, str);
    });
    if (fastDc) {
      this.peerFastConns.set(connId, fastDc);
    }

    const registerOpen = () => {
      if (this.closed || closedOnce) return;
      this.peerConns.set(connId, conn);
    };

    if (conn.open) {
      registerOpen();
    } else {
      conn.on('open', registerOpen);
    }

    conn.on('data', (raw) => {
      if (this.closed) return;
      if (!this.peerConns.has(connId)) {
        this.peerConns.set(connId, conn);
      }
      const str = typeof raw === 'string' ? raw : JSON.stringify(raw);
      this.handleClientMessage(connId, str);
    });

    const handleDisconnect = () => {
      if (closedOnce) return;
      closedOnce = true;
      this.peerConns.delete(connId);
      const fast = this.peerFastConns.get(connId);
      if (fast) {
        this.peerFastConns.delete(connId);
        try {
          fast.close();
        } catch {
          // ignore
        }
      }
      if (!this.closed) {
        this.handleClientDisconnect(connId);
      }
    };

    conn.on('close', handleDisconnect);
    conn.on('error', handleDisconnect);
    conn.on('iceStateChanged', (state) => {
      if (state === 'closed' || state === 'failed') {
        handleDisconnect();
      }
    });
  }

  private cloneRoom(): LanRoomState {
    return {
      ...this.room,
      hostIps: [...this.room.hostIps],
      modifiers: [...this.room.modifiers],
      slots: this.room.slots.map((s) => ({ ...s })),
    };
  }

  private sendRelay(
    toConnId: number | null,
    payload: unknown,
    skipIfCongested = false,
    preferFastUnreliable = false
  ) {
    const encoded = JSON.stringify(payload);
    if (this.transport === 'online') {
      const canUseFast = preferFastUnreliable && encoded.length <= FAST_CHANNEL_MAX_MSG_BYTES;
      const sendToTarget = (cid: number, conn: DataConnection) => {
        if (canUseFast) {
          const fastDc = this.peerFastConns.get(cid);
          if (fastDc && fastDc.readyState === 'open') {
            if (skipIfCongested && fastDc.bufferedAmount > FAST_DC_MAX_BUFFER_BYTES) {
              return;
            }
            try {
              fastDc.send(encoded);
              return;
            } catch {
              // Fall back to reliable DataConnection below
            }
          }
        }
        if (!conn.open) return;
        if (
          skipIfCongested &&
          ((conn.dataChannel && conn.dataChannel.bufferedAmount > RELIABLE_DC_MAX_BUFFER_BYTES) ||
            getPeerJsQueueSize(conn) > 0)
        ) {
          return;
        }
        try {
          conn.send(encoded);
        } catch {
          // ignore transient send errors
        }
      };

      if (toConnId !== null) {
        const conn = this.peerConns.get(toConnId);
        if (conn) sendToTarget(toConnId, conn);
      } else {
        for (const [cid, conn] of this.peerConns.entries()) {
          sendToTarget(cid, conn);
        }
      }
      return;
    }

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    // Fast prefix routing avoids double JSON wrapping and full JSON parsing in the Rust LAN relay
    if (toConnId !== null) {
      this.ws.send(`T:${toConnId}|${encoded}`);
    } else if (preferFastUnreliable) {
      this.ws.send(`R:${encoded}`);
    } else {
      this.ws.send(`C:${encoded}`);
    }
  }

  public getConnectedClientAcks(): Array<{ connId: number; playerId: number; ackObstacleRev: number; ackFxId: number }> {
    const out: Array<{ connId: number; playerId: number; ackObstacleRev: number; ackFxId: number }> = [];
    for (const [slotIdx, connId] of this.slotToConn.entries()) {
      const slot = this.room.slots[slotIdx];
      if (!slot || slot.isHost || !slot.occupied || !slot.connected) continue;
      out.push({
        connId,
        playerId: slot.playerId,
        ackObstacleRev: this.clientAckObstacleRev.get(slot.playerId) ?? 0,
        ackFxId: this.clientAckFxId.get(slot.playerId) ?? 0,
      });
    }
    return out;
  }

  public resetClientAcks() {
    this.clientAckObstacleRev.clear();
    this.clientAckFxId.clear();
  }

  public sendObstacleSync(delta: LanObstacleDelta, targetConnId: number | null = null) {
    this.sendRelay(targetConnId, { type: 'obstacle_sync', delta }, false, false);
  }

  public sendFxBatch(events: LanFxEvent[], targetConnId: number | null = null) {
    if (events.length === 0) return;
    this.sendRelay(targetConnId, { type: 'fx_batch', events }, false, false);
  }

  public sendSoundBatch(sounds: LanSoundEvent[], targetConnId: number | null = null) {
    if (sounds.length === 0) return;
    this.sendRelay(targetConnId, { type: 'sound_batch', sounds }, false, false);
  }

  public sendDlcState(
    patch: { dlc2State?: Dlc2State | null; dlc3State?: Dlc3State | null },
    targetConnId: number | null = null
  ) {
    this.sendRelay(targetConnId, { type: 'dlc_state', ...patch }, false, false);
  }

  private hasMobilePlayerInRoom(): boolean {
    return this.room.slots.some((s) => s.occupied && Boolean(s.isMobile));
  }

  private enforceMobileRoomAimPolicy() {
    if (this.hasMobilePlayerInRoom()) {
      this.room.battleAimPolicy = 'nearest';
    }
  }

  private syncBeaconAndBroadcast() {
    this.enforceMobileRoomAimPolicy();
    if (this.transport === 'lan') {
      const occupiedCount = this.room.slots.filter((s) => s.occupied).length;
      void updateLanHostMetaNative({
        roomId: this.room.roomId,
        hostName: this.room.hostName,
        mapTitle: this.room.map.title,
        scenario: this.room.map.scenario,
        playerCount: occupiedCount,
        maxPlayers: 4,
        inMatch: this.room.inMatch,
      });
    }
    const snapshot = this.cloneRoom();
    this.callbacks.onRoomChange(snapshot);
    this.sendRelay(null, { type: 'room_state', room: snapshot });
  }

  private pickUnusedColor(preferred?: PlayerColorId): PlayerColorId {
    const used = new Set(this.room.slots.filter((s) => s.occupied).map((s) => s.colorId));
    if (preferred && !used.has(preferred) && PLAYER_COLORS[preferred]) {
      return preferred;
    }
    return ALL_COLORS.find((c) => !used.has(c)) ?? 'blue';
  }

  private handleClientMessage(connId: number, raw: string) {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }

    const type = String(msg.type || '');
    if (type === 'ping') {
      this.sendRelay(connId, { type: 'pong', ts: msg.ts }, false, true);
      return;
    }

    if (type === 'join') {
      const requestedToken = String(msg.sessionToken || '').trim();
      const playerName =
        String(msg.name || '')
          .trim()
          .slice(0, 14) || tx('Amigo', 'Friend');

      // Reconnect check by reserved sessionToken (especially mid-match Wi-Fi drop recovery)
      if (requestedToken) {
        const existingSlot = this.room.slots.find(
          (s) => !s.isHost && s.occupied && s.sessionToken === requestedToken
        );
        if (existingSlot) {
          const prevConn = this.slotToConn.get(existingSlot.slotIndex);
          if (prevConn !== undefined && prevConn !== connId) {
            this.connToSlot.delete(prevConn);
          }
          existingSlot.connected = true;
          if (playerName) existingSlot.name = playerName;
          if (typeof msg.isMobile === 'boolean') {
            existingSlot.isMobile = msg.isMobile;
          }
          this.enforceMobileRoomAimPolicy();
          this.connToSlot.set(connId, existingSlot.slotIndex);
          this.slotToConn.set(existingSlot.slotIndex, connId);

          const snap = this.cloneRoom();
          this.sendRelay(connId, {
            type: 'welcome',
            room: snap,
            assignedPlayerId: existingSlot.playerId,
            sessionToken: existingSlot.sessionToken,
          });
          this.syncBeaconAndBroadcast();
          if (this.room.inMatch) {
            this.callbacks.onPlayerReconnected(existingSlot.playerId);
            this.sendRelay(connId, { type: 'match_start', room: snap });
            this.callbacks.onRequestSyncToConn(connId, existingSlot.playerId);
          }
          return;
        }
      }

      if (this.room.inMatch) {
        this.sendRelay(connId, {
          type: 'join_rejected',
          reason: tx(
            'A partida já começou. Apenas jogadores que caíram podem reconectar.',
            'The match has already started. Only disconnected players can reconnect.'
          ),
        });
        return;
      }

      const freeSlot = this.room.slots.find((s) => !s.isHost && !s.occupied);
      if (!freeSlot) {
        this.sendRelay(connId, {
          type: 'join_rejected',
          reason: tx('A sala está cheia (4/4 jogadores).', 'Room is full (4/4 players).'),
        });
        return;
      }

      const newToken = requestedToken || randomToken();
      const preferredColor = msg.preferredColor as PlayerColorId | undefined;
      freeSlot.occupied = true;
      freeSlot.connected = true;
      freeSlot.ready = false;
      freeSlot.sessionToken = newToken;
      freeSlot.name = playerName;
      freeSlot.colorId = this.pickUnusedColor(preferredColor);
      freeSlot.weapon1 = normalizeRemoteArmoryWeapon(msg.weapon1, 'starter');
      freeSlot.isMobile = Boolean(msg.isMobile);
      this.enforceMobileRoomAimPolicy();

      this.connToSlot.set(connId, freeSlot.slotIndex);
      this.slotToConn.set(freeSlot.slotIndex, connId);

      const snap = this.cloneRoom();
      this.sendRelay(connId, {
        type: 'welcome',
        room: snap,
        assignedPlayerId: freeSlot.playerId,
        sessionToken: freeSlot.sessionToken,
      });
      this.syncBeaconAndBroadcast();
      return;
    }

    const slotIdx = this.connToSlot.get(connId);
    if (slotIdx === undefined) return;
    const slot = this.room.slots[slotIdx];
    if (!slot) return;

    if (type === 'input') {
      const frame = msg.frame as LanClientInputFrame | undefined;
      if (frame) {
        if (typeof frame.ackObstacleRev === 'number') {
          const prevRev = this.clientAckObstacleRev.get(slot.playerId) ?? 0;
          if (frame.ackObstacleRev > prevRev) {
            this.clientAckObstacleRev.set(slot.playerId, frame.ackObstacleRev);
          }
        }
        if (typeof frame.ackFxId === 'number') {
          const prevFx = this.clientAckFxId.get(slot.playerId) ?? 0;
          if (frame.ackFxId > prevFx) {
            this.clientAckFxId.set(slot.playerId, frame.ackFxId);
          }
        }
        if (frame.requestResync && this.room.inMatch) {
          this.callbacks.onRequestSyncToConn(connId, slot.playerId);
        }
        this.callbacks.onClientInput(slot.playerId, frame);
      }
      return;
    }

    if (type === 'request_resync' && this.room.inMatch) {
      this.callbacks.onRequestSyncToConn(connId, slot.playerId);
      return;
    }

    if (type === 'update_slot' && !this.room.inMatch) {
      if (typeof msg.name === 'string' && msg.name.trim()) {
        slot.name = msg.name.trim().slice(0, 14);
      }
      if (typeof msg.ready === 'boolean') {
        slot.ready = msg.ready;
      }
      if (typeof msg.colorId === 'string' && PLAYER_COLORS[msg.colorId as PlayerColorId]) {
        const nextColor = msg.colorId as PlayerColorId;
        const takenByOther = this.room.slots.find(
          (other) => other.slotIndex !== slot.slotIndex && other.occupied && other.colorId === nextColor
        );
        if (!takenByOther) {
          slot.colorId = nextColor;
        }
      }
      if (typeof msg.weapon1 === 'string') {
        slot.weapon1 = normalizeRemoteArmoryWeapon(msg.weapon1, 'starter');
      }
      if (typeof msg.isMobile === 'boolean') {
        slot.isMobile = msg.isMobile;
      }
      this.syncBeaconAndBroadcast();
      return;
    }

    if (type === 'leave') {
      this.removeOrDisconnectSlot(connId, true);
    }
  }

  private handleClientDisconnect(connId: number) {
    this.removeOrDisconnectSlot(connId, false);
  }

  private removeOrDisconnectSlot(connId: number, voluntaryLobbyLeave: boolean) {
    const slotIdx = this.connToSlot.get(connId);
    if (slotIdx === undefined) return;
    this.connToSlot.delete(connId);
    if (this.slotToConn.get(slotIdx) === connId) {
      this.slotToConn.delete(slotIdx);
    }

    const slot = this.room.slots[slotIdx];
    if (!slot || slot.isHost) return;

    if (!this.room.inMatch || voluntaryLobbyLeave) {
      slot.occupied = false;
      slot.connected = false;
      slot.ready = false;
      slot.isMobile = false;
      slot.sessionToken = '';
      slot.name = tx(`Jogador ${slot.playerId}`, `Player ${slot.playerId}`);
    } else {
      // Mid-match Wi-Fi drop: keep slot reserved and notify engine so character drops downed
      slot.connected = false;
      this.callbacks.onPlayerDisconnected(slot.playerId);
    }
    this.syncBeaconAndBroadcast();
  }

  public updateHostLobbyConfig(patch: {
    hostName?: string;
    hostIsMobile?: boolean;
    gameMode?: 'coop' | 'battle';
    battleAimPolicy?: 'manual' | 'nearest';
    battleWinRule?: 'timed' | 'hardcore';
    battleScenario?: 'forest' | 'graveyard' | 'city';
    map?: LanMapSelection;
    durationMinutes?: number;
    seedText?: string;
    friendlyFire?: boolean;
    modifiers?: MatchModifierId[];
    hostColorId?: PlayerColorId;
    hostWeapon1?: WeaponId;
  }) {
    if (patch.hostName !== undefined) {
      this.room.hostName = patch.hostName.trim().slice(0, 14) || tx('Anfitrião', 'Host');
      this.room.slots[0].name = this.room.hostName;
    }
    if (patch.hostIsMobile !== undefined) {
      this.room.slots[0].isMobile = Boolean(patch.hostIsMobile);
    }
    if (patch.gameMode !== undefined) this.room.gameMode = patch.gameMode;
    if (patch.battleAimPolicy !== undefined) {
      this.room.battleAimPolicy =
        this.hasMobilePlayerInRoom() ? 'nearest' : patch.battleAimPolicy;
    }
    if (patch.battleWinRule !== undefined) this.room.battleWinRule = patch.battleWinRule;
    if (patch.battleScenario !== undefined) this.room.battleScenario = patch.battleScenario;
    if (patch.map !== undefined) this.room.map = patch.map;
    if (patch.durationMinutes !== undefined) this.room.durationMinutes = patch.durationMinutes;
    if (patch.seedText !== undefined) this.room.seedText = patch.seedText;
    if (patch.friendlyFire !== undefined) this.room.friendlyFire = patch.friendlyFire;
    if (patch.modifiers !== undefined) this.room.modifiers = [...patch.modifiers];
    if (patch.hostColorId !== undefined) {
      const taken = this.room.slots.find(
        (s) => !s.isHost && s.occupied && s.colorId === patch.hostColorId
      );
      if (taken) {
        taken.colorId = this.room.slots[0].colorId;
      }
      this.room.slots[0].colorId = patch.hostColorId;
    }
    if (patch.hostWeapon1 !== undefined) {
      this.room.slots[0].weapon1 = normalizeInitialArmoryWeapon(patch.hostWeapon1, 'starter');
    }
    this.syncBeaconAndBroadcast();
  }

  public kickSlot(slotIndex: number) {
    if (slotIndex <= 0 || slotIndex > 3) return;
    const slot = this.room.slots[slotIndex];
    if (!slot || !slot.occupied) return;
    const connId = this.slotToConn.get(slotIndex);
    if (connId !== undefined) {
      this.sendRelay(connId, { type: 'kicked', reason: tx('Removido pelo anfitrião.', 'Removed by host.') });
      this.connToSlot.delete(connId);
      this.slotToConn.delete(slotIndex);
    }
    slot.occupied = false;
    slot.connected = false;
    slot.ready = false;
    slot.isMobile = false;
    slot.sessionToken = '';
    slot.name = tx(`Jogador ${slot.playerId}`, `Player ${slot.playerId}`);
    this.syncBeaconAndBroadcast();
  }

  public beginMatchBroadcast() {
    this.room.inMatch = true;
    this.resetClientAcks();
    this.syncBeaconAndBroadcast();
    this.sendRelay(null, { type: 'match_start', room: this.cloneRoom() });
  }

  public broadcastWorldSnapshot(snapshot: LanWorldSnapshot, targetConnId: number | null = null) {
    const isCriticalState =
      targetConnId !== null ||
      Boolean(snapshot.obstacles) ||
      Boolean(snapshot.obstacleDelta) ||
      snapshot.status !== 'PLAYING';
    if (isCriticalState) {
      this.sendRelay(targetConnId, { type: 'snapshot', snapshot }, false, false);
      return;
    }
    const packed = packFastWorldSnapshot(snapshot);
    this.sendRelay(null, { type: 'snap2', payload: packed }, true, true);
  }

  public returnToLobbyBroadcast() {
    this.room.inMatch = false;
    for (const s of this.room.slots) {
      if (!s.isHost) {
        if (!s.connected) {
          s.occupied = false;
          s.sessionToken = '';
          s.name = tx(`Jogador ${s.playerId}`, `Player ${s.playerId}`);
        }
        s.ready = false;
      }
    }
    this.syncBeaconAndBroadcast();
    this.sendRelay(null, { type: 'return_lobby', room: this.cloneRoom() });
  }

  public async close() {
    this.closed = true;
    if (this.signalingReconnectTimer !== null) {
      window.clearTimeout(this.signalingReconnectTimer);
      this.signalingReconnectTimer = null;
    }
    this.sendRelay(null, { type: 'room_closed', reason: tx('O anfitrião encerrou a sala.', 'The host closed the room.') });
    if (this.transport === 'online') {
      for (const fast of this.peerFastConns.values()) {
        try {
          fast.close();
        } catch {
          // ignore
        }
      }
      this.peerFastConns.clear();
      for (const conn of this.peerConns.values()) {
        try {
          conn.close();
        } catch {
          // ignore
        }
      }
      this.peerConns.clear();
      if (this.peer) {
        try {
          this.peer.destroy();
        } catch {
          // ignore
        }
        this.peer = null;
      }
      this.connToSlot.clear();
      this.slotToConn.clear();
      return;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.connToSlot.clear();
    this.slotToConn.clear();
    await stopLanHostNative();
  }
}

export interface LanClientCallbacks {
  onWelcome: (room: LanRoomState, assignedPlayerId: number, sessionToken: string) => void;
  onRoomUpdate: (room: LanRoomState) => void;
  onMatchStart: (room: LanRoomState) => void;
  onSnapshot: (snapshot: LanWorldSnapshot) => void;
  onObstacleSync?: (delta: LanObstacleDelta) => void;
  onFxBatch?: (events: LanFxEvent[]) => void;
  onSoundBatch?: (sounds: LanSoundEvent[]) => void;
  onDlcState?: (patch: { dlc2State?: Dlc2State | null; dlc3State?: Dlc3State | null }) => void;
  onReturnLobby: (room: LanRoomState) => void;
  onPingUpdate: (pingMs: number) => void;
  onConnectionQuality?: (quality: LanConnectionQuality) => void;
  onDisconnected: (reason: string) => void;
}

export type LanClientTarget =
  | { transport: 'lan'; hostIp: string; wsPort: number }
  | { transport: 'online'; roomCode: string };

export class LanClientSession {
  private ws: WebSocket | null = null;
  private peer: Peer | null = null;
  private dc: DataConnection | null = null;
  private fastDc: RTCDataChannel | null = null;
  private target: LanClientTarget;
  private callbacks: LanClientCallbacks;
  private pingInterval: number | null = null;
  private statsInterval: number | null = null;
  private iceDisconnectTimer: number | null = null;
  private manualClose = false;
  private route: LanConnectionRoute = 'unknown';
  private smoothedPingMs: number | null = null;
  private lastPingMs: number | null = null;
  private jitterMs = 0;
  private lastSnapSeq = 0;
  private snapReceivedCount = 0;
  private snapDroppedCount = 0;
  private lastQualityEmitAt = 0;

  constructor(target: LanClientTarget, callbacks: LanClientCallbacks) {
    this.target = target;
    this.callbacks = callbacks;
    this.route = target.transport === 'lan' ? 'lan' : 'unknown';
  }

  public getTransport(): MultiplayerTransport {
    return this.target.transport;
  }

  public isInputCongested(): boolean {
    if (this.target.transport !== 'online') return false;
    if (this.fastDc && this.fastDc.readyState === 'open') {
      return this.fastDc.bufferedAmount > FAST_DC_MAX_BUFFER_BYTES;
    }
    if (this.dc && this.dc.open) {
      return (
        Boolean(this.dc.dataChannel && this.dc.dataChannel.bufferedAmount > RELIABLE_DC_MAX_BUFFER_BYTES) ||
        getPeerJsQueueSize(this.dc) > 0
      );
    }
    return false;
  }

  private sendRaw(payload: unknown, preferFastUnreliable = false, skipIfCongested = false) {
    const encoded = JSON.stringify(payload);
    if (this.target.transport === 'online') {
      if (
        preferFastUnreliable &&
        this.fastDc &&
        this.fastDc.readyState === 'open' &&
        encoded.length <= FAST_CHANNEL_MAX_MSG_BYTES
      ) {
        if (skipIfCongested && this.fastDc.bufferedAmount > FAST_DC_MAX_BUFFER_BYTES) {
          return;
        }
        try {
          this.fastDc.send(encoded);
          return;
        } catch {
          // Fall back to reliable channel
        }
      }
      if (this.dc && this.dc.open) {
        if (
          skipIfCongested &&
          ((this.dc.dataChannel && this.dc.dataChannel.bufferedAmount > RELIABLE_DC_MAX_BUFFER_BYTES) ||
            getPeerJsQueueSize(this.dc) > 0)
        ) {
          return;
        }
        try {
          this.dc.send(encoded);
        } catch {
          // ignore transient send errors
        }
      }
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(encoded);
    }
  }

  private handleServerMessage(
    raw: string,
    onSettled: () => void,
    onReject: (reason: string) => void
  ) {
    try {
      const msg = JSON.parse(raw) as Record<string, unknown>;
      const type = String(msg.type || '');
      if (type === 'welcome') {
        onSettled();
        const room = msg.room as LanRoomState;
        const assignedPlayerId = Number(msg.assignedPlayerId);
        const token = String(msg.sessionToken || '');
        if (this.target.transport === 'online') {
          saveLanReconnectInfo({
            transport: 'online',
            roomId: room.roomId,
            onlineCode: room.onlineCode ?? this.target.roomCode,
            hostName: room.hostName,
            hostIp: '',
            wsPort: 0,
            sessionToken: token,
            savedAt: Date.now(),
          });
        } else {
          saveLanReconnectInfo({
            transport: 'lan',
            roomId: room.roomId,
            hostName: room.hostName,
            hostIp: this.target.hostIp,
            wsPort: this.target.wsPort,
            sessionToken: token,
            savedAt: Date.now(),
          });
        }
        this.callbacks.onWelcome(room, assignedPlayerId, token);
      } else if (type === 'join_rejected') {
        const reason = String(msg.reason || tx('Entrada recusada pelo anfitrião.', 'Join rejected by host.'));
        this.manualClose = true;
        onReject(reason);
      } else if (type === 'room_state') {
        this.callbacks.onRoomUpdate(msg.room as LanRoomState);
      } else if (type === 'match_start') {
        this.lastSnapSeq = 0;
        this.snapReceivedCount = 0;
        this.snapDroppedCount = 0;
        this.callbacks.onMatchStart(msg.room as LanRoomState);
      } else if (type === 'snap2') {
        const snap = unpackWorldSnapshot(msg.payload);
        if (snap) {
          this.recordSnapshotSeq(snap.seq);
          this.callbacks.onSnapshot(snap);
        }
      } else if (type === 'snapshot') {
        const snap = unpackWorldSnapshot(msg.snapshot);
        if (snap) {
          this.recordSnapshotSeq(snap.seq);
          this.callbacks.onSnapshot(snap);
        }
      } else if (type === 'obstacle_sync') {
        const delta = msg.delta as LanObstacleDelta | undefined;
        if (delta) this.callbacks.onObstacleSync?.(delta);
      } else if (type === 'fx_batch') {
        const events = msg.events as LanFxEvent[] | undefined;
        if (Array.isArray(events) && events.length > 0) this.callbacks.onFxBatch?.(events);
      } else if (type === 'sound_batch') {
        const sounds = msg.sounds as LanSoundEvent[] | undefined;
        if (Array.isArray(sounds) && sounds.length > 0) this.callbacks.onSoundBatch?.(sounds);
      } else if (type === 'dlc_state') {
        this.callbacks.onDlcState?.({
          dlc2State: msg.dlc2State as Dlc2State | null | undefined,
          dlc3State: msg.dlc3State as Dlc3State | null | undefined,
        });
      } else if (type === 'return_lobby') {
        this.callbacks.onReturnLobby(msg.room as LanRoomState);
      } else if (type === 'pong') {
        const sentTs = Number(msg.ts || 0);
        if (sentTs > 0) {
          const rtt = Math.max(1, Date.now() - sentTs);
          if (this.lastPingMs !== null) {
            const diff = Math.abs(rtt - this.lastPingMs);
            this.jitterMs = Math.round(this.jitterMs * 0.72 + diff * 0.28);
          }
          this.lastPingMs = rtt;
          this.smoothedPingMs =
            this.smoothedPingMs === null
              ? rtt
              : Math.round(this.smoothedPingMs * 0.65 + rtt * 0.35);
          this.callbacks.onPingUpdate(this.smoothedPingMs);
          this.emitQuality(false);
        }
      } else if (type === 'kicked' || type === 'room_closed') {
        this.manualClose = true;
        if (type === 'room_closed') {
          saveLanReconnectInfo(null);
        }
        this.callbacks.onDisconnected(String(msg.reason || tx('Conexão encerrada.', 'Connection closed.')));
        this.closeTransport();
      }
    } catch {
      // ignore malformed messages
    }
  }

  private recordSnapshotSeq(seq: number) {
    if (this.lastSnapSeq > 0 && seq > this.lastSnapSeq) {
      const gap = seq - this.lastSnapSeq - 1;
      if (gap > 0 && gap < 30) {
        this.snapDroppedCount += gap;
      }
      this.snapReceivedCount += 1;
    } else if (this.lastSnapSeq === 0) {
      this.snapReceivedCount = 1;
    }
    if (seq > this.lastSnapSeq) {
      this.lastSnapSeq = seq;
    }
    // Keep loss estimate responsive to the recent window
    if (this.snapReceivedCount + this.snapDroppedCount > 120) {
      this.snapReceivedCount = Math.floor(this.snapReceivedCount * 0.5);
      this.snapDroppedCount = Math.floor(this.snapDroppedCount * 0.5);
    }
    this.emitQuality(false);
  }

  private emitQuality(force: boolean) {
    if (!this.callbacks.onConnectionQuality) return;
    const now = performance.now();
    if (!force && now - this.lastQualityEmitAt < 900) return;
    this.lastQualityEmitAt = now;
    const total = this.snapReceivedCount + this.snapDroppedCount;
    const lossPct = total > 4 ? Math.min(99, Math.round((this.snapDroppedCount / total) * 100)) : 0;
    const ping = this.smoothedPingMs;
    const degraded = Boolean((ping !== null && ping >= 170) || lossPct >= 8 || this.jitterMs >= 65);
    this.callbacks.onConnectionQuality({
      transport: this.target.transport,
      route: this.route,
      pingMs: ping,
      jitterMs: this.jitterMs,
      lossPct,
      resyncing: false,
      degraded,
    });
  }

  public requestResync() {
    this.sendRaw({ type: 'request_resync' }, false, false);
  }

  private startWebRtcStatsPolling() {
    if (this.statsInterval !== null) {
      window.clearInterval(this.statsInterval);
    }
    const poll = async () => {
      if (!this.dc || this.manualClose) return;
      const pc = getPeerConnection(this.dc);
      if (!pc || typeof pc.getStats !== 'function') return;
      try {
        const stats = await pc.getStats();
        let selectedPair: RTCStats | null = null;
        const candidates = new Map<string, { candidateType?: string }>();
        stats.forEach((report) => {
          if (report.type === 'local-candidate' || report.type === 'remote-candidate') {
            candidates.set(report.id, report as { candidateType?: string });
          } else if (report.type === 'candidate-pair') {
            const pair = report as { state?: string; nominated?: boolean; selected?: boolean };
            if (pair.selected || (pair.nominated && pair.state === 'succeeded')) {
              selectedPair = report;
            }
          }
        });
        if (selectedPair) {
          const p = selectedPair as { localCandidateId?: string; remoteCandidateId?: string };
          const local = p.localCandidateId ? candidates.get(p.localCandidateId) : undefined;
          const remote = p.remoteCandidateId ? candidates.get(p.remoteCandidateId) : undefined;
          const nextRoute: LanConnectionRoute =
            local?.candidateType === 'relay' || remote?.candidateType === 'relay'
              ? 'relay'
              : 'direct';
          if (nextRoute !== this.route) {
            this.route = nextRoute;
            this.emitQuality(true);
          }
        }
      } catch {
        // ignore transient stats failures
      }
    };
    void poll();
    this.statsInterval = window.setInterval(() => {
      void poll();
    }, 3000);
  }

  private closeTransport() {
    if (this.pingInterval !== null) {
      window.clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    if (this.statsInterval !== null) {
      window.clearInterval(this.statsInterval);
      this.statsInterval = null;
    }
    if (this.iceDisconnectTimer !== null) {
      window.clearTimeout(this.iceDisconnectTimer);
      this.iceDisconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    if (this.fastDc) {
      try {
        this.fastDc.close();
      } catch {
        // ignore
      }
      this.fastDc = null;
    }
    if (this.dc) {
      try {
        this.dc.close();
      } catch {
        // ignore
      }
      this.dc = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
  }

  public connect(params: {
    name: string;
    sessionToken?: string;
    preferredColor?: PlayerColorId;
    weapon1?: WeaponId;
    isMobile?: boolean;
  }): Promise<void> {
    if (this.target.transport === 'online') {
      return this.connectOnline(this.target.roomCode, params);
    }
    return this.connectLan(this.target.hostIp, this.target.wsPort, params);
  }

  private connectLan(
    hostIp: string,
    wsPort: number,
    params: {
      name: string;
      sessionToken?: string;
      preferredColor?: PlayerColorId;
      weapon1?: WeaponId;
      isMobile?: boolean;
    }
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://${hostIp}:${wsPort}`);
      this.ws = ws;
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            ws.close();
          } catch {
            // ignore
          }
          reject(
            new Error(
              tx(
                `Sem resposta de ${hostIp}:${wsPort}. Confira o Wi-Fi/Hotspot.`,
                `No response from ${hostIp}:${wsPort}. Check your Wi-Fi/Hotspot.`
              )
            )
          );
        }
      }, 6000);

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'join',
            name: params.name,
            sessionToken: params.sessionToken || '',
            preferredColor: params.preferredColor,
            weapon1: params.weapon1,
            isMobile: Boolean(params.isMobile),
          })
        );
        this.pingInterval = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
          }
        }, 2000);
      };

      ws.onmessage = (ev) => {
        this.handleServerMessage(
          String(ev.data),
          () => {
            if (!settled) {
              settled = true;
              window.clearTimeout(timer);
              resolve();
            }
          },
          (reason) => {
            if (!settled) {
              settled = true;
              window.clearTimeout(timer);
              reject(new Error(reason));
            }
            ws.close();
          }
        );
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          reject(
            new Error(
              tx(
                `Não foi possível conectar em ${hostIp}:${wsPort}.`,
                `Could not connect to ${hostIp}:${wsPort}.`
              )
            )
          );
        }
      };

      ws.onclose = () => {
        if (this.pingInterval !== null) {
          window.clearInterval(this.pingInterval);
          this.pingInterval = null;
        }
        if (settled && !this.manualClose) {
          this.callbacks.onDisconnected(
            tx(
              'Conexão Wi-Fi com o anfitrião foi perdida.',
              'Wi-Fi connection to the host was lost.'
            )
          );
        }
      };
    });
  }

  private connectOnline(
    rawRoomCode: string,
    params: {
      name: string;
      sessionToken?: string;
      preferredColor?: PlayerColorId;
      weapon1?: WeaponId;
      isMobile?: boolean;
    }
  ): Promise<void> {
    const normalizedCode = normalizeOnlineRoomCode(rawRoomCode);
    if (!normalizedCode) {
      return Promise.reject(
        new Error(tx('Informe um código de sala válido (ex.: MG-4829A).', 'Enter a valid room code (e.g. MG-4829A).'))
      );
    }
    if (!isWebRtcSupported()) {
      return Promise.reject(
        new Error(
          tx(
            'Este navegador ou dispositivo não suporta WebRTC para entrar em salas online.',
            'This browser or device does not support WebRTC to join online rooms.'
          )
        )
      );
    }

    return new Promise((resolve, reject) => {
      const peer = new Peer({
        debug: 0,
        config: {
          iceServers: buildIceServers(),
        },
      });
      this.peer = peer;
      let settled = false;
      let lostNotified = false;

      const failBeforeSettle = (msg: string) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        this.closeTransport();
        reject(new Error(msg));
      };

      const notifyLostAfterSettle = (msg: string) => {
        if (lostNotified) return;
        lostNotified = true;
        if (this.pingInterval !== null) {
          window.clearInterval(this.pingInterval);
          this.pingInterval = null;
        }
        if (settled && !this.manualClose) {
          this.callbacks.onDisconnected(msg);
        }
      };

      const timer = window.setTimeout(() => {
        failBeforeSettle(
          tx(
            `Tempo esgotado ao conectar na sala ${normalizedCode}. Confira o código ou se a rede bloqueou P2P.`,
            `Timed out connecting to room ${normalizedCode}. Check the code or if the network blocks P2P.`
          )
        );
      }, 14000);

      peer.on('open', () => {
        if (this.manualClose || settled) return;
        const conn = peer.connect(onlineCodeToPeerId(normalizedCode), {
          reliable: true,
        });
        this.dc = conn;

        const handleIncoming = (str: string) => {
          this.handleServerMessage(
            str,
            () => {
              if (!settled) {
                settled = true;
                window.clearTimeout(timer);
                resolve();
              }
            },
            (reason) => {
              if (!settled) {
                settled = true;
                window.clearTimeout(timer);
                this.closeTransport();
                reject(new Error(reason));
              } else {
                this.closeTransport();
              }
            }
          );
        };

        this.fastDc = createFastDataChannel(conn, handleIncoming);

        conn.on('open', () => {
          if (this.manualClose) return;
          this.sendRaw({
            type: 'join',
            name: params.name,
            sessionToken: params.sessionToken || '',
            preferredColor: params.preferredColor,
            weapon1: params.weapon1,
            isMobile: Boolean(params.isMobile),
          });
          if (this.pingInterval !== null) {
            window.clearInterval(this.pingInterval);
          }
          this.pingInterval = window.setInterval(() => {
            if (this.dc && this.dc.open) {
              this.sendRaw({ type: 'ping', ts: Date.now() }, true, true);
            }
          }, 1500);
          this.startWebRtcStatsPolling();
        });

        conn.on('data', (raw) => {
          const str = typeof raw === 'string' ? raw : JSON.stringify(raw);
          handleIncoming(str);
        });

        conn.on('close', () => {
          if (!settled) {
            failBeforeSettle(
              tx(`Não foi possível entrar na sala ${normalizedCode}.`, `Could not join room ${normalizedCode}.`)
            );
          } else {
            notifyLostAfterSettle(
              tx('Conexão online com o anfitrião foi perdida.', 'Online connection to the host was lost.')
            );
          }
        });

        conn.on('error', () => {
          if (!settled) {
            failBeforeSettle(
              tx(`Erro WebRTC ao conectar na sala ${normalizedCode}.`, `WebRTC error connecting to room ${normalizedCode}.`)
            );
          } else {
            notifyLostAfterSettle(
              tx('Conexão online com o anfitrião foi perdida.', 'Online connection to the host was lost.')
            );
          }
        });

        conn.on('iceStateChanged', (state) => {
          if (state === 'connected' || state === 'completed') {
            if (this.iceDisconnectTimer !== null) {
              window.clearTimeout(this.iceDisconnectTimer);
              this.iceDisconnectTimer = null;
            }
            this.startWebRtcStatsPolling();
            return;
          }
          if (state === 'disconnected' && settled) {
            if (this.iceDisconnectTimer === null) {
              this.iceDisconnectTimer = window.setTimeout(() => {
                this.iceDisconnectTimer = null;
                if (!this.manualClose) {
                  notifyLostAfterSettle(
                    tx('Conexão online com o anfitrião foi perdida.', 'Online connection to the host was lost.')
                  );
                }
              }, 8000);
            }
            return;
          }
          if (state === 'failed' || state === 'closed') {
            if (!settled) {
              failBeforeSettle(
                tx(
                  'A conexão P2P foi bloqueada pela rede/4G ou o anfitrião fechou a sala.',
                  'The P2P connection was blocked by the network/4G or the host closed the room.'
                )
              );
            } else {
              notifyLostAfterSettle(
                tx('Conexão online com o anfitrião foi perdida.', 'Online connection to the host was lost.')
              );
            }
          }
        });
      });

      peer.on('error', (err) => {
        const errType = (err as { type?: string })?.type || '';
        if (!settled) {
          if (errType === 'peer-unavailable') {
            failBeforeSettle(
              tx(
                `Sala ${normalizedCode} não encontrada ou já foi encerrada pelo anfitrião.`,
                `Room ${normalizedCode} was not found or was already closed by the host.`
              )
            );
            return;
          }
          if (errType === 'network' || errType === 'server-error' || errType === 'socket-error') {
            failBeforeSettle(
              tx(
                'Sem resposta do servidor de conexão online. Verifique sua internet.',
                'No response from the online connection server. Check your internet connection.'
              )
            );
            return;
          }
          failBeforeSettle(
            tx(`Não foi possível conectar à sala ${normalizedCode}.`, `Could not connect to room ${normalizedCode}.`)
          );
        }
      });
    });
  }

  public sendSlotUpdate(patch: {
    name?: string;
    colorId?: PlayerColorId;
    weapon1?: WeaponId;
    ready?: boolean;
    isMobile?: boolean;
  }) {
    this.sendRaw({ type: 'update_slot', ...patch });
  }

  public sendInput(frame: LanClientInputFrame, isHeartbeatOnly = false, forceReliable = false) {
    const hasDiscreteAction =
      forceReliable ||
      Boolean(frame.requestResync) ||
      (typeof frame.selectSlot === 'number' && frame.selectSlot >= 0 && frame.selectSlot <= 3);
    if (hasDiscreteAction) {
      this.sendRaw({ type: 'input', frame }, false, false);
      return;
    }
    this.sendRaw({ type: 'input', frame }, true, isHeartbeatOnly);
  }

  public disconnect(voluntary = true) {
    this.manualClose = true;
    if (voluntary) {
      saveLanReconnectInfo(null);
    }
    if (voluntary) {
      this.sendRaw({ type: 'leave' });
    }
    this.closeTransport();
  }
}

export function buildLanRoomToMatchSetup(room: LanRoomState): ReturnType<typeof getDefaultMatchSetup> {
  const base = getDefaultMatchSetup();
  const occupiedSlots = room.slots.filter((s) => s.occupied);
  const count = Math.max(2, Math.min(4, occupiedSlots.length)) as 2 | 3 | 4;
  const coopCharacters: [PlayerColorId, PlayerColorId, PlayerColorId, PlayerColorId] = [
    room.slots[0]?.colorId ?? 'red',
    room.slots[1]?.colorId ?? 'blue',
    room.slots[2]?.colorId ?? 'green',
    room.slots[3]?.colorId ?? 'gold',
  ];
  const coopWeapons: [WeaponId, WeaponId, WeaponId, WeaponId] = [
    normalizeInitialArmoryWeapon(room.slots[0]?.weapon1, 'starter'),
    normalizeRemoteArmoryWeapon(room.slots[1]?.weapon1, 'starter'),
    normalizeRemoteArmoryWeapon(room.slots[2]?.weapon1, 'starter'),
    normalizeRemoteArmoryWeapon(room.slots[3]?.weapon1, 'starter'),
  ];
  return {
    ...base,
    mode: 'coop',
    coopPlayerCount: count,
    coopCharacters,
    coopWeapons,
    friendlyFire: room.friendlyFire,
    durationMinutes: room.durationMinutes,
    seedText: room.seedText,
    modifiers: [...room.modifiers],
    selectedAreaId: room.map.source === 'campaign' ? room.map.areaId : base.selectedAreaId,
    selectedStage: room.map.source === 'campaign' ? room.map.stage : base.selectedStage,
  };
}
