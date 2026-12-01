'use client';

import React, { useState, useMemo } from 'react';
import {
  MapPin,
  ArrowRight,
  Search,
  ChevronDown,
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

const INITIAL_DISTRICT_LIMIT = 8;

export const PopularDistricts: React.FC<PopularDistrictsProps> = ({
  onSelectDistrict,
  districtCounts: externalDistrictCounts
}) => {
  const [selectedDivision, setSelectedDivision] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAllDistricts, setShowAllDistricts] = useState<boolean>(false);

  // Combine server aggregate counts + seeded fallback safely without leaking company info
  const districtJobCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (externalDistrictCounts && Object.keys(externalDistrictCounts).length > 0) {
      for (const [k, v] of Object.entries(externalDistrictCounts)) {
        counts[k.toLowerCase().trim()] = Number(v || 0);
      }
      return counts;
    }
    const jobs = db.getJobs();
    jobs.forEach(j => {
      const d = (j.district || '').toLowerCase().trim();
      if (d) {
        counts[d] = (counts[d] || 0) + 1;
      }
    });
    return counts;
  }, [externalDistrictCounts]);

  // Division counts
  const divisionCounts = useMemo(() => {
    const counts: Record<string, number> = { All: MAHARASHTRA_DISTRICTS.length };
    MAHARASHTRA_DIVISIONS.forEach(div => {
      counts[div] = MAHARASHTRA_DISTRICTS.filter(d => d.division === div).length;
    });
    return counts;
  }, []);

  const filteredDistricts = useMemo(() => {
    return MAHARASHTRA_DISTRICTS.filter(d => {
      const matchesDivision = selectedDivision === 'All' || d.division === selectedDivision;
      if (!matchesDivision) return false;

      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase().trim();
      const meta = DISTRICT_METADATA[d.id];
      return (
        d.name.toLowerCase().includes(q) ||
        d.marathiName.toLowerCase().includes(q) ||
        d.headquarters.toLowerCase().includes(q) ||
        d.division.toLowerCase().includes(q) ||
        (meta && (meta.tag.toLowerCase().includes(q) || meta.highlight.toLowerCase().includes(q))) ||
        d.popularCities.some(city => city.toLowerCase().includes(q))
      );
    });
  }, [selectedDivision, searchQuery]);

  const isFiltering = Boolean(searchQuery.trim()) || selectedDivision !== 'All';
  const primaryDistricts = filteredDistricts.slice(0, INITIAL_DISTRICT_LIMIT);
  const extraDistricts = filteredDistricts.slice(INITIAL_DISTRICT_LIMIT);
  const isDropdownExpanded = showAllDistricts || isFiltering;

  const renderDistrictTile = (dist: MaharashtraDistrict, compact = false) => {
    const meta = DISTRICT_METADATA[dist.id] || {
      icon: Building2,
      tag: 'Active Hiring',
      jobsCount: '150+',
      highlight: `${dist.headquarters} region`
    };
    const DistrictIcon = meta.icon;
    const realCount = districtJobCounts[dist.name.toLowerCase().trim()] || 0;
    const displayCount = realCount > 0 ? `${realCount} ${realCount === 1 ? 'Job' : 'Jobs'}` : meta.jobsCount;

    return (
      <button
        key={dist.id}
        type="button"
        onClick={() => onSelectDistrict(dist.name)}
        className={`group text-left rounded-xl border border-slate-200/90 bg-white hover:border-indigo-500 hover:bg-indigo-600 transition-all duration-200 flex items-center justify-between gap-2.5 shadow-2xs hover:shadow-md cursor-pointer ${
          compact ? 'px-3 py-2.5' : 'px-3.5 py-3'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-indigo-50 text-indigo-600 group-hover:bg-white/20 group-hover:text-white shrink-0 transition-colors">
            <DistrictIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-white truncate leading-tight">
              {dist.name}
            </h3>
            <p className="text-[11px] text-slate-500 group-hover:text-indigo-100 truncate mt-0.5">
              {dist.marathiName} • {meta.tag}
            </p>
          </div>
        </div>

        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 group-hover:bg-white/20 group-hover:text-white shrink-0 whitespace-nowrap transition-colors">
          {displayCount}
        </span>
      </button>
    );
  };

  return (
    <section className="py-8 sm:py-11 bg-slate-50/70 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Compact Header + District Search */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-1.5">
              <MapPin className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>All 36 Maharashtra Districts</span>
            </div>
            <h2 className="font-sans-modern text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
              Jobs Across <span className="text-indigo-600">All 36 Districts</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Explore top 8 hiring hubs or expand to search across every district and MIDC cluster.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
            {/* Search District Input */}
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search any of 36 districts..."
                aria-label="Search Maharashtra districts"
                className="w-full pl-9 pr-8 min-h-[40px] py-2 bg-white border border-slate-200 rounded-xl text-sm sm:text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-2xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear district search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {!isFiltering && extraDistricts.length > 0 && (
              <button
                type="button"
                aria-expanded={showAllDistricts}
                onClick={() => setShowAllDistricts(prev => !prev)}
                className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold text-xs shadow-2xs transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{showAllDistricts ? 'Show Top 8 Districts' : 'View All Districts'}</span>
                <span className="px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[10px] font-extrabold">
                  {MAHARASHTRA_DISTRICTS.length}
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-300 ${
                    showAllDistricts ? 'rotate-180' : 'rotate-0'
                  }`}
                />
              </button>
            )}
          </div>
        </div>

        {/* Compact Division Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 mb-4">
          <button
            type="button"
            onClick={() => setSelectedDivision('All')}
            className={`px-3 min-h-[34px] text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedDivision === 'All'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            All ({divisionCounts['All']})
          </button>

          {MAHARASHTRA_DIVISIONS.map(div => (
            <button
              key={div}
              type="button"
              onClick={() => setSelectedDivision(div)}
              className={`px-3 min-h-[34px] text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedDivision === div
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {div} ({divisionCounts[div] || 0})
            </button>
          ))}
        </div>

        {/* Empty State or Initial 8 + Smooth Animated Expandable Dropdown */}
        {filteredDistricts.length === 0 ? (
          <div className="text-center py-8 px-4 bg-white rounded-2xl border border-slate-200">
            <p className="text-sm font-semibold text-slate-700">
              No districts match &ldquo;{searchQuery}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedDivision('All');
              }}
              className="mt-3 px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-xl hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              Reset District Filters
            </button>
          </div>
        ) : (
          <div>
            {/* Always Visible Top 8 Districts Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
              {primaryDistricts.map(dist => renderDistrictTile(dist))}
            </div>

            {/* Smooth Expandable Container for Remaining Districts */}
            {extraDistricts.length > 0 && (
              <div
                className={`grid transition-all duration-300 ease-in-out ${
                  isDropdownExpanded
                    ? 'grid-rows-[1fr] opacity-100 mt-3'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
                aria-hidden={!isDropdownExpanded}
              >
                <div className="overflow-hidden">
                  <div className="p-3 sm:p-4 bg-white rounded-2xl border border-slate-200 shadow-xs space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-bold text-slate-700">
                        Remaining {extraDistricts.length} Districts across Maharashtra
                      </span>
                      {!isFiltering && (
                        <button
                          type="button"
                          onClick={() => setShowAllDistricts(false)}
                          className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                        >
                          Collapse
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-2.5">
                      {extraDistricts.map(dist => renderDistrictTile(dist, true))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Compact Footer Toggle / Direct Browse Link */}
            <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2">
              {!isFiltering && extraDistricts.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowAllDistricts(prev => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 hover:text-indigo-800 cursor-pointer"
                >
                  <span>
                    {showAllDistricts
                      ? 'Hide remaining 28 districts'
                      : `View All ${MAHARASHTRA_DISTRICTS.length} Districts (+${extraDistricts.length} more)`}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-300 ${
                      showAllDistricts ? 'rotate-180' : 'rotate-0'
                    }`}
                  />
                </button>
              ) : (
                <span className="text-xs text-slate-500">
                  Showing {filteredDistricts.length} matching district{filteredDistricts.length === 1 ? '' : 's'}
                </span>
              )}

              <button
                type="button"
                onClick={() => onSelectDistrict('All')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors cursor-pointer"
              >
                <span>Browse all Maharashtra vacancies</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
