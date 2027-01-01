import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { WorldEngine } from './src/server/worldEngine';
import type { DevicePlatform, ServerEvent } from './src/shared/types';

const PORT = 3000;
const app = express();
app.use(express.json());

const engine = new WorldEngine();

interface ClientSocket {
  ws: WebSocket;
  commanderId: string | null;
  device: DevicePlatform;
}

const clients = new Set<ClientSocket>();

function send(ws: WebSocket, event: ServerEvent) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  }
}

function broadcast(event: ServerEvent, predicate?: (client: ClientSocket) => boolean) {
  const payload = JSON.stringify(event);
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN && (!predicate || predicate(client))) {
      client.ws.send(payload);
    }
  }
}

function broadcastSnapshot() {
  broadcast({ type: 'world:snapshot', snapshot: engine.getSnapshot() });
}

function syncCommanderSocket(commanderId: string) {
  const commander = engine.getCommander(commanderId);
  if (!commander) return;
  broadcast({ type: 'commander:self', commander }, (c) => c.commanderId === commanderId);
}

// REST API routes for initial commander onboarding & cross-device sync
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, online: engine.getOnlinePresence().length });
});

app.get('/api/world', (_req, res) => {
  res.json(engine.getSnapshot());
});

app.post('/api/commander/create', (req, res) => {
  const { name, nationId, device } = req.body ?? {};
  const commander = engine.createCommander(
    typeof name === 'string' ? name : 'Commander',
    typeof nationId === 'string' ? nationId : 'vanguard',
    device === 'mobile' ? 'mobile' : 'desktop'
  );
  broadcastSnapshot();
  res.json({ commander });
});

app.post('/api/commander/sync', (req, res) => {
  const { syncCode, device } = req.body ?? {};
  if (typeof syncCode !== 'string' || !syncCode.trim()) {
    res.status(400).json({ error: 'Enter a valid Commander Sync Code.' });
    return;
  }
  const commander = engine.syncCommanderByCode(syncCode, device === 'mobile' ? 'mobile' : 'desktop');
  if (!commander) {
    res.status(404).json({ error: 'No commander found for that Sync Code.' });
    return;
  }
  res.json({ commander });
});

app.get('/api/commander/:id', (req, res) => {
  const commander = engine.getCommander(req.params.id);
  if (!commander) {
    res.status(404).json({ error: 'Commander not found.' });
    return;
  }
  res.json({ commander });
});

async function startServer() {
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const client: ClientSocket = { ws, commanderId: null, device: 'desktop' };
    clients.add(client);

    // Immediately send world snapshot so visitors can inspect the live globe
    send(ws, { type: 'world:snapshot', snapshot: engine.getSnapshot() });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = msg.type;
      if (type === 'auth') {
        const commanderId = typeof msg.commanderId === 'string' ? msg.commanderId : '';
        const device: DevicePlatform = msg.device === 'mobile' ? 'mobile' : 'desktop';
        const cmd = engine.getCommander(commanderId);
        if (!cmd) {
          send(ws, { type: 'toast', level: 'error', message: 'Commander session expired. Please create or sync a profile.' });
          return;
        }
        client.commanderId = commanderId;
        client.device = device;
        engine.setOnline(commanderId, device, null);
        send(ws, { type: 'commander:self', commander: cmd });
        send(ws, { type: 'world:snapshot', snapshot: engine.getSnapshot() });
        broadcast({ type: 'presence:update', onlineCommanders: engine.getOnlinePresence() });
        return;
      }

      if (!client.commanderId) {
        send(ws, { type: 'toast', level: 'error', message: 'Deploy a Commander profile first.' });
        return;
      }
      const cid = client.commanderId;

      if (type === 'presence:battle') {
        const activeBattleId = typeof msg.battleId === 'string' ? msg.battleId : null;
        engine.setOnline(cid, client.device, activeBattleId);
        broadcast({ type: 'presence:update', onlineCommanders: engine.getOnlinePresence() });
        return;
      }

      if (type === 'commander:refresh') {
        syncCommanderSocket(cid);
        return;
      }

      if (type === 'battle:start') {
        const res = engine.startBattle(cid, String(msg.regionId ?? ''));
        if (!res.ok) {
          send(ws, { type: 'toast', level: 'error', message: res.error || 'Cannot start battle.' });
        } else {
          syncCommanderSocket(cid);
          broadcastSnapshot();
          broadcast({ type: 'toast', level: 'info', message: `Frontline battle opened in ${res.battle?.regionId.replace('_', ' ')}!` });
        }
        return;
      }

      if (type === 'battle:action') {
        const actionType =
          msg.actionType === 'barrage' || msg.actionType === 'fortify' ? msg.actionType : 'strike';
        const res = engine.performBattleAction(cid, String(msg.battleId ?? ''), actionType);
        if (!res.ok || !res.commander || !res.strike) {
          send(ws, { type: 'toast', level: 'error', message: res.error || 'Action failed.' });
          return;
        }
        send(ws, { type: 'commander:self', commander: res.commander });
        if (res.ended) {
          broadcast({ type: 'battle:ended', ...res.ended });
          broadcastSnapshot();
        } else if (res.battle) {
          const region = engine.getSnapshot().regions.find((r) => r.id === res.battle!.regionId);
          broadcast({
            type: 'battle:strike',
            battleId: res.battle.id,
            strike: res.strike,
            progress: res.battle.progress,
            attackerDamage: res.battle.attackerDamage,
            defenderDamage: res.battle.defenderDamage,
            fortification: region?.fortification ?? 50,
          });
          broadcast({ type: 'battle:updated', battle: res.battle });
        }
        return;
      }

      if (type === 'commander:eat_ration') {
        const res = engine.eatRation(cid);
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Failed.' });
        else if (res.commander) send(ws, { type: 'commander:self', commander: res.commander });
        return;
      }

      if (type === 'commander:allocate_skill') {
        const res = engine.allocateSkill(cid, msg.skill as 'firepower' | 'precision' | 'evasion' | 'logistics' | 'endurance');
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Failed.' });
        else if (res.commander) send(ws, { type: 'commander:self', commander: res.commander });
        return;
      }

      if (type === 'commander:equip') {
        const res = engine.equipGear(cid, String(msg.gearId ?? ''));
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Failed.' });
        else if (res.commander) send(ws, { type: 'commander:self', commander: res.commander });
        return;
      }

      if (type === 'commander:dismantle') {
        const res = engine.dismantleGear(cid, String(msg.gearId ?? ''));
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Failed.' });
        else if (res.commander) {
          send(ws, { type: 'commander:self', commander: res.commander });
          send(ws, { type: 'toast', level: 'success', message: 'Gear dismantled for Titanium & Credits.' });
        }
        return;
      }

      if (type === 'craft:gear') {
        const res = engine.craftGear(
          cid,
          msg.slot as 'helmet' | 'armor' | 'weapon' | 'boots',
          msg.rarity as 'common' | 'rare' | 'epic'
        );
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Craft failed.' });
        else if (res.commander) {
          send(ws, { type: 'commander:self', commander: res.commander });
          send(ws, { type: 'toast', level: 'success', message: 'Crafted new tactical gear into your Armory.' });
        }
        return;
      }

      if (type === 'mission:claim') {
        const res = engine.claimMission(cid, String(msg.missionId ?? ''));
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Cannot claim.' });
        else if (res.commander) {
          send(ws, { type: 'commander:self', commander: res.commander });
          send(ws, { type: 'toast', level: 'success', message: 'Mission reward collected!' });
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'company:build') {
        const res = engine.buildCompany(cid, msg.companyType as never, String(msg.regionId ?? ''));
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Failed.' });
        else if (res.commander) {
          send(ws, { type: 'commander:self', commander: res.commander });
          send(ws, { type: 'toast', level: 'success', message: 'Company constructed and operational!' });
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'company:collect') {
        const res = engine.collectCompany(cid, String(msg.companyId ?? ''));
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Not ready.' });
        else if (res.commander) {
          send(ws, { type: 'commander:self', commander: res.commander });
          send(ws, { type: 'toast', level: 'success', message: `Collected +${res.amount} ${res.itemKey?.toUpperCase()}.` });
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'company:upgrade') {
        const res = engine.upgradeCompany(cid, String(msg.companyId ?? ''), msg.kind === 'automation' ? 'automation' : 'level');
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Upgrade failed.' });
        else if (res.commander) {
          send(ws, { type: 'commander:self', commander: res.commander });
          send(ws, { type: 'toast', level: 'success', message: 'Company upgraded!' });
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'market:list') {
        const res = engine.createMarketListing(cid, {
          itemType: msg.itemType as 'resource' | 'consumable' | 'gear',
          itemKey: String(msg.itemKey ?? ''),
          quantity: Number(msg.quantity ?? 1),
          unitPrice: Number(msg.unitPrice ?? 10),
          gearId: typeof msg.gearId === 'string' ? msg.gearId : undefined,
        });
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Listing failed.' });
        else if (res.commander) {
          send(ws, { type: 'commander:self', commander: res.commander });
          send(ws, { type: 'toast', level: 'success', message: 'Order posted to Global Exchange.' });
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'market:buy') {
        const res = engine.buyMarketListing(cid, String(msg.listingId ?? ''), Number(msg.quantity ?? 1));
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Purchase failed.' });
        else if (res.commander) {
          send(ws, { type: 'commander:self', commander: res.commander });
          if (res.sellerId) syncCommanderSocket(res.sellerId);
          send(ws, { type: 'toast', level: 'success', message: 'Purchase complete!' });
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'market:cancel') {
        const res = engine.cancelMarketListing(cid, String(msg.listingId ?? ''));
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Cancel failed.' });
        else if (res.commander) {
          send(ws, { type: 'commander:self', commander: res.commander });
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'mu:create') {
        const res = engine.createMilitaryUnit(
          cid,
          String(msg.name ?? ''),
          String(msg.tag ?? ''),
          String(msg.description ?? '')
        );
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Failed.' });
        else if (res.commander) {
          send(ws, { type: 'commander:self', commander: res.commander });
          send(ws, { type: 'toast', level: 'success', message: `Military Unit [${res.mu?.tag}] formed!` });
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'mu:join') {
        const res = engine.joinMilitaryUnit(cid, String(msg.muId ?? ''));
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Failed.' });
        else if (res.commander) {
          send(ws, { type: 'commander:self', commander: res.commander });
          send(ws, { type: 'toast', level: 'success', message: 'Joined Military Unit!' });
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'mu:leave') {
        const res = engine.leaveMilitaryUnit(cid);
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Failed.' });
        else if (res.commander) {
          send(ws, { type: 'commander:self', commander: res.commander });
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'mu:set_rally') {
        const res = engine.setMuRally(cid, typeof msg.regionId === 'string' ? msg.regionId : null);
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Failed.' });
        else {
          send(ws, { type: 'toast', level: 'success', message: 'Military Unit rally target updated.' });
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'politics:propose') {
        const res = engine.proposeBill(cid, {
          title: String(msg.title ?? ''),
          type: msg.billType as 'declare_war' | 'peace_pact' | 'tax_rate',
          targetNationId: typeof msg.targetNationId === 'string' ? msg.targetNationId : undefined,
          newTaxRate: typeof msg.newTaxRate === 'number' ? msg.newTaxRate : undefined,
        });
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Proposal failed.' });
        else {
          send(ws, { type: 'toast', level: 'success', message: 'Bill tabled in National Congress!' });
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'politics:vote') {
        const res = engine.voteBill(cid, String(msg.billId ?? ''), msg.vote === 'no' ? 'no' : 'yes');
        if (!res.ok) send(ws, { type: 'toast', level: 'error', message: res.error || 'Vote failed.' });
        else {
          send(ws, { type: 'toast', level: 'success', message: 'Vote recorded.' });
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'chat:send') {
        const channel = msg.channel === 'nation' || msg.channel === 'mu' ? msg.channel : 'global';
        const res = engine.addChatMessage(cid, channel, String(msg.text ?? ''));
        if (!res.ok || !res.message) {
          send(ws, { type: 'toast', level: 'error', message: res.error || 'Send failed.' });
          return;
        }
        const chatMsg = res.message;
        broadcast({ type: 'chat:message', message: chatMsg });
      }
    });

    ws.on('close', () => {
      clients.delete(client);
      if (client.commanderId) {
        const stillConnected = Array.from(clients).some((c) => c.commanderId === client.commanderId);
        if (!stillConnected) {
          engine.setOffline(client.commanderId);
          broadcast({ type: 'presence:update', onlineCommanders: engine.getOnlinePresence() });
        }
      }
    });
  });

  // Periodic world tick (battle expiry, bill resolution, market reserve restock)
  setInterval(() => {
    const ended = engine.worldTick();
    if (ended.length > 0) {
      for (const e of ended) {
        broadcast({ type: 'battle:ended', ...e });
      }
      broadcastSnapshot();
    }
  }, 4000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`WarEra Global Command server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
