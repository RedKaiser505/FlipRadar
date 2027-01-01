import React, { useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Factory,
  Flame,
  Minus,
  Plus,
  RotateCcw,
  Shield,
  Swords,
  Wheat,
  Droplets,
  Hammer,
  Cpu,
  X,
} from 'lucide-react';
import type { Battle, Commander, Nation, Region, ResourceType } from '../shared/types';
import { soundFX } from '../client/audio';

interface WorldMapTheaterProps {
  nations: Nation[];
  regions: Region[];
  battles: Battle[];
  commander: Commander | null;
  rallyRegionId: string | null;
  onSelectBattle: (battleId: string) => void;
  onLaunchInvasion: (regionId: string) => void;
  onQuickBuildCompany: (regionId: string) => void;
  onSetMuRally: (regionId: string) => void;
}

const RESOURCE_LABEL: Record<ResourceType, { name: string; color: string }> = {
  oil: { name: 'Oil', color: '#F59E0B' },
  iron: { name: 'Iron', color: '#94A3B8' },
  grain: { name: 'Grain', color: '#10B981' },
  titanium: { name: 'Titanium', color: '#38BDF8' },
};

function ResourceGlyph({ type }: { type: ResourceType }) {
  if (type === 'oil') return <Droplets className="w-3.5 h-3.5 text-amber-400" />;
  if (type === 'iron') return <Hammer className="w-3.5 h-3.5 text-slate-300" />;
  if (type === 'grain') return <Wheat className="w-3.5 h-3.5 text-emerald-400" />;
  return <Cpu className="w-3.5 h-3.5 text-sky-400" />;
}

export const WorldMapTheater: React.FC<WorldMapTheaterProps> = ({
  nations,
  regions,
  battles,
  commander,
  rallyRegionId,
  onSelectBattle,
  onLaunchInvasion,
  onQuickBuildCompany,
  onSetMuRally,
}) => {
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(
    () => battles[0]?.regionId || regions[0]?.id || null
  );
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number; moved: boolean }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });

  const nationById = useMemo(() => new Map(nations.map((n) => [n.id, n])), [nations]);
  const battleById = useMemo(() => new Map(battles.map((b) => [b.id, b])), [battles]);

  const selectedRegion = regions.find((r) => r.id === selectedRegionId) || regions[0] || null;
  const selectedOwner = selectedRegion ? nationById.get(selectedRegion.ownerNationId) : undefined;
  const selectedBattle = selectedRegion?.activeBattleId ? battleById.get(selectedRegion.activeBattleId) : undefined;

  const canInvade = useMemo(() => {
    if (!selectedRegion || !commander) return { allowed: false, reason: 'Deploy a Commander first' };
    if (selectedRegion.ownerNationId === commander.nationId) {
      return { allowed: false, reason: 'Controlled by your nation' };
    }
    if (selectedRegion.activeBattleId) {
      return { allowed: false, reason: 'Frontline battle active' };
    }
    const myNation = nationById.get(commander.nationId);
    if (myNation?.alliedNationIds.includes(selectedRegion.ownerNationId)) {
      return { allowed: false, reason: 'Allied territory' };
    }
    const bordersOwn = selectedRegion.adjacentIds.some((adjId) => {
      const adj = regions.find((r) => r.id === adjId);
      return adj?.ownerNationId === commander.nationId;
    });
    if (!bordersOwn) {
      return { allowed: false, reason: 'Must border your territory' };
    }
    return { allowed: true, reason: '' };
  }, [commander, nationById, regions, selectedRegion]);

  const canBuildHere = useMemo(() => {
    if (!selectedRegion || !commander) return false;
    if (selectedRegion.ownerNationId === commander.nationId) return true;
    const myNation = nationById.get(commander.nationId);
    return Boolean(myNation?.alliedNationIds.includes(selectedRegion.ownerNationId));
  }, [commander, nationById, selectedRegion]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      dragRef.current.moved = true;
    }
    setPan({
      x: Math.max(-280, Math.min(280, dragRef.current.origX + dx)),
      y: Math.max(-180, Math.min(180, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const selectRegion = (regionId: string) => {
    if (dragRef.current.moved) return;
    soundFX.click();
    setSelectedRegionId(regionId);
    setMobileSheetOpen(true);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-full min-h-[480px]">
      {/* Primary Interactive Tactical Map Canvas */}
      <div className="lg:col-span-8 xl:col-span-9 relative rounded-xl border border-slate-800 bg-[#0d141f] overflow-hidden flex flex-col">
        {/* Map Header Bar */}
        <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-800/80 bg-[#111926]/90 backdrop-blur-sm z-10">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-wide text-slate-100 truncate">
              Global Theater Map
            </h2>
            <p className="text-xs text-slate-400 truncate">
              {battles.length} active {battles.length === 1 ? 'frontline' : 'frontlines'} · Tap any region to inspect or deploy
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.2).toFixed(2))))}
              aria-label="Zoom out map"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-700 transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.2).toFixed(2))))}
              aria-label="Zoom in map"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Reset map view"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-700 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Pan & Zoom Interactive SVG Map */}
        <div
          className="relative flex-1 min-h-[340px] lg:min-h-[480px] select-none touch-none cursor-grab active:cursor-grabbing overflow-hidden"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {/* Generated Tactical Sea & Topographic Backdrop */}
          <img
            src="/src/assets/images/warera_world_backdrop_1798795610400.jpg"
            alt="Global strategic command ocean backdrop"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-40 pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0b1018]/65 via-transparent to-[#0b1018]/80 pointer-events-none" />

          <div
            className="w-full h-full flex items-center justify-center transition-transform duration-150 ease-out"
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            }}
          >
            <svg
              viewBox="0 0 1000 560"
              className="w-full h-full max-h-[560px] drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)]"
              role="img"
              aria-label="Interactive geopolitical world map"
            >
              {/* Subtle Supply Corridor Links */}
              {regions.map((region) =>
                region.adjacentIds.map((adjId) => {
                  if (region.id > adjId) return null;
                  const target = regions.find((r) => r.id === adjId);
                  if (!target) return null;
                  return (
                    <line
                      key={`${region.id}-${adjId}`}
                      x1={region.labelX}
                      y1={region.labelY}
                      x2={target.labelX}
                      y2={target.labelY}
                      stroke="rgba(148, 163, 184, 0.16)"
                      strokeWidth="1.2"
                      strokeDasharray="4 4"
                    />
                  );
                })
              )}

              {/* Territory Polygons */}
              {regions.map((region) => {
                const owner = nationById.get(region.ownerNationId);
                const isSelected = region.id === selectedRegion?.id;
                const hasBattle = Boolean(region.activeBattleId);
                const isRally = rallyRegionId === region.id;
                const isOwn = commander?.nationId === region.ownerNationId;
                const baseColor = owner?.color || '#64748B';

                return (
                  <g
                    key={region.id}
                    onClick={() => selectRegion(region.id)}
                    className="cursor-pointer group"
                  >
                    <path
                      d={region.svgPath}
                      fill={baseColor}
                      fillOpacity={isSelected ? 0.38 : isOwn ? 0.28 : 0.18}
                      stroke={isSelected ? '#F8FAFC' : hasBattle ? '#EF4444' : baseColor}
                      strokeWidth={isSelected ? 3 : hasBattle ? 2.4 : 1.4}
                      strokeLinejoin="round"
                      className="transition-opacity duration-150 group-hover:fill-opacity-35"
                    />

                    {/* Region Name & Owner Code */}
                    <text
                      x={region.labelX}
                      y={region.labelY - 4}
                      textAnchor="middle"
                      fill="#F8FAFC"
                      fontSize="10.5"
                      fontWeight="600"
                      className="pointer-events-none select-none"
                      style={{ textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}
                    >
                      {region.name.split(' ')[0]}
                    </text>
                    <text
                      x={region.labelX}
                      y={region.labelY + 10}
                      textAnchor="middle"
                      fill={baseColor}
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight="700"
                      className="pointer-events-none select-none"
                    >
                      {owner?.code} · {region.resource.slice(0, 3).toUpperCase()}
                    </text>

                    {/* Active Frontline Battle Marker */}
                    {hasBattle && (
                      <g transform={`translate(${region.labelX}, ${region.labelY - 22})`} className="pointer-events-none">
                        <circle r="10" fill="#DC2626" fillOpacity="0.92" stroke="#FCA5A5" strokeWidth="1.5" />
                        <path
                          d="M-4 4 L4 -4 M-4 -4 L4 4"
                          stroke="#FFFFFF"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {/* Military Unit Rally Target Marker */}
                    {isRally && (
                      <g transform={`translate(${region.labelX + 26}, ${region.labelY - 16})`} className="pointer-events-none">
                        <circle r="8" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.8" />
                        <circle r="2.5" fill="#F59E0B" />
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Bottom Map Legend Strip */}
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            <div className="flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-lg bg-[#0b1018]/85 border border-slate-800 backdrop-blur-sm pointer-events-auto">
              {nations.map((n) => {
                const count = regions.filter((r) => r.ownerNationId === n.id).length;
                return (
                  <div key={n.id} className="flex items-center gap-1.5 text-xs text-slate-300">
                    <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: n.color }} />
                    <span className="font-medium">{n.code}</span>
                    <span className="font-mono tabular-nums text-slate-400">{count}</span>
                  </div>
                );
              })}
            </div>

            {battles.length > 0 && (
              <button
                type="button"
                onClick={() => onSelectBattle(battles[0].id)}
                className="pointer-events-auto min-h-[40px] px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-2 shadow-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Swords className="w-3.5 h-3.5" />
                Jump to Active Front ({battles.length})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Desktop Right Region Inspector Panel */}
      <aside className="hidden lg:flex lg:col-span-4 xl:col-span-3 flex-col rounded-xl border border-slate-800 bg-[#141c27] p-4 gap-4">
        {selectedRegion && selectedOwner ? (
          <RegionInspectorBody
            region={selectedRegion}
            owner={selectedOwner}
            battle={selectedBattle}
            nations={nations}
            commander={commander}
            rallyRegionId={rallyRegionId}
            canInvade={canInvade}
            canBuildHere={canBuildHere}
            onSelectBattle={onSelectBattle}
            onLaunchInvasion={onLaunchInvasion}
            onQuickBuildCompany={onQuickBuildCompany}
            onSetMuRally={onSetMuRally}
          />
        ) : (
          <p className="text-sm text-slate-400">Select a territory on the map to inspect resources and military status.</p>
        )}
      </aside>

      {/* Mobile Slide-Up Bottom Sheet Inspector */}
      {mobileSheetOpen && selectedRegion && selectedOwner && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-xs flex items-end"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl border-t border-slate-700 bg-[#141c27] p-5 pb-8 max-h-[78vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-1 bg-slate-600 rounded-full mx-auto" />
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Close region panel"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <RegionInspectorBody
              region={selectedRegion}
              owner={selectedOwner}
              battle={selectedBattle}
              nations={nations}
              commander={commander}
              rallyRegionId={rallyRegionId}
              canInvade={canInvade}
              canBuildHere={canBuildHere}
              onSelectBattle={(bid) => {
                setMobileSheetOpen(false);
                onSelectBattle(bid);
              }}
              onLaunchInvasion={(rid) => {
                setMobileSheetOpen(false);
                onLaunchInvasion(rid);
              }}
              onQuickBuildCompany={(rid) => {
                setMobileSheetOpen(false);
                onQuickBuildCompany(rid);
              }}
              onSetMuRally={onSetMuRally}
            />
          </div>
        </div>
      )}
    </div>
  );
};

interface InspectorProps {
  region: Region;
  owner: Nation;
  battle?: Battle;
  nations: Nation[];
  commander: Commander | null;
  rallyRegionId: string | null;
  canInvade: { allowed: boolean; reason: string };
  canBuildHere: boolean;
  onSelectBattle: (battleId: string) => void;
  onLaunchInvasion: (regionId: string) => void;
  onQuickBuildCompany: (regionId: string) => void;
  onSetMuRally: (regionId: string) => void;
}

const RegionInspectorBody: React.FC<InspectorProps> = ({
  region,
  owner,
  battle,
  nations,
  commander,
  rallyRegionId,
  canInvade,
  canBuildHere,
  onSelectBattle,
  onLaunchInvasion,
  onQuickBuildCompany,
  onSetMuRally,
}) => {
  const attacker = battle ? nations.find((n) => n.id === battle.attackerNationId) : undefined;
  const defender = battle ? nations.find((n) => n.id === battle.defenderNationId) : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: owner.color }} />
          <span>{owner.name}</span>
          <span aria-hidden="true">·</span>
          <span>{region.adjacentIds.length} Borders</span>
        </div>
        <h3 className="text-2xl font-bold text-slate-100 mt-1">{region.name}</h3>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-800">
        <div>
          <div className="text-xs text-slate-400">Deposit Bonus</div>
          <div className="flex items-center gap-1.5 mt-1 text-sm font-semibold text-slate-100">
            <ResourceGlyph type={region.resource} />
            <span>+{region.bonusPct}% {RESOURCE_LABEL[region.resource].name}</span>
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-400">Fortification</div>
          <div className="flex items-center gap-1.5 mt-1 text-sm font-semibold font-mono tabular-nums text-slate-100">
            <Shield className="w-3.5 h-3.5 text-slate-400" />
            <span>{region.fortification}%</span>
          </div>
        </div>
      </div>

      {/* Active Frontline Card inside Inspector */}
      {battle && attacker && defender && (
        <div className="pt-3 border-t border-slate-800 flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-red-400">
            <span className="flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              Active Frontline
            </span>
            <span className="font-mono tabular-nums">{battle.progress.toFixed(1)}% Capture</span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden flex">
            <div
              className="h-full transition-all duration-200"
              style={{ width: `${battle.progress}%`, backgroundColor: attacker.color }}
            />
            <div
              className="h-full transition-all duration-200"
              style={{ width: `${100 - battle.progress}%`, backgroundColor: defender.color }}
            />
          </div>

          <div className="flex justify-between text-xs text-slate-300">
            <span>{attacker.code} (ATK)</span>
            <span>{defender.code} (DEF)</span>
          </div>

          <button
            type="button"
            onClick={() => onSelectBattle(battle.id)}
            className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Swords className="w-4 h-4" />
            Deploy to Frontline
          </button>
        </div>
      )}

      {/* Primary Region Actions */}
      <div className="pt-3 border-t border-slate-800 flex flex-col gap-2.5">
        {!battle && (
          <button
            type="button"
            disabled={!canInvade.allowed}
            onClick={() => onLaunchInvasion(region.id)}
            className={`w-full min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
              canInvade.allowed
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Swords className="w-4 h-4" />
            {canInvade.allowed ? 'Launch Invasion (150₵)' : canInvade.reason}
          </button>
        )}

        {canBuildHere && (
          <button
            type="button"
            onClick={() => onQuickBuildCompany(region.id)}
            className="w-full min-h-[44px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-100 text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Factory className="w-4 h-4 text-amber-400" />
            Build Company in Region
          </button>
        )}

        {commander?.muId && (
          <button
            type="button"
            onClick={() => onSetMuRally(region.id)}
            className={`w-full min-h-[44px] px-4 py-2 rounded-lg border text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
              rallyRegionId === region.id
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-slate-700 bg-slate-800/50 hover:bg-slate-800 text-slate-200'
            }`}
          >
            <Crosshair className="w-4 h-4" />
            {rallyRegionId === region.id ? 'MU Rally Point Active' : 'Pin as MU Rally Target'}
          </button>
        )}
      </div>
    </div>
  );
};
