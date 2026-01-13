import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Package,
  Calendar,
  BarChart3,
  RefreshCcw,
  Award,
  Palette,
  Maximize2,
  Search,
  ShoppingCart,
  Store,
  Clock,
  Users,
  Zap,
  Moon,
  Sun,
  AlertTriangle,
  Sparkles,
  Activity
} from 'lucide-react';
import {
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  LabelList,
  Cell
} from 'recharts';

// URL Sumber Data Spreadsheet
const CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vR6LJMP7Ur9rNPINxOj62BDRAhSsjknWRl8dFoTmDeJ_gFjLdVt4Loa55tdOLCPNv11MmtKBJOnko_R/pub?gid=799701693&single=true&output=csv";

// Konfigurasi
const ALLOWED_SIZES = ['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];
const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const TARGET_DAILY = 15; // Target penjualan harian

const TIME_PERIODS = [
  { value: '7hari', label: '7 Hari' },
  { value: '30hari', label: '30 Hari' },
  { value: 'bulan', label: 'Pilih Bulan' },
  { value: 'kustom', label: 'Kustom' }
];

// --- Helper Functions ---
const calculateGrowth = (c, p) => p === 0 ? (c > 0 ? 100 : 0) : Math.round(((c - p) / p) * 100);

const MarketplaceBadge = ({ name }) => {
  const colorMap = { 'Shopee': 'mp-shopee', 'Tokopedia': 'mp-tokopedia', 'TikTok': 'mp-tiktok' };
  return <span className={`mp-badge ${colorMap[name] || 'mp-other'}`}>{name}</span>;
};

// Time Period Selector Component
const TimePeriodSelector = ({ value, onChange, availableMonths, startDate, endDate, onStartChange, onEndChange, onMonthSelect }) => (
  <div className="time-period-selector">
    <div className="period-pills">
      {TIME_PERIODS.map(p => (
        <button key={p.value} onClick={() => onChange(p.value)} className={value === p.value ? 'active' : ''}>
          {p.label}
        </button>
      ))}
    </div>
    {value === 'bulan' && availableMonths && (
      <div className="period-extra">
        <select onChange={(e) => onMonthSelect(e.target.value)} defaultValue="">
          <option value="">-- Pilih Bulan --</option>
          {availableMonths.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>
    )}
    {value === 'kustom' && (
      <div className="period-extra">
        <input type="date" value={startDate} onChange={(e) => onStartChange(e.target.value)} />
        <span>s/d</span>
        <input type="date" value={endDate} onChange={(e) => onEndChange(e.target.value)} />
      </div>
    )}
  </div>
);

// Target Alert Component
const TargetAlert = ({ todaySales, target }) => {
  if (todaySales >= target) return null;
  return (
    <div className="target-alert">
      <AlertTriangle size={16} />
      <span>Penjualan hari ini ({todaySales} pcs) di bawah target ({target} pcs)!</span>
    </div>
  );
};

// --- Main App Component ---
const App = () => {
  const [rawData, setRawData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [darkMode, setDarkMode] = useState(false);

  // Time Period States
  const [trendPeriod, setTrendPeriod] = useState('7hari');
  const [trendStartDate, setTrendStartDate] = useState('');
  const [trendEndDate, setTrendEndDate] = useState('');
  const [trendMarketplace, setTrendMarketplace] = useState('SEMUA');

  const [mpPeriod, setMpPeriod] = useState('30hari');
  const [mpStartDate, setMpStartDate] = useState('');
  const [mpEndDate, setMpEndDate] = useState('');
  const [analysisMp, setAnalysisMp] = useState('Shopee');

  const [productPeriod, setProductPeriod] = useState('30hari');
  const [productStartDate, setProductStartDate] = useState('');
  const [productEndDate, setProductEndDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'periodTotal', direction: 'desc' });
  const [groupBySeries, setGroupBySeries] = useState(false);

  // Dark mode effect
  useEffect(() => {
    document.body.classList.toggle('dark-mode', darkMode);
  }, [darkMode]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${CSV_URL}&t=${new Date().getTime()}`);
      const text = await response.text();
      parseCSV(text);
      setLastUpdated(new Date());
      setError(null);
    } catch (err) {
      setError("Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 300000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const parseDate = (dateStr) => {
    if (!dateStr) return null;
    const trimmed = dateStr.trim();

    // Format YYYY-MM-DD (ISO format)
    if (trimmed.match(/^\d{4}-\d{2}-\d{2}$/)) {
      const [year, month, day] = trimmed.split('-').map(Number);
      return new Date(year, month - 1, day);
    }

    // Format DD/MM/YYYY or DD-MM-YYYY
    const parts = trimmed.split(/[/,-]/);
    if (parts.length === 3) {
      const day = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const year = parseInt(parts[2], 10);
      // Check if first part is year (YYYY-MM-DD already handled above, but just in case)
      if (parts[0].length === 4) {
        return new Date(day, month, year); // Actually year, month-1, day
      }
      return new Date(year, month, day);
    }
    return null;
  };

  const getMarketplace = (name) => {
    const n = name.toLowerCase();
    if (n.includes('shopee')) return 'Shopee';
    if (n.includes('tiktok')) return 'TikTok';
    if (n.includes('tokopedia')) return 'Tokopedia';
    return 'Lainnya';
  };

  const parseProductInfo = (itemStr) => {
    if (!itemStr) return { code: '?', size: '?', color: '?', series: '?' };
    const codeMatch = itemStr.match(/\((.*?)\)/);
    const fullCode = codeMatch ? codeMatch[1].trim().toUpperCase() : 'UNKNOWN';
    const seriesMatch = fullCode.match(/^[a-zA-Z]+/);
    const series = seriesMatch ? seriesMatch[0] : fullCode;
    const remaining = itemStr.replace(/\(.*?\)/, '').trim();
    const parts = remaining.split(/\s+/);
    let rawSize = parts[0] ? parts[0].toUpperCase() : 'N/A';
    let size = rawSize.replace(/^XXL$/, '2XL').replace(/^XXXL$/, '3XL').replace(/^XXXXL$/, '4XL').replace(/^XXXXXL$/, '5XL');
    const color = parts.slice(1).join(' ') || 'N/A';
    return { code: fullCode, series, size, color };
  };

  const parseCSV = (text) => {
    const lines = text.split('\n');
    const results = [];
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const currentLine = lines[i].split(',');
      const dateObj = parseDate(currentLine[0]?.trim());
      if (dateObj) {
        const entry = { tanggal: dateObj, pelanggan: currentLine[1]?.trim() || "Tanpa Nama", items: [] };
        for (let j = 2; j <= 6; j++) {
          const itemText = currentLine[j]?.trim();
          if (itemText && itemText !== "" && itemText !== "-") entry.items.push(parseProductInfo(itemText));
        }
        results.push(entry);
      }
    }
    setRawData(results.sort((a, b) => b.tanggal - a.tanggal));
  };

  // Helper: Get date range
  const getDateRange = (period, startDate, endDate) => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (period === '7hari') {
      const start = new Date(today); start.setDate(today.getDate() - 6);
      return { start, end: today };
    } else if (period === '30hari') {
      const start = new Date(today); start.setDate(today.getDate() - 29);
      return { start, end: today };
    } else if (startDate && endDate) {
      const s = new Date(startDate); s.setHours(0, 0, 0, 0);
      const e = new Date(endDate); e.setHours(23, 59, 59, 999);
      return { start: s, end: e };
    }
    return { start: today, end: today };
  };

  const availableMonths = useMemo(() => {
    if (!rawData.length) return [];
    const months = new Set();
    rawData.forEach(e => months.add(e.tanggal.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })));
    return Array.from(months);
  }, [rawData]);

  const handleMonthSelect = (setter, startSetter, endSetter) => (monthStr) => {
    const sample = rawData.find(e => e.tanggal.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) === monthStr);
    if (sample) {
      const y = sample.tanggal.getFullYear(), m = sample.tanggal.getMonth();
      startSetter(new Date(y, m, 1).toISOString().split('T')[0]);
      endSetter(new Date(y, m + 1, 0).toISOString().split('T')[0]);
    }
  };

  // Stats computation
  const stats = useMemo(() => {
    if (!rawData.length) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    const startOfWeek = new Date(today);
    const dayOfW = startOfWeek.getDay();
    startOfWeek.setDate(today.getDate() + (dayOfW === 0 ? -6 : 1 - dayOfW));
    const startOfLastWeek = new Date(startOfWeek); startOfLastWeek.setDate(startOfWeek.getDate() - 7);
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const startOfLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const endOfLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);

    let todayT = 0, yesterdayT = 0, thisWeekT = 0, lastWeekT = 0, thisMonthT = 0, lastMonthT = 0;
    const sizeCounts = {}; ALLOWED_SIZES.forEach(s => sizeCounts[s] = 0);
    const colorCounts = {};
    const dayOfWeekCounts = Array(7).fill(0);
    let todayTopProduct = null;
    const todayProducts = {};

    // Monthly totals for growth chart
    const monthlyTotals = {};

    // Products this month vs last month for new/old detection
    const thisMonthProducts = new Set();
    const lastMonthProducts = new Set();

    rawData.forEach(entry => {
      const eTime = entry.tanggal.getTime();
      const itemCount = entry.items.length;
      const monthKey = entry.tanggal.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });

      // Monthly totals
      monthlyTotals[monthKey] = (monthlyTotals[monthKey] || 0) + itemCount;

      if (eTime === today.getTime()) {
        todayT += itemCount;
        entry.items.forEach(item => {
          todayProducts[item.code] = (todayProducts[item.code] || 0) + 1;
        });
      }
      if (eTime === yesterday.getTime()) yesterdayT += itemCount;
      if (eTime >= startOfWeek.getTime()) thisWeekT += itemCount;
      if (eTime >= startOfLastWeek.getTime() && eTime < startOfWeek.getTime()) lastWeekT += itemCount;
      if (eTime >= startOfMonth.getTime()) {
        thisMonthT += itemCount;
        entry.items.forEach(item => thisMonthProducts.add(item.code));
      }
      if (eTime >= startOfLastMonth.getTime() && eTime <= endOfLastMonth.getTime()) {
        lastMonthT += itemCount;
        entry.items.forEach(item => lastMonthProducts.add(item.code));
      }

      dayOfWeekCounts[entry.tanggal.getDay()] += itemCount;

      entry.items.forEach(item => {
        if (sizeCounts.hasOwnProperty(item.size)) sizeCounts[item.size]++;
        const nColor = item.color.toUpperCase();
        colorCounts[nColor] = (colorCounts[nColor] || 0) + 1;
      });
    });

    // Find today's top product
    const todayProductArr = Object.entries(todayProducts);
    if (todayProductArr.length > 0) {
      todayProductArr.sort((a, b) => b[1] - a[1]);
      todayTopProduct = { code: todayProductArr[0][0], count: todayProductArr[0][1] };
    }

    // New products (in this month but not in last month)
    const newProducts = Array.from(thisMonthProducts).filter(p => !lastMonthProducts.has(p));

    // Growth chart data (last 6 months)
    const sortedMonths = Object.keys(monthlyTotals).sort((a, b) => {
      const parseMonth = (str) => {
        const parts = str.split(' ');
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        return new Date(parseInt(parts[1]), monthNames.indexOf(parts[0]), 1);
      };
      return parseMonth(a) - parseMonth(b);
    }).slice(-6);

    const growthData = sortedMonths.map((month, idx) => {
      const current = monthlyTotals[month];
      const prev = idx > 0 ? monthlyTotals[sortedMonths[idx - 1]] : current;
      const growth = calculateGrowth(current, prev);
      return { name: month, total: current, growth };
    });

    return {
      sizeData: ALLOWED_SIZES.map(name => ({ name, total: sizeCounts[name] })),
      colorData: Object.entries(colorCounts).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n, t]) => ({ name: n.charAt(0) + n.slice(1).toLowerCase(), total: t })),
      dayOfWeekData: [1, 2, 3, 4, 5, 6, 0].map(idx => ({ name: DAY_NAMES[idx], total: dayOfWeekCounts[idx] })),
      perf: {
        today: { cur: todayT, prev: yesterdayT },
        week: { cur: thisWeekT, prev: lastWeekT },
        month: { cur: thisMonthT, prev: lastMonthT }
      },
      todayTopProduct,
      newProducts,
      growthData
    };
  }, [rawData]);

  // Trend Chart Data
  const chartData = useMemo(() => {
    if (!rawData.length) return [];
    const { start, end } = getDateRange(trendPeriod, trendStartDate, trendEndDate);
    const filtered = rawData.filter(e => {
      const mp = getMarketplace(e.pelanggan);
      const inRange = e.tanggal >= start && e.tanggal <= end;
      return inRange && (trendMarketplace === 'SEMUA' || mp === trendMarketplace);
    });

    const dataMap = {};
    let it = new Date(start);
    while (it <= end) {
      dataMap[it.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })] = 0;
      it.setDate(it.getDate() + 1);
    }

    filtered.forEach(e => {
      const k = e.tanggal.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
      if (dataMap.hasOwnProperty(k)) dataMap[k] += e.items.length;
    });

    return Object.entries(dataMap).map(([name, total]) => ({ name, total }));
  }, [rawData, trendPeriod, trendStartDate, trendEndDate, trendMarketplace]);

  // Marketplace Rankings
  const mpTopAnalysis = useMemo(() => {
    if (!rawData.length) return { Shopee: [], TikTok: [], Tokopedia: [], Lainnya: [] };
    const { start, end } = getDateRange(mpPeriod, mpStartDate, mpEndDate);
    const mpProducts = { Shopee: {}, TikTok: {}, Tokopedia: {}, Lainnya: {} };

    rawData.forEach(entry => {
      if (entry.tanggal >= start && entry.tanggal <= end) {
        const mp = getMarketplace(entry.pelanggan);
        entry.items.forEach(item => {
          const key = groupBySeries ? item.series : item.code;
          mpProducts[mp][key] = (mpProducts[mp][key] || 0) + 1;
        });
      }
    });

    return Object.keys(mpProducts).reduce((acc, key) => {
      acc[key] = Object.entries(mpProducts[key]).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([n, t]) => ({ name: n, total: t }));
      return acc;
    }, {});
  }, [rawData, mpPeriod, mpStartDate, mpEndDate, groupBySeries]);

  // Product Table
  const productTableData = useMemo(() => {
    if (!rawData.length) return [];
    const { start, end } = getDateRange(productPeriod, productStartDate, productEndDate);
    const codeAnalysis = {};

    rawData.forEach(entry => {
      const mp = getMarketplace(entry.pelanggan);
      const inRange = entry.tanggal >= start && entry.tanggal <= end;
      entry.items.forEach(item => {
        const key = groupBySeries ? item.series : item.code;
        if (!codeAnalysis[key]) {
          codeAnalysis[key] = { periodTotal: 0, total: 0, marketplaces: { Shopee: 0, TikTok: 0, Tokopedia: 0, Lainnya: 0 } };
        }
        codeAnalysis[key].total++;
        codeAnalysis[key].marketplaces[mp]++;
        if (inRange) codeAnalysis[key].periodTotal++;
      });
    });

    return Object.entries(codeAnalysis)
      .map(([key, v]) => ({ key, ...v, bestMp: Object.entries(v.marketplaces).sort((a, b) => b[1] - a[1])[0][0] }))
      .filter(item => item.key.toLowerCase().includes(searchTerm.toLowerCase()))
      .sort((a, b) => {
        if (a[sortConfig.key] < b[sortConfig.key]) return sortConfig.direction === 'asc' ? -1 : 1;
        if (a[sortConfig.key] > b[sortConfig.key]) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
  }, [rawData, productPeriod, productStartDate, productEndDate, groupBySeries, searchTerm, sortConfig]);

  // Monthly Top 10
  const monthlyTop10 = useMemo(() => {
    if (!rawData.length) return [];
    const monthlyData = {};
    rawData.forEach(entry => {
      const mKey = entry.tanggal.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
      if (!monthlyData[mKey]) monthlyData[mKey] = {};
      entry.items.forEach(item => {
        const code = groupBySeries ? item.series : item.code;
        monthlyData[mKey][code] = (monthlyData[mKey][code] || 0) + 1;
      });
    });
    return Object.entries(monthlyData).map(([month, codes]) => ({
      month, top10: Object.entries(codes).sort((a, b) => b[1] - a[1]).slice(0, 10)
    }));
  }, [rawData, groupBySeries]);

  const handleSort = (key) => setSortConfig(prev => ({ key, direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc' }));
  const getMpBrandColor = (name) => ({ Shopee: '#ee4d2d', Tokopedia: '#03ac0e', TikTok: '#000000' }[name] || '#2563eb');

  if (loading && !rawData.length) return (
    <div className={`loading-screen ${darkMode ? 'dark' : ''}`}>
      <RefreshCcw className="animate-spin" size={48} />
      <p>Memuat Dashboard...</p>
    </div>
  );

  const todayGrowth = stats ? calculateGrowth(stats.perf.today.cur, stats.perf.today.prev) : 0;
  const weekGrowth = stats ? calculateGrowth(stats.perf.week.cur, stats.perf.week.prev) : 0;
  const monthGrowth = stats ? calculateGrowth(stats.perf.month.cur, stats.perf.month.prev) : 0;

  return (
    <div className={`app-container ${darkMode ? 'dark' : ''}`}>
      <div className="content-wrapper">

        {/* Header with Widget */}
        <header className="app-header">
          <div className="user-profile">
            <div className="avatar"><BarChart3 size={24} /></div>
            <div className="user-info">
              <h2>Pro Analytics</h2>
              <h1>Dashboard</h1>
            </div>
          </div>
          <div className="header-actions">
            <button className="theme-toggle" onClick={() => setDarkMode(!darkMode)}>
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="notification-btn" onClick={fetchData}>
              <RefreshCcw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </header>

        {/* Widget: Today's Top Product */}
        {stats?.todayTopProduct && (
          <div className="widget-highlight">
            <Sparkles size={16} />
            <span>Terlaris hari ini: <strong>{stats.todayTopProduct.code}</strong> ({stats.todayTopProduct.count} pcs)</span>
          </div>
        )}

        {/* Target Alert */}
        {stats && <TargetAlert todaySales={stats.perf.today.cur} target={TARGET_DAILY} />}

        {/* Hero Card */}
        <div className="hero-card">
          <div className="hero-header">
            <span className="hero-label">Total Bulan Ini</span>
            <div className="hero-badge">
              {monthGrowth >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              {monthGrowth >= 0 ? '+' : ''}{monthGrowth}%
            </div>
          </div>
          <div className="hero-amount">{stats ? stats.perf.month.cur : '...'} <span style={{ fontSize: '20px' }}>Pcs</span></div>
          <div className="hero-sub">vs {stats?.perf.month.prev || 0} pcs bulan lalu</div>
        </div>

        {/* Stats Grid */}
        <div className="stats-grid">
          <div className="stat-item">
            <div className="stat-icon-wrapper bg-orange-soft"><Calendar size={20} /></div>
            <h3>Hari Ini</h3>
            <div className="stat-value">{stats?.perf.today.cur || 0}<span className={`stat-change ${todayGrowth >= 0 ? 'text-green' : 'text-red'}`}>{todayGrowth >= 0 ? '+' : ''}{todayGrowth}%</span></div>
          </div>
          <div className="stat-item">
            <div className="stat-icon-wrapper bg-blue-soft"><TrendingUp size={20} /></div>
            <h3>Minggu Ini</h3>
            <div className="stat-value">{stats?.perf.week.cur || 0}<span className={`stat-change ${weekGrowth >= 0 ? 'text-green' : 'text-red'}`}>{weekGrowth >= 0 ? '+' : ''}{weekGrowth}%</span></div>
          </div>
          <div className="stat-item">
            <div className="stat-icon-wrapper bg-purple-soft"><Users size={20} /></div>
            <h3>Total Order</h3>
            <div className="stat-value">{rawData.length}</div>
          </div>
          <div className="stat-item">
            <div className="stat-icon-wrapper bg-teal-soft"><Zap size={20} /></div>
            <h3>Avg/Order</h3>
            <div className="stat-value">{rawData.length > 0 ? Math.round(rawData.reduce((a, c) => a + c.items.length, 0) / rawData.length) : 0}</div>
          </div>
        </div>

        {/* Growth Chart */}
        <div className="chart-section">
          <div className="section-header">
            <h2><Activity size={18} style={{ marginRight: '8px', verticalAlign: 'middle' }} />Pertumbuhan Bulanan</h2>
          </div>
          <div style={{ width: '100%', height: '180px' }}>
            <ResponsiveContainer>
              <BarChart data={stats?.growthData} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none' }} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#9CA3AF' }} />
                <Bar dataKey="total" radius={[4, 4, 0, 0]} barSize={28}>
                  {stats?.growthData.map((entry, index) => (
                    <Cell key={index} fill={entry.growth >= 0 ? '#10B981' : '#EF4444'} />
                  ))}
                  <LabelList dataKey="growth" position="top" formatter={(v) => `${v >= 0 ? '+' : ''}${v}%`} style={{ fontSize: 9, fontWeight: 700 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Trend Penjualan */}
        <div className="chart-section">
          <div className="section-header">
            <h2>Trend Penjualan</h2>
            <div className="marketplace-filter">
              <Store size={12} />
              <select value={trendMarketplace} onChange={(e) => setTrendMarketplace(e.target.value)}>
                <option value="SEMUA">Semua</option>
                <option value="Shopee">Shopee</option>
                <option value="Tokopedia">Tokopedia</option>
                <option value="TikTok">TikTok</option>
              </select>
            </div>
          </div>
          <TimePeriodSelector
            value={trendPeriod} onChange={setTrendPeriod} availableMonths={availableMonths}
            startDate={trendStartDate} endDate={trendEndDate}
            onStartChange={setTrendStartDate} onEndChange={setTrendEndDate}
            onMonthSelect={handleMonthSelect(setTrendPeriod, setTrendStartDate, setTrendEndDate)}
          />
          <div style={{ width: '100%', height: '200px', marginTop: '16px' }}>
            <ResponsiveContainer>
              <BarChart data={chartData} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none' }} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#9CA3AF' }} interval="preserveStartEnd" />
                <Bar dataKey="total" fill={getMpBrandColor(trendMarketplace)} radius={[4, 4, 0, 0]} barSize={24}>
                  <LabelList dataKey="total" position="top" style={{ fontSize: 10, fontWeight: 700, fill: getMpBrandColor(trendMarketplace) }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* New Products This Month */}
        {stats?.newProducts?.length > 0 && (
          <div className="chart-section new-products">
            <div className="section-header">
              <h2><Sparkles size={16} style={{ marginRight: '8px' }} />Produk Baru Bulan Ini</h2>
            </div>
            <div className="new-products-list">
              {stats.newProducts.slice(0, 10).map(code => (
                <span key={code} className="new-product-tag">{code}</span>
              ))}
              {stats.newProducts.length > 10 && <span className="more-tag">+{stats.newProducts.length - 10} lainnya</span>}
            </div>
          </div>
        )}

        {/* Terlaris Marketplace */}
        <div className="chart-section">
          <div className="section-header">
            <h2><ShoppingCart size={18} style={{ marginRight: '8px', verticalAlign: 'middle' }} />Terlaris Marketplace</h2>
          </div>
          <TimePeriodSelector
            value={mpPeriod} onChange={setMpPeriod} availableMonths={availableMonths}
            startDate={mpStartDate} endDate={mpEndDate}
            onStartChange={setMpStartDate} onEndChange={setMpEndDate}
            onMonthSelect={handleMonthSelect(setMpPeriod, setMpStartDate, setMpEndDate)}
          />
          <div className="mp-tabs" style={{ marginTop: '12px' }}>
            {['Shopee', 'TikTok', 'Tokopedia', 'Lainnya'].map(mp => (
              <button key={mp} onClick={() => setAnalysisMp(mp)} className={analysisMp === mp ? 'active' : ''}>{mp}</button>
            ))}
          </div>
          <div className="mp-ranking-list">
            {mpTopAnalysis[analysisMp]?.length > 0 ? (
              mpTopAnalysis[analysisMp].slice(0, 5).map((item, idx) => (
                <div key={item.name} className="rank-item">
                  <div className="rank-left">
                    <span className={`rank-number ${idx < 3 ? 'top' : ''}`}>{idx + 1}</span>
                    <span className="rank-name">{item.name}</span>
                  </div>
                  <span className="rank-count">{item.total}</span>
                </div>
              ))
            ) : (
              <div className="empty-state"><Clock size={24} /><p>Tidak ada data</p></div>
            )}
          </div>
        </div>

        {/* Small Charts */}
        <div className="small-charts-grid">
          <div className="chart-section small-chart">
            <h2><Maximize2 size={14} /> Ukuran</h2>
            <div style={{ width: '100%', height: '140px' }}>
              <ResponsiveContainer>
                <BarChart data={stats?.sizeData}>
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 600 }} />
                  <Bar dataKey="total" fill="#6366f1" radius={[3, 3, 0, 0]} barSize={14}>
                    <LabelList dataKey="total" position="top" style={{ fontSize: 8, fontWeight: 700, fill: '#6366f1' }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="chart-section small-chart">
            <h2><Palette size={14} /> Warna</h2>
            <div style={{ width: '100%', height: '140px' }}>
              <ResponsiveContainer>
                <BarChart data={stats?.colorData}>
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 8, fontWeight: 600 }} />
                  <Bar dataKey="total" fill="#f43f5e" radius={[3, 3, 0, 0]} barSize={12}>
                    <LabelList dataKey="total" position="top" style={{ fontSize: 8, fontWeight: 700, fill: '#f43f5e' }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="chart-section small-chart">
            <h2><Clock size={14} /> Hari Laku</h2>
            <div style={{ width: '100%', height: '140px' }}>
              <ResponsiveContainer>
                <BarChart data={stats?.dayOfWeekData}>
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 8, fontWeight: 600 }} />
                  <Bar dataKey="total" fill="#10b981" radius={[3, 3, 0, 0]} barSize={12}>
                    <LabelList dataKey="total" position="top" style={{ fontSize: 8, fontWeight: 700, fill: '#10b981' }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Product Table */}
        <div className="chart-section">
          <div className="section-header">
            <h2>Performa Produk</h2>
            <label className="toggle-label">
              <input type="checkbox" checked={groupBySeries} onChange={(e) => setGroupBySeries(e.target.checked)} />
              <span>Grup Seri</span>
            </label>
          </div>
          <TimePeriodSelector
            value={productPeriod} onChange={setProductPeriod} availableMonths={availableMonths}
            startDate={productStartDate} endDate={productEndDate}
            onStartChange={setProductStartDate} onEndChange={setProductEndDate}
            onMonthSelect={handleMonthSelect(setProductPeriod, setProductStartDate, setProductEndDate)}
          />
          <div className="search-box" style={{ marginTop: '12px' }}>
            <Search size={14} />
            <input type="text" placeholder="Cari Kode..." onChange={(e) => setSearchTerm(e.target.value)} />
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th onClick={() => handleSort('key')}>Model</th>
                  <th onClick={() => handleSort('periodTotal')}>Periode</th>
                  <th>Jalur</th>
                  <th onClick={() => handleSort('total')}>Total</th>
                </tr>
              </thead>
              <tbody>
                {productTableData.slice(0, 15).map((row) => (
                  <tr key={row.key}>
                    <td className="model-cell">{row.key}</td>
                    <td className={row.periodTotal > 0 ? 'highlight' : 'dim'}>{row.periodTotal}</td>
                    <td><MarketplaceBadge name={row.bestMp} /></td>
                    <td className="total-cell">{row.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Monthly Top 10 */}
        <div className="chart-section">
          <h2 className="section-title"><Award size={18} /> Ranking Bulanan</h2>
          <div className="monthly-grid">
            {monthlyTop10.slice(0, 3).map((month) => (
              <div key={month.month} className="monthly-card">
                <h3>{month.month}</h3>
                <div className="monthly-list">
                  {month.top10.slice(0, 5).map(([code, count], idx) => (
                    <div key={code} className="monthly-item">
                      <span className="monthly-left">
                        <span className={`rank ${idx < 3 ? 'top' : ''}`}>{idx + 1}</span>
                        <span className="code">{code}</span>
                      </span>
                      <span className="count">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {lastUpdated && <p className="last-updated">Update: {lastUpdated.toLocaleTimeString('id-ID')}</p>}
      </div>
    </div>
  );
};

export default App;
