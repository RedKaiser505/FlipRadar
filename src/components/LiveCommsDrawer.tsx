import React, { useMemo, useRef, useState } from 'react';
import { Monitor, Send, Smartphone, Users } from 'lucide-react';
import type { ChatMessage, Commander, Nation, OnlinePresence } from '../shared/types';
import { soundFX } from '../client/audio';

interface LiveCommsDrawerProps {
  commander: Commander | null;
  nations: Nation[];
  messages: ChatMessage[];
  onlineCommanders: OnlinePresence[];
  onSendChat: (channel: 'global' | 'nation' | 'mu', text: string) => void;
}

export const LiveCommsDrawer: React.FC<LiveCommsDrawerProps> = ({
  commander,
  nations,
  messages,
  onlineCommanders,
  onSendChat,
}) => {
  const [channel, setChannel] = useState<'global' | 'nation' | 'mu'>('global');
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  const nationById = useMemo(() => new Map(nations.map((n) => [n.id, n])), [nations]);

  const visibleMessages = useMemo(() => {
    return messages.filter((m) => {
      if (m.channel === 'global') return channel === 'global';
      if (m.channel === 'nation') return channel === 'nation' && m.nationId === commander?.nationId;
      if (m.channel === 'mu') return channel === 'mu' && Boolean(commander?.muId) && m.muId === commander?.muId;
      return false;
    });
  }, [channel, commander?.muId, commander?.nationId, messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !commander) return;
    soundFX.click();
    onSendChat(channel, text.trim());
    setText('');
    window.setTimeout(() => {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
    }, 50);
  };

  return (
    <div className="flex flex-col h-full rounded-xl border border-slate-800 bg-[#141c27] overflow-hidden">
      {/* Header & Presence Count */}
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-slate-100">War Room Comms</h3>
        <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-emerald-400">
          <Users className="w-3.5 h-3.5" />
          <span>{onlineCommanders.length} online</span>
        </div>
      </div>

      {/* Online Commanders Device Strip */}
      {onlineCommanders.length > 0 && (
        <div className="px-4 py-2 border-b border-slate-800/80 bg-[#0d141f] flex items-center gap-3 overflow-x-auto">
          {onlineCommanders.slice(0, 10).map((oc) => {
            const nat = nationById.get(oc.nationId);
            return (
              <div
                key={oc.commanderId}
                className="flex items-center gap-1.5 text-[11px] text-slate-300 whitespace-nowrap shrink-0"
                title={`${oc.name} (${oc.device})`}
              >
                {oc.device === 'mobile' ? (
                  <Smartphone className="w-3 h-3 text-sky-400" />
                ) : (
                  <Monitor className="w-3 h-3 text-amber-400" />
                )}
                <span className="font-medium">{oc.name}</span>
                <span className="font-mono text-[10px]" style={{ color: nat?.color }}>
                  {nat?.code}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Channel Switcher */}
      <div className="px-3 pt-2.5 flex items-center gap-1">
        {(['global', 'nation', 'mu'] as const).map((ch) => {
          const disabled = ch === 'mu' && !commander?.muId;
          return (
            <button
              key={ch}
              type="button"
              disabled={disabled}
              onClick={() => setChannel(ch)}
              className={`flex-1 min-h-[36px] px-2 py-1 rounded-md text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                channel === ch
                  ? 'bg-amber-500 text-slate-950'
                  : disabled
                  ? 'text-slate-600 cursor-not-allowed'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
              }`}
            >
              {ch === 'mu' ? 'Unit' : ch}
            </button>
          );
        })}
      </div>

      {/* Messages Feed */}
      <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2.5 min-h-[200px]">
        {visibleMessages.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-8">
            No dispatches on this channel yet. Coordinate strategy with allies!
          </p>
        ) : (
          visibleMessages.map((m) => {
            const nat = nationById.get(m.senderNationId);
            return (
              <div key={m.id} className="text-xs flex flex-col gap-0.5">
                <div className="flex items-center gap-1.5">
                  {m.device === 'mobile' ? (
                    <Smartphone className="w-3 h-3 text-sky-400 shrink-0" />
                  ) : (
                    <Monitor className="w-3 h-3 text-slate-500 shrink-0" />
                  )}
                  <span className="font-semibold text-slate-200 truncate">
                    {m.muTag ? `[${m.muTag}] ` : ''}
                    {m.senderName}
                  </span>
                  <span className="font-mono text-[10px]" style={{ color: nat?.color }}>
                    {nat?.code}
                  </span>
                </div>
                <p className="text-slate-300 leading-relaxed break-words pl-4">{m.text}</p>
              </div>
            );
          })
        )}
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-slate-800 bg-[#0d141f] flex items-center gap-2">
        <input
          type="text"
          maxLength={220}
          disabled={!commander}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={commander ? `Message ${channel} channel...` : 'Deploy commander to chat'}
          className="flex-1 min-w-0 min-h-[40px] rounded-lg border border-slate-700 bg-[#141c27] px-3 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
        />
        <button
          type="submit"
          disabled={!commander || !text.trim()}
          aria-label="Send message"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 transition-colors shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
