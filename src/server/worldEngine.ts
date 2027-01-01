import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  Battle,
  BattleStrike,
  ChatMessage,
  Commander,
  CommanderSkills,
  Company,
  CompanyType,
  DevicePlatform,
  GearRarity,
  GearSlot,
  MarketListing,
  MilitaryUnit,
  Nation,
  OnlinePresence,
  PoliticalBill,
  Region,
  ResourceType,
  WorldSnapshot,
} from '../shared/types';
import {
  COMPANY_CATALOG,
  INITIAL_NATIONS,
  INITIAL_REGIONS,
  INITIAL_RESERVE_MARKET,
  RESOURCE_META,
  createGearItem,
} from '../shared/worldData';

interface PersistedWorld {
  nations: Nation[];
  regions: Region[];
  battles: Battle[];
  companies: Company[];
  militaryUnits: MilitaryUnit[];
  marketListings: MarketListing[];
  bills: PoliticalBill[];
  chatMessages: ChatMessage[];
  commanders: Record<string, Commander>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const WORLD_FILE = path.join(DATA_DIR, 'warera-world.json');

function uid(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

function generateSyncCode(nationCode: string): string {
  const num = crypto.randomInt(1000, 9999);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const suffix =
    chars[crypto.randomInt(0, chars.length)] +
    chars[crypto.randomInt(0, chars.length)] +
    chars[crypto.randomInt(0, chars.length)];
  return `WE-${num}-${nationCode}-${suffix}`;
}

function sanitizeText(raw: string, maxLen: number): string {
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

export class WorldEngine {
  private world: PersistedWorld;
  private onlineMap = new Map<string, OnlinePresence>();
  private saveTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.world = this.loadOrInit();
    this.ensureSeededState();
  }

  private loadOrInit(): PersistedWorld {
    try {
      if (fs.existsSync(WORLD_FILE)) {
        const raw = fs.readFileSync(WORLD_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as PersistedWorld;
        if (parsed && Array.isArray(parsed.nations) && Array.isArray(parsed.regions)) {
          return parsed;
        }
      }
    } catch {
      // Fall back to fresh world if file is corrupt
    }

    return {
      nations: structuredClone(INITIAL_NATIONS),
      regions: structuredClone(INITIAL_REGIONS),
      battles: [],
      companies: [],
      militaryUnits: [],
      marketListings: structuredClone(INITIAL_RESERVE_MARKET),
      bills: [],
      chatMessages: [],
      commanders: {},
    };
  }

  private ensureSeededState() {
    const now = Date.now();
    if (this.world.militaryUnits.length === 0) {
      this.world.militaryUnits.push(
        {
          id: 'mu_iron_wolves',
          tag: 'WOLF',
          name: 'Iron Wolves Division',
          nationId: 'vanguard',
          leaderId: 'npc_vance',
          leaderName: 'Cmdr. Vance',
          treasury: 4200,
          rallyRegionId: 'valkyrie_steppe',
          memberIds: [],
          description: 'Frontline armored spearhead defending the Western Corridor.',
        },
        {
          id: 'mu_sol_vanguard',
          tag: 'SOLS',
          name: 'Solaris Strike Wing',
          nationId: 'aurelia',
          leaderId: 'npc_lin',
          leaderName: 'Marshal Lin',
          treasury: 3800,
          rallyRegionId: 'crimson_reach',
          memberIds: [],
          description: 'Rapid-deployment maritime and coastal expeditionary corps.',
        },
        {
          id: 'mu_red_bear',
          tag: 'BEAR',
          name: 'Korsak Shock Guard',
          nationId: 'korsak',
          leaderId: 'npc_volkov',
          leaderName: 'Gen. Volkov',
          treasury: 4500,
          rallyRegionId: 'ironhaven',
          memberIds: [],
          description: 'Heavy artillery and mechanized breakthrough brigade.',
        }
      );
    }

    if (this.world.battles.length === 0) {
      this.createSeedBattle('valkyrie_steppe', 'vanguard', 'korsak', now);
      this.createSeedBattle('crimson_reach', 'aurelia', 'solaria', now);
    }

    if (this.world.bills.length === 0) {
      this.world.bills.push({
        id: 'bill_seed_1',
        nationId: 'vanguard',
        proposerId: 'npc_vance',
        proposerName: 'Cmdr. Vance',
        title: 'Reduce Industrial Production Tax to 6%',
        type: 'tax_rate',
        newTaxRate: 6,
        yesVotes: 4,
        noVotes: 1,
        voterIds: [],
        expiresAt: now + 1000 * 60 * 30,
        status: 'active',
      });
    }

    if (this.world.chatMessages.length === 0) {
      this.world.chatMessages.push({
        id: uid('msg'),
        channel: 'global',
        senderId: 'system',
        senderName: 'Command Dispatch',
        senderNationId: 'vanguard',
        muTag: 'HQ',
        device: 'desktop',
        text: 'Active fronts open at Valkyrie Corridor and Crimson Reach. Rally with your Military Unit for +25% strike damage.',
        timestamp: now,
      });
    }
  }

  private createSeedBattle(regionId: string, attackerNationId: string, defenderNationId: string, now: number) {
    const region = this.world.regions.find((r) => r.id === regionId);
    if (!region || region.activeBattleId) return;
    const id = uid('bat');
    region.activeBattleId = id;
    this.world.battles.push({
      id,
      regionId,
      attackerNationId,
      defenderNationId,
      progress: 50,
      attackerDamage: 0,
      defenderDamage: 0,
      startedAt: now,
      endsAt: now + 1000 * 60 * 12,
      recentStrikes: [],
      participants: [],
    });
  }

  private scheduleSave() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      try {
        if (!fs.existsSync(DATA_DIR)) {
          fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        fs.writeFileSync(WORLD_FILE, JSON.stringify(this.world), 'utf-8');
      } catch {
        // Ignore disk write issues in ephemeral sandboxes
      }
    }, 1000);
  }

  public tickEnergy(commander: Commander): Commander {
    const now = Date.now();
    const elapsedSec = Math.floor((now - commander.lastEnergyTick) / 1000);
    if (elapsedSec >= 4) {
      const gained = Math.floor(elapsedSec / 4);
      commander.energy = Math.min(commander.maxEnergy, commander.energy + gained);
      commander.lastEnergyTick = now - (elapsedSec % 4) * 1000;
    }
    return commander;
  }

  public createCommander(rawName: string, nationId: string, device: DevicePlatform): Commander {
    const nation = this.world.nations.find((n) => n.id === nationId) || this.world.nations[0];
    const name = sanitizeText(rawName, 20) || `Cmdr-${crypto.randomInt(100, 999)}`;
    const id = uid('cmd');
    const syncCode = generateSyncCode(nation.code);

    const starterWeapon = createGearItem('weapon', 'common', uid('gear'));
    const starterArmor = createGearItem('armor', 'common', uid('gear'));

    const commander: Commander = {
      id,
      syncCode,
      name,
      nationId: nation.id,
      muId: null,
      level: 1,
      xp: 0,
      credits: 1400,
      energy: 100,
      maxEnergy: 100,
      lastEnergyTick: Date.now(),
      skills: {
        firepower: 1,
        precision: 1,
        evasion: 1,
        logistics: 1,
        endurance: 1,
      },
      skillPoints: 2,
      resources: {
        oil: 20,
        iron: 25,
        grain: 30,
        titanium: 6,
        rations: 4,
        ammo: 5,
      },
      equipped: {
        weapon: starterWeapon,
        armor: starterArmor,
      },
      inventory: [],
      warScore: 0,
      totalDamage: 0,
      battlesFought: 0,
      missions: [
        {
          id: 'm_build_company',
          title: 'Establish Industrial Base (Build 1 Company)',
          category: 'economy',
          progress: 0,
          target: 1,
          rewardCredits: 450,
          rewardXp: 80,
          claimed: false,
        },
        {
          id: 'm_collect_output',
          title: 'Supply Chain Operations (Collect Production 2x)',
          category: 'economy',
          progress: 0,
          target: 2,
          rewardCredits: 350,
          rewardXp: 70,
          claimed: false,
        },
        {
          id: 'm_frontline_strikes',
          title: 'Frontline Deployment (Execute 5 Combat Actions)',
          category: 'combat',
          progress: 0,
          target: 5,
          rewardCredits: 500,
          rewardXp: 110,
          claimed: false,
        },
      ],
      lastDevice: device === 'mobile' ? 'mobile' : 'desktop',
      createdAt: Date.now(),
    };

    this.world.commanders[id] = commander;
    this.scheduleSave();
    return commander;
  }

  public getCommander(id: string): Commander | null {
    const cmd = this.world.commanders[id];
    if (!cmd) return null;
    return this.tickEnergy(cmd);
  }

  public syncCommanderByCode(syncCode: string, device: DevicePlatform): Commander | null {
    const norm = syncCode.trim().toUpperCase();
    const found = Object.values(this.world.commanders).find((c) => c.syncCode.toUpperCase() === norm);
    if (!found) return null;
    found.lastDevice = device === 'mobile' ? 'mobile' : 'desktop';
    this.tickEnergy(found);
    this.scheduleSave();
    return found;
  }

  public setOnline(commanderId: string, device: DevicePlatform, activeBattleId: string | null = null) {
    const cmd = this.world.commanders[commanderId];
    if (!cmd) return;
    cmd.lastDevice = device;
    this.onlineMap.set(commanderId, {
      commanderId,
      name: cmd.name,
      nationId: cmd.nationId,
      muId: cmd.muId,
      device,
      activeBattleId,
    });
  }

  public setOffline(commanderId: string) {
    this.onlineMap.delete(commanderId);
  }

  public getOnlinePresence(): OnlinePresence[] {
    return Array.from(this.onlineMap.values());
  }

  public getSnapshot(): WorldSnapshot {
    const muTagById = new Map(this.world.militaryUnits.map((m) => [m.id, m.tag]));
    const leaderboard = Object.values(this.world.commanders)
      .sort((a, b) => b.warScore - a.warScore)
      .slice(0, 15)
      .map((c) => ({
        id: c.id,
        name: c.name,
        nationId: c.nationId,
        level: c.level,
        warScore: c.warScore,
        totalDamage: c.totalDamage,
        muTag: c.muId ? muTagById.get(c.muId) || null : null,
      }));

    return {
      nations: this.world.nations,
      regions: this.world.regions,
      battles: this.world.battles,
      companies: this.world.companies,
      militaryUnits: this.world.militaryUnits,
      marketListings: this.world.marketListings,
      bills: this.world.bills,
      chatMessages: this.world.chatMessages.slice(-60),
      onlineCommanders: this.getOnlinePresence(),
      leaderboard,
      serverTime: Date.now(),
    };
  }

  private awardXp(commander: Commander, amount: number) {
    commander.xp += amount;
    let needed = commander.level * 120;
    while (commander.xp >= needed) {
      commander.xp -= needed;
      commander.level += 1;
      commander.skillPoints += 2;
      commander.maxEnergy += 5;
      commander.energy = commander.maxEnergy;
      needed = commander.level * 120;
    }
  }

  private incrementMission(commander: Commander, missionId: string, amount = 1) {
    const m = commander.missions.find((x) => x.id === missionId);
    if (m && !m.claimed) {
      m.progress = Math.min(m.target, m.progress + amount);
    }
  }

  public claimMission(commanderId: string, missionId: string): { ok: boolean; error?: string; commander?: Commander } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const m = cmd.missions.find((x) => x.id === missionId);
    if (!m) return { ok: false, error: 'Mission not found.' };
    if (m.claimed) return { ok: false, error: 'Reward already claimed.' };
    if (m.progress < m.target) return { ok: false, error: 'Mission objective not yet complete.' };
    m.claimed = true;
    cmd.credits += m.rewardCredits;
    this.awardXp(cmd, m.rewardXp);
    this.scheduleSave();
    return { ok: true, commander: cmd };
  }

  public startBattle(commanderId: string, regionId: string): { ok: boolean; error?: string; battle?: Battle } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const region = this.world.regions.find((r) => r.id === regionId);
    if (!region) return { ok: false, error: 'Region not found.' };
    if (region.ownerNationId === cmd.nationId) {
      return { ok: false, error: 'Your nation already controls this region.' };
    }
    if (region.activeBattleId) {
      return { ok: false, error: 'A battle is already underway in this region.' };
    }

    const attackerNation = this.world.nations.find((n) => n.id === cmd.nationId);
    const defenderNation = this.world.nations.find((n) => n.id === region.ownerNationId);
    if (!attackerNation || !defenderNation) return { ok: false, error: 'Invalid nation.' };

    if (attackerNation.alliedNationIds.includes(defenderNation.id)) {
      return { ok: false, error: `Cannot attack allied nation ${defenderNation.name}.` };
    }

    const hasAdjacent = region.adjacentIds.some((adjId) => {
      const adj = this.world.regions.find((r) => r.id === adjId);
      return adj && adj.ownerNationId === cmd.nationId;
    });
    if (!hasAdjacent) {
      return { ok: false, error: 'You can only invade regions bordering your nation.' };
    }

    if (cmd.credits < 150) {
      return { ok: false, error: 'Launching an offensive costs 150 Credits.' };
    }
    cmd.credits -= 150;

    if (!attackerNation.atWarNationIds.includes(defenderNation.id)) {
      attackerNation.atWarNationIds.push(defenderNation.id);
    }
    if (!defenderNation.atWarNationIds.includes(attackerNation.id)) {
      defenderNation.atWarNationIds.push(attackerNation.id);
    }

    const now = Date.now();
    const battle: Battle = {
      id: uid('bat'),
      regionId: region.id,
      attackerNationId: attackerNation.id,
      defenderNationId: defenderNation.id,
      progress: 50,
      attackerDamage: 0,
      defenderDamage: 0,
      startedAt: now,
      endsAt: now + 1000 * 60 * 10,
      recentStrikes: [],
      participants: [],
    };
    region.activeBattleId = battle.id;
    this.world.battles.push(battle);
    this.scheduleSave();
    return { ok: true, battle };
  }

  public performBattleAction(
    commanderId: string,
    battleId: string,
    actionType: 'strike' | 'barrage' | 'fortify'
  ): {
    ok: boolean;
    error?: string;
    commander?: Commander;
    battle?: Battle;
    strike?: BattleStrike;
    ended?: { battleId: string; regionId: string; winnerNationId: string; captured: boolean };
  } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const battle = this.world.battles.find((b) => b.id === battleId);
    if (!battle) return { ok: false, error: 'Battle has already ended.' };
    const region = this.world.regions.find((r) => r.id === battle.regionId);
    if (!region) return { ok: false, error: 'Region not found.' };

    const energyCost = actionType === 'barrage' ? 15 : 10;
    if (cmd.energy < energyCost) {
      return { ok: false, error: `Insufficient Energy (${energyCost} required). Eat Combat Rations or wait to regenerate.` };
    }
    if (actionType === 'barrage' && cmd.resources.ammo < 1) {
      return { ok: false, error: 'Heavy Barrage requires 1 Heavy Ammo.' };
    }

    // Determine side (defender if belonging to defender or allied with defender, else attacker)
    const defenderNation = this.world.nations.find((n) => n.id === battle.defenderNationId);
    const isDefender =
      cmd.nationId === battle.defenderNationId ||
      (defenderNation ? defenderNation.alliedNationIds.includes(cmd.nationId) : false);
    const side: 'attacker' | 'defender' =
      actionType === 'fortify' ? 'defender' : isDefender ? 'defender' : 'attacker';

    if (actionType === 'fortify' && !isDefender && cmd.nationId !== battle.defenderNationId) {
      // Allow allied/defender repair, or mercenaries supporting defense
    }

    cmd.energy -= energyCost;
    if (actionType === 'barrage') {
      cmd.resources.ammo -= 1;
    }

    // Calculate combat power from Level, Skills, and Equipped Gear
    const gearAttack = Object.values(cmd.equipped).reduce((sum, g) => sum + (g?.attack || 0), 0);
    const gearPrecision = Object.values(cmd.equipped).reduce((sum, g) => sum + (g?.precision || 0), 0);
    const gearCrit = Object.values(cmd.equipped).reduce((sum, g) => sum + (g?.critDamage || 0), 0);

    const baseAttack = 42 + cmd.level * 12 + cmd.skills.firepower * 16 + gearAttack;
    const critChance = Math.min(0.65, 0.1 + cmd.skills.precision * 0.04 + gearPrecision * 0.004);
    const isCrit = Math.random() < critChance;
    const critMult = isCrit ? 1.6 + gearCrit * 0.01 : 1;
    const actionMult = actionType === 'barrage' ? 2.2 : actionType === 'fortify' ? 1.35 : 1;

    // Check Military Unit Squad Rally Bonus
    const now = Date.now();
    const mu = cmd.muId ? this.world.militaryUnits.find((m) => m.id === cmd.muId) : null;
    const muAllyRecent =
      mu &&
      battle.participants.some(
        (p) => p.muId === mu.id && p.commanderId !== cmd.id && now - p.lastHitAt < 45000
      );
    const muRallyTarget = mu && mu.rallyRegionId === region.id;
    const isRallyBoosted = Boolean(muAllyRecent || muRallyTarget);
    const rallyMult = isRallyBoosted ? 1.25 : 1;

    const variance = 0.9 + Math.random() * 0.2;
    const rawDamage = Math.round(baseAttack * critMult * actionMult * rallyMult * variance);

    if (actionType === 'fortify') {
      region.fortification = Math.min(100, region.fortification + 4);
    } else if (side === 'attacker') {
      region.fortification = Math.max(0, region.fortification - (actionType === 'barrage' ? 4 : 1));
    }

    // Shift frontline progress (scaled so battles are exciting and decisive in ~20-40 hits)
    const fortMitigation = side === 'attacker' ? 1 - region.fortification * 0.0025 : 1;
    const effectiveDamage = Math.max(20, Math.round(rawDamage * fortMitigation));
    const progressDelta = (effectiveDamage / 120) * (side === 'attacker' ? 1 : -1);

    battle.progress = Math.max(0, Math.min(100, Number((battle.progress + progressDelta).toFixed(2))));
    if (side === 'attacker') {
      battle.attackerDamage += effectiveDamage;
    } else {
      battle.defenderDamage += effectiveDamage;
    }

    const strike: BattleStrike = {
      id: uid('stk'),
      commanderId: cmd.id,
      commanderName: cmd.name,
      muTag: mu ? mu.tag : null,
      nationId: cmd.nationId,
      side,
      damage: effectiveDamage,
      isCrit,
      isRallyBoosted,
      actionType,
      timestamp: now,
    };

    battle.recentStrikes.unshift(strike);
    if (battle.recentStrikes.length > 25) battle.recentStrikes.length = 25;

    const existingPart = battle.participants.find((p) => p.commanderId === cmd.id);
    if (existingPart) {
      existingPart.lastHitAt = now;
      existingPart.totalDamage += effectiveDamage;
    } else {
      battle.participants.push({
        commanderId: cmd.id,
        name: cmd.name,
        nationId: cmd.nationId,
        muId: cmd.muId,
        side,
        lastHitAt: now,
        totalDamage: effectiveDamage,
      });
      cmd.battlesFought += 1;
    }

    // Update commander rewards
    cmd.totalDamage += effectiveDamage;
    cmd.warScore += Math.round(effectiveDamage / 10);
    cmd.credits += Math.round(effectiveDamage / 12) + 12;
    this.awardXp(cmd, 18 + (isCrit ? 8 : 0));
    this.incrementMission(cmd, 'm_frontline_strikes', 1);

    let ended: { battleId: string; regionId: string; winnerNationId: string; captured: boolean } | undefined;
    if (battle.progress >= 100 || battle.progress <= 0) {
      ended = this.resolveBattle(battle);
    }

    this.scheduleSave();
    return { ok: true, commander: cmd, battle, strike, ended };
  }

  private resolveBattle(battle: Battle) {
    const region = this.world.regions.find((r) => r.id === battle.regionId);
    const captured = battle.progress >= 50;
    const winnerNationId = captured ? battle.attackerNationId : battle.defenderNationId;
    if (region) {
      region.activeBattleId = null;
      if (captured) {
        region.ownerNationId = battle.attackerNationId;
        region.fortification = 45;
      } else {
        region.fortification = Math.min(100, region.fortification + 15);
      }
    }
    const winnerNation = this.world.nations.find((n) => n.id === winnerNationId);
    if (winnerNation) {
      winnerNation.treasury += 2500;
    }
    this.world.battles = this.world.battles.filter((b) => b.id !== battle.id);
    this.scheduleSave();
    return { battleId: battle.id, regionId: battle.regionId, winnerNationId, captured };
  }

  public eatRation(commanderId: string): { ok: boolean; error?: string; commander?: Commander } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    if (cmd.resources.rations < 1) return { ok: false, error: 'No Combat Rations in inventory.' };
    if (cmd.energy >= cmd.maxEnergy) return { ok: false, error: 'Energy is already full.' };
    cmd.resources.rations -= 1;
    cmd.energy = Math.min(cmd.maxEnergy, cmd.energy + 35);
    this.scheduleSave();
    return { ok: true, commander: cmd };
  }

  public allocateSkill(
    commanderId: string,
    skill: keyof CommanderSkills
  ): { ok: boolean; error?: string; commander?: Commander } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    if (cmd.skillPoints < 1) return { ok: false, error: 'No skill points available.' };
    if (!(skill in cmd.skills)) return { ok: false, error: 'Invalid skill.' };
    cmd.skillPoints -= 1;
    cmd.skills[skill] += 1;
    if (skill === 'endurance') {
      cmd.maxEnergy += 10;
      cmd.energy += 10;
    }
    this.scheduleSave();
    return { ok: true, commander: cmd };
  }

  public equipGear(commanderId: string, gearId: string): { ok: boolean; error?: string; commander?: Commander } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const idx = cmd.inventory.findIndex((g) => g.id === gearId);
    if (idx === -1) return { ok: false, error: 'Gear item not found in inventory.' };
    const item = cmd.inventory[idx];
    cmd.inventory.splice(idx, 1);
    const prev = cmd.equipped[item.slot];
    if (prev) cmd.inventory.push(prev);
    cmd.equipped[item.slot] = item;
    this.scheduleSave();
    return { ok: true, commander: cmd };
  }

  public dismantleGear(commanderId: string, gearId: string): { ok: boolean; error?: string; commander?: Commander } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const idx = cmd.inventory.findIndex((g) => g.id === gearId);
    if (idx === -1) return { ok: false, error: 'Item not found in inventory.' };
    const [removed] = cmd.inventory.splice(idx, 1);
    const scrap = removed.rarity === 'epic' ? 22 : removed.rarity === 'rare' ? 10 : 4;
    cmd.resources.titanium += scrap;
    cmd.credits += scrap * 5;
    this.scheduleSave();
    return { ok: true, commander: cmd };
  }

  public craftGear(
    commanderId: string,
    slot: GearSlot,
    rarity: GearRarity
  ): { ok: boolean; error?: string; commander?: Commander } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const ironCost = rarity === 'epic' ? 40 : rarity === 'rare' ? 22 : 10;
    const titCost = rarity === 'epic' ? 18 : rarity === 'rare' ? 8 : 0;
    const creditCost = rarity === 'epic' ? 600 : rarity === 'rare' ? 250 : 90;

    if (cmd.resources.iron < ironCost || cmd.resources.titanium < titCost || cmd.credits < creditCost) {
      return {
        ok: false,
        error: `Requires ${ironCost} Iron, ${titCost} Titanium, and ${creditCost} Credits.`,
      };
    }

    cmd.resources.iron -= ironCost;
    cmd.resources.titanium -= titCost;
    cmd.credits -= creditCost;
    const item = createGearItem(slot, rarity, uid('gear'));
    cmd.inventory.unshift(item);
    this.awardXp(cmd, rarity === 'epic' ? 60 : rarity === 'rare' ? 30 : 15);
    this.scheduleSave();
    return { ok: true, commander: cmd };
  }

  public buildCompany(
    commanderId: string,
    type: CompanyType,
    regionId: string
  ): { ok: boolean; error?: string; commander?: Commander; company?: Company } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const spec = COMPANY_CATALOG[type];
    if (!spec) return { ok: false, error: 'Invalid company type.' };
    const region = this.world.regions.find((r) => r.id === regionId);
    if (!region) return { ok: false, error: 'Region not found.' };

    const myNation = this.world.nations.find((n) => n.id === cmd.nationId);
    const allowed =
      region.ownerNationId === cmd.nationId ||
      (myNation && myNation.alliedNationIds.includes(region.ownerNationId));
    if (!allowed) {
      return { ok: false, error: 'You can only build companies inside your nation or an allied territory.' };
    }

    if (cmd.credits < spec.cost) {
      return { ok: false, error: `Requires ${spec.cost} Credits.` };
    }

    cmd.credits -= spec.cost;
    const company: Company = {
      id: uid('cmp'),
      ownerId: cmd.id,
      type,
      name: `${cmd.name.split(' ')[0]} ${spec.label}`,
      regionId: region.id,
      level: 1,
      automation: 1,
      lastCollectedAt: Date.now() - 25000, // Start with 1 ready cycle!
    };
    this.world.companies.push(company);
    this.incrementMission(cmd, 'm_build_company', 1);
    this.awardXp(cmd, 30);
    this.scheduleSave();
    return { ok: true, commander: cmd, company };
  }

  public collectCompany(
    commanderId: string,
    companyId: string
  ): { ok: boolean; error?: string; commander?: Commander; amount?: number; itemKey?: string } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const company = this.world.companies.find((c) => c.id === companyId && c.ownerId === cmd.id);
    if (!company) return { ok: false, error: 'Company not found.' };
    const spec = COMPANY_CATALOG[company.type];
    const region = this.world.regions.find((r) => r.id === company.regionId);
    const now = Date.now();
    const cycles = Math.min(30, Math.floor((now - company.lastCollectedAt) / 20000));
    if (cycles < 1) {
      return { ok: false, error: 'Production cycle still running (20s per cycle).' };
    }

    if (spec.inputCost) {
      for (const [resKey, amt] of Object.entries(spec.inputCost)) {
        const needed = (amt || 0) * cycles;
        if (cmd.resources[resKey as ResourceType] < needed) {
          return {
            ok: false,
            error: `Needs ${needed} ${RESOURCE_META[resKey as ResourceType].label} to run ${cycles} cycle(s).`,
          };
        }
      }
      for (const [resKey, amt] of Object.entries(spec.inputCost)) {
        cmd.resources[resKey as ResourceType] -= (amt || 0) * cycles;
      }
    }

    const regionMatchBonus =
      spec.matchedResource && region && region.resource === spec.matchedResource ? 1.5 : 1;
    const levelMult = 1 + (company.level - 1) * 0.35 + (company.automation - 1) * 0.25;
    const logisticsMult = 1 + (cmd.skills.logistics - 1) * 0.1;

    const grossAmount = Math.round(spec.basePerCycle * cycles * regionMatchBonus * levelMult * logisticsMult);
    const ownerNation = region ? this.world.nations.find((n) => n.id === region.ownerNationId) : null;
    const taxRate = ownerNation ? ownerNation.taxRate / 100 : 0.05;
    const taxCredits = Math.round(grossAmount * RESOURCE_META[spec.produces].basePrice * taxRate * 0.4);
    if (ownerNation) {
      ownerNation.treasury += taxCredits;
    }

    cmd.resources[spec.produces] += grossAmount;
    company.lastCollectedAt = now;
    this.incrementMission(cmd, 'm_collect_output', 1);
    this.awardXp(cmd, 12 * Math.min(cycles, 5));
    this.scheduleSave();
    return { ok: true, commander: cmd, amount: grossAmount, itemKey: spec.produces };
  }

  public upgradeCompany(
    commanderId: string,
    companyId: string,
    kind: 'level' | 'automation'
  ): { ok: boolean; error?: string; commander?: Commander } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const company = this.world.companies.find((c) => c.id === companyId && c.ownerId === cmd.id);
    if (!company) return { ok: false, error: 'Company not found.' };

    if (kind === 'level') {
      if (company.level >= 5) return { ok: false, error: 'Company is already at max level (5).' };
      const cost = company.level * 350;
      if (cmd.credits < cost) return { ok: false, error: `Requires ${cost} Credits.` };
      cmd.credits -= cost;
      company.level += 1;
    } else {
      if (company.automation >= 3) return { ok: false, error: 'Automation is already at max tier (3).' };
      const cost = company.automation * 420;
      if (cmd.credits < cost) return { ok: false, error: `Requires ${cost} Credits.` };
      cmd.credits -= cost;
      company.automation += 1;
    }
    this.scheduleSave();
    return { ok: true, commander: cmd };
  }

  public createMarketListing(
    commanderId: string,
    payload: {
      itemType: 'resource' | 'consumable' | 'gear';
      itemKey: string;
      quantity: number;
      unitPrice: number;
      gearId?: string;
    }
  ): { ok: boolean; error?: string; commander?: Commander } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const price = Math.max(1, Math.min(100000, Math.round(payload.unitPrice)));

    if (payload.itemType === 'gear' && payload.gearId) {
      const idx = cmd.inventory.findIndex((g) => g.id === payload.gearId);
      if (idx === -1) return { ok: false, error: 'Gear item not found in inventory.' };
      const [gear] = cmd.inventory.splice(idx, 1);
      this.world.marketListings.unshift({
        id: uid('mkt'),
        sellerId: cmd.id,
        sellerName: cmd.name,
        itemType: 'gear',
        itemKey: gear.slot,
        label: gear.name,
        quantity: 1,
        unitPrice: price,
        gearItem: gear,
        createdAt: Date.now(),
      });
      this.scheduleSave();
      return { ok: true, commander: cmd };
    }

    const qty = Math.max(1, Math.round(payload.quantity));
    const key = payload.itemKey as ResourceType | 'rations' | 'ammo';
    if (!(key in cmd.resources)) return { ok: false, error: 'Invalid item.' };
    if (cmd.resources[key] < qty) return { ok: false, error: 'Insufficient stock in inventory.' };

    cmd.resources[key] -= qty;
    this.world.marketListings.unshift({
      id: uid('mkt'),
      sellerId: cmd.id,
      sellerName: cmd.name,
      itemType: payload.itemType,
      itemKey: key,
      label: RESOURCE_META[key].label,
      quantity: qty,
      unitPrice: price,
      createdAt: Date.now(),
    });
    this.scheduleSave();
    return { ok: true, commander: cmd };
  }

  public buyMarketListing(
    commanderId: string,
    listingId: string,
    requestedQty: number
  ): { ok: boolean; error?: string; commander?: Commander; sellerId?: string } {
    const buyer = this.getCommander(commanderId);
    if (!buyer) return { ok: false, error: 'Commander not found.' };
    const listing = this.world.marketListings.find((l) => l.id === listingId);
    if (!listing) return { ok: false, error: 'Listing no longer available.' };
    if (listing.sellerId === buyer.id) return { ok: false, error: 'Cannot buy your own listing.' };

    const qty = listing.itemType === 'gear' ? 1 : Math.max(1, Math.min(listing.quantity, Math.round(requestedQty)));
    const totalCost = qty * listing.unitPrice;
    if (buyer.credits < totalCost) {
      return { ok: false, error: `Requires ${totalCost} Credits.` };
    }

    buyer.credits -= totalCost;
    if (listing.itemType === 'gear' && listing.gearItem) {
      buyer.inventory.unshift(listing.gearItem);
    } else {
      const key = listing.itemKey as ResourceType | 'rations' | 'ammo';
      buyer.resources[key] = (buyer.resources[key] || 0) + qty;
    }

    if (!listing.isSystemReserve) {
      const seller = this.world.commanders[listing.sellerId];
      if (seller) {
        seller.credits += Math.round(totalCost * 0.95);
      }
    }

    listing.quantity -= qty;
    if (listing.quantity <= 0) {
      this.world.marketListings = this.world.marketListings.filter((l) => l.id !== listing.id);
    }

    this.scheduleSave();
    return { ok: true, commander: buyer, sellerId: listing.sellerId };
  }

  public cancelMarketListing(
    commanderId: string,
    listingId: string
  ): { ok: boolean; error?: string; commander?: Commander } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const idx = this.world.marketListings.findIndex((l) => l.id === listingId && l.sellerId === cmd.id);
    if (idx === -1) return { ok: false, error: 'Listing not found.' };
    const [listing] = this.world.marketListings.splice(idx, 1);
    if (listing.itemType === 'gear' && listing.gearItem) {
      cmd.inventory.unshift(listing.gearItem);
    } else {
      const key = listing.itemKey as ResourceType | 'rations' | 'ammo';
      cmd.resources[key] += listing.quantity;
    }
    this.scheduleSave();
    return { ok: true, commander: cmd };
  }

  public createMilitaryUnit(
    commanderId: string,
    name: string,
    tag: string,
    description: string
  ): { ok: boolean; error?: string; commander?: Commander; mu?: MilitaryUnit } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    if (cmd.muId) return { ok: false, error: 'Leave your current Military Unit first.' };
    if (cmd.credits < 250) return { ok: false, error: 'Forming a Military Unit costs 250 Credits.' };

    const cleanName = sanitizeText(name, 28);
    const cleanTag = sanitizeText(tag, 5).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanName.length < 3 || cleanTag.length < 2) {
      return { ok: false, error: 'Provide a unit name (3+ chars) and a 2-5 letter tag.' };
    }
    if (this.world.militaryUnits.some((m) => m.tag === cleanTag)) {
      return { ok: false, error: `Tag [${cleanTag}] is already taken.` };
    }

    cmd.credits -= 250;
    const mu: MilitaryUnit = {
      id: uid('mu'),
      tag: cleanTag,
      name: cleanName,
      nationId: cmd.nationId,
      leaderId: cmd.id,
      leaderName: cmd.name,
      treasury: 0,
      rallyRegionId: null,
      memberIds: [cmd.id],
      description: sanitizeText(description, 120) || 'Player-led tactical unit.',
    };
    this.world.militaryUnits.unshift(mu);
    cmd.muId = mu.id;
    this.scheduleSave();
    return { ok: true, commander: cmd, mu };
  }

  public joinMilitaryUnit(commanderId: string, muId: string): { ok: boolean; error?: string; commander?: Commander } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const mu = this.world.militaryUnits.find((m) => m.id === muId);
    if (!mu) return { ok: false, error: 'Military Unit not found.' };

    if (cmd.muId) {
      const old = this.world.militaryUnits.find((m) => m.id === cmd.muId);
      if (old) old.memberIds = old.memberIds.filter((id) => id !== cmd.id);
    }
    if (!mu.memberIds.includes(cmd.id)) {
      mu.memberIds.push(cmd.id);
    }
    cmd.muId = mu.id;
    this.scheduleSave();
    return { ok: true, commander: cmd };
  }

  public leaveMilitaryUnit(commanderId: string): { ok: boolean; error?: string; commander?: Commander } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    if (cmd.muId) {
      const mu = this.world.militaryUnits.find((m) => m.id === cmd.muId);
      if (mu) mu.memberIds = mu.memberIds.filter((id) => id !== cmd.id);
      cmd.muId = null;
    }
    this.scheduleSave();
    return { ok: true, commander: cmd };
  }

  public setMuRally(commanderId: string, regionId: string | null): { ok: boolean; error?: string } {
    const cmd = this.getCommander(commanderId);
    if (!cmd || !cmd.muId) return { ok: false, error: 'You are not in a Military Unit.' };
    const mu = this.world.militaryUnits.find((m) => m.id === cmd.muId);
    if (!mu) return { ok: false, error: 'Military Unit not found.' };
    mu.rallyRegionId = regionId;
    this.scheduleSave();
    return { ok: true };
  }

  public proposeBill(
    commanderId: string,
    payload: { title: string; type: 'declare_war' | 'peace_pact' | 'tax_rate'; targetNationId?: string; newTaxRate?: number }
  ): { ok: boolean; error?: string; bill?: PoliticalBill } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const title = sanitizeText(payload.title, 70);
    if (title.length < 4) return { ok: false, error: 'Provide a clear bill title.' };

    const bill: PoliticalBill = {
      id: uid('bill'),
      nationId: cmd.nationId,
      proposerId: cmd.id,
      proposerName: cmd.name,
      title,
      type: payload.type,
      targetNationId: payload.targetNationId,
      newTaxRate: payload.newTaxRate,
      yesVotes: 1,
      noVotes: 0,
      voterIds: [cmd.id],
      expiresAt: Date.now() + 1000 * 60 * 10,
      status: 'active',
    };
    this.world.bills.unshift(bill);
    this.scheduleSave();
    return { ok: true, bill };
  }

  public voteBill(
    commanderId: string,
    billId: string,
    vote: 'yes' | 'no'
  ): { ok: boolean; error?: string; bill?: PoliticalBill } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const bill = this.world.bills.find((b) => b.id === billId);
    if (!bill || bill.status !== 'active') return { ok: false, error: 'Bill is no longer active.' };
    if (bill.nationId !== cmd.nationId) return { ok: false, error: 'Only citizens of this nation may vote.' };
    if (bill.voterIds.includes(cmd.id)) return { ok: false, error: 'You have already voted on this bill.' };

    bill.voterIds.push(cmd.id);
    if (vote === 'yes') bill.yesVotes += 1;
    else bill.noVotes += 1;

    // Fast-track resolution if 3+ yes votes reached
    if (bill.yesVotes >= 3 && bill.yesVotes > bill.noVotes) {
      this.enactBill(bill);
    }
    this.scheduleSave();
    return { ok: true, bill };
  }

  private enactBill(bill: PoliticalBill) {
    bill.status = 'passed';
    const nation = this.world.nations.find((n) => n.id === bill.nationId);
    if (!nation) return;

    if (bill.type === 'tax_rate' && typeof bill.newTaxRate === 'number') {
      nation.taxRate = Math.max(0, Math.min(25, Math.round(bill.newTaxRate)));
    } else if (bill.type === 'declare_war' && bill.targetNationId) {
      const target = this.world.nations.find((n) => n.id === bill.targetNationId);
      if (target && target.id !== nation.id) {
        nation.alliedNationIds = nation.alliedNationIds.filter((id) => id !== target.id);
        target.alliedNationIds = target.alliedNationIds.filter((id) => id !== nation.id);
        if (!nation.atWarNationIds.includes(target.id)) nation.atWarNationIds.push(target.id);
        if (!target.atWarNationIds.includes(nation.id)) target.atWarNationIds.push(nation.id);
      }
    } else if (bill.type === 'peace_pact' && bill.targetNationId) {
      const target = this.world.nations.find((n) => n.id === bill.targetNationId);
      if (target && target.id !== nation.id) {
        nation.atWarNationIds = nation.atWarNationIds.filter((id) => id !== target.id);
        target.atWarNationIds = target.atWarNationIds.filter((id) => id !== nation.id);
        if (!nation.alliedNationIds.includes(target.id)) nation.alliedNationIds.push(target.id);
        if (!target.alliedNationIds.includes(nation.id)) target.alliedNationIds.push(nation.id);
      }
    }
  }

  public addChatMessage(
    commanderId: string,
    channel: 'global' | 'nation' | 'mu',
    rawText: string
  ): { ok: boolean; error?: string; message?: ChatMessage } {
    const cmd = this.getCommander(commanderId);
    if (!cmd) return { ok: false, error: 'Commander not found.' };
    const text = sanitizeText(rawText, 220);
    if (!text) return { ok: false, error: 'Message cannot be empty.' };
    const mu = cmd.muId ? this.world.militaryUnits.find((m) => m.id === cmd.muId) : null;

    const msg: ChatMessage = {
      id: uid('msg'),
      channel,
      nationId: channel === 'nation' ? cmd.nationId : undefined,
      muId: channel === 'mu' ? cmd.muId || undefined : undefined,
      senderId: cmd.id,
      senderName: cmd.name,
      senderNationId: cmd.nationId,
      muTag: mu ? mu.tag : null,
      device: cmd.lastDevice,
      text,
      timestamp: Date.now(),
    };
    this.world.chatMessages.push(msg);
    if (this.world.chatMessages.length > 100) {
      this.world.chatMessages = this.world.chatMessages.slice(-100);
    }
    this.scheduleSave();
    return { ok: true, message: msg };
  }

  public worldTick(): Array<{ battleId: string; regionId: string; winnerNationId: string; captured: boolean }> {
    const now = Date.now();
    const endedBattles: Array<{ battleId: string; regionId: string; winnerNationId: string; captured: boolean }> = [];

    for (const battle of [...this.world.battles]) {
      if (now >= battle.endsAt) {
        endedBattles.push(this.resolveBattle(battle));
      }
    }

    for (const bill of this.world.bills) {
      if (bill.status === 'active' && now >= bill.expiresAt) {
        if (bill.yesVotes > bill.noVotes) {
          this.enactBill(bill);
        } else {
          bill.status = 'rejected';
        }
      }
    }

    // Replenish reserve exchange liquidity gently
    for (const resItem of INITIAL_RESERVE_MARKET) {
      const existing = this.world.marketListings.find((l) => l.id === resItem.id);
      if (!existing) {
        this.world.marketListings.push({ ...resItem, createdAt: now });
      } else if (existing.quantity < 100) {
        existing.quantity += 50;
      }
    }

    return endedBattles;
  }
}
