export type ResourceType = 'oil' | 'iron' | 'grain' | 'titanium';
export type ConsumableType = 'rations' | 'ammo';
export type GearSlot = 'helmet' | 'armor' | 'weapon' | 'boots';
export type GearRarity = 'common' | 'rare' | 'epic';
export type CompanyType =
  | 'oil_rig'
  | 'iron_mine'
  | 'grain_farm'
  | 'titanium_extractor'
  | 'munitions_plant'
  | 'arms_foundry';

export type DevicePlatform = 'desktop' | 'mobile';

export interface Nation {
  id: string;
  name: string;
  code: string;
  color: string;
  accentBg: string;
  capitalName: string;
  treasury: number;
  taxRate: number; // percentage 0..25
  alliedNationIds: string[];
  atWarNationIds: string[];
  presidentName: string;
}

export interface Region {
  id: string;
  name: string;
  ownerNationId: string;
  originalNationId: string;
  resource: ResourceType;
  bonusPct: number;
  fortification: number; // 0..100
  adjacentIds: string[];
  svgPath: string;
  labelX: number;
  labelY: number;
  activeBattleId: string | null;
}

export interface GearItem {
  id: string;
  name: string;
  slot: GearSlot;
  rarity: GearRarity;
  attack: number;
  precision: number;
  critDamage: number;
  dodge: number;
  armor: number;
  powerScore: number;
}

export interface Company {
  id: string;
  ownerId: string;
  type: CompanyType;
  name: string;
  regionId: string;
  level: number;
  automation: number;
  lastCollectedAt: number;
}

export interface CommanderSkills {
  firepower: number;
  precision: number;
  evasion: number;
  logistics: number;
  endurance: number;
}

export interface CommanderMission {
  id: string;
  title: string;
  category: 'economy' | 'combat' | 'social';
  progress: number;
  target: number;
  rewardCredits: number;
  rewardXp: number;
  claimed: boolean;
}

export interface Commander {
  id: string;
  syncCode: string;
  name: string;
  nationId: string;
  muId: string | null;
  level: number;
  xp: number;
  credits: number;
  energy: number;
  maxEnergy: number;
  lastEnergyTick: number;
  skills: CommanderSkills;
  skillPoints: number;
  resources: Record<ResourceType | ConsumableType, number>;
  equipped: Partial<Record<GearSlot, GearItem>>;
  inventory: GearItem[];
  warScore: number;
  totalDamage: number;
  battlesFought: number;
  missions: CommanderMission[];
  lastDevice: DevicePlatform;
  createdAt: number;
}

export interface BattleStrike {
  id: string;
  commanderId: string;
  commanderName: string;
  muTag: string | null;
  nationId: string;
  side: 'attacker' | 'defender';
  damage: number;
  isCrit: boolean;
  isRallyBoosted: boolean;
  actionType: 'strike' | 'barrage' | 'fortify';
  timestamp: number;
}

export interface BattleParticipant {
  commanderId: string;
  name: string;
  nationId: string;
  muId: string | null;
  side: 'attacker' | 'defender';
  lastHitAt: number;
  totalDamage: number;
}

export interface Battle {
  id: string;
  regionId: string;
  attackerNationId: string;
  defenderNationId: string;
  progress: number; // 0 (defender holds) .. 100 (attacker captures)
  attackerDamage: number;
  defenderDamage: number;
  startedAt: number;
  endsAt: number;
  recentStrikes: BattleStrike[];
  participants: BattleParticipant[];
}

export interface MilitaryUnit {
  id: string;
  tag: string;
  name: string;
  nationId: string;
  leaderId: string;
  leaderName: string;
  treasury: number;
  rallyRegionId: string | null;
  memberIds: string[];
  description: string;
}

export interface MarketListing {
  id: string;
  sellerId: string;
  sellerName: string;
  itemType: 'resource' | 'consumable' | 'gear';
  itemKey: string;
  label: string;
  quantity: number;
  unitPrice: number;
  gearItem?: GearItem;
  isSystemReserve?: boolean;
  createdAt: number;
}

export interface PoliticalBill {
  id: string;
  nationId: string;
  proposerId: string;
  proposerName: string;
  title: string;
  type: 'declare_war' | 'peace_pact' | 'tax_rate';
  targetNationId?: string;
  newTaxRate?: number;
  yesVotes: number;
  noVotes: number;
  voterIds: string[];
  expiresAt: number;
  status: 'active' | 'passed' | 'rejected';
}

export interface ChatMessage {
  id: string;
  channel: 'global' | 'nation' | 'mu';
  nationId?: string;
  muId?: string;
  senderId: string;
  senderName: string;
  senderNationId: string;
  muTag: string | null;
  device: DevicePlatform;
  text: string;
  timestamp: number;
}

export interface OnlinePresence {
  commanderId: string;
  name: string;
  nationId: string;
  muId: string | null;
  device: DevicePlatform;
  activeBattleId: string | null;
}

export interface WorldSnapshot {
  nations: Nation[];
  regions: Region[];
  battles: Battle[];
  companies: Company[];
  militaryUnits: MilitaryUnit[];
  marketListings: MarketListing[];
  bills: PoliticalBill[];
  chatMessages: ChatMessage[];
  onlineCommanders: OnlinePresence[];
  leaderboard: Array<{
    id: string;
    name: string;
    nationId: string;
    level: number;
    warScore: number;
    totalDamage: number;
    muTag: string | null;
  }>;
  serverTime: number;
}

export type ServerEvent =
  | { type: 'world:snapshot'; snapshot: WorldSnapshot }
  | { type: 'commander:self'; commander: Commander }
  | { type: 'battle:strike'; battleId: string; strike: BattleStrike; progress: number; attackerDamage: number; defenderDamage: number; fortification: number }
  | { type: 'battle:updated'; battle: Battle }
  | { type: 'battle:ended'; battleId: string; regionId: string; winnerNationId: string; captured: boolean }
  | { type: 'chat:message'; message: ChatMessage }
  | { type: 'presence:update'; onlineCommanders: OnlinePresence[] }
  | { type: 'toast'; level: 'info' | 'success' | 'error'; message: string };
