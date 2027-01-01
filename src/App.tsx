import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Crosshair,
  Download,
  Globe2,
  Landmark,
  MessageSquare,
  RefreshCw,
  Shield,
  ShoppingBag,
  Swords,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { useWarEraSocket } from './client/useWarEraSocket';
import { usePWAInstall } from './client/usePWAInstall';
import { soundFX } from './client/audio';
import { WorldMapTheater } from './components/WorldMapTheater';
import { BattleTheater } from './components/BattleTheater';
import { EconomyWorkspace } from './components/EconomyWorkspace';
import { MarketExchange } from './components/MarketExchange';
import { ArmoryPanel } from './components/ArmoryPanel';
import { PoliticsAndUnits } from './components/PoliticsAndUnits';
import { LiveCommsDrawer } from './components/LiveCommsDrawer';
import { OnboardingModal, SyncDeviceModal } from './components/SyncAndOnboardingModals';

type NavTab = 'map' | 'battle' | 'economy' | 'market' | 'armory' | 'politics' | 'comms';

export default function App() {
  const {
    world,
    commander,
    connected,
    authChecked,
    toasts,
    lastStrike,
    sendAction,
    createCommander,
    syncCommander,
    logoutLocal,
  } = useWarEraSocket();

  const { isInstallable, isInstalled, install } = usePWAInstall();

  const [activeTab, setActiveTab] = useState<NavTab>('map');
  const [selectedBattleId, setSelectedBattleId] = useState<string | null>(null);
  const [economyRegionId, setEconomyRegionId] = useState<string | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [commsOpenDesktop, setCommsOpenDesktop] = useState(true);
  const [muted, setMuted] = useState(false);

  const myNation = useMemo(
    () => world?.nations.find((n) => n.id === commander?.nationId) || null,
    [commander?.nationId, world?.nations]
  );

  const myMu = useMemo(
    () => world?.militaryUnits.find((m) => m.id === commander?.muId) || null,
    [commander?.muId, world?.militaryUnits]
  );

  const toggleMute = () => {
    const next = !muted;
    soundFX.muted = next;
    setMuted(next);
  };

  const openBattle = (battleId: string) => {
    setSelectedBattleId(battleId);
    setActiveTab('battle');
    sendAction({ type: 'presence:battle', battleId });
  };

  const switchTab = (tab: NavTab) => {
    soundFX.click();
    setActiveTab(tab);
    if (tab !== 'battle') {
      sendAction({ type: 'presence:battle', battleId: null });
    }
  };

  if (!world) {
    return (
      <div className="min-h-screen bg-[#0b1018] text-slate-100 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <Globe2 className="w-8 h-8 text-amber-400 animate-spin" />
          <p className="text-sm text-slate-300">Connecting to WarEra Global Command...</p>
        </div>
      </div>
    );
  }

  const activeBattleCount = world.battles.length;
  const readyMissionsCount = commander
    ? commander.missions.filter((m) => !m.claimed && m.progress >= m.target).length
    : 0;

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'map', label: 'Theater', icon: <Globe2 className="w-4 h-4" /> },
    {
      id: 'battle',
      label: 'Frontline',
      icon: <Swords className="w-4 h-4" />,
      badge: activeBattleCount > 0 ? activeBattleCount : undefined,
    },
    {
      id: 'economy',
      label: 'Economy',
      icon: <Briefcase className="w-4 h-4" />,
      badge: readyMissionsCount > 0 ? readyMissionsCount : undefined,
    },
    { id: 'market', label: 'Exchange', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'armory', label: 'Armory', icon: <Wrench className="w-4 h-4" /> },
    { id: 'politics', label: 'Politics', icon: <Landmark className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#0b1018] text-slate-100 flex flex-col">
      {/* Onboarding Overlay when no commander session is active */}
      {authChecked && !commander && (
        <OnboardingModal
          nations={world.nations}
          onCreate={createCommander}
          onSync={syncCommander}
        />
      )}

      {/* Sync Device Modal */}
      {syncModalOpen && commander && (
        <SyncDeviceModal
          commander={commander}
          onSync={syncCommander}
          onSwitchNew={logoutLocal}
          onClose={() => setSyncModalOpen(false)}
        />
      )}

      {/* Top Command Bar (Single Row, Compact on Mobile <= 48px) */}
      <header className="sticky top-0 z-30 h-12 lg:h-14 border-b border-slate-800 bg-[#0d141f]/95 backdrop-blur-md px-3 sm:px-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <a
            href="#theater"
            onClick={(e) => {
              e.preventDefault();
              switchTab('map');
            }}
            className="text-xl lg:text-2xl font-display font-bold tracking-wider text-slate-100 whitespace-nowrap shrink-0"
          >
            WarEra
          </a>

          {commander && myNation && (
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 truncate">
              <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: myNation.color }} />
              <span className="text-slate-200 font-medium truncate">{commander.name}</span>
              <span aria-hidden="true">·</span>
              <span>{myNation.code}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Lv.{commander.level}</span>
            </div>
          )}
        </div>

        {/* Center Unboxed Live Commander Telemetry */}
        {commander && (
          <div className="flex items-center gap-3 sm:gap-5 text-xs font-mono tabular-nums">
            <div className="text-amber-400 font-semibold whitespace-nowrap">
              {commander.credits.toLocaleString()}₵
            </div>
            <div className="text-slate-200 whitespace-nowrap">
              EN {commander.energy}/{commander.maxEnergy}
            </div>
            {!connected && (
              <span className="text-red-400 text-[11px] font-sans whitespace-nowrap">Reconnecting...</span>
            )}
          </div>
        )}

        {/* Right Primary Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={install}
              className="hidden sm:flex min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-xs font-medium text-slate-100 items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              Install App
            </button>
          )}

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="hidden sm:flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-slate-800 bg-[#141c27] text-slate-300 hover:text-white transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setCommsOpenDesktop((v) => !v)}
            aria-label="Toggle War Room Comms"
            className="hidden lg:flex min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-800 bg-[#141c27] hover:bg-slate-800 text-xs font-medium text-slate-200 items-center gap-1.5 whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5 text-amber-400" />
            Comms
          </button>

          {commander && (
            <button
              type="button"
              onClick={() => setSyncModalOpen(true)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Workspace Container */}
      <div className="flex-1 flex max-w-[1600px] w-full mx-auto">
        {/* Desktop Left Navigation Rail */}
        <aside className="hidden lg:flex flex-col w-52 shrink-0 border-r border-slate-800/80 bg-[#0d141f] p-3 gap-1.5">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`min-h-[44px] px-3.5 py-2 rounded-lg text-sm font-medium flex items-center justify-between transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-amber-500/15 text-amber-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="font-mono tabular-nums text-xs text-amber-400">{item.badge}</span>
                )}
              </button>
            );
          })}

          {/* XP & Military Unit Summary at bottom of rail */}
          {commander && (
            <div className="mt-auto pt-4 border-t border-slate-800 px-1 flex flex-col gap-2 text-xs">
              <div>
                <div className="flex justify-between text-slate-400 font-mono tabular-nums">
                  <span>XP Lv.{commander.level}</span>
                  <span>
                    {commander.xp}/{commander.level * 120}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-800 mt-1 overflow-hidden">
                  <div
                    className="h-full bg-amber-500"
                    style={{ width: `${Math.min(100, Math.round((commander.xp / (commander.level * 120)) * 100))}%` }}
                  />
                </div>
              </div>
              {myMu && (
                <div className="text-slate-300 flex items-center gap-1.5 pt-1">
                  <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate font-medium">[{myMu.tag}] {myMu.name}</span>
                </div>
              )}
            </div>
          )}
        </aside>

        {/* Central Theater Viewport */}
        <main className="flex-1 min-w-0 p-3 sm:p-5 pb-20 lg:pb-6 overflow-y-auto">
          {activeTab === 'map' && (
            <WorldMapTheater
              nations={world.nations}
              regions={world.regions}
              battles={world.battles}
              commander={commander}
              rallyRegionId={myMu?.rallyRegionId || null}
              onSelectBattle={openBattle}
              onLaunchInvasion={(regionId) => sendAction({ type: 'battle:start', regionId })}
              onQuickBuildCompany={(regionId) => {
                setEconomyRegionId(regionId);
                switchTab('economy');
              }}
              onSetMuRally={(regionId) => sendAction({ type: 'mu:set_rally', regionId })}
            />
          )}

          {activeTab === 'battle' && (
            <BattleTheater
              battles={world.battles}
              regions={world.regions}
              nations={world.nations}
              militaryUnits={world.militaryUnits}
              commander={commander}
              selectedBattleId={selectedBattleId}
              lastStrike={lastStrike}
              onSelectBattle={(bid) => openBattle(bid)}
              onAction={(battleId, actionType) =>
                sendAction({ type: 'battle:action', battleId, actionType })
              }
              onEatRation={() => sendAction({ type: 'commander:eat_ration' })}
              onGoToMap={() => switchTab('map')}
            />
          )}

          {activeTab === 'economy' && commander && (
            <EconomyWorkspace
              commander={commander}
              companies={world.companies}
              regions={world.regions}
              nations={world.nations}
              preselectedRegionId={economyRegionId}
              onBuildCompany={(companyType, regionId) =>
                sendAction({ type: 'company:build', companyType, regionId })
              }
              onCollectCompany={(companyId) =>
                sendAction({ type: 'company:collect', companyId })
              }
              onUpgradeCompany={(companyId, kind) =>
                sendAction({ type: 'company:upgrade', companyId, kind })
              }
              onClaimMission={(missionId) =>
                sendAction({ type: 'mission:claim', missionId })
              }
            />
          )}

          {activeTab === 'market' && commander && (
            <MarketExchange
              commander={commander}
              listings={world.marketListings}
              onBuy={(listingId, quantity) =>
                sendAction({ type: 'market:buy', listingId, quantity })
              }
              onCreateListing={(payload) =>
                sendAction({ type: 'market:list', ...payload })
              }
              onCancelListing={(listingId) =>
                sendAction({ type: 'market:cancel', listingId })
              }
            />
          )}

          {activeTab === 'armory' && commander && (
            <ArmoryPanel
              commander={commander}
              onAllocateSkill={(skill) =>
                sendAction({ type: 'commander:allocate_skill', skill })
              }
              onEquipGear={(gearId) => sendAction({ type: 'commander:equip', gearId })}
              onDismantleGear={(gearId) =>
                sendAction({ type: 'commander:dismantle', gearId })
              }
              onCraftGear={(slot, rarity) =>
                sendAction({ type: 'craft:gear', slot, rarity })
              }
            />
          )}

          {activeTab === 'politics' && commander && (
            <PoliticsAndUnits
              commander={commander}
              nations={world.nations}
              regions={world.regions}
              militaryUnits={world.militaryUnits}
              bills={world.bills}
              onlineCommanders={world.onlineCommanders}
              leaderboard={world.leaderboard}
              onCreateMu={(name, tag, description) =>
                sendAction({ type: 'mu:create', name, tag, description })
              }
              onJoinMu={(muId) => sendAction({ type: 'mu:join', muId })}
              onLeaveMu={() => sendAction({ type: 'mu:leave' })}
              onSetMuRally={(regionId) => sendAction({ type: 'mu:set_rally', regionId })}
              onProposeBill={(payload) =>
                sendAction({ type: 'politics:propose', ...payload })
              }
              onVoteBill={(billId, vote) =>
                sendAction({ type: 'politics:vote', billId, vote })
              }
            />
          )}

          {activeTab === 'comms' && (
            <div className="h-[calc(100vh-140px)] min-h-[420px]">
              <LiveCommsDrawer
                commander={commander}
                nations={world.nations}
                messages={world.chatMessages}
                onlineCommanders={world.onlineCommanders}
                onSendChat={(channel, text) =>
                  sendAction({ type: 'chat:send', channel, text })
                }
              />
            </div>
          )}
        </main>

        {/* Desktop Right Live War Room Comms Sidebar */}
        {commsOpenDesktop && (
          <aside className="hidden lg:block w-80 shrink-0 border-l border-slate-800/80 p-3 h-[calc(100vh-56px)] sticky top-14">
            <LiveCommsDrawer
              commander={commander}
              nations={world.nations}
              messages={world.chatMessages}
              onlineCommanders={world.onlineCommanders}
              onSendChat={(channel, text) =>
                sendAction({ type: 'chat:send', channel, text })
              }
            />
          </aside>
        )}
      </div>

      {/* Mobile Secondary Quick-Switch Pillless Bar for Armory / Politics / Comms when on Mobile */}
      <div className="lg:hidden fixed bottom-14 left-0 right-0 z-20 pointer-events-none flex justify-center pb-1">
        {(activeTab === 'armory' || activeTab === 'politics' || activeTab === 'comms') && (
          <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-lg bg-[#141c27]/95 border border-slate-700 backdrop-blur-md shadow-xl">
            <button
              type="button"
              onClick={() => switchTab('armory')}
              className={`min-h-[36px] px-3 rounded-md text-xs font-semibold ${
                activeTab === 'armory' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
              }`}
            >
              Armory
            </button>
            <button
              type="button"
              onClick={() => switchTab('politics')}
              className={`min-h-[36px] px-3 rounded-md text-xs font-semibold ${
                activeTab === 'politics' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
              }`}
            >
              Politics & MUs
            </button>
            <button
              type="button"
              onClick={() => switchTab('comms')}
              className={`min-h-[36px] px-3 rounded-md text-xs font-semibold ${
                activeTab === 'comms' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
              }`}
            >
              Comms
            </button>
          </div>
        )}
      </div>

      {/* Mobile Thumb-Zone Bottom Tab Bar (<= 56px height) */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 pb-safe border-t border-slate-800 bg-[#0d141f]/95 backdrop-blur-md grid grid-cols-5 items-center"
      >
        {(
          [
            { id: 'map', label: 'Map', icon: <Globe2 className="w-5 h-5" /> },
            { id: 'battle', label: 'Battle', icon: <Swords className="w-5 h-5" />, count: activeBattleCount },
            { id: 'economy', label: 'Economy', icon: <Briefcase className="w-5 h-5" /> },
            { id: 'market', label: 'Market', icon: <ShoppingBag className="w-5 h-5" /> },
            { id: 'armory', label: 'Command', icon: <Shield className="w-5 h-5" /> },
          ] as const
        ).map((tab) => {
          const isMoreActive =
            tab.id === 'armory' &&
            (activeTab === 'armory' || activeTab === 'politics' || activeTab === 'comms');
          const active = activeTab === tab.id || isMoreActive;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`h-full min-h-[44px] flex flex-col items-center justify-center relative transition-colors ${
                active ? 'text-amber-400' : 'text-slate-400'
              }`}
            >
              {tab.icon}
              <span className="text-[10px] font-medium mt-0.5 leading-none">{tab.label}</span>
              {'count' in tab && tab.count > 0 && (
                <span className="absolute top-1.5 right-3.5 text-[9px] font-mono font-bold text-red-400">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Non-blocking Live Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed top-16 right-4 z-50 flex flex-col gap-2 max-w-xs pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-3.5 py-2.5 rounded-lg border text-xs font-medium shadow-xl backdrop-blur-md ${
                t.level === 'error'
                  ? 'border-red-500/50 bg-red-950/90 text-red-200'
                  : t.level === 'success'
                  ? 'border-emerald-500/50 bg-emerald-950/90 text-emerald-200'
                  : 'border-amber-500/40 bg-[#141c27]/95 text-slate-100'
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
