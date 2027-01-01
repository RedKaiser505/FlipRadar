import React, { useEffect, useMemo, useState } from 'react';
import {
  Crosshair,
  Flame,
  Hammer,
  HeartPulse,
  Shield,
  Sparkles,
  Swords,
  Timer,
  Users,
  Map as MapIcon,
} from 'lucide-react';
import type {
  Battle,
  BattleStrike,
  Commander,
  MilitaryUnit,
  Nation,
  Region,
} from '../shared/types';
import { soundFX } from '../client/audio';

interface BattleTheaterProps {
  battles: Battle[];
  regions: Region[];
  nations: Nation[];
  militaryUnits: MilitaryUnit[];
  commander: Commander | null;
  selectedBattleId: string | null;
  lastStrike: { battleId: string; strike: BattleStrike } | null;
  onSelectBattle: (battleId: string) => void;
  onAction: (battleId: string, actionType: 'strike' | 'barrage' | 'fortify') => void;
  onEatRation: () => void;
  onGoToMap: () => void;
}

export const BattleTheater: React.FC<BattleTheaterProps> = ({
  battles,
  regions,
  nations,
  militaryUnits,
  commander,
  selectedBattleId,
  lastStrike,
  onSelectBattle,
  onAction,
  onEatRation,
  onGoToMap,
}) => {
  const [now, setNow] = useState(Date.now());
  const [floatingHits, setFloatingHits] = useState<BattleStrike[]>([]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const battle = battles.find((b) => b.id === selectedBattleId) || battles[0] || null;

  useEffect(() => {
    if (!lastStrike || !battle || lastStrike.battleId !== battle.id) return;
    setFloatingHits((prev) => [lastStrike.strike, ...prev].slice(0, 4));
    const timer = window.setTimeout(() => {
      setFloatingHits((prev) => prev.filter((s) => s.id !== lastStrike.strike.id));
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [lastStrike, battle]);

  // Desktop keyboard shortcuts: 1 = Strike, 2 = Barrage, 3 = Fortify, R = Ration
  useEffect(() => {
    if (!battle || !commander) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '1') {
        soundFX.strike(false, false);
        onAction(battle.id, 'strike');
      } else if (e.key === '2') {
        soundFX.strike(true, true);
        onAction(battle.id, 'barrage');
      } else if (e.key === '3') {
        soundFX.click();
        onAction(battle.id, 'fortify');
      } else if (e.key.toLowerCase() === 'r') {
        soundFX.chime();
        onEatRation();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [battle, commander, onAction, onEatRation]);

  const nationById = useMemo(() => new Map(nations.map((n) => [n.id, n])), [nations]);
  const regionById = useMemo(() => new Map(regions.map((r) => [r.id, r])), [regions]);

  if (!battle) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#141c27] p-8 flex flex-col items-center justify-center text-center min-h-[380px] gap-4">
        <Shield className="w-10 h-10 text-slate-500" />
        <div>
          <h2 className="text-2xl font-bold text-slate-100">No Active Frontlines</h2>
          <p className="text-sm text-slate-400 mt-1 max-w-md">
            Global borders are currently quiet. Open the Global Theater Map and select an adjacent enemy territory to launch a new offensive.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToMap}
          className="min-h-[44px] px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
        >
          <MapIcon className="w-4 h-4" />
          Open Theater Map
        </button>
      </div>
    );
  }

  const region = regionById.get(battle.regionId);
  const attacker = nationById.get(battle.attackerNationId);
  const defender = nationById.get(battle.defenderNationId);
  const myMu = commander?.muId ? militaryUnits.find((m) => m.id === commander.muId) : null;

  const isMuRallyHere =
    Boolean(myMu && myMu.rallyRegionId === battle.regionId) ||
    Boolean(
      myMu &&
        battle.participants.some(
          (p) => p.muId === myMu.id && p.commanderId !== commander?.id && now - p.lastHitAt < 45000
        )
    );

  const remainingSec = Math.max(0, Math.floor((battle.endsAt - now) / 1000));
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;

  const sortedParticipants = [...battle.participants].sort((a, b) => b.totalDamage - a.totalDamage);

  return (
    <div className="flex flex-col gap-4">
      {/* Multi-Battle Switcher Tabs */}
      {battles.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {battles.map((b) => {
            const reg = regionById.get(b.regionId);
            const atk = nationById.get(b.attackerNationId);
            const def = nationById.get(b.defenderNationId);
            const active = b.id === battle.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectBattle(b.id)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-amber-500/70 bg-amber-500/15 text-amber-300'
                    : 'border-slate-800 bg-[#141c27] text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-red-400" />
                <span>{reg?.name || b.regionId}</span>
                <span className="font-mono text-slate-400">
                  {atk?.code} vs {def?.code}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Battle Telemetry & Action Arena */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-5 relative overflow-hidden">
          {/* Header Row */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Live Frontline</span>
                <span aria-hidden="true">·</span>
                <span>{region?.resource.toUpperCase()} +{region?.bonusPct}% Sector</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5" />
                  Fortification {region?.fortification ?? 50}%
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-100 mt-1">
                Battle for {region?.name || battle.regionId}
              </h2>
            </div>

            <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-300">
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-slate-400" />
                <span>{battle.participants.length} Commanders</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Timer className="w-4 h-4 text-amber-400" />
                <span>
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </span>
              </div>
            </div>
          </div>

          {/* Tug of War Frontline Meter */}
          <div className="flex flex-col gap-2.5 py-2">
            <div className="flex items-center justify-between text-sm font-semibold">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: attacker?.color }} />
                <span className="text-slate-100">{attacker?.name}</span>
                <span className="text-xs font-mono text-slate-400">ATK · {battle.attackerDamage.toLocaleString()} DMG</span>
              </div>
              <div className="flex items-center gap-2 text-right">
                <span className="text-xs font-mono text-slate-400">{battle.defenderDamage.toLocaleString()} DMG · DEF</span>
                <span className="text-slate-100">{defender?.name}</span>
                <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: defender?.color }} />
              </div>
            </div>

            <div className="relative w-full h-5 rounded-lg bg-slate-900 border border-slate-700 overflow-hidden flex">
              <div
                className="h-full transition-all duration-200"
                style={{ width: `${battle.progress}%`, backgroundColor: attacker?.color || '#F59E0B' }}
              />
              <div
                className="h-full transition-all duration-200"
                style={{ width: `${100 - battle.progress}%`, backgroundColor: defender?.color || '#EF4444' }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_#fff]"
                style={{ left: `${battle.progress}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400">
              <span>{battle.progress.toFixed(1)}% Capture Progress</span>
              <span>{(100 - battle.progress).toFixed(1)}% Defense Hold</span>
            </div>
          </div>

          {/* Live Squad Rally & Floating Strike Telemetry */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 px-3.5 rounded-lg bg-[#0d141f] border border-slate-800 min-h-[54px]">
            <div className="flex items-center gap-2 text-xs">
              <Crosshair className={`w-4 h-4 ${isMuRallyHere ? 'text-amber-400' : 'text-slate-500'}`} />
              {isMuRallyHere ? (
                <span className="text-amber-300 font-medium">
                  Squad Rally Active [{myMu?.tag}] · +25% Coordinated Strike Damage
                </span>
              ) : (
                <span className="text-slate-400">
                  Join a Military Unit or rally teammates here for +25% Coordinated Damage
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 overflow-hidden">
              {floatingHits.map((hit) => (
                <span
                  key={hit.id}
                  className={`text-xs font-mono tabular-nums font-bold px-2 py-0.5 rounded ${
                    hit.isCrit ? 'text-amber-300 bg-amber-500/15' : 'text-slate-200 bg-slate-800'
                  }`}
                >
                  {hit.side === 'attacker' ? '+' : '-'}
                  {hit.damage} {hit.isCrit ? 'CRIT' : ''}
                </span>
              ))}
            </div>
          </div>

          {/* Combat Action Controls (Ergonomic for both Desktop & Mobile Thumb Zone) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              disabled={!commander || commander.energy < 10}
              onClick={() => {
                soundFX.strike(false, false);
                onAction(battle.id, 'strike');
              }}
              className="min-h-[52px] px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-2">
                <Swords className="w-4 h-4" />
                Standard Strike
              </span>
              <span className="text-xs font-mono tabular-nums opacity-80">10 EN</span>
            </button>

            <button
              type="button"
              disabled={!commander || commander.energy < 15 || commander.resources.ammo < 1}
              onClick={() => {
                soundFX.strike(true, true);
                onAction(battle.id, 'barrage');
              }}
              className="min-h-[52px] px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-semibold text-sm flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                Heavy Barrage
              </span>
              <span className="text-xs font-mono tabular-nums opacity-90">
                15 EN · {commander?.resources.ammo ?? 0} Ammo
              </span>
            </button>

            <button
              type="button"
              disabled={!commander || commander.energy < 10}
              onClick={() => {
                soundFX.click();
                onAction(battle.id, 'fortify');
              }}
              className="min-h-[52px] px-4 py-2.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 disabled:opacity-45 text-slate-100 font-semibold text-sm flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-2">
                <Hammer className="w-4 h-4 text-sky-400" />
                Field Fortify
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-400">10 EN</span>
            </button>

            <button
              type="button"
              disabled={!commander || commander.resources.rations < 1 || commander.energy >= commander.maxEnergy}
              onClick={() => {
                soundFX.chime();
                onEatRation();
              }}
              className="min-h-[52px] px-4 py-2.5 rounded-lg border border-emerald-700/60 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:border-slate-800 disabled:bg-slate-900 disabled:text-slate-500 text-emerald-300 font-semibold text-sm flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-2">
                <HeartPulse className="w-4 h-4" />
                Eat Ration
              </span>
              <span className="text-xs font-mono tabular-nums">
                +35 EN ({commander?.resources.rations ?? 0})
              </span>
            </button>
          </div>
          <p className="hidden md:block text-xs text-slate-500">
            Hotkeys: <span className="font-mono text-slate-400">1</span> Strike · <span className="font-mono text-slate-400">2</span> Barrage · <span className="font-mono text-slate-400">3</span> Fortify · <span className="font-mono text-slate-400">R</span> Eat Ration
          </p>
        </div>

        {/* Live Combat Feed & Top Frontline Commanders */}
        <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#141c27] p-4 flex flex-col gap-4 max-h-[480px]">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h3 className="text-lg font-bold text-slate-100">Live Combat Log</h3>
            <span className="text-xs font-mono text-slate-400">{battle.recentStrikes.length} recent hits</span>
          </div>

          <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1 min-h-[160px]">
            {battle.recentStrikes.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No strikes fired yet. Execute the opening salvo!
              </p>
            ) : (
              battle.recentStrikes.map((s) => {
                const nat = nationById.get(s.nationId);
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-slate-800/70"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-100 truncate">
                        {s.muTag ? `[${s.muTag}] ` : ''}
                        {s.commanderName}
                      </span>
                      <div className="text-slate-400 flex items-center gap-1.5">
                        <span style={{ color: nat?.color }}>{nat?.code}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{s.actionType}</span>
                        {s.isRallyBoosted && <span className="text-amber-400">· Rally</span>}
                      </div>
                    </div>
                    <div className="font-mono tabular-nums text-right shrink-0">
                      <span className={s.isCrit ? 'text-amber-400 font-bold' : 'text-slate-200'}>
                        {s.damage} DMG
                      </span>
                      {s.isCrit && <div className="text-[10px] text-amber-400">CRIT</div>}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {sortedParticipants.length > 0 && (
            <div className="pt-2 border-t border-slate-800">
              <div className="text-xs font-semibold text-slate-400 mb-2">Frontline Contributors</div>
              <div className="flex flex-col gap-1.5">
                {sortedParticipants.slice(0, 4).map((p, idx) => (
                  <div key={p.commanderId} className="flex items-center justify-between text-xs">
                    <span className="text-slate-200 truncate">
                      {idx + 1}. {p.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-300">
                      {p.totalDamage.toLocaleString()} DMG
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
