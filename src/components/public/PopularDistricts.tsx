'use client';

import { tx, txf } from '../../i18n/tx';
import React, { useState, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  MapPin,
  ArrowRight,
  Search,
  X,
  Laptop,
  Landmark,
  Building2,
  Factory,
  Plane,
  Wrench,
  Shield,
  Flame,
  Shirt,
  Wind,
  Wheat,
  Tractor,
  Ship,
  Zap,
  Fish,
  Compass,
  GraduationCap,
  Layers,
  Sparkles,
  Truck,
  Sprout,
  HardHat,
  Activity,
  TrainFront,
  Sun,
  Pill,
  Leaf,
  Coins,
  Globe,
  Briefcase,
  ShoppingBag,
  BookOpen,
  Warehouse,
  Mountain,
  Hammer,
  Trees
} from 'lucide-react';
import { MAHARASHTRA_DISTRICTS, MAHARASHTRA_DIVISIONS, MaharashtraDistrict } from '../../data/maharashtra';
import { useLanguage } from '../../context/LanguageContext';
import { db } from '../../services/db';

interface DistrictMeta {
  icon: React.ComponentType<{ className?: string }>;
  tag: string;
  jobsCount: string;
  highlight: string;
}

// Distinct industry logos & verified counts for all 36 Maharashtra districts
const DISTRICT_METADATA: Record<string, DistrictMeta> = {
  'pune': {
    icon: Laptop,
    tag: 'IT, Auto & Tech',
    jobsCount: '1,850+',
    highlight: 'Hinjewadi, Chakan & Bhosari MIDC Hub'
  },
  'mumbai-city': {
    icon: Landmark,
    tag: 'BFSI & Finance',
    jobsCount: '2,400+',
    highlight: 'Nariman Point, Fort & Global Corporate HQs'
  },
  'mumbai-suburban': {
    icon: Building2,
    tag: 'Media & Commerce',
    jobsCount: '1,980+',
    highlight: 'BKC, Andheri East, Powai & Goregaon Hub'
  },
  'nagpur': {
    icon: Plane,
    tag: 'MIHAN & Logistics',
    jobsCount: '920+',
    highlight: 'MIHAN SEZ, Butibori MIDC & Cargo Hub'
  },
  'thane': {
    icon: Factory,
    tag: 'Industrial & MIDC',
    jobsCount: '1,420+',
    highlight: 'Wagle Estate, Bhiwandi Logistics & Kalyan'
  },
  'nashik': {
    icon: Wrench,
    tag: 'Auto & Aerospace',
    jobsCount: '780+',
    highlight: 'Ambad, Satpur MIDC & HAL Ozar Defense'
  },
  'kolhapur': {
    icon: Flame,
    tag: 'Foundry & Auto',
    jobsCount: '540+',
    highlight: 'Shiroli MIDC, Gokul Shirgaon & Textiles'
  },
  'chhatrapati-sambhajinagar': {
    icon: Shield,
    tag: 'DMIC & Pharma',
    jobsCount: '690+',
    highlight: 'AURIC Shendra, Waluj MIDC & Auto City'
  },
  'solapur': {
    icon: Shirt,
    tag: 'Textile & NTPC',
    jobsCount: '410+',
    highlight: 'Terry Towel Mills, Chhadava & Power Grid'
  },
  'satara': {
    icon: Wind,
    tag: 'Wind & Auto Engg',
    jobsCount: '320+',
    highlight: 'Shirwal MIDC, Cooper Corp & Karad Hub'
  },
  'sangli': {
    icon: Wheat,
    tag: 'Agro & Turmeric',
    jobsCount: '310+',
    highlight: 'Kupwad MIDC, Miraj Medical & Sugar Belt'
  },
  'ahmednagar': {
    icon: Tractor,
    tag: 'Sugar & Cooperatives',
    jobsCount: '380+',
    highlight: 'Nagpur-Pune Corridor, MIDC & Dairy Plants'
  },
  'raigad': {
    icon: Ship,
    tag: 'JNPT & Ports',
    jobsCount: '610+',
    highlight: 'JNPT Maritime Port, Roha & Khopoli MIDC'
  },
  'palghar': {
    icon: Zap,
    tag: 'Atomic & Steel',
    jobsCount: '450+',
    highlight: 'Tarapur Boisar MIDC & Heavy Engineering'
  },
  'ratnagiri': {
    icon: Fish,
    tag: 'Marine & Agro Exports',
    jobsCount: '220+',
    highlight: 'Finolex Chemical, Coastal Ports & Alphonso'
  },
  'sindhudurg': {
    icon: Compass,
    tag: 'Tourism & Marine',
    jobsCount: '180+',
    highlight: 'Eco-Tourism, Fisheries & Cashew Processing'
  },
  'amravati': {
    icon: GraduationCap,
    tag: 'Textile Park & Edu',
    jobsCount: '290+',
    highlight: 'Nandgaon Khandeshwar Mega Textile Hub'
  },
  'akola': {
    icon: Layers,
    tag: 'Cotton & Agro Mills',
    jobsCount: '240+',
    highlight: 'Akola MIDC & Oil Extraction Hub'
  },
  'chandrapur': {
    icon: Warehouse,
    tag: 'Coal & Super Thermal',
    jobsCount: '340+',
    highlight: 'Chandrapur Super Thermal Power & Cement'
  },
  'jalgaon': {
    icon: Sparkles,
    tag: 'Gold & Micro-Irrig',
    jobsCount: '310+',
    highlight: 'Jain Irrigation, Bhusawal & Gold Market'
  },
  'dhule': {
    icon: Truck,
    tag: 'Corridor Logistics',
    jobsCount: '190+',
    highlight: 'NH Corridor Junction, Textile & Solar Parks'
  },
  'nandurbar': {
    icon: Sprout,
    tag: 'Renewables & Forest',
    jobsCount: '140+',
    highlight: 'Wind Power Corridors & Organic Produce'
  },
  'jalna': {
    icon: HardHat,
    tag: 'Steel & Seed Capital',
    jobsCount: '260+',
    highlight: 'Jalna Rolling Mills & Hybrid Seed Cluster'
  },
  'beed': {
    icon: Activity,
    tag: 'Thermal & Agriculture',
    jobsCount: '170+',
    highlight: 'Parli Thermal Power & Agro Trade Centers'
  },
  'latur': {
    icon: TrainFront,
    tag: 'Rail Coach & Pulses',
    jobsCount: '280+',
    highlight: 'Marathwada Rail Coach Factory & Soybean Mandi'
  },
  'dharashiv': {
    icon: Sun,
    tag: 'Solar Energy & Dairy',
    jobsCount: '160+',
    highlight: 'Green Solar Parks, Sugar & Dairy Clusters'
  },
  'nanded': {
    icon: Pill,
    tag: 'Pharma & Cotton',
    jobsCount: '270+',
    highlight: 'Pharma Manufacturing & Guru Gobind Corridor'
  },
  'parbhani': {
    icon: Leaf,
    tag: 'Agro Research & Ginning',
    jobsCount: '150+',
    highlight: 'VNMKV Agro University & Cotton Ginning'
  },
  'hingoli': {
    icon: Coins,
    tag: 'Turmeric Trading',
    jobsCount: '120+',
    highlight: 'Basmath Agro Hub & Turmeric Mandi'
  },
  'buldhana': {
    icon: Globe,
    tag: 'Trade & Khamgaon MIDC',
    jobsCount: '190+',
    highlight: 'Khamgaon Agro Processing & Shegaon Hub'
  },
  'washim': {
    icon: Briefcase,
    tag: 'Agro Mandi & Mills',
    jobsCount: '130+',
    highlight: 'Karanja Lad Trading & Pulses Processing'
  },
  'yavatmal': {
    icon: ShoppingBag,
    tag: 'White Gold & Textiles',
    jobsCount: '180+',
    highlight: 'Raymond Textile Unit & Cotton Processing'
  },
  'wardha': {
    icon: BookOpen,
    tag: 'Steel & Education',
    jobsCount: '210+',
    highlight: 'Uttam Galva Steel Mills & Sevagram Hub'
  },
  'bhandara': {
    icon: Hammer,
    tag: 'Brass Metal & Rice',
    jobsCount: '160+',
    highlight: 'Sunflag Steel, Ordnance & Brass Metalware'
  },
  'gadchiroli': {
    icon: Mountain,
    tag: 'Mining & Steel',
    jobsCount: '150+',
    highlight: 'Surjagarh Iron Ore Mines & Forest Resources'
  },
  'gondia': {
    icon: Trees,
    tag: 'Rice Bowl & Power',
    jobsCount: '160+',
    highlight: 'Tirora Adani Super Thermal & Modern Rice Mills'
  }
};

interface PopularDistrictsProps {
  onSelectDistrict: (districtName: string) => void;
  districtCounts?: Record<string, number>;
}


/**
 * Tile-map layout: each district placed on an 11 × 6 grid roughly where it
 * sits on the map (Konkan coast on the left, Vidarbha on the right).
 */
const TILE_LAYOUT: Record<string, { col: number; row: number; code: string }> = {
  nandurbar: { col: 2, row: 0, code: 'NDB' },
  dhule: { col: 3, row: 0, code: 'DHL' },
  jalgaon: { col: 4, row: 0, code: 'JLG' },
  buldhana: { col: 5, row: 0, code: 'BLD' },
  akola: { col: 6, row: 0, code: 'AKL' },
  amravati: { col: 7, row: 0, code: 'AMR' },
  nagpur: { col: 8, row: 0, code: 'NGP' },
  bhandara: { col: 9, row: 0, code: 'BHD' },
  gondia: { col: 10, row: 0, code: 'GND' },
  palghar: { col: 1, row: 1, code: 'PLG' },
  nashik: { col: 2, row: 1, code: 'NSK' },
  'chhatrapati-sambhajinagar': { col: 3, row: 1, code: 'CSN' },
  jalna: { col: 4, row: 1, code: 'JLN' },
  washim: { col: 5, row: 1, code: 'WSM' },
  yavatmal: { col: 6, row: 1, code: 'YTL' },
  wardha: { col: 7, row: 1, code: 'WRD' },
  chandrapur: { col: 8, row: 1, code: 'CHP' },
  gadchiroli: { col: 9, row: 1, code: 'GAD' },
  'mumbai-suburban': { col: 0, row: 2, code: 'MSB' },
  thane: { col: 1, row: 2, code: 'THN' },
  ahmednagar: { col: 2, row: 2, code: 'AHN' },
  beed: { col: 3, row: 2, code: 'BED' },
  parbhani: { col: 4, row: 2, code: 'PBN' },
  hingoli: { col: 5, row: 2, code: 'HGL' },
  nanded: { col: 6, row: 2, code: 'NND' },
  'mumbai-city': { col: 0, row: 3, code: 'MUM' },
  raigad: { col: 1, row: 3, code: 'RGD' },
  pune: { col: 2, row: 3, code: 'PNE' },
  dharashiv: { col: 3, row: 3, code: 'DRV' },
  latur: { col: 4, row: 3, code: 'LTR' },
  ratnagiri: { col: 1, row: 4, code: 'RTG' },
  satara: { col: 2, row: 4, code: 'STR' },
  solapur: { col: 3, row: 4, code: 'SLP' },
  sindhudurg: { col: 1, row: 5, code: 'SDG' },
  kolhapur: { col: 2, row: 5, code: 'KOP' },
  sangli: { col: 3, row: 5, code: 'SGL' }
};

export const PopularDistricts: React.FC<PopularDistrictsProps> = ({
  onSelectDistrict,
  districtCounts: externalDistrictCounts
}) => {
  const { language } = useLanguage();
  const [selectedDivision, setSelectedDivision] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Server aggregate counts, or local fallback, keyed by lower-case district name
  const districtJobCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (externalDistrictCounts && Object.keys(externalDistrictCounts).length > 0) {
      for (const [k, v] of Object.entries(externalDistrictCounts)) {
        counts[k.toLowerCase().trim()] = Number(v || 0);
      }
      return counts;
    }
    db.getJobs().forEach(j => {
      const d = (j.district || '').toLowerCase().trim();
      if (d) counts[d] = (counts[d] || 0) + 1;
    });
    return counts;
  }, [externalDistrictCounts]);

  const countFor = (d: MaharashtraDistrict) => districtJobCounts[d.name.toLowerCase().trim()] || 0;

  const busiest = useMemo(() => {
    let best = MAHARASHTRA_DISTRICTS.find(d => d.id === 'pune') || MAHARASHTRA_DISTRICTS[0];
    let bestCount = 0;
    for (const d of MAHARASHTRA_DISTRICTS) {
      const c = districtJobCounts[d.name.toLowerCase().trim()] || 0;
      if (c > bestCount) {
        best = d;
        bestCount = c;
      }
    }
    return best;
  }, [districtJobCounts]);

  const [activeId, setActiveId] = useState<string | null>(null);
  const active = MAHARASHTRA_DISTRICTS.find(d => d.id === activeId) || busiest;

  const totalJobs = Object.values(districtJobCounts).reduce((a, b) => a + b, 0);
  const districtsHiring = MAHARASHTRA_DISTRICTS.filter(d => countFor(d) > 0).length;

  const matches = (d: MaharashtraDistrict) => {
    if (selectedDivision !== 'All' && d.division !== selectedDivision) return false;
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    const meta = DISTRICT_METADATA[d.id];
    return (
      d.name.toLowerCase().includes(q) ||
      d.marathiName.includes(q) ||
      d.headquarters.toLowerCase().includes(q) ||
      (meta && (meta.tag.toLowerCase().includes(q) || meta.highlight.toLowerCase().includes(q))) ||
      d.popularCities.some(c => c.toLowerCase().includes(q))
    );
  };

  const matchCount = MAHARASHTRA_DISTRICTS.filter(matches).length;

  const handleSearch = (value: string) => {
    setSearchQuery(value);
    const q = value.toLowerCase().trim();
    if (!q) return;
    const first = MAHARASHTRA_DISTRICTS.find(
      d => (selectedDivision === 'All' || d.division === selectedDivision) &&
        (d.name.toLowerCase().includes(q) || d.marathiName.includes(q) || d.popularCities.some(c => c.toLowerCase().includes(q)))
    );
    if (first) setActiveId(first.id);
  };

  const activeMeta = DISTRICT_METADATA[active.id];
  const ActiveIcon = activeMeta?.icon || Building2;
  const maxCount = Math.max(1, ...MAHARASHTRA_DISTRICTS.map(d => districtJobCounts[d.name.toLowerCase().trim()] || 0));
  const activeCount = countFor(active);
  const nameOf = (d: MaharashtraDistrict) => (language === 'mr' ? d.marathiName : d.name);

  return (
    <section className="py-14 sm:py-20 bg-paper">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-3xl sm:text-[44px] font-light text-ink leading-tight tracking-tight">{tx("Jobs in every")}{' '}<span className="font-semibold">{tx("district")}</span>
            </h2>
            <p className="text-sm text-slate-500 mt-2 max-w-md">
              {totalJobs > 0
                ? txf('{n} open jobs in {d} districts right now. Tap your district on the map.', { n: totalJobs, d: districtsHiring })
                : tx("All 36 districts of Maharashtra, from the Konkan coast to Vidarbha. Tap your district on the map.")}
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => handleSearch(e.target.value)}
              placeholder={tx("Find your district or city")}
              aria-label={tx("Search Maharashtra districts")}
              className="w-full pl-10 pr-9 min-h-[46px] bg-white border border-line rounded-full text-sm text-ink placeholder-slate-400 focus:outline-none focus:border-ink"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={tx("Clear district search")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Division legend doubles as a filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 mb-5">
          {['All', ...MAHARASHTRA_DIVISIONS].map(div => {
            const on = selectedDivision === div;
            return (
              <button
                key={div}
                type="button"
                aria-pressed={on}
                onClick={() => setSelectedDivision(div)}
                className={`inline-flex items-center gap-2 px-3.5 min-h-[36px] text-xs font-medium rounded-full whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  on ? 'bg-ink border-ink text-white' : 'bg-white border-line text-slate-600 hover:border-ink hover:text-ink'
                }`}
              >
                {div === 'All' ? tx("All divisions") : div}
              </button>
            );
          })}
        </div>

        <div className="grid lg:grid-cols-12 gap-5 items-stretch">
          {/* Tile map */}
          <div className="lg:col-span-7 rounded-[28px] bg-white border border-line p-4 sm:p-7 relative overflow-hidden">
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-60 pointer-events-none"
              style={{ backgroundImage: 'radial-gradient(#e6eaf0 1px, transparent 1px)', backgroundSize: '18px 18px' }}
            />
            <div className="relative flex items-center justify-between text-[11px] text-slate-400 mb-3">
              <span>{tx("Arabian Sea ←")}</span>
              <span>{tx("→ Vidarbha")}</span>
            </div>
            <div
              className="relative grid gap-1 sm:gap-1.5"
              style={{ gridTemplateColumns: 'repeat(11, minmax(0, 1fr))' }}
              role="list"
              aria-label={tx("Map of Maharashtra districts")}
            >
              {MAHARASHTRA_DISTRICTS.map(d => {
                const pos = TILE_LAYOUT[d.id];
                if (!pos) return null;
                const isActive = d.id === active.id;
                const visible = matches(d);
                const count = countFor(d);
                const heat = count > 0 ? Math.min(1, count / maxCount) : 0;
                return (
                  <motion.button
                    key={d.id}
                    type="button"
                    role="listitem"
                    onMouseEnter={() => setActiveId(d.id)}
                    onFocus={() => setActiveId(d.id)}
                    onClick={() => {
                      if (isActive && activeId === d.id) onSelectDistrict(d.name);
                      else setActiveId(d.id);
                    }}
                    whileHover={{ scale: 1.12, zIndex: 2 }}
                    whileTap={{ scale: 0.95 }}
                    aria-label={`${d.name}${count > 0 ? `, ${count} jobs` : ''}`}
                    aria-pressed={isActive}
                    title={`${d.name} (${d.marathiName})`}
                    style={{
                      gridColumnStart: pos.col + 1,
                      gridRowStart: pos.row + 1,
                      ...(isActive
                        ? {}
                        : count > 0
                          ? {
                              backgroundColor: `rgba(124, 58, 237, ${0.14 + heat * 0.6})`,
                              color: heat > 0.45 ? '#ffffff' : '#5b21b6'
                            }
                          : {})
                    }}
                    className={`relative aspect-square rounded-md sm:rounded-xl flex items-center justify-center text-[8px] sm:text-[11px] font-semibold tracking-wide cursor-pointer transition-opacity duration-200 ${
                      visible ? 'opacity-100' : 'opacity-20'
                    } ${
                      isActive
                        ? 'bg-gradient-hero text-white shadow-[0_12px_26px_-10px_rgba(124,58,237,0.8)]'
                        : count > 0
                          ? ''
                          : 'bg-white border border-line text-slate-400 hover:border-ink hover:text-ink'
                    }`}
                  >
                    <span className="hidden sm:inline">{pos.code}</span>
                    <span className="sm:hidden">{pos.code.slice(0, 2)}</span>
                  </motion.button>
                );
              })}
            </div>
            <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-[5px] bg-white border border-line" />{tx("No jobs yet")}<span className="ml-2">{tx("Fewer")}</span>
                <span className="w-16 h-2.5 rounded-full bg-gradient-to-r from-[rgba(124,58,237,0.14)] to-[rgba(124,58,237,0.74)]" />
                <span>{tx("More jobs")}</span>
              </span>
              <span>
                {searchQuery || selectedDivision !== 'All'
                  ? txf(matchCount === 1 ? '{n} matching district' : '{n} matching districts', { n: matchCount })
                  : tx("Hover or tap a district")}
              </span>
            </div>
          </div>

          {/* Detail panel */}
          <div className="lg:col-span-5 rounded-[28px] bg-white border border-line overflow-hidden flex flex-col">
            <div className="h-1.5 bg-gradient-hero" />
            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="p-6 sm:p-8 flex-1 flex flex-col"
              >
                <div className="flex items-start justify-between gap-4">
                  <span
                    className="w-14 h-14 rounded-2xl bg-gradient-hero flex items-center justify-center text-white shrink-0"
                    style={{ boxShadow: '0 14px 30px -12px rgba(124,58,237,0.8)' }}
                  >
                    <ActiveIcon className="w-6 h-6" />
                  </span>
                  <span
                    className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-paper text-slate-600"
                  >
                    {txf('{name} division', { name: active.division })}</span>
                </div>

                <h3 className="mt-6 text-3xl font-semibold text-ink leading-tight">{nameOf(active)}</h3>
                <p className="text-sm text-slate-400">{language === 'mr' ? active.name : active.marathiName}</p>

                {activeMeta && (
                  <>
                    <p className="mt-4 text-sm font-medium text-ink">{tx(activeMeta.tag)}</p>
                    <p className="mt-0.5 text-sm text-slate-500 leading-relaxed">{tx(activeMeta.highlight)}</p>
                  </>
                )}

                <p className="mt-5 text-xs text-slate-400">{tx("Popular places")}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {active.popularCities.slice(0, 5).map(city => (
                    <span key={city} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-paper text-xs text-slate-600">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      {city}
                    </span>
                  ))}
                </div>

                <div className="mt-auto pt-6 flex items-center justify-between gap-3">
                  <p className="text-sm text-slate-500">
                    {activeCount > 0 ? (
                      <>
                        <span className="block text-3xl font-semibold text-ink tabular-nums leading-none">{activeCount}</span>
                        {activeCount === 1 ? tx("open job") : tx("open jobs")}
                      </>
                    ) : (
                      tx("New jobs are added often")
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectDistrict(active.name)}
                    className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-full bg-ink hover:bg-slate-800 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {txf(activeCount > 0 ? 'See jobs in {place}' : 'Browse {place}', { place: active.name.length > 14 ? tx('this district') : active.name })}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <div className="mt-5 text-right">
          <button
            type="button"
            onClick={() => onSelectDistrict('All')}
            className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-ink transition-colors cursor-pointer"
          >{tx("Browse all Maharashtra jobs")}<ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
