import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  Coins,
  Factory,
  PackageCheck,
  Sparkles,
} from 'lucide-react';
import type { Commander, Company, CompanyType, Nation, Region } from '../shared/types';
import { COMPANY_CATALOG, RESOURCE_META } from '../shared/worldData';
import { soundFX } from '../client/audio';

interface EconomyWorkspaceProps {
  commander: Commander;
  companies: Company[];
  regions: Region[];
  nations: Nation[];
  preselectedRegionId?: string | null;
  onBuildCompany: (companyType: CompanyType, regionId: string) => void;
  onCollectCompany: (companyId: string) => void;
  onUpgradeCompany: (companyId: string, kind: 'level' | 'automation') => void;
  onClaimMission: (missionId: string) => void;
}

export const EconomyWorkspace: React.FC<EconomyWorkspaceProps> = ({
  commander,
  companies,
  regions,
  nations,
  preselectedRegionId,
  onBuildCompany,
  onCollectCompany,
  onUpgradeCompany,
  onClaimMission,
}) => {
  const [now, setNow] = useState(Date.now());
  const myNation = nations.find((n) => n.id === commander.nationId);

  const buildableRegions = useMemo(
    () =>
      regions.filter(
        (r) =>
          r.ownerNationId === commander.nationId ||
          Boolean(myNation?.alliedNationIds.includes(r.ownerNationId))
      ),
    [commander.nationId, myNation, regions]
  );

  const [selectedRegionId, setSelectedRegionId] = useState<string>(
    preselectedRegionId || buildableRegions[0]?.id || ''
  );
  const [selectedType, setSelectedType] = useState<CompanyType>('oil_rig');

  useEffect(() => {
    if (preselectedRegionId && buildableRegions.some((r) => r.id === preselectedRegionId)) {
      setSelectedRegionId(preselectedRegionId);
    } else if (!buildableRegions.some((r) => r.id === selectedRegionId) && buildableRegions[0]) {
      setSelectedRegionId(buildableRegions[0].id);
    }
  }, [buildableRegions, preselectedRegionId, selectedRegionId]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 2000);
    return () => window.clearInterval(id);
  }, []);

  const myCompanies = useMemo(
    () => companies.filter((c) => c.ownerId === commander.id),
    [companies, commander.id]
  );

  const regionById = useMemo(() => new Map(regions.map((r) => [r.id, r])), [regions]);
  const selectedRegion = regionById.get(selectedRegionId);
  const selectedSpec = COMPANY_CATALOG[selectedType];
  const isMatchedDeposit =
    selectedSpec.matchedResource && selectedRegion?.resource === selectedSpec.matchedResource;

  return (
    <div className="flex flex-col gap-6">
      {/* Resource Stockpile & Missions Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Industrial Complex Visual + Stockpile Summary */}
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#141c27] overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch">
          <div className="sm:col-span-5 relative min-h-[160px] bg-slate-900">
            <img
              src="/src/assets/images/company_refinery_complex_1798795612471.jpg"
              alt="Industrial refinery complex"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#141c27] via-transparent to-transparent sm:bg-gradient-to-r sm:from-transparent sm:to-[#141c27]" />
          </div>

          <div className="sm:col-span-7 p-4 flex flex-col justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-100">Industrial Stockpile</h2>
              <p className="text-xs text-slate-400">
                Logistics Bonus: +{((commander.skills.logistics - 1) * 10)}% output · National Tax: {myNation?.taxRate ?? 8}%
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-800">
              {(['oil', 'iron', 'grain', 'titanium', 'rations', 'ammo'] as const).map((key) => {
                const meta = RESOURCE_META[key];
                return (
                  <div key={key} className="py-1">
                    <div className="text-[11px] text-slate-400">{meta.label}</div>
                    <div className="text-base font-bold font-mono tabular-nums text-slate-100">
                      {commander.resources[key]}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Daily Commander Missions */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#141c27] p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h3 className="text-lg font-bold text-slate-100">Operations & Missions</h3>
            <span className="text-xs text-slate-400">Early-game progression</span>
          </div>

          <div className="flex flex-col gap-2.5">
            {commander.missions.map((m) => {
              const ready = !m.claimed && m.progress >= m.target;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-800/60 last:border-b-0"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-100 truncate">{m.title}</div>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                      {m.progress}/{m.target} · +{m.rewardCredits}₵ · +{m.rewardXp} XP
                    </div>
                  </div>
                  {m.claimed ? (
                    <span className="text-xs text-emerald-400 flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Claimed
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => {
                        soundFX.chime();
                        onClaimMission(m.id);
                      }}
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
                        ready
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Claim
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active Companies Grid + Construct New Company */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Construct Company Form */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-4">
          <div>
            <h3 className="text-xl font-bold text-slate-100">Construct New Company</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Match company type to a region's resource deposit for a +50% extraction yield.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-300">
              <span>Target Territory</span>
              <select
                value={selectedRegionId}
                onChange={(e) => setSelectedRegionId(e.target.value)}
                className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
              >
                {buildableRegions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} (+{r.bonusPct}% {r.resource.toUpperCase()})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(COMPANY_CATALOG) as CompanyType[]).map((type) => {
                const spec = COMPANY_CATALOG[type];
                const active = selectedType === type;
                const bonusHere = spec.matchedResource && selectedRegion?.resource === spec.matchedResource;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      soundFX.click();
                      setSelectedType(type);
                    }}
                    className={`min-h-[56px] p-2.5 rounded-lg border text-left transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-500/12 text-slate-100'
                        : 'border-slate-800 bg-[#0d141f] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{spec.label}</div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5 flex items-center justify-between">
                      <span>{spec.cost}₵</span>
                      {bonusHere && <span className="text-emerald-400 font-semibold">+50%</span>}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="p-3 rounded-lg bg-[#0d141f] border border-slate-800 text-xs text-slate-300 flex flex-col gap-1">
              <div className="font-semibold text-slate-100 flex items-center justify-between">
                <span>{selectedSpec.label}</span>
                <span className="font-mono text-amber-400">
                  {selectedSpec.basePerCycle}/cycle (20s)
                </span>
              </div>
              <p className="text-slate-400">{selectedSpec.description}</p>
              {isMatchedDeposit && (
                <div className="text-emerald-400 font-medium flex items-center gap-1 mt-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Regional Deposit Match (+50% Output Bonus)
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={!selectedRegionId || commander.credits < selectedSpec.cost}
              onClick={() => {
                soundFX.chime();
                onBuildCompany(selectedType, selectedRegionId);
              }}
              className="min-h-[46px] px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Factory className="w-4 h-4" />
              Build {selectedSpec.label} ({selectedSpec.cost}₵)
            </button>
          </div>
        </div>

        {/* Owned Companies List */}
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-xl font-bold text-slate-100">Your Active Companies</h3>
              <p className="text-xs text-slate-400">
                Production accrues every 20 seconds (up to 30 cycles banked).
              </p>
            </div>
            <span className="font-mono text-xs text-slate-400">{myCompanies.length} Facilities</span>
          </div>

          {myCompanies.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              You have no active companies yet. Build an Oil Refinery, Iron Foundry, or Agro Collective on the left to start generating passive resources.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {myCompanies.map((c) => {
                const spec = COMPANY_CATALOG[c.type];
                const reg = regionById.get(c.regionId);
                const cycles = Math.min(30, Math.floor((now - c.lastCollectedAt) / 20000));
                const nextIn = Math.max(0, 20 - Math.floor(((now - c.lastCollectedAt) % 20000) / 1000));
                const matched = spec.matchedResource && reg?.resource === spec.matchedResource;
                const levelCost = c.level * 350;
                const autoCost = c.automation * 420;

                return (
                  <div
                    key={c.id}
                    className="p-3.5 rounded-lg border border-slate-800 bg-[#0d141f] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span>{reg?.name || c.regionId}</span>
                        <span aria-hidden="true">·</span>
                        <span>Lv.{c.level}</span>
                        <span aria-hidden="true">·</span>
                        <span>Auto T{c.automation}</span>
                        {matched && <span className="text-emerald-400 font-medium">· +50% Match</span>}
                      </div>
                      <div className="text-base font-bold text-slate-100 mt-0.5 truncate">{c.name}</div>
                      <div className="text-xs font-mono tabular-nums text-slate-400 mt-0.5">
                        {cycles > 0
                          ? `${cycles} cycle(s) ready · Produces ${RESOURCE_META[spec.produces].label}`
                          : `Next cycle in ${nextIn}s · Produces ${RESOURCE_META[spec.produces].label}`}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={cycles < 1}
                        onClick={() => {
                          soundFX.chime();
                          onCollectCompany(c.id);
                        }}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <PackageCheck className="w-3.5 h-3.5" />
                        Collect {cycles > 0 ? `(${cycles})` : ''}
                      </button>

                      {c.level < 5 && (
                        <button
                          type="button"
                          disabled={commander.credits < levelCost}
                          onClick={() => onUpgradeCompany(c.id, 'level')}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-45 text-slate-200 text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap"
                        >
                          <ArrowUpCircle className="w-3.5 h-3.5 text-amber-400" />
                          Lv+1 ({levelCost}₵)
                        </button>
                      )}

                      {c.automation < 3 && (
                        <button
                          type="button"
                          disabled={commander.credits < autoCost}
                          onClick={() => onUpgradeCompany(c.id, 'automation')}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-45 text-slate-200 text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap"
                        >
                          <Coins className="w-3.5 h-3.5 text-sky-400" />
                          Auto ({autoCost}₵)
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
