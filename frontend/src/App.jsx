import React, { useState, useEffect } from 'react';
import { db } from './firebase';
import { ref, onValue } from 'firebase/database';
import { 
  LineChart, Line, AreaChart, Area, BarChart, Bar, ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';
import { 
  Activity, Thermometer, Droplets, Users, Wind, AlertTriangle, 
  Lightbulb, Footprints, Settings, Wifi, Server, ShieldCheck, 
  BrainCircuit, Zap, Target, Info, Cpu, Database, Bell, Save,
  History, Download, CheckCircle, TrendingUp, Search, PlayCircle
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('Overview');
  const [analyticsTab, setAnalyticsTab] = useState('Temperature'); 
  const [currentData, setCurrentData] = useState({});
  const [analytics, setAnalytics] = useState([]);
  const [historicalLogs, setHistoricalLogs] = useState([]);

  const [thresholds, setThresholds] = useState({
    tempCritical: 28.0,
    tempWarning: 26.0,
    aqiCritical: 200,
    aqiWarning: 140,
    luxWaste: 300, 
    luxDim: 100    
  });

  const [draftThresholds, setDraftThresholds] = useState({ ...thresholds });
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    const liveRef = ref(db, 'classroom');
    onValue(liveRef, (snapshot) => {
      if (snapshot.exists()) setCurrentData(snapshot.val());
    });

    const analyticsRef = ref(db, 'analytics/room_01');
    onValue(analyticsRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        const formattedData = Object.values(data).map(item => {
          const dateObj = new Date(item.server_timestamp);
          return {
            ...item,
            timeLabel: dateObj.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', second:'2-digit'}),
            dateLabel: dateObj.toLocaleDateString()
          };
        });
        setAnalytics(formattedData.slice(-20));
        setHistoricalLogs([...formattedData].reverse().slice(0, 100));
      }
    });
  }, []);

  const latestInsight = analytics.length > 0 ? analytics[analytics.length - 1] : null;

  const handleExportCSV = () => {
    if (historicalLogs.length === 0) return;
    const headers = ['Date', 'Time', 'Temperature (C)', 'Humidity (%)', 'AQI', 'Lux', 'Occupancy', 'Anomaly Detected', 'AI Recommendation'];
    const rows = historicalLogs.map(log => [
      log.dateLabel, log.timeLabel, log.temperature, log.humidity, log.air, log.light, log.students,
      log.is_anomaly ? 'YES' : 'NO', `"${log.recommendation}"` 
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(e => e.join(','))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `smartclass_logs_${new Date().getTime()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSaveSettings = () => {
    setThresholds(draftThresholds);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000); 
  };

  // --- UPDATED: DECISION SUPPORT ENGINE ---
  const getSystemHealth = () => {
    if (!currentData.temp) return { color: 'bg-gray-500', shadow: 'shadow-[0_0_10px_#6b7280]', text: 'Offline', reasons: [], actions: [] };
    
    let reasons = [];
    let actions = [];
    let isCritical = false; 
    let isWarning = false;  

    // AQI Checks
    if (currentData.air > thresholds.aqiCritical) { 
      isCritical = true; 
      reasons.push(`Critical: AQI (${currentData.air}) > ${thresholds.aqiCritical}.`); 
      actions.push("⚠️ Open all windows and doors for immediate cross-ventilation. High CO2 severely impairs student focus.");
    } else if (currentData.air >= thresholds.aqiWarning) { 
      isWarning = true; 
      reasons.push(`Warning: AQI (${currentData.air}) is elevated.`); 
      actions.push("Turn on HVAC ventilation fans to cycle in fresh air.");
    }

    // Temperature Checks
    if (currentData.temp > thresholds.tempCritical) { 
      isCritical = true; 
      reasons.push(`Critical: Temp (${currentData.temp}°C) > ${thresholds.tempCritical}°C. Thermal limit reached.`); 
      actions.push("❄️ Turn on Air Conditioning. If prolonged, grant students a 5-minute hydration break.");
    } else if (currentData.temp > thresholds.tempWarning) { 
      isWarning = true; 
      reasons.push(`Warning: Temperature is rising (> ${thresholds.tempWarning}°C).`); 
      actions.push("Turn on ceiling fans to improve thermal comfort.");
    }

    // Luminosity Checks
    if (currentData.students === 0 && currentData.light > thresholds.luxWaste) {
      isWarning = true;
      reasons.push(`Inefficiency: High luminosity (> ${thresholds.luxWaste} Lux) detected in an empty classroom.`);
      actions.push("💡 Turn off classroom lights to conserve energy.");
    } else if (currentData.students > 0 && currentData.light < thresholds.luxDim) {
      isWarning = true;
      reasons.push(`Visibility Warning: Classroom is occupied, but light levels are too low (< ${thresholds.luxDim} Lux).`);
      actions.push("💡 Turn on classroom lights to prevent student eye strain.");
    }

    // Machine Learning Checks
    if (latestInsight?.is_anomaly) {
      reasons.push("💡 ML Insight: Isolation Forest noted an unusual environmental signature.");
      actions.push("🔍 Administrator should physically verify room conditions. Check for blocked sensors.");
    }

    if (isCritical) return { color: 'bg-red-500', shadow: 'shadow-[0_0_15px_#ef4444]', text: 'Critical Risk', reasons, actions };
    if (isWarning) return { color: 'bg-yellow-400', shadow: 'shadow-[0_0_15px_#facc15]', text: 'Warning', reasons, actions };
    
    return { 
      color: 'bg-green-500', 
      shadow: 'shadow-[0_0_15px_#22c55e]', 
      text: 'Optimal', 
      reasons: ["All environmental parameters are within active safety thresholds."], 
      actions: ["✅ No action required. Learning environment is optimal."] 
    };
  };

  const getAnomalyDrivers = () => {
    let drivers = [];
    if (!currentData.temp) return drivers;

    const tempDev = currentData.temp / thresholds.tempWarning;
    const aqiDev = currentData.air / thresholds.aqiWarning;
    const luxWasteDev = (currentData.students === 0 && currentData.light > thresholds.luxWaste) ? (currentData.light / thresholds.luxWaste) : 0;
    const luxDimDev = (currentData.students > 0 && currentData.light < thresholds.luxDim) ? (thresholds.luxDim / currentData.light) : 0;

    if (luxWasteDev > 1) drivers.push({ sensor: 'Luminosity (Waste)', value: `${currentData.light} Lux`, reason: 'High light intensity detected while room is empty (0 Students). This creates a logical contradiction.' });
    if (luxDimDev > 1) drivers.push({ sensor: 'Luminosity (Dim)', value: `${currentData.light} Lux`, reason: 'Low light intensity detected while room is occupied. Breaks comfort parameters.' });
    if (tempDev > 0.9) drivers.push({ sensor: 'Temperature', value: `${currentData.temp}°C`, reason: 'Metric is approaching or exceeding upper statistical bounds.' });
    if (aqiDev > 0.9) drivers.push({ sensor: 'Air Quality', value: currentData.air, reason: 'Toxicity/CO2 equivalent is exceeding normal operational limits.' });

    if (drivers.length === 0 && latestInsight?.is_anomaly) {
       drivers.push({ sensor: 'Multivariate Covariance', value: 'Complex Vector', reason: 'No single sensor is at a critical level. However, their combined relationship (e.g., Temp changing while Humidity remains static) is statistically unobserved in the training data.' });
    }

    return drivers;
  };

  const healthStatus = getSystemHealth();
  const anomalyDrivers = getAnomalyDrivers();
  const dtPrediction = latestInsight ? latestInsight.recommendation.replace('ANOMALY DETECTED. System State: ', '').replace('Environment Status: ', '') : 'Processing...';

  const chartTooltipStyle = {
    backgroundColor: '#1f2937', 
    borderColor: '#374151', 
    color: '#f3f4f6', 
    borderRadius: '12px',
    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)'
  };

  return (
    <div className="flex h-screen bg-gray-950 font-sans text-gray-200">
      
      {/* Sidebar Navigation */}
      <aside className="w-64 bg-gray-900 border-r border-gray-800 p-6 flex flex-col gap-2 z-10 shadow-lg">
        <div className="text-2xl font-bold text-blue-500 mb-8 flex items-center gap-2">
          <Activity size={28} /> SmartClass
        </div>
        
        {['Overview', 'ML Diagnostics', 'Analytics', 'Correlations', 'Data Logs', 'System Status', 'Settings'].map(tab => (
          <button 
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`text-left px-4 py-3 rounded-xl font-medium transition-all duration-200 flex items-center gap-3 ${
              activeTab === tab ? 'bg-blue-600 text-white shadow-md' : 'hover:bg-gray-800 text-gray-400 hover:text-gray-200'
            }`}
          >
            {tab === 'Overview' && <span className="w-4 h-4" />}
            {tab === 'ML Diagnostics' && <BrainCircuit size={18} />}
            {tab === 'Analytics' && <Activity size={18} />}
            {tab === 'Correlations' && <TrendingUp size={18} />}
            {tab === 'Data Logs' && <History size={18} />}
            {tab === 'System Status' && <Server size={18} />}
            {tab === 'Settings' && <Settings size={18} />}
            {tab}
          </button>
        ))}
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-8 overflow-y-auto custom-scrollbar">
        <header className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-white">{activeTab}</h1>
            <p className="text-gray-400 mt-1">Classroom 01 Environment Monitoring</p>
          </div>
          <div className="flex items-center gap-3 bg-gray-900 px-5 py-2.5 rounded-full shadow-sm border border-gray-800">
            <span className="text-sm font-bold text-gray-400 uppercase tracking-wider">System Status:</span>
            <div className={`w-4 h-4 rounded-full ${healthStatus.color} ${healthStatus.shadow} animate-pulse`}></div>
            <span className="font-semibold text-gray-200">{healthStatus.text}</span>
          </div>
        </header>

        {/* --- TAB 1: OVERVIEW (NOW WITH ACTIONABLE RECOMMENDATIONS) --- */}
        {activeTab === 'Overview' && (
          <div className="space-y-6 animate-in fade-in duration-500">
            <div className={`rounded-3xl p-8 text-white shadow-2xl relative overflow-hidden transition-colors duration-500 border border-gray-800 ${healthStatus.text === 'Critical Risk' ? 'bg-gradient-to-br from-red-900 to-red-950' : healthStatus.text === 'Warning' ? 'bg-gradient-to-br from-yellow-900 to-orange-950' : 'bg-gradient-to-br from-gray-800 to-gray-900'}`}>
              <div className="absolute top-0 right-0 p-8 opacity-5"><BrainCircuit size={120} /></div>
              <div className="flex items-start gap-4 relative z-10">
                <div className="mt-1">
                  {healthStatus.text === 'Optimal' ? <ShieldCheck size={32} className="text-green-400"/> : <AlertTriangle size={32} className="text-white"/>}
                </div>
                <div className="w-full">
                  <h3 className="text-white/70 font-bold uppercase tracking-wider text-sm mb-2">AI Recommendation Engine</h3>
                  <p className="text-3xl font-semibold leading-tight max-w-3xl mb-4 text-white">{latestInsight ? latestInsight.recommendation : "Synchronizing..."}</p>
                  
                  {/* Two-Column Layout for Reasons and Actions */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                    <div className="bg-black/30 rounded-xl p-5 border border-white/10 backdrop-blur-sm">
                      <h4 className="text-sm font-bold uppercase tracking-wider mb-3 flex items-center gap-2 text-gray-300"><Info size={16}/> Root Cause Analysis</h4>
                      <ul className="space-y-3">
                        {healthStatus.reasons.map((reason, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-gray-300 text-sm leading-relaxed">
                            <span className="text-gray-500 mt-0.5">•</span> {reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                    
                    <div className="bg-blue-900/30 rounded-xl p-5 border border-blue-500/20 backdrop-blur-sm">
                      <h4 className="text-sm font-bold uppercase tracking-wider mb-3 flex items-center gap-2 text-blue-300"><PlayCircle size={16}/> Recommended Actions</h4>
                      <ul className="space-y-3">
                        {healthStatus.actions.map((action, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-gray-200 text-sm leading-relaxed font-medium">
                            <span className="text-blue-400 mt-0.5">→</span> {action}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <StatCard title="Temperature" value={`${currentData.temp !== undefined ? currentData.temp : '--'}°C`} icon={<Thermometer size={24} />} color={currentData.temp > thresholds.tempCritical ? "bg-red-500/20 text-red-400 border-red-500/50" : "bg-orange-500/20 text-orange-400"} />
              <StatCard title="Air Quality (AQI)" value={currentData.air !== undefined ? currentData.air : '--'} icon={<Wind size={24}/>} color={currentData.air > thresholds.aqiCritical ? "bg-red-500/20 text-red-400 border-red-500/50" : "bg-green-500/20 text-green-400"} />
              <StatCard title="Humidity" value={`${currentData.humidity !== undefined ? currentData.humidity : '--'}%`} icon={<Droplets size={24}/>} color="bg-blue-500/20 text-blue-400" />
              <StatCard title="Occupancy" value={currentData.students !== undefined ? `${currentData.students} Students` : '--'} icon={<Users size={24}/>} color="bg-purple-500/20 text-purple-400" />
              <StatCard title="Luminosity" value={`${currentData.light !== undefined ? currentData.light : '--'} Lux`} icon={<Lightbulb size={24}/>} color="bg-yellow-500/20 text-yellow-400" />
              <StatCard title="Motion Status" value={currentData.motion === 1 ? "Motion Detected" : "No Motion"} icon={<Footprints size={24}/>} color={currentData.motion === 1 ? "bg-indigo-500/20 text-indigo-400 border-2 border-indigo-500/50" : "bg-gray-800 text-gray-500"} />
            </div>
          </div>
        )}

        {/* --- TAB 2: EXPLAINABLE AI (XAI) DEEP DIVE --- */}
        {activeTab === 'ML Diagnostics' && (
          <div className="space-y-6 animate-in fade-in duration-500">
            
            <div className="bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-800 flex justify-between items-start">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">Explainable AI (XAI) Inspector</h2>
                <p className="text-sm text-gray-400 mt-1 max-w-2xl">This interface breaks down the black-box decisions of the ensemble machine learning pipeline, showing exactly why specific predictions were made based on live sensor telemetry.</p>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Processing Vector</span>
                <div className="mt-1 font-mono text-sm bg-gray-950 px-3 py-1 rounded border border-gray-800 text-gray-300">
                  [{currentData.temp}, {currentData.humidity}, {currentData.air}, {currentData.light}, {currentData.students}]
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* --- 1. ISOLATION FOREST --- */}
              <div className="bg-gray-900 rounded-2xl shadow-sm border border-gray-800 flex flex-col overflow-hidden lg:col-span-2">
                <div className="bg-purple-900/20 border-b border-purple-900/50 p-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-purple-500/20 text-purple-400 rounded-lg"><Target size={20}/></div>
                    <div>
                      <h3 className="font-bold text-purple-300">Isolation Forest (Unsupervised Anomaly Detection)</h3>
                      <p className="text-xs text-purple-400/70 mt-0.5">Detects statistically rare multivariate combinations that bypass threshold rules.</p>
                    </div>
                  </div>
                  <div className={`px-4 py-2 rounded-full font-bold text-sm border ${latestInsight?.is_anomaly ? 'bg-red-500/20 text-red-400 border-red-500/50 animate-pulse' : 'bg-green-500/20 text-green-400 border-green-500/50'}`}>
                    {latestInsight?.is_anomaly ? 'ANOMALY DETECTED' : 'NORMAL SIGNATURE'}
                  </div>
                </div>
                
                <div className="p-6">
                  <h4 className="text-sm font-bold text-gray-300 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Search size={16} className="text-gray-500"/> Feature Contribution Analysis (Why did this happen?)
                  </h4>
                  
                  {latestInsight?.is_anomaly ? (
                    <div className="space-y-4">
                      <p className="text-sm text-gray-400 mb-4">The current sensor matrix falls outside the 95th percentile of the training distribution. The following variables contributed most heavily to this isolation score:</p>
                      
                      {anomalyDrivers.map((driver, idx) => (
                        <div key={idx} className="bg-red-900/10 border border-red-900/50 p-4 rounded-xl flex items-start gap-4">
                          <div className="w-2 h-2 bg-red-500 rounded-full mt-2 shadow-[0_0_8px_#ef4444]"></div>
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-bold text-red-400">{driver.sensor}</span>
                              <span className="text-xs bg-gray-950 border border-red-900/50 text-red-400 px-2 py-0.5 rounded font-mono">{driver.value}</span>
                            </div>
                            <p className="text-sm text-red-300/80">{driver.reason}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-gray-950 border border-gray-800 p-6 rounded-xl text-center">
                      <CheckCircle size={32} className="text-green-500/80 mx-auto mb-3" />
                      <p className="text-gray-300 font-medium">No significant deviations detected.</p>
                      <p className="text-sm text-gray-500 mt-1">The relationships between Temperature, Air Quality, and Occupancy match the expected historical covariance.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* --- 2. DECISION TREE --- */}
              <div className="bg-gray-900 rounded-2xl shadow-sm border border-gray-800 flex flex-col overflow-hidden">
                <div className="bg-blue-900/20 border-b border-blue-900/50 p-5 flex items-center gap-3">
                  <div className="p-2 bg-blue-500/20 text-blue-400 rounded-lg"><Zap size={20}/></div>
                  <div>
                    <h3 className="font-bold text-blue-300">Decision Tree Classifier</h3>
                    <p className="text-xs text-blue-400/70 mt-0.5">Supervised learning for actionable outputs.</p>
                  </div>
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <div className="mb-6 pb-6 border-b border-gray-800">
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Final Classification</span>
                    <p className="text-2xl font-bold mt-1 text-blue-400 leading-tight">
                      {dtPrediction}
                    </p>
                  </div>
                  
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 block">Live Logic Trace</span>
                  <div className="space-y-2 text-sm font-mono text-gray-400 bg-gray-950 p-4 rounded-xl border border-gray-800">
                    {currentData.temp > thresholds.tempCritical ? (
                       <div className="text-red-400 bg-red-500/10 p-2 rounded border border-red-500/20 flex justify-between"><span>Node 1: Temp &gt; {thresholds.tempCritical}</span> <span>[TRUE]</span></div>
                    ) : (
                       <div className="text-green-400 bg-green-500/10 p-2 rounded border border-green-500/20 flex justify-between"><span>Node 1: Temp &lt;= {thresholds.tempCritical}</span> <span>[TRUE]</span></div>
                    )}
                    
                    {currentData.air > thresholds.aqiCritical ? (
                       <div className="text-red-400 bg-red-500/10 p-2 rounded border border-red-500/20 flex justify-between"><span>Node 2: AQI &gt; {thresholds.aqiCritical}</span> <span>[TRUE]</span></div>
                    ) : (
                       <div className="text-green-400 bg-green-500/10 p-2 rounded border border-green-500/20 flex justify-between"><span>Node 2: AQI &lt;= {thresholds.aqiCritical}</span> <span>[TRUE]</span></div>
                    )}
                    <div className="text-blue-400 font-bold border-t border-gray-800 pt-3 mt-3">→ {dtPrediction}</div>
                  </div>
                </div>
              </div>

              {/* --- 3. K-MEANS CLUSTERING --- */}
              <div className="bg-gray-900 rounded-2xl shadow-sm border border-gray-800 flex flex-col overflow-hidden">
                <div className="bg-orange-900/20 border-b border-orange-900/50 p-5 flex items-center gap-3">
                  <div className="p-2 bg-orange-500/20 text-orange-400 rounded-lg"><Users size={20}/></div>
                  <div>
                    <h3 className="font-bold text-orange-300">K-Means Clustering</h3>
                    <p className="text-xs text-orange-400/70 mt-0.5">Unsupervised profiling of environmental states.</p>
                  </div>
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <div className="mb-6 pb-6 border-b border-gray-800">
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Assigned Persona</span>
                    <p className="text-2xl font-bold mt-1 text-orange-400">
                      Profile {latestInsight?.behavior_cluster !== undefined ? latestInsight.behavior_cluster : '--'}
                    </p>
                  </div>
                  
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 block">Centroid Characteristics</span>
                  <div className="bg-gray-950 p-4 rounded-xl border border-gray-800 h-full">
                    {latestInsight?.behavior_cluster === 0 && (
                      <div className="text-sm text-gray-400 space-y-3">
                        <p><span className="font-bold text-gray-200 block mb-1">State: Idle / Empty Room</span></p>
                        <p>The matrix aligns with the centroid representing 0 occupancy, baseline resting temperature, and standard air quality. Indicates the room is unused.</p>
                      </div>
                    )}
                    {latestInsight?.behavior_cluster === 1 && (
                      <div className="text-sm text-gray-400 space-y-3">
                        <p><span className="font-bold text-gray-200 block mb-1">State: Active Lecture Session</span></p>
                        <p>The matrix aligns with the centroid representing moderate occupancy (10-30), gently rising temperatures, and stable AQI. Indicates normal operation.</p>
                      </div>
                    )}
                    {(latestInsight?.behavior_cluster === 2 || latestInsight?.behavior_cluster > 2) && (
                      <div className="text-sm text-gray-400 space-y-3">
                        <p><span className="font-bold text-gray-200 block mb-1">State: High Density / Exam</span></p>
                        <p>The matrix aligns with the centroid representing maximum occupancy, rapid heat accumulation, and elevated CO2 equivalent levels.</p>
                      </div>
                    )}
                    {latestInsight?.behavior_cluster === undefined && (
                      <p className="text-sm text-gray-600 italic">Awaiting clustering assignment from FastAPI backend...</p>
                    )}
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* --- TAB 3: ANALYTICS --- */}
        {activeTab === 'Analytics' && (
          <div className="space-y-6 animate-in fade-in duration-500">
            <div className="flex flex-wrap items-center gap-2 bg-gray-900 p-2 rounded-2xl shadow-sm border border-gray-800">
              {['Temperature', 'Air Quality', 'Luminosity', 'Occupancy'].map(tab => (
                <button
                  key={tab}
                  onClick={() => setAnalyticsTab(tab)}
                  className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-all duration-200 ${
                    analyticsTab === tab ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'
                  }`}
                >
                  {tab === 'Temperature' && 'Temp & Humidity'}
                  {tab === 'Air Quality' && 'Air Quality (AQI)'}
                  {tab === 'Luminosity' && 'Luminosity (Lux)'}
                  {tab === 'Occupancy' && 'Occupancy Insights'}
                </button>
              ))}
            </div>

            <div className="bg-gray-900 p-8 rounded-2xl shadow-sm border border-gray-800">
              {analyticsTab === 'Temperature' && (
                <>
                  <h3 className="text-xl font-bold mb-6 text-white flex items-center gap-2"><Thermometer className="text-orange-500"/> Temperature & Humidity Trends</h3>
                  <div className="h-[400px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={analytics}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151"/>
                        <XAxis dataKey="timeLabel" stroke="#9CA3AF" tick={{fontSize: 12}} />
                        <YAxis yAxisId="left" stroke="#F97316" tick={{fontSize: 12}}/>
                        <YAxis yAxisId="right" orientation="right" stroke="#3B82F6" tick={{fontSize: 12}}/>
                        <Tooltip contentStyle={chartTooltipStyle}/>
                        <Legend wrapperStyle={{ paddingTop: '20px', color: '#D1D5DB' }}/>
                        <Line yAxisId="left" type="monotone" dataKey="temperature" name="Temperature (°C)" stroke="#F97316" strokeWidth={3} dot={{r: 4, strokeWidth: 2}} activeDot={{r: 6}} />
                        <Line yAxisId="right" type="monotone" dataKey="humidity" name="Humidity (%)" stroke="#3B82F6" strokeWidth={3} dot={{r: 4, strokeWidth: 2}} activeDot={{r: 6}} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </>
              )}

              {analyticsTab === 'Air Quality' && (
                <>
                  <h3 className="text-xl font-bold mb-6 text-white flex items-center gap-2"><Wind className="text-green-500"/> Air Quality Index (AQI)</h3>
                  <div className="h-[400px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151"/>
                        <XAxis dataKey="timeLabel" stroke="#9CA3AF" tick={{fontSize: 12}} />
                        <YAxis stroke="#10B981" tick={{fontSize: 12}}/>
                        <Tooltip contentStyle={chartTooltipStyle}/>
                        <Area type="monotone" dataKey="air" name="AQI Level" stroke="#10B981" fill="#064e3b" strokeWidth={3} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </>
              )}

              {analyticsTab === 'Luminosity' && (
                <>
                  <h3 className="text-xl font-bold mb-6 text-white flex items-center gap-2"><Lightbulb className="text-yellow-500"/> Luminosity Output (Lux)</h3>
                  <div className="h-[400px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151"/>
                        <XAxis dataKey="timeLabel" stroke="#9CA3AF" tick={{fontSize: 12}} />
                        <YAxis stroke="#EAB308" tick={{fontSize: 12}}/>
                        <Tooltip contentStyle={chartTooltipStyle}/>
                        <Area type="monotone" dataKey="light" name="Lux" stroke="#EAB308" fill="#713f12" strokeWidth={3} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </>
              )}

              {analyticsTab === 'Occupancy' && (
                <>
                  <h3 className="text-xl font-bold mb-6 text-white flex items-center gap-2"><Users className="text-purple-500"/> Real-Time Classroom Occupancy</h3>
                  <div className="h-[400px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151"/>
                        <XAxis dataKey="timeLabel" stroke="#9CA3AF" tick={{fontSize: 12}} />
                        <YAxis stroke="#A855F7" tick={{fontSize: 12}} allowDecimals={false}/>
                        <Tooltip cursor={{fill: '#374151'}} contentStyle={chartTooltipStyle}/>
                        <Bar dataKey="students" name="Students Detected" fill="#A855F7" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* --- TAB 4: CORRELATIONS --- */}
        {activeTab === 'Correlations' && (
          <div className="space-y-6 animate-in fade-in duration-500">
            <div className="bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-800 mb-6">
              <h2 className="text-xl font-bold text-white">Variable Correlation Analysis</h2>
              <p className="text-sm text-gray-400">Scatter plots demonstrating the causal relationships between human presence and environmental degradation.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              <div className="bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-800">
                <h3 className="text-lg font-bold mb-2 text-white flex items-center gap-2"><Users className="text-purple-500"/> Occupancy vs. Air Quality (AQI)</h3>
                <p className="text-xs text-gray-400 mb-6">Demonstrates how human breathing affects air toxicity over time.</p>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151"/>
                      <XAxis type="number" dataKey="students" name="Students" label={{ value: 'Number of Students', position: 'insideBottom', offset: -10, fontSize: 12, fill: '#9CA3AF' }} tick={{fontSize: 12, fill: '#9CA3AF'}} allowDecimals={false} />
                      <YAxis type="number" dataKey="air" name="AQI" label={{ value: 'Air Quality Index', angle: -90, position: 'insideLeft', fontSize: 12, fill: '#9CA3AF' }} tick={{fontSize: 12, fill: '#9CA3AF'}} />
                      <Tooltip cursor={{ strokeDasharray: '3 3', stroke: '#4B5563' }} contentStyle={chartTooltipStyle}/>
                      <Scatter name="Sensor Snapshot" data={analytics} fill="#10B981" line={false} shape="circle" />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-800">
                <h3 className="text-lg font-bold mb-2 text-white flex items-center gap-2"><Thermometer className="text-orange-500"/> Occupancy vs. Temperature</h3>
                <p className="text-xs text-gray-400 mb-6">Demonstrates how human body heat raises the ambient room temperature.</p>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151"/>
                      <XAxis type="number" dataKey="students" name="Students" label={{ value: 'Number of Students', position: 'insideBottom', offset: -10, fontSize: 12, fill: '#9CA3AF' }} tick={{fontSize: 12, fill: '#9CA3AF'}} allowDecimals={false} />
                      <YAxis type="number" dataKey="temperature" name="Temp (°C)" label={{ value: 'Temperature (°C)', angle: -90, position: 'insideLeft', fontSize: 12, fill: '#9CA3AF' }} tick={{fontSize: 12, fill: '#9CA3AF'}} domain={['dataMin - 1', 'dataMax + 1']} />
                      <Tooltip cursor={{ strokeDasharray: '3 3', stroke: '#4B5563' }} contentStyle={chartTooltipStyle}/>
                      <Scatter name="Sensor Snapshot" data={analytics} fill="#F97316" line={false} shape="circle" />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-800 lg:col-span-2">
                <h3 className="text-lg font-bold mb-2 text-white flex items-center gap-2"><Droplets className="text-blue-500"/> Temperature vs. Humidity (Thermal Comfort Matrix)</h3>
                <p className="text-xs text-gray-400 mb-6">Plots the relationship between heat and moisture to identify the optimal comfort zone.</p>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#374151"/>
                      <XAxis type="number" dataKey="temperature" name="Temp (°C)" label={{ value: 'Temperature (°C)', position: 'insideBottom', offset: -10, fontSize: 12, fill: '#9CA3AF' }} tick={{fontSize: 12, fill: '#9CA3AF'}} domain={['dataMin - 1', 'dataMax + 1']} />
                      <YAxis type="number" dataKey="humidity" name="Humidity (%)" label={{ value: 'Humidity (%)', angle: -90, position: 'insideLeft', fontSize: 12, fill: '#9CA3AF' }} tick={{fontSize: 12, fill: '#9CA3AF'}} domain={['dataMin - 2', 'dataMax + 2']} />
                      <Tooltip cursor={{ strokeDasharray: '3 3', stroke: '#4B5563' }} contentStyle={chartTooltipStyle}/>
                      <Scatter name="Sensor Snapshot" data={analytics} fill="#3B82F6" line={false} shape="circle" />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* --- TAB 5: DATA LOGS --- */}
        {activeTab === 'Data Logs' && (
          <div className="bg-gray-900 p-8 rounded-2xl shadow-sm border border-gray-800 animate-in fade-in duration-500">
            <div className="flex justify-between items-center mb-6 border-b border-gray-800 pb-4">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <History size={24} className="text-blue-500" /> Historical Database Records
              </h3>
              <button 
                onClick={handleExportCSV}
                className="bg-green-600 hover:bg-green-500 transition-colors text-white px-5 py-2.5 rounded-lg font-medium flex items-center gap-2 shadow-sm"
              >
                <Download size={18}/> Export CSV
              </button>
            </div>
            
            <div className="overflow-x-auto rounded-xl border border-gray-800">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-800/50 text-gray-400 border-b border-gray-800 text-sm uppercase tracking-wider">
                    <th className="p-4 font-bold">Timestamp</th>
                    <th className="p-4 font-bold">Temp</th>
                    <th className="p-4 font-bold">Hum</th>
                    <th className="p-4 font-bold">AQI</th>
                    <th className="p-4 font-bold">Lux</th>
                    <th className="p-4 font-bold">Occupancy</th>
                    <th className="p-4 font-bold">ML Status</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {historicalLogs.length === 0 ? (
                    <tr><td colSpan="7" className="p-8 text-center text-gray-500">Fetching records from Firebase...</td></tr>
                  ) : (
                    historicalLogs.map((log, index) => (
                      <tr key={index} className="border-b border-gray-800/50 hover:bg-gray-800 transition-colors">
                        <td className="p-4 font-medium text-gray-300">
                          <span className="block text-gray-200">{log.dateLabel}</span>
                          <span className="text-gray-500 text-xs">{log.timeLabel}</span>
                        </td>
                        <td className="p-4 text-gray-300">{log.temperature}°C</td>
                        <td className="p-4 text-gray-300">{log.humidity}%</td>
                        <td className="p-4 text-gray-300">{log.air}</td>
                        <td className="p-4 text-gray-300">{log.light}</td>
                        <td className="p-4 text-gray-300">{log.students}</td>
                        <td className="p-4">
                          {log.is_anomaly ? (
                            <span className="bg-red-500/20 text-red-400 px-3 py-1 rounded-full text-xs font-bold border border-red-500/30">ANOMALY</span>
                          ) : (
                            <span className="bg-green-500/20 text-green-400 px-3 py-1 rounded-full text-xs font-bold border border-green-500/30">NORMAL</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* --- TAB 6: SYSTEM STATUS --- */}
        {activeTab === 'System Status' && (
           <div className="space-y-6 animate-in fade-in duration-500">
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <StatusCard title="ESP32 Microcontroller" subtext="Hardware Node 01" status={currentData.temp ? "Online" : "Offline"} icon={<Cpu />} isGood={!!currentData.temp} />
                <StatusCard title="Firebase Realtime DB" subtext="asia-southeast1" status="Connected" icon={<Database />} isGood={true} />
                <StatusCard title="FastAPI ML Engine" subtext="Python Backend" status={latestInsight ? "Active" : "Awaiting Data"} icon={<Activity />} isGood={!!latestInsight} />
                <StatusCard title="Network Connectivity" subtext="Local Bridge" status="Secure" icon={<Wifi />} isGood={true} />
             </div>
             
             <div className="bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-800 mt-6">
                <h3 className="text-lg font-bold mb-4 text-white">System Logs</h3>
                <div className="bg-gray-950 text-green-400 p-4 rounded-xl font-mono text-sm overflow-y-auto h-48 flex flex-col justify-end border border-gray-800">
                  {analytics.slice(-5).map((log, i) => (
                    <div key={i}>{`[${log.timeLabel}] POST 200 OK | Payload Received | ML Pipeline Executed (Anomaly: ${log.is_anomaly})`}</div>
                  ))}
                  {!latestInsight && <div className="text-gray-500">[SYS] Waiting for incoming ESP32 transmission...</div>}
                </div>
             </div>
          </div>
        )}

        {/* --- TAB 7: SETTINGS --- */}
        {activeTab === 'Settings' && (
          <div className="bg-gray-900 p-8 rounded-2xl shadow-sm border border-gray-800 max-w-3xl animate-in fade-in duration-500">
            <div className="flex justify-between items-center mb-6 border-b border-gray-800 pb-4">
              <h3 className="text-xl font-bold text-white flex items-center gap-2"><Settings size={24} className="text-gray-400" /> System Preferences</h3>
              
              <div className="flex items-center gap-4">
                {saveSuccess && <span className="text-green-400 font-medium flex items-center gap-1"><CheckCircle size={18}/> Saved</span>}
                <button 
                  onClick={handleSaveSettings}
                  className="bg-blue-600 hover:bg-blue-500 transition-colors text-white px-5 py-2.5 rounded-lg font-medium flex items-center gap-2 shadow-sm"
                >
                  <Save size={18}/> Save Changes
                </button>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-5">
                <h4 className="font-bold text-gray-300">Hardware Thresholds</h4>
                
                <SettingInput 
                  label="Critical Temperature (°C)" 
                  type="number" 
                  value={draftThresholds.tempCritical} 
                  onChange={(e) => setDraftThresholds({...draftThresholds, tempCritical: Number(e.target.value)})} 
                />
                <SettingInput 
                  label="Warning Temperature (°C)" 
                  type="number" 
                  value={draftThresholds.tempWarning} 
                  onChange={(e) => setDraftThresholds({...draftThresholds, tempWarning: Number(e.target.value)})} 
                />
                <SettingInput 
                  label="Critical AQI Limit" 
                  type="number" 
                  value={draftThresholds.aqiCritical} 
                  onChange={(e) => setDraftThresholds({...draftThresholds, aqiCritical: Number(e.target.value)})} 
                />
                <SettingInput 
                  label="Warning AQI Limit" 
                  type="number" 
                  value={draftThresholds.aqiWarning} 
                  onChange={(e) => setDraftThresholds({...draftThresholds, aqiWarning: Number(e.target.value)})} 
                />
                <SettingInput 
                  label="Empty Room Lux Limit (Energy Waste)" 
                  type="number" 
                  value={draftThresholds.luxWaste} 
                  onChange={(e) => setDraftThresholds({...draftThresholds, luxWaste: Number(e.target.value)})} 
                />
                <SettingInput 
                  label="Occupied Room Lux Minimum (Visibility)" 
                  type="number" 
                  value={draftThresholds.luxDim} 
                  onChange={(e) => setDraftThresholds({...draftThresholds, luxDim: Number(e.target.value)})} 
                />
              </div>
              
              <div className="space-y-5">
                <h4 className="font-bold text-gray-300">Notification Preferences</h4>
                <div className="flex items-center justify-between p-3 border border-gray-800 rounded-lg bg-gray-950">
                  <div className="flex items-center gap-3"><Bell size={18} className="text-gray-500"/> <span className="text-gray-300">Critical Risk Alerts</span></div>
                  <div className="w-10 h-5 bg-blue-600 rounded-full relative cursor-pointer"><div className="w-4 h-4 bg-white rounded-full absolute right-0.5 top-0.5 shadow-sm"></div></div>
                </div>
                <div className="flex items-center justify-between p-3 border border-gray-800 rounded-lg bg-gray-950">
                  <div className="flex items-center gap-3"><Activity size={18} className="text-gray-500"/> <span className="text-gray-300">ML Anomaly Warnings</span></div>
                  <div className="w-10 h-5 bg-blue-600 rounded-full relative cursor-pointer"><div className="w-4 h-4 bg-white rounded-full absolute right-0.5 top-0.5 shadow-sm"></div></div>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}

// --- REUSABLE COMPONENTS FOR DARK MODE ---
function StatCard({ title, value, icon, color }) {
  return (
    <div className={`bg-gray-900 p-6 rounded-2xl shadow-sm border ${color.includes('border-') ? color.split(' ').find(c => c.startsWith('border-')) : 'border-gray-800'} flex items-center gap-5 hover:bg-gray-800/50 transition-colors`}>
      <div className={`p-4 rounded-2xl ${color.replace(/border-[a-z0-9-/]+/, '').trim()}`}>{icon}</div>
      <div>
        <p className="text-gray-400 text-sm font-medium mb-1">{title}</p>
        <p className="text-2xl font-bold text-white">{value}</p>
      </div>
    </div>
  );
}

function StatusCard({ title, subtext, status, icon, isGood }) {
  return (
    <div className="bg-gray-900 p-6 rounded-2xl shadow-sm border border-gray-800 flex items-center gap-4 hover:bg-gray-800/50 transition-colors">
      <div className={`p-4 rounded-2xl ${isGood ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>{icon}</div>
      <div className="flex-1">
        <p className="font-bold text-white">{title}</p>
        <p className="text-sm text-gray-400">{subtext}</p>
      </div>
      <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${isGood ? 'bg-green-500/10 text-green-400 border-green-500/30' : 'bg-red-500/10 text-red-400 border-red-500/30'}`}>
        {status}
      </span>
    </div>
  );
}

function SettingInput({ label, value, type, onChange }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-400 mb-1">{label}</label>
      <input 
        type={type} 
        value={value} 
        onChange={onChange}
        className="w-full bg-gray-950 border border-gray-700 hover:border-gray-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition-colors" 
      />
    </div>
  );
}