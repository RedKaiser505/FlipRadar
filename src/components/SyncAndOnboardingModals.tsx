import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  LogOut,
  RefreshCw,
  Shield,
  Smartphone,
  X,
} from 'lucide-react';
import type { Commander, Nation } from '../shared/types';
import { usePWAInstall } from '../client/usePWAInstall';

interface OnboardingModalProps {
  nations: Nation[];
  onCreate: (name: string, nationId: string) => Promise<Commander>;
  onSync: (syncCode: string) => Promise<Commander>;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  nations,
  onCreate,
  onSync,
}) => {
  const [mode, setMode] = useState<'create' | 'sync'>('create');
  const [name, setName] = useState('');
  const [nationId, setNationId] = useState(nations[0]?.id || 'vanguard');
  const [syncCode, setSyncCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'create') {
        await onCreate(name.trim() || 'Commander', nationId);
      } else {
        await onSync(syncCode.trim());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0b1018]/92 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#141c27] overflow-hidden shadow-2xl">
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Brand & Lore Column */}
          <div className="md:col-span-5 relative bg-[#0d141f] p-6 flex flex-col justify-between border-b md:border-b-0 md:border-r border-slate-800">
            <img
              src="/src/assets/images/commander_emblem_vanguard_1798795610030.jpg"
              alt="WarEra Command Crest"
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-xl object-cover border border-slate-700 mb-4"
            />
            <div>
              <h1 className="text-3xl font-bold text-slate-100 tracking-wide">
                WarEra: Global Command
              </h1>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Persistent real-time geopolitical strategy across desktop and mobile. Build companies, trade on the live global exchange, rally with Military Units, and conquer territory.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-800 text-xs text-slate-400 flex flex-col gap-1">
              <span>Cross-platform sync enabled</span>
              <span className="text-slate-500">Resume the same commander on phone or PC.</span>
            </div>
          </div>

          {/* Enlist / Sync Form Column */}
          <div className="md:col-span-7 p-6 flex flex-col gap-4">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0d141f] border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode('create');
                  setError('');
                }}
                className={`flex-1 min-h-[40px] rounded-md text-xs font-semibold transition-colors ${
                  mode === 'create' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                New Commander
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('sync');
                  setError('');
                }}
                className={`flex-1 min-h-[40px] rounded-md text-xs font-semibold transition-colors ${
                  mode === 'sync' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                Sync Existing Device
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {mode === 'create' ? (
                <>
                  <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-300">
                    <span>Commander Callsign</span>
                    <input
                      type="text"
                      maxLength={20}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter callsign (e.g. Atlas)"
                      className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </label>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-slate-300">Select Nation Allegiance</span>
                    <div className="grid grid-cols-2 gap-2">
                      {nations.map((n) => {
                        const active = n.id === nationId;
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => setNationId(n.id)}
                            className={`min-h-[52px] p-2.5 rounded-lg border text-left transition-colors ${
                              active
                                ? 'border-amber-500 bg-amber-500/12'
                                : 'border-slate-800 bg-[#0d141f] hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: n.color }} />
                              <span className="truncate">{n.name}</span>
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                              {n.code} · Tax {n.taxRate}%
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-300">
                  <span>Enter Commander Sync Code</span>
                  <input
                    type="text"
                    required
                    value={syncCode}
                    onChange={(e) => setSyncCode(e.target.value.toUpperCase())}
                    placeholder="e.g. WE-4829-VNG-KLP"
                    className="min-h-[46px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm font-mono uppercase text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                  <span className="text-[11px] text-slate-400">
                    Find your Sync Code under "Sync Device" on your desktop or mobile session.
                  </span>
                </label>
              )}

              {error && <p className="text-xs text-red-400 font-medium">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="min-h-[48px] px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Shield className="w-4 h-4" />
                {loading
                  ? 'Deploying...'
                  : mode === 'create'
                  ? 'Deploy Commander'
                  : 'Sync & Resume Session'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SyncDeviceModalProps {
  commander: Commander;
  onSync: (syncCode: string) => Promise<Commander>;
  onSwitchNew: () => void;
  onClose: () => void;
}

export const SyncDeviceModal: React.FC<SyncDeviceModalProps> = ({
  commander,
  onSync,
  onSwitchNew,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(commander.syncCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in some embedded contexts
    }
  };

  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setError('');
    setLoading(true);
    try {
      await onSync(codeInput.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-amber-400" />
            <h2 className="text-xl font-bold text-slate-100">Cross-Platform Sync</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Your Sync Code */}
        <div className="p-3.5 rounded-lg bg-[#0d141f] border border-slate-800 flex flex-col gap-2">
          <div className="text-xs text-slate-400">
            Use this Sync Code on any mobile or desktop browser to play as <strong className="text-slate-200">{commander.name}</strong>:
          </div>
          <div className="flex items-center justify-between gap-2">
            <code className="text-base font-mono font-bold text-amber-400 select-all">
              {commander.syncCode}
            </code>
            <button
              type="button"
              onClick={copyCode}
              className="min-h-[38px] px-3 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        {/* Link Different Commander */}
        <form onSubmit={handleLink} className="flex flex-col gap-2.5 pt-2 border-t border-slate-800">
          <label className="text-xs font-medium text-slate-300">Load Commander from Another Device</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="WE-XXXX-XXX-XXX"
              className="flex-1 min-h-[42px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-xs font-mono uppercase text-slate-100"
            />
            <button
              type="submit"
              disabled={loading || !codeInput.trim()}
              className="min-h-[42px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync
            </button>
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </form>

        {/* PWA Install Prompt */}
        {!isInstalled && (isInstallable || isIOS) && (
          <div className="pt-2 border-t border-slate-800 flex flex-col gap-2">
            {isInstallable ? (
              <button
                type="button"
                onClick={install}
                className="w-full min-h-[44px] rounded-lg border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-semibold flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                Install WarEra App on This Device
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide((v) => !v)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-800/80 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Install on iPhone / iPad
                </button>
                {showIOSGuide && (
                  <p className="text-xs text-slate-300 bg-[#0d141f] p-3 rounded-lg border border-slate-800">
                    Tap the <strong>Share</strong> button in Safari, then choose <strong>Add to Home Screen</strong> to launch WarEra fullscreen.
                  </p>
                )}
              </>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={() => {
              onSwitchNew();
              onClose();
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-red-400 flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Switch / New Commander
          </button>
        </div>
      </div>
    </div>
  );
};
