import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  Crown,
  Landmark,
  LogOut,
  Plus,
  Shield,
  ThumbsDown,
  ThumbsUp,
  Trophy,
  Users,
} from 'lucide-react';
import type {
  Commander,
  MilitaryUnit,
  Nation,
  OnlinePresence,
  PoliticalBill,
  Region,
  WorldSnapshot,
} from '../shared/types';
import { soundFX } from '../client/audio';

interface PoliticsAndUnitsProps {
  commander: Commander;
  nations: Nation[];
  regions: Region[];
  militaryUnits: MilitaryUnit[];
  bills: PoliticalBill[];
  onlineCommanders: OnlinePresence[];
  leaderboard: WorldSnapshot['leaderboard'];
  onCreateMu: (name: string, tag: string, description: string) => void;
  onJoinMu: (muId: string) => void;
  onLeaveMu: () => void;
  onSetMuRally: (regionId: string | null) => void;
  onProposeBill: (payload: {
    title: string;
    billType: 'declare_war' | 'peace_pact' | 'tax_rate';
    targetNationId?: string;
    newTaxRate?: number;
  }) => void;
  onVoteBill: (billId: string, vote: 'yes' | 'no') => void;
}

export const PoliticsAndUnits: React.FC<PoliticsAndUnitsProps> = ({
  commander,
  nations,
  regions,
  militaryUnits,
  bills,
  onlineCommanders,
  leaderboard,
  onCreateMu,
  onJoinMu,
  onLeaveMu,
  onSetMuRally,
  onProposeBill,
  onVoteBill,
}) => {
  const [subTab, setSubTab] = useState<'units' | 'politics' | 'rankings'>('units');

  // Create MU state
  const [muName, setMuName] = useState('');
  const [muTag, setMuTag] = useState('');
  const [muDesc, setMuDesc] = useState('');

  // Propose Bill state
  const [billType, setBillType] = useState<'tax_rate' | 'declare_war' | 'peace_pact'>('tax_rate');
  const [billTitle, setBillTitle] = useState('');
  const [targetNationId, setTargetNationId] = useState(
    () => nations.find((n) => n.id !== commander.nationId)?.id || ''
  );
  const [newTaxRate, setNewTaxRate] = useState(8);

  const nationById = useMemo(() => new Map(nations.map((n) => [n.id, n])), [nations]);
  const regionById = useMemo(() => new Map(regions.map((r) => [r.id, r])), [regions]);
  const myNation = nationById.get(commander.nationId);
  const myMu = commander.muId ? militaryUnits.find((m) => m.id === commander.muId) : null;

  const nationBills = useMemo(
    () => bills.filter((b) => b.nationId === commander.nationId),
    [bills, commander.nationId]
  );

  const handleCreateMuSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundFX.chime();
    onCreateMu(muName, muTag, muDesc);
    setMuName('');
    setMuTag('');
    setMuDesc('');
  };

  const handleProposeBill = (e: React.FormEvent) => {
    e.preventDefault();
    soundFX.chime();
    const autoTitle =
      billTitle.trim() ||
      (billType === 'tax_rate'
        ? `Set Production Tax Rate to ${newTaxRate}%`
        : billType === 'declare_war'
        ? `Declare War on ${nationById.get(targetNationId)?.name || 'Target'}`
        : `Sign Peace Pact with ${nationById.get(targetNationId)?.name || 'Target'}`);
    onProposeBill({
      title: autoTitle,
      billType,
      targetNationId: billType === 'tax_rate' ? undefined : targetNationId,
      newTaxRate: billType === 'tax_rate' ? newTaxRate : undefined,
    });
    setBillTitle('');
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-1.5 p-1 rounded-lg bg-[#141c27] border border-slate-800 w-fit overflow-x-auto max-w-full">
        <button
          type="button"
          onClick={() => setSubTab('units')}
          className={`min-h-[40px] px-4 py-1.5 rounded-md text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'units' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Military Units
        </button>
        <button
          type="button"
          onClick={() => setSubTab('politics')}
          className={`min-h-[40px] px-4 py-1.5 rounded-md text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'politics' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Landmark className="w-3.5 h-3.5" />
          Nation & Congress
        </button>
        <button
          type="button"
          onClick={() => setSubTab('rankings')}
          className={`min-h-[40px] px-4 py-1.5 rounded-md text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'rankings' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
          Rankings
        </button>
      </div>

      {/* Military Units View */}
      {subTab === 'units' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-2xl font-bold text-slate-100">Military Units</h2>
                <p className="text-xs text-slate-400">
                  Coordinate attacks with squadmates for +25% Rally Combat Damage.
                </p>
              </div>
              {myMu && (
                <button
                  type="button"
                  onClick={onLeaveMu}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Leave [{myMu.tag}]
                </button>
              )}
            </div>

            {myMu && (
              <div className="p-3.5 rounded-lg border border-amber-500/40 bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-amber-300 font-semibold">
                    Active Unit: [{myMu.tag}] {myMu.name}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    Rally Target:{' '}
                    <span className="font-semibold text-white">
                      {myMu.rallyRegionId ? regionById.get(myMu.rallyRegionId)?.name : 'None pinned'}
                    </span>
                  </div>
                </div>
                <select
                  value={myMu.rallyRegionId || ''}
                  onChange={(e) => onSetMuRally(e.target.value || null)}
                  aria-label="Set Military Unit rally region"
                  className="min-h-[40px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-xs text-slate-100"
                >
                  <option value="">No Rally Target</option>
                  {regions.map((r) => (
                    <option key={r.id} value={r.id}>
                      Rally: {r.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-col divide-y divide-slate-800/80">
              {militaryUnits.map((mu) => {
                const nat = nationById.get(mu.nationId);
                const isMember = commander.muId === mu.id;
                const onlineCount = onlineCommanders.filter((o) => o.muId === mu.id).length;
                return (
                  <div key={mu.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                        <span className="font-mono text-amber-400">[{mu.tag}]</span>
                        <span className="truncate">{mu.name}</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                        <span style={{ color: nat?.color }}>{nat?.name}</span>
                        <span aria-hidden="true">·</span>
                        <span>Leader: {mu.leaderName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{mu.memberIds.length + 1} members</span>
                        {onlineCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-400 font-mono tabular-nums">{onlineCount} active</span>
                          </>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{mu.description}</p>
                    </div>

                    <button
                      type="button"
                      disabled={isMember}
                      onClick={() => {
                        soundFX.chime();
                        onJoinMu(mu.id);
                      }}
                      className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 self-start sm:self-center transition-colors ${
                        isMember
                          ? 'bg-slate-800 text-emerald-400 cursor-default'
                          : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      }`}
                    >
                      {isMember ? 'Enlisted' : 'Join Unit'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Form New Military Unit */}
          <form
            onSubmit={handleCreateMuSubmit}
            className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-4 h-fit"
          >
            <div>
              <h3 className="text-xl font-bold text-slate-100">Form Military Unit</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Lead your own tactical unit, set frontline rally targets, and share war room comms (Cost: 250₵).
              </p>
            </div>

            <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
              <span>Unit Name</span>
              <input
                type="text"
                required
                maxLength={28}
                value={muName}
                onChange={(e) => setMuName(e.target.value)}
                placeholder="e.g. Obsidian Vanguard"
                className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm text-slate-100"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
              <span>Unit Tag (2–5 letters)</span>
              <input
                type="text"
                required
                maxLength={5}
                value={muTag}
                onChange={(e) => setMuTag(e.target.value.toUpperCase())}
                placeholder="e.g. OBSD"
                className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm font-mono uppercase text-slate-100"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
              <span>Charter / Mission</span>
              <input
                type="text"
                maxLength={120}
                value={muDesc}
                onChange={(e) => setMuDesc(e.target.value)}
                placeholder="Coordinated frontline operations..."
                className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm text-slate-100"
              />
            </label>

            <button
              type="submit"
              disabled={Boolean(commander.muId) || commander.credits < 250}
              className="min-h-[46px] px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              {commander.muId ? 'Leave Current Unit First' : 'Found Military Unit (250₵)'}
            </button>
          </form>
        </div>
      )}

      {/* Politics & Congress View */}
      {subTab === 'politics' && myNation && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* Nation Overview */}
            <div className="rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: myNation.color }} />
                    <span>National Government</span>
                    <span aria-hidden="true">·</span>
                    <span>Capital: {myNation.capitalName}</span>
                  </div>
                  <h2 className="text-2xl font-bold text-slate-100 mt-1">{myNation.name}</h2>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-xs text-slate-400">National Treasury</div>
                  <div className="text-lg font-bold text-amber-400">{myNation.treasury.toLocaleString()}₵</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <div className="text-slate-400">Production Tax</div>
                  <div className="text-sm font-bold font-mono tabular-nums text-slate-100 mt-0.5">
                    {myNation.taxRate}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Alliances</div>
                  <div className="text-sm font-semibold text-emerald-400 mt-0.5">
                    {myNation.alliedNationIds.length === 0
                      ? 'None'
                      : myNation.alliedNationIds.map((id) => nationById.get(id)?.code).join(', ')}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Active Wars</div>
                  <div className="text-sm font-semibold text-red-400 mt-0.5">
                    {myNation.atWarNationIds.length === 0
                      ? 'Peace'
                      : myNation.atWarNationIds.map((id) => nationById.get(id)?.code).join(', ')}
                  </div>
                </div>
              </div>
            </div>

            {/* Active Congress Bills */}
            <div className="rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <h3 className="text-xl font-bold text-slate-100">Congress Resolutions</h3>
                <span className="text-xs text-slate-400">3 Yes votes enact immediately</span>
              </div>

              {nationBills.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">No active legislative bills in your nation.</p>
              ) : (
                <div className="flex flex-col divide-y divide-slate-800/70">
                  {nationBills.map((b) => {
                    const voted = b.voterIds.includes(commander.id);
                    return (
                      <div key={b.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-100">{b.title}</div>
                          <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                            <span>Proposed by {b.proposerName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-emerald-400">Yes {b.yesVotes}</span>
                            <span aria-hidden="true">/</span>
                            <span className="font-mono tabular-nums text-red-400">No {b.noVotes}</span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize font-medium text-amber-400">{b.status}</span>
                          </div>
                        </div>

                        {b.status === 'active' && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={voted}
                              onClick={() => onVoteBill(b.id, 'yes')}
                              className="min-h-[38px] px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold flex items-center gap-1"
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                              Yes
                            </button>
                            <button
                              type="button"
                              disabled={voted}
                              onClick={() => onVoteBill(b.id, 'no')}
                              className="min-h-[38px] px-3 py-1 rounded-lg bg-red-600 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold flex items-center gap-1"
                            >
                              <ThumbsDown className="w-3.5 h-3.5" />
                              No
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Propose New Bill */}
          <form
            onSubmit={handleProposeBill}
            className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-4 h-fit"
          >
            <div>
              <h3 className="text-xl font-bold text-slate-100">Table Legislative Bill</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Shape national tax policy, forge alliances, or authorize military declarations.
              </p>
            </div>

            <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
              <span>Bill Type</span>
              <select
                value={billType}
                onChange={(e) => setBillType(e.target.value as 'tax_rate' | 'declare_war' | 'peace_pact')}
                className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm text-slate-100"
              >
                <option value="tax_rate">Adjust Production Tax</option>
                <option value="declare_war">Declare War</option>
                <option value="peace_pact">Sign Alliance & Peace Pact</option>
              </select>
            </label>

            {billType === 'tax_rate' ? (
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
                <span>Proposed Tax Rate ({newTaxRate}%)</span>
                <input
                  type="range"
                  min={0}
                  max={25}
                  value={newTaxRate}
                  onChange={(e) => setNewTaxRate(Number(e.target.value))}
                  className="accent-amber-500 h-8"
                />
              </label>
            ) : (
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
                <span>Target Nation</span>
                <select
                  value={targetNationId}
                  onChange={(e) => setTargetNationId(e.target.value)}
                  className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm text-slate-100"
                >
                  {nations
                    .filter((n) => n.id !== commander.nationId)
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.name} ({n.code})
                      </option>
                    ))}
                </select>
              </label>
            )}

            <label className="flex flex-col gap-1 text-xs font-medium text-slate-300">
              <span>Resolution Title (optional)</span>
              <input
                type="text"
                maxLength={70}
                value={billTitle}
                onChange={(e) => setBillTitle(e.target.value)}
                placeholder="Auto-generated if left blank"
                className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm text-slate-100"
              />
            </label>

            <button
              type="submit"
              className="min-h-[46px] px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Crown className="w-4 h-4" />
              Submit to Congress
            </button>
          </form>
        </div>
      )}

      {/* Global Rankings View */}
      {subTab === 'rankings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-3">
            <h2 className="text-2xl font-bold text-slate-100 border-b border-slate-800 pb-3">
              Global Commander Leaderboard
            </h2>
            {leaderboard.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">No commanders ranked yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3 font-medium">Rank</th>
                      <th className="py-2 pr-3 font-medium">Commander</th>
                      <th className="py-2 pr-3 font-medium">Nation</th>
                      <th className="py-2 pr-3 font-medium text-right">Level</th>
                      <th className="py-2 font-medium text-right">War Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {leaderboard.map((row, idx) => {
                      const nat = nationById.get(row.nationId);
                      const isSelf = row.id === commander.id;
                      return (
                        <tr key={row.id} className={isSelf ? 'bg-amber-500/10' : ''}>
                          <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-400">#{idx + 1}</td>
                          <td className="py-2.5 pr-3 font-semibold text-slate-100">
                            {row.muTag ? `[${row.muTag}] ` : ''}
                            {row.name}
                          </td>
                          <td className="py-2.5 pr-3 font-mono" style={{ color: nat?.color }}>
                            {nat?.code}
                          </td>
                          <td className="py-2.5 pr-3 font-mono tabular-nums text-right text-slate-300">
                            {row.level}
                          </td>
                          <td className="py-2.5 font-mono tabular-nums text-right font-bold text-amber-400">
                            {row.warScore.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-3">
            <h3 className="text-xl font-bold text-slate-100 border-b border-slate-800 pb-3">
              Territorial Balance of Power
            </h3>
            <div className="flex flex-col gap-3">
              {nations
                .map((n) => ({
                  nation: n,
                  count: regions.filter((r) => r.ownerNationId === n.id).length,
                }))
                .sort((a, b) => b.count - a.count)
                .map(({ nation, count }) => {
                  const pct = Math.round((count / Math.max(1, regions.length)) * 100);
                  return (
                    <div key={nation.id} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-100 flex items-center gap-2">
                          <Shield className="w-3.5 h-3.5" style={{ color: nation.color }} />
                          {nation.name}
                        </span>
                        <span className="font-mono tabular-nums text-slate-300">
                          {count} regions ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: nation.color }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
