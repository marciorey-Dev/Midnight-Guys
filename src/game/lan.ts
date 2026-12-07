import { getDefaultMatchSetup, PLAYER_COLORS } from './settings';
import {
  DiscoveredLanRoom,
  LanClientInputFrame,
  LanLobbySlot,
  LanMapSelection,
  LanRoomState,
  LanWorldSnapshot,
  MatchModifierId,
  PlayerColorId,
  WeaponId,
} from './types';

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
    throw new Error('Hospedagem LAN disponível apenas no aplicativo PC (.exe) ou Android (.apk).');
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
  weapon2: WeaponId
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
      name: isHost ? hostName : `Jogador ${idx + 1}`,
      colorId: isHost ? hostColor : otherColors[idx - 1] ?? ALL_COLORS[idx],
      weapon1: isHost ? weapon1 : 'starter',
      weapon2: isHost ? weapon2 : 'axe',
      isHost,
    };
  });
}

export function getSavedPlayerNickname(): string {
  if (typeof window === 'undefined') return 'Sobrevivente';
  try {
    const val = window.localStorage.getItem('midnight_guys_lan_nickname');
    if (val && val.trim().length > 0) return val.trim().slice(0, 14);
  } catch {
    // ignore storage failures
  }
  return 'Sobrevivente';
}

export function savePlayerNickname(name: string): string {
  const clean = (name || '').trim().slice(0, 14) || 'Sobrevivente';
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
  roomId: string;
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
    if (!parsed?.hostIp || !parsed?.wsPort || !parsed?.sessionToken) return null;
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
  private ws: WebSocket | null = null;
  private connToSlot = new Map<number, number>();
  private slotToConn = new Map<number, number>();
  private callbacks: LanHostCallbacks;
  private closed = false;

  constructor(initialRoom: LanRoomState, callbacks: LanHostCallbacks) {
    this.room = initialRoom;
    this.callbacks = callbacks;
  }

  public async start(): Promise<LanRoomState> {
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
          reject(new Error('Tempo esgotado ao iniciar relay local.'));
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
          reject(new Error('Erro no servidor WebSocket local.'));
        }
      };

      ws.onclose = () => {
        if (!this.closed) {
          this.callbacks.onError('Servidor LAN encerrado.');
        }
      };
    });

    return this.cloneRoom();
  }

  private cloneRoom(): LanRoomState {
    return {
      ...this.room,
      hostIps: [...this.room.hostIps],
      modifiers: [...this.room.modifiers],
      slots: this.room.slots.map((s) => ({ ...s })),
    };
  }

  private sendRelay(toConnId: number | null, payload: unknown) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        type: '__relay',
        toConnId,
        raw: JSON.stringify(payload),
      })
    );
  }

  private syncBeaconAndBroadcast() {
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
      this.sendRelay(connId, { type: 'pong', ts: msg.ts });
      return;
    }

    if (type === 'join') {
      const requestedToken = String(msg.sessionToken || '').trim();
      const playerName =
        String(msg.name || '')
          .trim()
          .slice(0, 14) || 'Amigo';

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
          reason: 'A partida já começou. Apenas jogadores que caíram podem reconectar.',
        });
        return;
      }

      const freeSlot = this.room.slots.find((s) => !s.isHost && !s.occupied);
      if (!freeSlot) {
        this.sendRelay(connId, {
          type: 'join_rejected',
          reason: 'A sala está cheia (4/4 jogadores).',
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
      freeSlot.weapon1 =
        typeof msg.weapon1 === 'string' ? (msg.weapon1 as WeaponId) : 'starter';
      freeSlot.weapon2 =
        typeof msg.weapon2 === 'string' ? (msg.weapon2 as WeaponId) : 'axe';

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
        this.callbacks.onClientInput(slot.playerId, frame);
      }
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
        slot.weapon1 = msg.weapon1 as WeaponId;
      }
      if (typeof msg.weapon2 === 'string') {
        slot.weapon2 = msg.weapon2 as WeaponId;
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
      slot.sessionToken = '';
      slot.name = `Jogador ${slot.playerId}`;
    } else {
      // Mid-match Wi-Fi drop: keep slot reserved and notify engine so character drops downed
      slot.connected = false;
      this.callbacks.onPlayerDisconnected(slot.playerId);
    }
    this.syncBeaconAndBroadcast();
  }

  public updateHostLobbyConfig(patch: {
    hostName?: string;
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
    hostWeapon2?: WeaponId;
  }) {
    if (patch.hostName !== undefined) {
      this.room.hostName = patch.hostName.trim().slice(0, 14) || 'Anfitrião';
      this.room.slots[0].name = this.room.hostName;
    }
    if (patch.gameMode !== undefined) this.room.gameMode = patch.gameMode;
    if (patch.battleAimPolicy !== undefined) this.room.battleAimPolicy = patch.battleAimPolicy;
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
    if (patch.hostWeapon1 !== undefined) this.room.slots[0].weapon1 = patch.hostWeapon1;
    if (patch.hostWeapon2 !== undefined) this.room.slots[0].weapon2 = patch.hostWeapon2;
    this.syncBeaconAndBroadcast();
  }

  public kickSlot(slotIndex: number) {
    if (slotIndex <= 0 || slotIndex > 3) return;
    const slot = this.room.slots[slotIndex];
    if (!slot || !slot.occupied) return;
    const connId = this.slotToConn.get(slotIndex);
    if (connId !== undefined) {
      this.sendRelay(connId, { type: 'kicked', reason: 'Removido pelo anfitrião.' });
      this.connToSlot.delete(connId);
      this.slotToConn.delete(slotIndex);
    }
    slot.occupied = false;
    slot.connected = false;
    slot.ready = false;
    slot.sessionToken = '';
    slot.name = `Jogador ${slot.playerId}`;
    this.syncBeaconAndBroadcast();
  }

  public beginMatchBroadcast() {
    this.room.inMatch = true;
    this.syncBeaconAndBroadcast();
    this.sendRelay(null, { type: 'match_start', room: this.cloneRoom() });
  }

  public broadcastWorldSnapshot(snapshot: LanWorldSnapshot, targetConnId: number | null = null) {
    this.sendRelay(targetConnId, { type: 'snapshot', snapshot });
  }

  public returnToLobbyBroadcast() {
    this.room.inMatch = false;
    for (const s of this.room.slots) {
      if (!s.isHost) {
        if (!s.connected) {
          s.occupied = false;
          s.sessionToken = '';
          s.name = `Jogador ${s.playerId}`;
        }
        s.ready = false;
      }
    }
    this.syncBeaconAndBroadcast();
    this.sendRelay(null, { type: 'return_lobby', room: this.cloneRoom() });
  }

  public async close() {
    this.closed = true;
    this.sendRelay(null, { type: 'room_closed', reason: 'O anfitrião encerrou a sala.' });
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
  onReturnLobby: (room: LanRoomState) => void;
  onPingUpdate: (pingMs: number) => void;
  onDisconnected: (reason: string) => void;
}

export class LanClientSession {
  private ws: WebSocket | null = null;
  private hostIp: string;
  private wsPort: number;
  private callbacks: LanClientCallbacks;
  private pingInterval: number | null = null;
  private manualClose = false;

  constructor(hostIp: string, wsPort: number, callbacks: LanClientCallbacks) {
    this.hostIp = hostIp;
    this.wsPort = wsPort;
    this.callbacks = callbacks;
  }

  public connect(params: {
    name: string;
    sessionToken?: string;
    preferredColor?: PlayerColorId;
    weapon1?: WeaponId;
    weapon2?: WeaponId;
  }): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://${this.hostIp}:${this.wsPort}`);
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
          reject(new Error(`Sem resposta de ${this.hostIp}:${this.wsPort}. Confira o Wi-Fi/Hotspot.`));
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
            weapon2: params.weapon2,
          })
        );
        this.pingInterval = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
          }
        }, 2000);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
          const type = String(msg.type || '');
          if (type === 'welcome') {
            if (!settled) {
              settled = true;
              window.clearTimeout(timer);
              resolve();
            }
            const room = msg.room as LanRoomState;
            const assignedPlayerId = Number(msg.assignedPlayerId);
            const token = String(msg.sessionToken || '');
            saveLanReconnectInfo({
              roomId: room.roomId,
              hostName: room.hostName,
              hostIp: this.hostIp,
              wsPort: this.wsPort,
              sessionToken: token,
              savedAt: Date.now(),
            });
            this.callbacks.onWelcome(room, assignedPlayerId, token);
          } else if (type === 'join_rejected') {
            const reason = String(msg.reason || 'Entrada recusada pelo anfitrião.');
            if (!settled) {
              settled = true;
              window.clearTimeout(timer);
              reject(new Error(reason));
            }
            this.manualClose = true;
            ws.close();
          } else if (type === 'room_state') {
            this.callbacks.onRoomUpdate(msg.room as LanRoomState);
          } else if (type === 'match_start') {
            this.callbacks.onMatchStart(msg.room as LanRoomState);
          } else if (type === 'snapshot') {
            this.callbacks.onSnapshot(msg.snapshot as LanWorldSnapshot);
          } else if (type === 'return_lobby') {
            this.callbacks.onReturnLobby(msg.room as LanRoomState);
          } else if (type === 'pong') {
            const sentTs = Number(msg.ts || 0);
            if (sentTs > 0) {
              this.callbacks.onPingUpdate(Math.max(1, Date.now() - sentTs));
            }
          } else if (type === 'kicked' || type === 'room_closed') {
            this.manualClose = true;
            if (type === 'room_closed') {
              saveLanReconnectInfo(null);
            }
            this.callbacks.onDisconnected(String(msg.reason || 'Conexão encerrada.'));
            ws.close();
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          reject(new Error(`Não foi possível conectar em ${this.hostIp}:${this.wsPort}.`));
        }
      };

      ws.onclose = () => {
        if (this.pingInterval !== null) {
          window.clearInterval(this.pingInterval);
          this.pingInterval = null;
        }
        if (settled && !this.manualClose) {
          this.callbacks.onDisconnected('Conexão Wi-Fi com o anfitrião foi perdida.');
        }
      };
    });
  }

  public sendSlotUpdate(patch: {
    name?: string;
    colorId?: PlayerColorId;
    weapon1?: WeaponId;
    weapon2?: WeaponId;
    ready?: boolean;
  }) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'update_slot', ...patch }));
  }

  public sendInput(frame: LanClientInputFrame) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'input', frame }));
  }

  public disconnect(voluntary = true) {
    this.manualClose = true;
    if (voluntary) {
      saveLanReconnectInfo(null);
    }
    if (this.pingInterval !== null) {
      window.clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    if (this.ws) {
      try {
        if (voluntary && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'leave' }));
        }
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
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
    room.slots[0]?.weapon1 ?? 'starter',
    room.slots[1]?.weapon1 ?? 'starter',
    room.slots[2]?.weapon1 ?? 'starter',
    room.slots[3]?.weapon1 ?? 'starter',
  ];
  const coopWeapons2: [WeaponId, WeaponId, WeaponId, WeaponId] = [
    room.slots[0]?.weapon2 ?? 'axe',
    room.slots[1]?.weapon2 ?? 'axe',
    room.slots[2]?.weapon2 ?? 'axe',
    room.slots[3]?.weapon2 ?? 'axe',
  ];
  return {
    ...base,
    mode: 'coop',
    coopPlayerCount: count,
    coopCharacters,
    coopWeapons,
    coopWeapons2,
    friendlyFire: room.friendlyFire,
    durationMinutes: room.durationMinutes,
    seedText: room.seedText,
    modifiers: [...room.modifiers],
    selectedAreaId: room.map.source === 'campaign' ? room.map.areaId : base.selectedAreaId,
    selectedStage: room.map.source === 'campaign' ? room.map.stage : base.selectedStage,
  };
}
