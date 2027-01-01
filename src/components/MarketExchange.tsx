import React, { useMemo, useState } from 'react';
import { Search, ShoppingCart, Tag, Trash2 } from 'lucide-react';
import type { Commander, MarketListing } from '../shared/types';
import { RESOURCE_META } from '../shared/worldData';
import { soundFX } from '../client/audio';

interface MarketExchangeProps {
  commander: Commander;
  listings: MarketListing[];
  onBuy: (listingId: string, quantity: number) => void;
  onCreateListing: (payload: {
    itemType: 'resource' | 'consumable' | 'gear';
    itemKey: string;
    quantity: number;
    unitPrice: number;
    gearId?: string;
  }) => void;
  onCancelListing: (listingId: string) => void;
}

export const MarketExchange: React.FC<MarketExchangeProps> = ({
  commander,
  listings,
  onBuy,
  onCreateListing,
  onCancelListing,
}) => {
  const [filter, setFilter] = useState<'all' | 'resource' | 'consumable' | 'gear'>('all');
  const [query, setQuery] = useState('');
  const [buyQtys, setBuyQtys] = useState<Record<string, number>>({});

  // Sell form state
  const [sellKey, setSellKey] = useState<string>('oil');
  const [sellQty, setSellQty] = useState<number>(10);
  const [sellPrice, setSellPrice] = useState<number>(12);
  const [sellGearId, setSellGearId] = useState<string>('');

  const filteredListings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((l) => {
      if (filter !== 'all' && l.itemType !== filter) return false;
      if (q && !l.label.toLowerCase().includes(q) && !l.sellerName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [filter, listings, query]);

  const handleSellSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundFX.click();
    if (sellKey === 'gear') {
      if (!sellGearId) return;
      onCreateListing({
        itemType: 'gear',
        itemKey: 'gear',
        quantity: 1,
        unitPrice: sellPrice,
        gearId: sellGearId,
      });
      setSellGearId('');
    } else {
      const itemType = sellKey === 'rations' || sellKey === 'ammo' ? 'consumable' : 'resource';
      onCreateListing({
        itemType,
        itemKey: sellKey,
        quantity: sellQty,
        unitPrice: sellPrice,
      });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Global Live Order Book */}
      <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#141c27] p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-100">Global Exchange</h2>
            <p className="text-xs text-slate-400">
              Real-time player marketplace · 5% exchange fee on player sales
            </p>
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search goods or seller..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-lg border border-slate-700 bg-[#0d141f] text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-[#0d141f] border border-slate-800 w-fit overflow-x-auto max-w-full">
          {(['all', 'resource', 'consumable', 'gear'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                filter === tab
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {tab === 'all' ? 'All Goods' : `${tab}s`}
            </button>
          ))}
        </div>

        {/* Order Book List */}
        <div className="flex flex-col divide-y divide-slate-800/80">
          {filteredListings.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">No matching market listings found.</p>
          ) : (
            filteredListings.map((l) => {
              const isMine = l.sellerId === commander.id;
              const qty = l.itemType === 'gear' ? 1 : Math.max(1, Math.min(l.quantity, buyQtys[l.id] ?? 5));
              const total = qty * l.unitPrice;
              return (
                <div
                  key={l.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                      <span className="truncate">{l.label}</span>
                      {l.gearItem && (
                        <span className="text-xs font-mono text-amber-400 capitalize">
                          ({l.gearItem.rarity} · PWR {l.gearItem.powerScore})
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                      <span>{l.sellerName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Stock: {l.quantity}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-amber-400">{l.unitPrice}₵ / unit</span>
                    </div>
                  </div>

                  {isMine ? (
                    <button
                      type="button"
                      onClick={() => onCancelListing(l.id)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Cancel Listing
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 shrink-0">
                      {l.itemType !== 'gear' && (
                        <input
                          type="number"
                          min={1}
                          max={l.quantity}
                          value={qty}
                          onChange={(e) =>
                            setBuyQtys((prev) => ({
                              ...prev,
                              [l.id]: Math.max(1, Math.min(l.quantity, Number(e.target.value) || 1)),
                            }))
                          }
                          aria-label={`Quantity to buy for ${l.label}`}
                          className="w-16 min-h-[40px] px-2 rounded-lg border border-slate-700 bg-[#0d141f] text-xs font-mono tabular-nums text-slate-100 text-center"
                        />
                      )}
                      <button
                        type="button"
                        disabled={commander.credits < total}
                        onClick={() => {
                          soundFX.chime();
                          onBuy(l.id, qty);
                        }}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        Buy ({total}₵)
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Post Sell Order Panel */}
      <form
        onSubmit={handleSellSubmit}
        className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#141c27] p-5 flex flex-col gap-4 h-fit"
      >
        <div>
          <h3 className="text-xl font-bold text-slate-100">List Goods for Sale</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Sell surplus production or crafted gear to commanders worldwide.
          </p>
        </div>

        <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-300">
          <span>Item Category</span>
          <select
            value={sellKey}
            onChange={(e) => {
              const v = e.target.value;
              setSellKey(v);
              if (v !== 'gear') {
                setSellPrice(RESOURCE_META[v as keyof typeof RESOURCE_META]?.basePrice || 10);
              } else {
                setSellPrice(180);
                if (commander.inventory[0]) setSellGearId(commander.inventory[0].id);
              }
            }}
            className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm text-slate-100"
          >
            {(['oil', 'iron', 'grain', 'titanium', 'rations', 'ammo'] as const).map((k) => (
              <option key={k} value={k}>
                {RESOURCE_META[k].label} (Stock: {commander.resources[k]})
              </option>
            ))}
            <option value="gear">Armory Gear ({commander.inventory.length} in bag)</option>
          </select>
        </label>

        {sellKey === 'gear' ? (
          <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-300">
            <span>Select Gear Item</span>
            <select
              value={sellGearId}
              onChange={(e) => setSellGearId(e.target.value)}
              className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm text-slate-100"
            >
              {commander.inventory.length === 0 ? (
                <option value="">No unequipped gear in inventory</option>
              ) : (
                commander.inventory.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.rarity} · PWR {g.powerScore})
                  </option>
                ))
              )}
            </select>
          </label>
        ) : (
          <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-300">
            <span>Quantity</span>
            <input
              type="number"
              min={1}
              max={Math.max(1, commander.resources[sellKey as keyof typeof RESOURCE_META] || 1)}
              value={sellQty}
              onChange={(e) => setSellQty(Math.max(1, Number(e.target.value) || 1))}
              className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm font-mono tabular-nums text-slate-100"
            />
          </label>
        )}

        <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-300">
          <span>Unit Price (Credits)</span>
          <input
            type="number"
            min={1}
            max={100000}
            value={sellPrice}
            onChange={(e) => setSellPrice(Math.max(1, Number(e.target.value) || 1))}
            className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0d141f] px-3 text-sm font-mono tabular-nums text-slate-100"
          />
        </label>

        <button
          type="submit"
          disabled={sellKey === 'gear' ? !sellGearId : (commander.resources[sellKey as keyof typeof RESOURCE_META] || 0) < sellQty}
          className="min-h-[46px] px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <Tag className="w-4 h-4" />
          Post Sell Order
        </button>
      </form>
    </div>
  );
};
