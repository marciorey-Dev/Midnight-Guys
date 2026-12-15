use futures_util::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::net::{IpAddr, SocketAddr, UdpSocket as StdUdpSocket};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::net::{TcpListener, UdpSocket};
use tokio::sync::{mpsc, watch, Mutex as AsyncMutex, Notify, RwLock};
use tokio_tungstenite::tungstenite::Message;

const DEFAULT_WS_PORT_START: u16 = 7777;
const DEFAULT_WS_PORT_END: u16 = 7790;
const DISCOVERY_PORT: u16 = 7778;
const DISCOVER_PROBE: &[u8] = b"MIDNIGHT_GUYS_DISCOVER";
const ROOM_PREFIX: &str = "MIDNIGHT_GUYS_ROOM:";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LanHostMetaInput {
    pub room_id: String,
    pub host_name: String,
    pub map_title: String,
    pub scenario: String,
    pub player_count: u8,
    pub max_players: u8,
    pub in_match: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LanHostBeacon {
    pub room_id: String,
    pub host_name: String,
    pub map_title: String,
    pub scenario: String,
    pub player_count: u8,
    pub max_players: u8,
    pub in_match: bool,
    pub ws_port: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LanHostStarted {
    pub room_id: String,
    pub host_ips: Vec<String>,
    pub ws_port: u16,
    pub discovery_port: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscoveredLanRoom {
    pub room_id: String,
    pub host_name: String,
    pub host_ip: String,
    pub ws_port: u16,
    pub map_title: String,
    pub scenario: String,
    pub player_count: u8,
    pub max_players: u8,
    pub in_match: bool,
}

struct HostRuntime {
    shutdown_tx: watch::Sender<bool>,
    meta: Arc<RwLock<LanHostBeacon>>,
}

pub struct LanManager {
    host: Mutex<Option<HostRuntime>>,
}

impl LanManager {
    pub fn new() -> Self {
        Self {
            host: Mutex::new(None),
        }
    }
}

struct ClientPipe {
    reliable_tx: mpsc::UnboundedSender<Message>,
    latest_snapshot: Arc<Mutex<Option<Message>>>,
    snapshot_notify: Arc<Notify>,
}

impl ClientPipe {
    fn send_reliable(&self, msg: Message) {
        let _ = self.reliable_tx.send(msg);
    }

    fn send_snapshot_drop_oldest(&self, msg: Message) {
        if let Ok(mut slot) = self.latest_snapshot.lock() {
            *slot = Some(msg);
        }
        self.snapshot_notify.notify_one();
    }
}

struct RelayHub {
    host_tx: Option<mpsc::UnboundedSender<Message>>,
    clients: HashMap<u64, ClientPipe>,
    next_conn_id: u64,
}

impl RelayHub {
    fn new() -> Self {
        Self {
            host_tx: None,
            clients: HashMap::new(),
            next_conn_id: 1,
        }
    }
}

pub fn collect_local_lan_ips() -> Vec<String> {
    let mut ips = Vec::new();
    let probes = [
        "192.168.43.1:80",
        "192.168.137.1:80",
        "192.168.1.1:80",
        "192.168.0.1:80",
        "10.0.0.1:80",
        "172.16.0.1:80",
        "1.1.1.1:80",
    ];
    for target in probes {
        if let Ok(sock) = StdUdpSocket::bind("0.0.0.0:0") {
            if sock.connect(target).is_ok() {
                if let Ok(addr) = sock.local_addr() {
                    if let IpAddr::V4(v4) = addr.ip() {
                        if !v4.is_loopback() && !v4.is_unspecified() {
                            let s = v4.to_string();
                            if !ips.contains(&s) {
                                ips.push(s);
                            }
                        }
                    }
                }
            }
        }
    }
    ips
}

fn broadcast_targets_for_ips(local_ips: &[String]) -> Vec<String> {
    let mut targets = vec![
        format!("255.255.255.255:{}", DISCOVERY_PORT),
        format!("192.168.43.1:{}", DISCOVERY_PORT),
        format!("192.168.43.255:{}", DISCOVERY_PORT),
        format!("192.168.137.255:{}", DISCOVERY_PORT),
    ];
    for ip in local_ips {
        let parts: Vec<&str> = ip.split('.').collect();
        if parts.len() == 4 {
            let bcast = format!("{}.{}.{}.255:{}", parts[0], parts[1], parts[2], DISCOVERY_PORT);
            if !targets.contains(&bcast) {
                targets.push(bcast);
            }
        }
    }
    targets
}

#[tauri::command]
pub fn get_local_lan_ips() -> Vec<String> {
    collect_local_lan_ips()
}

#[tauri::command]
pub async fn start_lan_host(
    state: tauri::State<'_, LanManager>,
    meta: LanHostMetaInput,
) -> Result<LanHostStarted, String> {
    // Stop any existing host instance cleanly before binding new sockets
    if let Ok(mut guard) = state.host.lock() {
        if let Some(prev) = guard.take() {
            let _ = prev.shutdown_tx.send(true);
        }
    }
    tokio::time::sleep(Duration::from_millis(60)).await;

    let mut listener_opt: Option<TcpListener> = None;
    for port in DEFAULT_WS_PORT_START..=DEFAULT_WS_PORT_END {
        if port == DISCOVERY_PORT {
            continue;
        }
        if let Ok(l) = TcpListener::bind(("0.0.0.0", port)).await {
            listener_opt = Some(l);
            break;
        }
    }
    let listener = match listener_opt {
        Some(l) => l,
        None => TcpListener::bind(("0.0.0.0", 0))
            .await
            .map_err(|e| format!("Falha ao abrir porta TCP para sala LAN: {}", e))?,
    };
    let ws_port = listener
        .local_addr()
        .map_err(|e| format!("Falha ao ler porta local: {}", e))?
        .port();

    let host_ips = collect_local_lan_ips();
    let beacon = Arc::new(RwLock::new(LanHostBeacon {
        room_id: meta.room_id.clone(),
        host_name: meta.host_name,
        map_title: meta.map_title,
        scenario: meta.scenario,
        player_count: meta.player_count,
        max_players: meta.max_players,
        in_match: meta.in_match,
        ws_port,
    }));

    let (shutdown_tx, mut shutdown_rx_ws) = watch::channel(false);
    let mut shutdown_rx_udp = shutdown_tx.subscribe();

    let hub = Arc::new(AsyncMutex::new(RelayHub::new()));

    // Spawn WebSocket relay accept loop
    let hub_ws = Arc::clone(&hub);
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::select! {
                _ = shutdown_rx_ws.changed() => {
                    if *shutdown_rx_ws.borrow() {
                        break;
                    }
                }
                accept_res = listener.accept() => {
                    match accept_res {
                        Ok((stream, _addr)) => {
                            let _ = stream.set_nodelay(true);
                            let hub_conn = Arc::clone(&hub_ws);
                            let mut conn_shutdown = shutdown_rx_ws.clone();
                            tauri::async_runtime::spawn(async move {
                                let ws_stream = match tokio_tungstenite::accept_async(stream).await {
                                    Ok(ws) => ws,
                                    Err(_) => return,
                                };
                                let (mut ws_sink, mut ws_read) = ws_stream.split();
                                let (tx, mut rx) = mpsc::unbounded_channel::<Message>();
                                let latest_snapshot = Arc::new(Mutex::new(None::<Message>));
                                let snapshot_notify = Arc::new(Notify::new());
                                let writer_latest = Arc::clone(&latest_snapshot);
                                let writer_notify = Arc::clone(&snapshot_notify);
                                let mut writer_shutdown = conn_shutdown.clone();

                                let writer_task = tauri::async_runtime::spawn(async move {
                                    let mut ping_tick = tokio::time::interval(Duration::from_secs(4));
                                    ping_tick.tick().await;
                                    loop {
                                        tokio::select! {
                                            biased;
                                            _ = writer_shutdown.changed() => {
                                                if *writer_shutdown.borrow() {
                                                    break;
                                                }
                                            }
                                            maybe_msg = rx.recv() => {
                                                match maybe_msg {
                                                    Some(msg) => {
                                                        if ws_sink.send(msg).await.is_err() {
                                                            break;
                                                        }
                                                    }
                                                    None => break,
                                                }
                                            }
                                            _ = writer_notify.notified() => {
                                                let snap_msg = writer_latest.lock().ok().and_then(|mut s| s.take());
                                                if let Some(msg) = snap_msg {
                                                    if ws_sink.send(msg).await.is_err() {
                                                        break;
                                                    }
                                                }
                                            }
                                            _ = ping_tick.tick() => {
                                                if ws_sink.send(Message::Ping(Vec::new().into())).await.is_err() {
                                                    break;
                                                }
                                            }
                                        }
                                    }
                                });

                                let mut is_host = false;
                                let mut assigned_conn_id: Option<u64> = None;

                                loop {
                                    tokio::select! {
                                        _ = conn_shutdown.changed() => {
                                            if *conn_shutdown.borrow() {
                                                break;
                                            }
                                        }
                                        next_msg = ws_read.next() => {
                                            let msg = match next_msg {
                                                Some(Ok(m)) => m,
                                                _ => break,
                                            };
                                            if msg.is_close() {
                                                break;
                                            }
                                            if let Message::Text(raw_text) = msg {
                                                let text = raw_text.as_str();
                                                if !is_host && assigned_conn_id.is_none() {
                                                    if text.contains("\"__host_register\"") {
                                                        is_host = true;
                                                        {
                                                            let mut guard = hub_conn.lock().await;
                                                            guard.host_tx = Some(tx.clone());
                                                        }
                                                        let _ = tx.send(Message::text(r#"{"type":"__host_registered"}"#));
                                                        continue;
                                                    }
                                                    let mut guard = hub_conn.lock().await;
                                                    let cid = guard.next_conn_id;
                                                    guard.next_conn_id += 1;
                                                    guard.clients.insert(
                                                        cid,
                                                        ClientPipe {
                                                            reliable_tx: tx.clone(),
                                                            latest_snapshot: Arc::clone(&latest_snapshot),
                                                            snapshot_notify: Arc::clone(&snapshot_notify),
                                                        },
                                                    );
                                                    assigned_conn_id = Some(cid);
                                                }

                                                if is_host {
                                                    // Fast zero-parse prefix routing for hot-path LAN traffic
                                                    if let Some(payload) = text.strip_prefix("R:") {
                                                        if !payload.is_empty() {
                                                            let guard = hub_conn.lock().await;
                                                            for pipe in guard.clients.values() {
                                                                pipe.send_snapshot_drop_oldest(Message::text(payload.to_string()));
                                                            }
                                                        }
                                                    } else if let Some(payload) = text.strip_prefix("C:") {
                                                        if !payload.is_empty() {
                                                            let guard = hub_conn.lock().await;
                                                            for pipe in guard.clients.values() {
                                                                pipe.send_reliable(Message::text(payload.to_string()));
                                                            }
                                                        }
                                                    } else if let Some(rest) = text.strip_prefix("T:") {
                                                        if let Some((cid_str, payload)) = rest.split_once('|') {
                                                            if let Ok(target_id) = cid_str.parse::<u64>() {
                                                                if !payload.is_empty() {
                                                                    let guard = hub_conn.lock().await;
                                                                    if let Some(pipe) = guard.clients.get(&target_id) {
                                                                        pipe.send_reliable(Message::text(payload.to_string()));
                                                                    }
                                                                }
                                                            }
                                                        }
                                                    } else if let Ok(v) = serde_json::from_str::<serde_json::Value>(text) {
                                                        // Legacy __relay JSON envelope fallback
                                                        if v.get("type").and_then(|t| t.as_str()) == Some("__relay") {
                                                            let raw_payload = v
                                                                .get("raw")
                                                                .and_then(|r| r.as_str())
                                                                .unwrap_or("")
                                                                .to_string();
                                                            if raw_payload.is_empty() {
                                                                continue;
                                                            }
                                                            let to_conn = v.get("toConnId").and_then(|id| id.as_u64());
                                                            let guard = hub_conn.lock().await;
                                                            if let Some(target_id) = to_conn {
                                                                if let Some(pipe) = guard.clients.get(&target_id) {
                                                                    pipe.send_reliable(Message::text(raw_payload));
                                                                }
                                                            } else {
                                                                for pipe in guard.clients.values() {
                                                                    pipe.send_reliable(Message::text(raw_payload.clone()));
                                                                }
                                                            }
                                                        }
                                                    }
                                                } else if let Some(cid) = assigned_conn_id {
                                                    let forwarded = serde_json::json!({
                                                        "type": "__client_msg",
                                                        "connId": cid,
                                                        "raw": text
                                                    })
                                                    .to_string();
                                                    let guard = hub_conn.lock().await;
                                                    if let Some(host_tx) = &guard.host_tx {
                                                        let _ = host_tx.send(Message::text(forwarded));
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }

                                {
                                    let mut guard = hub_conn.lock().await;
                                    if is_host {
                                        guard.host_tx = None;
                                    } else if let Some(cid) = assigned_conn_id {
                                        guard.clients.remove(&cid);
                                        if let Some(host_tx) = &guard.host_tx {
                                            let note = serde_json::json!({
                                                "type": "__client_disconnected",
                                                "connId": cid
                                            })
                                            .to_string();
                                            let _ = host_tx.send(Message::text(note));
                                        }
                                    }
                                }
                                drop(tx);
                                let _ = writer_task.await;
                            });
                        }
                        Err(_) => {
                            tokio::time::sleep(Duration::from_millis(20)).await;
                        }
                    }
                }
            }
        }
    });

    // Spawn UDP discovery beacon + responder loop (best-effort; non-fatal if port 7778 is busy)
    let beacon_udp = Arc::clone(&beacon);
    let local_ips_udp = host_ips.clone();
    tauri::async_runtime::spawn(async move {
        let sock = match UdpSocket::bind(("0.0.0.0", DISCOVERY_PORT)).await {
            Ok(s) => s,
            Err(_) => return,
        };
        let _ = sock.set_broadcast(true);
        let targets = broadcast_targets_for_ips(&local_ips_udp);
        let mut buf = [0u8; 512];
        let mut tick = tokio::time::interval(Duration::from_millis(1200));

        loop {
            tokio::select! {
                _ = shutdown_rx_udp.changed() => {
                    if *shutdown_rx_udp.borrow() {
                        break;
                    }
                }
                _ = tick.tick() => {
                    let meta_snap = beacon_udp.read().await.clone();
                    if let Ok(json) = serde_json::to_string(&meta_snap) {
                        let msg = format!("{}{}", ROOM_PREFIX, json);
                        for tgt in &targets {
                            let _ = sock.send_to(msg.as_bytes(), tgt).await;
                        }
                    }
                }
                recv_res = sock.recv_from(&mut buf) => {
                    if let Ok((len, src_addr)) = recv_res {
                        let data = &buf[..len];
                        if data.starts_with(DISCOVER_PROBE) {
                            let meta_snap = beacon_udp.read().await.clone();
                            if let Ok(json) = serde_json::to_string(&meta_snap) {
                                let msg = format!("{}{}", ROOM_PREFIX, json);
                                let _ = sock.send_to(msg.as_bytes(), src_addr).await;
                            }
                        }
                    }
                }
            }
        }
    });

    if let Ok(mut guard) = state.host.lock() {
        *guard = Some(HostRuntime {
            shutdown_tx,
            meta: beacon,
        });
    }

    Ok(LanHostStarted {
        room_id: meta.room_id,
        host_ips,
        ws_port,
        discovery_port: DISCOVERY_PORT,
    })
}

#[tauri::command]
pub async fn update_lan_host_meta(
    state: tauri::State<'_, LanManager>,
    meta: LanHostMetaInput,
) -> Result<(), String> {
    let beacon_opt = if let Ok(guard) = state.host.lock() {
        guard.as_ref().map(|h| Arc::clone(&h.meta))
    } else {
        None
    };

    if let Some(beacon) = beacon_opt {
        let mut w = beacon.write().await;
        w.room_id = meta.room_id;
        w.host_name = meta.host_name;
        w.map_title = meta.map_title;
        w.scenario = meta.scenario;
        w.player_count = meta.player_count;
        w.max_players = meta.max_players;
        w.in_match = meta.in_match;
    }
    Ok(())
}

#[tauri::command]
pub fn stop_lan_host(state: tauri::State<'_, LanManager>) -> Result<(), String> {
    if let Ok(mut guard) = state.host.lock() {
        if let Some(host) = guard.take() {
            let _ = host.shutdown_tx.send(true);
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn discover_lan_hosts(timeout_ms: Option<u64>) -> Result<Vec<DiscoveredLanRoom>, String> {
    let wait_ms = timeout_ms.unwrap_or(750).clamp(250, 2500);
    let rooms = tokio::task::spawn_blocking(move || {
        let mut found: HashMap<String, DiscoveredLanRoom> = HashMap::new();
        let sock = match StdUdpSocket::bind("0.0.0.0:0") {
            Ok(s) => s,
            Err(_) => return Vec::new(),
        };
        let _ = sock.set_broadcast(true);
        let _ = sock.set_read_timeout(Some(Duration::from_millis(120)));

        let local_ips = collect_local_lan_ips();
        let targets = broadcast_targets_for_ips(&local_ips);
        for tgt in &targets {
            let _ = sock.send_to(DISCOVER_PROBE, tgt);
        }

        let start = Instant::now();
        let mut buf = [0u8; 2048];
        let mut resent = false;

        while start.elapsed() < Duration::from_millis(wait_ms) {
            if !resent && start.elapsed() >= Duration::from_millis(wait_ms / 2) {
                resent = true;
                for tgt in &targets {
                    let _ = sock.send_to(DISCOVER_PROBE, tgt);
                }
            }
            match sock.recv_from(&mut buf) {
                Ok((len, src_addr)) => {
                    if let Ok(text) = std::str::from_utf8(&buf[..len]) {
                        if let Some(json_str) = text.strip_prefix(ROOM_PREFIX) {
                            if let Ok(beacon) = serde_json::from_str::<LanHostBeacon>(json_str) {
                                let host_ip = match src_addr {
                                    SocketAddr::V4(v4) => {
                                        if v4.ip().is_loopback() {
                                            local_ips
                                                .first()
                                                .cloned()
                                                .unwrap_or_else(|| "127.0.0.1".to_string())
                                        } else {
                                            v4.ip().to_string()
                                        }
                                    }
                                    SocketAddr::V6(v6) => v6.ip().to_string(),
                                };
                                let key = format!("{}:{}", beacon.room_id, host_ip);
                                found.insert(
                                    key,
                                    DiscoveredLanRoom {
                                        room_id: beacon.room_id,
                                        host_name: beacon.host_name,
                                        host_ip,
                                        ws_port: beacon.ws_port,
                                        map_title: beacon.map_title,
                                        scenario: beacon.scenario,
                                        player_count: beacon.player_count,
                                        max_players: beacon.max_players,
                                        in_match: beacon.in_match,
                                    },
                                );
                            }
                        }
                    }
                }
                Err(_) => continue,
            }
        }

        let mut list: Vec<DiscoveredLanRoom> = found.into_values().collect();
        list.sort_by(|a, b| a.host_name.cmp(&b.host_name));
        list
    })
    .await
    .map_err(|e| format!("Erro ao buscar salas na rede: {}", e))?;

    Ok(rooms)
}
