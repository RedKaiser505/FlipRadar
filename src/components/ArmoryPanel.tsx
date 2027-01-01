import React, { useState } from 'react';
import { Hammer, Plus, Shield, Sparkles, Swords, Trash2 } from 'lucide-react';
import type { Commander, CommanderSkills, GearRarity, GearSlot } from '../shared/types';
import { soundFX } from '../client/audio';

interface ArmoryPanelProps {
  commander: Commander;
  onAllocateSkill: (skill: keyof CommanderSkills) => void;
  onEquipGear: (gearId: string) => void;
  onDismantleGear: (gearId: string) => void;
  onCraftGear: (slot: GearSlot, rarity: GearRarity) => void;
}

const SLOT_IMAGES: Partial<Record<GearSlot, string>> = {
  weapon: '/src/assets/images/gear_weapon_rifle_1798795610688.jpg',
  armor: '/src/assets/images/gear_armor_vest_1798795610767.jpg',
  helmet: '/src/assets/images/gear_helmet_visor_1798795611023.jpg',
};

const SKILL_DESCRIPTIONS: Record<keyof CommanderSkills, { label: string; effect: string }> = {
  firepower: { label: 'Firepower', effect: '+16 Base Attack per rank' },
  precision: { label: 'Precision', effect: '+4% Critical Hit Chance per rank' },
  evasion: { label: 'Evasion', effect: '+3% Dodge Rating per rank' },
  logistics: { label: 'Logistics', effect: '+10% Company Production per rank' },
  endurance: { label: 'Endurance', effect: '+10 Max Energy per rank' },
};

export const ArmoryPanel: React.FC<ArmoryPanelProps> = ({
  commander,
  onAllocateSkill,
  onEquipGear,
  onDismantleGear,
  onCraftGear,
}) => {
  const [craftSlot, setCraftSlot] = useState<GearSlot>('weapon');
  const [craftRarity, setCraftRarity] = useState<GearRarity>('rare');

  const craftCost =
    craftRarity === 'epic'
      ? { iron: 40, tit: 18, cr: 600 }
      : craftRarity === 'rare'
      ? { iron: 22, tit: 8, cr: 250 }
      : { iron: 10, tit: 0, cr: 90 };

  const canCraft =
    commander.resources.iron >= craftCost.iron &&
    commander.resources.titanium >= craftCost.tit &&
    commander.credits >= craftCost.cr;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left: Commander Profile, Equipped Loadout & Skills */}
      <div className="lg:col-span-7 flex flex-col gap-4">
        {/* Loadout Slots */}
        <div className="rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-3">
              <img
                src="/src/assets/images/commander_emblem_vanguard_1798795610030.jpg"
                alt="Commander crest"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-lg object-cover border border-slate-700"
              />
              <div>
                <h2 className="text-2xl font-bold text-slate-100">{commander.name}</h2>
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  Level {commander.level} · War Score {commander.warScore.toLocaleString()} · {commander.totalDamage.toLocaleString()} Total DMG
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(['weapon', 'armor', 'helmet', 'boots'] as GearSlot[]).map((slot) => {
              const item = commander.equipped[slot];
              const imgUrl = SLOT_IMAGES[slot];
              return (
                <div
                  key={slot}
                  className="p-3 rounded-lg border border-slate-800 bg-[#0d141f] flex items-center gap-3"
                >
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt={slot}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-lg object-cover border border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg border border-slate-700 bg-slate-800/80 flex items-center justify-center shrink-0">
                      <Shield className="w-6 h-6 text-amber-400" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400">{slot}</div>
                    {item ? (
                      <>
                        <div className="text-sm font-semibold text-slate-100 truncate">{item.name}</div>
                        <div className="text-xs font-mono tabular-nums text-amber-400">
                          ATK +{item.attack} · ARM +{item.armor} · PWR {item.powerScore}
                        </div>
                      </>
                    ) : (
                      <div className="text-xs text-slate-500 mt-1">Empty Slot</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Commander Skills */}
        <div className="rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h3 className="text-xl font-bold text-slate-100">Commander Skills</h3>
            <span className="text-xs font-mono tabular-nums text-amber-400 font-semibold">
              {commander.skillPoints} Skill Points Available
            </span>
          </div>

          <div className="flex flex-col divide-y divide-slate-800/70">
            {(Object.keys(SKILL_DESCRIPTIONS) as Array<keyof CommanderSkills>).map((key) => {
              const info = SKILL_DESCRIPTIONS[key];
              return (
                <div key={key} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-100">
                      {info.label} <span className="font-mono text-amber-400">Lv.{commander.skills[key]}</span>
                    </div>
                    <div className="text-xs text-slate-400">{info.effect}</div>
                  </div>
                  <button
                    type="button"
                    disabled={commander.skillPoints < 1}
                    onClick={() => {
                      soundFX.chime();
                      onAllocateSkill(key);
                    }}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Upgrade
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Forge / Craft Gear & Armory Inventory */}
      <div className="lg:col-span-5 flex flex-col gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-4">
          <div>
            <h3 className="text-xl font-bold text-slate-100">Tactical Forge</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Craft upgraded weapons and armor using Iron and Titanium.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
              <span>Gear Slot</span>
              <select
                value={craftSlot}
                onChange={(e) => setCraftSlot(e.target.value as GearSlot)}
                className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm text-slate-100 capitalize"
              >
                <option value="weapon">Weapon</option>
                <option value="armor">Armor</option>
                <option value="helmet">Helmet</option>
                <option value="boots">Boots</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
              <span>Tier / Rarity</span>
              <select
                value={craftRarity}
                onChange={(e) => setCraftRarity(e.target.value as GearRarity)}
                className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm text-slate-100 capitalize"
              >
                <option value="common">Common (1.0x)</option>
                <option value="rare">Rare (1.55x)</option>
                <option value="epic">Epic (2.4x)</option>
              </select>
            </label>
          </div>

          <div className="p-3 rounded-lg bg-[#0d141f] border border-slate-800 text-xs font-mono tabular-nums text-slate-300 flex items-center justify-between">
            <span>Cost: {craftCost.iron} Iron · {craftCost.tit} Titanium</span>
            <span className="text-amber-400">{craftCost.cr}₵</span>
          </div>

          <button
            type="button"
            disabled={!canCraft}
            onClick={() => {
              soundFX.chime();
              onCraftGear(craftSlot, craftRarity);
            }}
            className="min-h-[46px] px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Hammer className="w-4 h-4" />
            Forge Gear
          </button>
        </div>

        {/* Bag / Unequipped Gear */}
        <div className="rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h3 className="text-lg font-bold text-slate-100">Armory Storage</h3>
            <span className="text-xs font-mono text-slate-400">{commander.inventory.length} items</span>
          </div>

          {commander.inventory.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              No spare gear in storage. Craft new items above or buy from the Global Exchange.
            </p>
          ) : (
            <div className="flex flex-col gap-2.5 max-h-[280px] overflow-y-auto pr-1">
              {commander.inventory.map((g) => (
                <div
                  key={g.id}
                  className="p-2.5 rounded-lg border border-slate-800 bg-[#0d141f] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {g.name} <span className="text-amber-400 capitalize">({g.rarity})</span>
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-400">
                      ATK +{g.attack} · ARM +{g.armor} · PWR {g.powerScore}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.click();
                        onEquipGear(g.id);
                      }}
                      className="min-h-[36px] px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium flex items-center gap-1"
                    >
                      <Swords className="w-3 h-3 text-amber-400" />
                      Equip
                    </button>
                    <button
                      type="button"
                      onClick={() => onDismantleGear(g.id)}
                      aria-label={`Dismantle ${g.name}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-md border border-slate-800 hover:border-red-500/50 text-slate-400 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
