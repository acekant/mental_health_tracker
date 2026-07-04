import React, { useState, useEffect, useRef } from 'react';
import {
  Apple,
  Droplet,
  Flame,
  Activity,
  Plus,
  Trash2,
  Settings,
  Camera,
  Upload,
  History,
  BarChart2,
  Download,
  Sparkles,
  RefreshCw,
  AlertCircle,
  Database,
  Calendar,
  X,
  Check
} from 'lucide-react';

// Theme Config: "Warm Mint Healthy"
// Accent color: emerald-500, dark-slate: slate-800

interface UserGoals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  water: number;
}

interface UserProfile {
  id: string;
  name: string;
  email: string;
  goals: UserGoals;
}

interface MealItem {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  confidence: number;
}

interface MealLog {
  id: string;
  mealType: string;
  photoUrl: string;
  briefReasoning: string;
  totalMacros: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  items: MealItem[];
  loggedAt: string;
}

interface WaterLog {
  id: string;
  amountMl: number;
  loggedAt: string;
}

interface DashboardData {
  user: UserProfile;
  totals: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    water: number;
  };
  goals: UserGoals;
  streak: number;
  mealsCountToday: number;
  waterLogsTodayCount: number;
}

interface AnalyticsDay {
  date: string;
  label: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  water: number;
}

const DEMO_MEALS = [
  {
    name: 'Grilled Salmon & Broccoli',
    type: 'Lunch',
    url: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=300&q=80',
    description: 'Fresh grilled salmon fillet with steamed broccoli florets and brown rice.'
  },
  {
    name: 'Avocado Egg Toast',
    type: 'Breakfast',
    url: 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=300&q=80',
    description: 'Toasted sourdough bread topped with mashed avocado and a sunny-side-up egg.'
  },
  {
    name: 'Greek Yogurt with Berries',
    type: 'Snack',
    url: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=300&q=80',
    description: 'Creamy Greek yogurt topped with fresh blueberries, raspberries, and a drizzle of honey.'
  }
];

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'scanner' | 'text-analysis' | 'analytics' | 'history' | 'settings'>('dashboard');
  const [dbStatus, setDbStatus] = useState({ database: 'loading', geminiActive: false });
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [meals, setMeals] = useState<MealLog[]>([]);
  const [waterLogs, setWaterLogs] = useState<WaterLog[]>([]);
  const [analyticsData, setAnalyticsData] = useState<AnalyticsDay[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Authentication states
  const [userSession, setUserSession] = useState<any>(() => {
    const saved = localStorage.getItem('health_user_session');
    return saved ? JSON.parse(saved) : null;
  });
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [landingSection, setLandingSection] = useState<'home' | 'about' | 'auth'>('home');

  // AI Text Analyzer states
  const [textMealDescription, setTextMealDescription] = useState<string>('');
  const [textMealType, setTextMealType] = useState<string>('Lunch');
  const [analyzingText, setAnalyzingText] = useState<boolean>(false);
  const [textAnalysisResult, setTextAnalysisResult] = useState<any | null>(null);
  const [textAnalysisError, setTextAnalysisError] = useState<string | null>(null);

  // Scanner Form state
  const [scanning, setScanning] = useState<boolean>(false);
  const [scanMealType, setScanMealType] = useState<string>('Lunch');
  const [scanImage, setScanImage] = useState<string | null>(null);
  const [scanMimeType, setScanMimeType] = useState<string>('image/jpeg');
  const [scanResult, setScanResult] = useState<MealLog | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [savingScan, setSavingScan] = useState<boolean>(false);
  const [confirmDeleteMealId, setConfirmDeleteMealId] = useState<string | null>(null);
  const [confirmDeleteWaterId, setConfirmDeleteWaterId] = useState<string | null>(null);

  // Manual Log Form state
  const [showManualForm, setShowManualForm] = useState<boolean>(false);
  const [manualMealType, setManualMealType] = useState<string>('Breakfast');
  const [manualName, setManualName] = useState<string>('');
  const [manualCalories, setManualCalories] = useState<number>(350);
  const [manualProtein, setManualProtein] = useState<number>(15);
  const [manualCarbs, setManualCarbs] = useState<number>(40);
  const [manualFat, setManualFat] = useState<number>(10);
  const [manualNotes, setManualNotes] = useState<string>('');

  // Water Form state
  const [customWaterMl, setCustomWaterMl] = useState<string>('');
  const [loggingWater, setLoggingWater] = useState<boolean>(false);

  // Settings State
  const [settingsName, setSettingsName] = useState<string>('');
  const [settingsGoalCal, setSettingsGoalCal] = useState<number>(2000);
  const [settingsGoalProt, setSettingsGoalProt] = useState<number>(130);
  const [settingsGoalCarb, setSettingsGoalCarb] = useState<number>(250);
  const [settingsGoalFat, setSettingsGoalFat] = useState<number>(65);
  const [settingsGoalWater, setSettingsGoalWater] = useState<number>(2500);
  const [savingSettings, setSavingSettings] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (userSession) {
      fetchInitialData(userSession.email);
    } else {
      setLoading(false);
    }
  }, [userSession]);

  const fetchInitialData = async (userEmail = userSession?.email, retries = 5, delay = 1000) => {
    if (!userEmail) return;
    setLoading(true);
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const headers: any = { 'x-user-email': userEmail };
        const [statusRes, dashboardRes, mealsRes, waterRes, analyticsRes] = await Promise.all([
          fetch('/api/status', { headers }),
          fetch('/api/dashboard', { headers }),
          fetch('/api/meals', { headers }),
          fetch('/api/water', { headers }),
          fetch('/api/analytics', { headers })
        ]);

        if (statusRes.ok) setDbStatus(await statusRes.json());
        
        if (dashboardRes.ok) {
          const dash = await dashboardRes.json();
          setDashboard(dash);
          // Sync settings fields
          setSettingsName(dash.user.name);
          setSettingsGoalCal(dash.goals.calories);
          setSettingsGoalProt(dash.goals.protein);
          setSettingsGoalCarb(dash.goals.carbs);
          setSettingsGoalFat(dash.goals.fat);
          setSettingsGoalWater(dash.goals.water);
        }

        if (mealsRes.ok) setMeals(await mealsRes.json());
        if (waterRes.ok) setWaterLogs(await waterRes.json());
        if (analyticsRes.ok) setAnalyticsData(await analyticsRes.json());

        // Successfully fetched all data, break out of retry loop
        break;
      } catch (e) {
        console.warn(`Attempt ${attempt} to fetch initial data failed:`, e);
        if (attempt === retries) {
          console.error('Error fetching dashboard data after maximum retries:', e);
        } else {
          // Wait before the next attempt with simple backoff
          await new Promise((resolve) => setTimeout(resolve, delay * attempt));
        }
      }
    }
    setLoading(false);
  };

  const handleRefresh = async () => {
    if (userSession?.email) {
      await fetchInitialData(userSession.email);
    }
  };

  // Authentication handlers
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);

    const url = isSignUp ? '/api/auth/signup' : '/api/auth/login';
    const body: any = { email: authEmail, password: authPassword };
    if (isSignUp) body.name = authName;

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      // Success!
      localStorage.setItem('health_user_session', JSON.stringify(data));
      setUserSession(data);
      await fetchInitialData(data.email);
    } catch (err: any) {
      setAuthError(err.message || 'An error occurred during authentication.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('health_user_session');
    setUserSession(null);
    setDashboard(null);
    setMeals([]);
    setWaterLogs([]);
    setAnalyticsData([]);
    setAuthEmail('');
    setAuthPassword('');
    setAuthName('');
    setLandingSection('home');
    setIsSignUp(false);
  };

  // AI Text Analyzer handler
  const handleAnalyzeText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textMealDescription.trim()) return;

    setAnalyzingText(true);
    setTextAnalysisResult(null);
    setTextAnalysisError(null);

    try {
      const headers: any = { 'Content-Type': 'application/json' };
      if (userSession?.email) {
        headers['x-user-email'] = userSession.email;
      }

      const res = await fetch('/api/meals/analyze-text', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          text: textMealDescription,
          mealType: textMealType
        })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'AI text analysis failed.');
      }

      const data = await res.json();
      setTextAnalysisResult(data);
    } catch (err: any) {
      console.error(err);
      setTextAnalysisError(err.message || 'Failed to analyze text. Please verify GEMINI_API_KEY is configured.');
    } finally {
      setAnalyzingText(false);
    }
  };

  const handleSaveTextMeal = async () => {
    if (!textAnalysisResult) return;
    setSavingScan(true);
    try {
      const headers: any = { 'Content-Type': 'application/json' };
      if (userSession?.email) {
        headers['x-user-email'] = userSession.email;
      }

      const res = await fetch('/api/meals/manual', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mealType: textAnalysisResult.mealType,
          photoUrl: '', 
          briefReasoning: textAnalysisResult.briefReasoning,
          totalMacros: textAnalysisResult.totalMacros,
          items: textAnalysisResult.items
        })
      });

      if (!res.ok) {
        const errObj = await res.json();
        throw new Error(errObj.error || 'Server failed to save the meal nutrients.');
      }

      setTextAnalysisResult(null);
      setTextMealDescription('');
      await fetchInitialData();
      setActiveTab('dashboard');
    } catch (e: any) {
      console.error('Save text analysis error:', e);
      setTextAnalysisError(e.message || 'Failed to save nutrients to daily meal plan.');
    } finally {
      setSavingScan(false);
    }
  };

  // Water logging functions
  const handleLogWater = async (amount: number) => {
    setLoggingWater(true);
    try {
      const headers: any = { 'Content-Type': 'application/json' };
      if (userSession?.email) {
        headers['x-user-email'] = userSession.email;
      }
      const res = await fetch('/api/water', {
        method: 'POST',
        headers,
        body: JSON.stringify({ amountMl: amount })
      });
      if (res.ok) {
        await fetchInitialData();
        setCustomWaterMl('');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoggingWater(false);
    }
  };

  const handleDeleteWater = async (id: string) => {
    try {
      const headers: any = {};
      if (userSession?.email) {
        headers['x-user-email'] = userSession.email;
      }
      const res = await fetch(`/api/water/${id}`, { 
        method: 'DELETE',
        headers
      });
      if (res.ok) {
        setConfirmDeleteWaterId(null);
        await fetchInitialData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Manual Meal logging function
  const handleLogMealManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName) return;

    try {
      const headers: any = { 'Content-Type': 'application/json' };
      if (userSession?.email) {
        headers['x-user-email'] = userSession.email;
      }
      const res = await fetch('/api/meals/manual', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mealType: manualMealType,
          briefReasoning: manualNotes || `${manualName} (manual entry)`,
          totalMacros: {
            calories: manualCalories,
            protein: manualProtein,
            carbs: manualCarbs,
            fat: manualFat
          },
          items: [{
            name: manualName,
            calories: manualCalories,
            protein: manualProtein,
            carbs: manualCarbs,
            fat: manualFat,
            confidence: 100
          }]
        })
      });

      if (res.ok) {
        setShowManualForm(false);
        setManualName('');
        setManualNotes('');
        await fetchInitialData();
        setActiveTab('dashboard');
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Scan File Selection helper
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanMimeType(file.type);
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = (reader.result as string).split(',')[1];
      setScanImage(base64);
      setScanResult(null);
      setScanError(null);
    };
    reader.readAsDataURL(file);
  };

  // Scan Demo image handler
  const handleSelectDemoMeal = async (demo: typeof DEMO_MEALS[0]) => {
    setScanning(true);
    setScanResult(null);
    setScanError(null);
    setScanMealType(demo.type);

    try {
      const imgRes = await fetch(demo.url);
      const blob = await imgRes.blob();
      
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64 = (reader.result as string).split(',')[1];
        setScanImage(base64);
        setScanMimeType(blob.type || 'image/jpeg');
        
        await triggerScan(base64, blob.type || 'image/jpeg', demo.type);
      };
      reader.readAsDataURL(blob);
    } catch (e) {
      console.error('Demo load error:', e);
      setScanError('Failed to load demo image from Unsplash. Please try uploading a manual image.');
      setScanning(false);
    }
  };

  const triggerScan = async (base64Image: string, mime: string, mealType: string) => {
    setScanning(true);
    setScanError(null);
    try {
      const headers: any = { 'Content-Type': 'application/json' };
      if (userSession?.email) {
        headers['x-user-email'] = userSession.email;
      }
      const response = await fetch('/api/meals/scan', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          image: base64Image,
          mimeType: mime,
          mealType: mealType
        })
      });

      if (!response.ok) {
        const errObj = await response.json();
        throw new Error(errObj.error || 'Server returned an error scanning your meal.');
      }

      const parsedLog: MealLog = await response.json();
      setScanResult(parsedLog);
    } catch (e: any) {
      console.error('Scanning error:', e);
      setScanError(e.message || 'Plate scan failed. Ensure GEMINI_API_KEY is configured in Secrets.');
    } finally {
      setScanning(false);
    }
  };

  const handleSaveScannedMeal = async () => {
    if (!scanResult) return;
    setSavingScan(true);
    try {
      const headers: any = { 'Content-Type': 'application/json' };
      if (userSession?.email) {
        headers['x-user-email'] = userSession.email;
      }
      const res = await fetch('/api/meals/manual', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mealType: scanResult.mealType,
          photoUrl: scanResult.photoUrl,
          briefReasoning: scanResult.briefReasoning,
          totalMacros: scanResult.totalMacros,
          items: scanResult.items
        })
      });

      if (!res.ok) {
        const errObj = await res.json();
        throw new Error(errObj.error || 'Server failed to save your scanned nutrients.');
      }

      setScanResult(null);
      setScanImage(null);
      await fetchInitialData();
      setActiveTab('dashboard');
    } catch (e: any) {
      console.error('Save scanned error:', e);
      setScanError(e.message || 'Failed to save scanned nutrients to daily meal plan.');
    } finally {
      setSavingScan(false);
    }
  };

  const handleScanSubmit = async () => {
    if (!scanImage) return;
    await triggerScan(scanImage, scanMimeType, scanMealType);
  };

  const handleDeleteMeal = async (id: string) => {
    try {
      const headers: any = {};
      if (userSession?.email) {
        headers['x-user-email'] = userSession.email;
      }
      const res = await fetch(`/api/meals/${id}`, { 
        method: 'DELETE',
        headers
      });
      if (res.ok) {
        setConfirmDeleteMealId(null);
        await fetchInitialData();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Update Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const headers: any = { 'Content-Type': 'application/json' };
      if (userSession?.email) {
        headers['x-user-email'] = userSession.email;
      }
      const res = await fetch('/api/user', {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          name: settingsName,
          goals: {
            calories: settingsGoalCal,
            protein: settingsGoalProt,
            carbs: settingsGoalCarb,
            fat: settingsGoalFat,
            water: settingsGoalWater
          }
        })
      });
      if (res.ok) {
        await fetchInitialData();
        alert('Goals and profile settings updated successfully!');
        setActiveTab('dashboard');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSavingSettings(false);
    }
  };

  // Render gorgeous product-like landing, about, signup/login
  const renderLandingPage = () => {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans selection:bg-emerald-100 selection:text-emerald-900" id="landing_canvas">
        {/* LANDING NAVIGATION HEADER */}
        <header className="bg-white/80 backdrop-blur-md border-b border-slate-100 sticky top-0 z-50 px-6 py-4 transition-all duration-300">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="bg-emerald-500 text-white p-2 rounded-xl shadow-md shadow-emerald-500/15">
                <Apple className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xl font-black tracking-tight text-slate-900">HealthTracker</span>
                <span className="text-[10px] text-emerald-600 font-bold ml-1.5 px-2 py-0.5 bg-emerald-50 rounded-full">AI 3.5</span>
              </div>
            </div>

            <nav className="hidden md:flex items-center space-x-8 text-sm font-semibold">
              <button 
                onClick={() => setLandingSection('home')} 
                className={`transition cursor-pointer ${landingSection === 'home' ? 'text-emerald-600' : 'text-slate-500 hover:text-slate-900'}`}
              >
                Product Tour
              </button>
              <button 
                onClick={() => setLandingSection('about')} 
                className={`transition cursor-pointer ${landingSection === 'about' ? 'text-emerald-600' : 'text-slate-500 hover:text-slate-900'}`}
              >
                About & Tech Stack
              </button>
              <button 
                onClick={() => { setLandingSection('auth'); setIsSignUp(false); setAuthError(null); }} 
                className={`transition cursor-pointer ${landingSection === 'auth' && !isSignUp ? 'text-emerald-600' : 'text-slate-500 hover:text-slate-900'}`}
              >
                Sign In
              </button>
            </nav>

            <div className="flex items-center space-x-3">
              {landingSection === 'auth' ? (
                <button
                  onClick={() => setLandingSection('home')}
                  className="text-xs font-bold text-slate-500 hover:text-slate-900 px-3.5 py-2 hover:bg-slate-100 rounded-xl transition"
                >
                  Back to Tour
                </button>
              ) : (
                <>
                  <button 
                    onClick={() => { setLandingSection('auth'); setIsSignUp(false); setAuthError(null); }}
                    className="text-xs font-bold text-slate-600 hover:text-slate-900 px-3.5 py-2 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                  >
                    Log In
                  </button>
                  <button 
                    onClick={() => { setLandingSection('auth'); setIsSignUp(true); setAuthError(null); }}
                    className="text-xs font-bold bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-xl transition shadow-sm shadow-emerald-500/10 cursor-pointer"
                  >
                    Get Started
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        {/* 1. TOUR HOME PAGE */}
        {landingSection === 'home' && (
          <div className="flex-grow flex flex-col">
            {/* HERO SECTION */}
            <section className="py-16 md:py-24 px-6 max-w-5xl mx-auto text-center space-y-6">
              <div className="inline-flex items-center space-x-2 bg-emerald-50/80 border border-emerald-100/50 px-3.5 py-1.5 rounded-full text-xs text-emerald-800 font-bold mx-auto">
                <Sparkles className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
                <span>AI-First Nutrition Analytics Engine</span>
              </div>
              <h1 className="text-4xl md:text-6xl font-black tracking-tight text-slate-900 leading-tight">
                Intelligent Nutrition,<br />
                <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">Made Effortless.</span>
              </h1>
              <p className="text-slate-600 text-base md:text-lg max-w-2xl mx-auto leading-relaxed">
                Log meals instantly. Snap a photo of your plate or write a fast plain-text description. Gemini 3.5 AI calculates ingredients, portion weights, and macros in milliseconds.
              </p>
              <div className="pt-4 flex flex-wrap justify-center gap-4">
                <button
                  onClick={() => { setLandingSection('auth'); setIsSignUp(true); setAuthError(null); }}
                  className="px-8 py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-sm font-bold shadow-xl transition transform hover:-translate-y-0.5 cursor-pointer"
                >
                  Get Started for Free
                </button>
                <button
                  onClick={() => setLandingSection('about')}
                  className="px-8 py-4 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-2xl text-sm font-bold transition transform hover:-translate-y-0.5 cursor-pointer"
                >
                  About the Project
                </button>
              </div>

              {/* FLOATING FEATURES DECK */}
              <div className="pt-16 grid grid-cols-1 md:grid-cols-4 gap-6 max-w-6xl mx-auto">
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm text-left hover:-translate-y-1 transition duration-300">
                  <div className="bg-emerald-50 text-emerald-600 p-2.5 rounded-xl inline-block mb-4">
                    <Camera className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm">📸 AI Plate Scanner</h3>
                  <p className="text-slate-500 text-xs mt-2 leading-relaxed">Simply upload a picture of any meal. Gemini recognizes dishes and maps constituents instantly.</p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm text-left hover:-translate-y-1 transition duration-300">
                  <div className="bg-emerald-50 text-emerald-600 p-2.5 rounded-xl inline-block mb-4">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm">💬 AI Quick Text Log</h3>
                  <p className="text-slate-500 text-xs mt-2 leading-relaxed">Type "100g raw chana & eggs". Our natural-language parser extracts exact nutrition elements.</p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm text-left hover:-translate-y-1 transition duration-300">
                  <div className="bg-blue-50 text-blue-600 p-2.5 rounded-xl inline-block mb-4">
                    <Droplet className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm">💧 Fluid Companion</h3>
                  <p className="text-slate-500 text-xs mt-2 leading-relaxed">Track daily hydration target levels with clean interactive preset cups and metric gauges.</p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm text-left hover:-translate-y-1 transition duration-300">
                  <div className="bg-emerald-50 text-emerald-600 p-2.5 rounded-xl inline-block mb-4">
                    <BarChart2 className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm">📈 Smart Analytics</h3>
                  <p className="text-slate-500 text-xs mt-2 leading-relaxed">View clean 7-day progress bars and macro balances comparing your real logs to designated goals.</p>
                </div>
              </div>
            </section>

            {/* INTERACTIVE AI PREVIEW (SIMULATOR) */}
            <section className="bg-white border-y border-slate-100 py-16 px-6">
              <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
                <div className="md:col-span-5 space-y-4 text-left">
                  <div className="text-emerald-600 font-bold text-xs uppercase tracking-wider">Try it yourself</div>
                  <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">AI Language Parser Simulator</h2>
                  <p className="text-slate-600 text-xs leading-relaxed">
                    Experience the core text intelligence engine right here. We've built standard food profiles for quick demonstration. Click one to see how AI breaks down macros in real-time.
                  </p>
                  <div className="space-y-2 pt-2">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Click a quick sample food:</div>
                    <div className="flex flex-wrap gap-2">
                      {['100 grams chana raw', '2 boiled eggs & a banana', 'Salmon fillet with brown rice'].map((sampleText) => (
                        <button
                          key={sampleText}
                          onClick={() => {
                            setTextMealDescription(sampleText);
                            setLandingSection('auth');
                            setIsSignUp(true);
                            setAuthError('To experience full AI saves, register your free profile first!');
                          }}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 rounded-lg transition cursor-pointer"
                        >
                          "{sampleText}"
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="md:col-span-7 bg-slate-900 text-slate-100 p-6 rounded-3xl shadow-xl space-y-4 font-mono text-xs text-left">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div className="flex items-center space-x-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                      <span className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    </div>
                    <span className="text-[10px] text-slate-500">Gemini Parsing Engine</span>
                  </div>
                  <div>
                    <span className="text-emerald-400">user@healthtracker:~$</span> text-parse "100g raw chana"
                  </div>
                  <div className="text-slate-400 space-y-2 mt-2 text-[11px]">
                    <p className="text-yellow-400 font-bold">✓ ingredient recognized: "Chana raw / Chickpeas"</p>
                    <p>• Weight estimated: 100 grams</p>
                    <p>• Energy: 364 kcal</p>
                    <p>• Protein: 19g (High ratio)</p>
                    <p>• Carbohydrates: 61g</p>
                    <p>• Fat: 6g</p>
                    <p className="text-emerald-400 mt-2 font-semibold">→ Result preview prepared. Option to save provided to authenticated diary.</p>
                  </div>
                </div>
              </div>
            </section>

            {/* TESTIMONIALS SECTION */}
            <section className="py-16 px-6 max-w-5xl mx-auto text-center space-y-10">
              <div className="space-y-2">
                <span className="text-xs font-bold text-emerald-600 uppercase tracking-widest">Community Love</span>
                <h2 className="text-3xl font-black text-slate-900 tracking-tight">Loved by Active People</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                  <p className="text-slate-600 text-xs italic leading-relaxed">
                    "Being able to just upload pictures of my lunch instead of searching databases has completely changed the game. The nutrition breakdown is surprisingly precise."
                  </p>
                  <div className="flex items-center space-x-3 pt-2">
                    <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-700 text-xs">SM</div>
                    <div>
                      <h4 className="font-bold text-xs text-slate-800">Sarah Mitchell</h4>
                      <p className="text-[10px] text-slate-400">Marathon Trainee</p>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                  <p className="text-slate-600 text-xs italic leading-relaxed">
                    "I simply type '100g raw chana' or 'whey shake with milk' and it catalogs my post-workout macros immediately. It takes less than 3 seconds. Incredible product."
                  </p>
                  <div className="flex items-center space-x-3 pt-2">
                    <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-700 text-xs">RK</div>
                    <div>
                      <h4 className="font-bold text-xs text-slate-800">Rohan Kapoor</h4>
                      <p className="text-[10px] text-slate-400">Fitness Enthusiast</p>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                  <p className="text-slate-600 text-xs italic leading-relaxed">
                    "The hydration companion keeps me aligned all day, and I love the analytics graphs. Everything is fast, responsive, and has zero advertising clutter."
                  </p>
                  <div className="flex items-center space-x-3 pt-2">
                    <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-700 text-xs">DL</div>
                    <div>
                      <h4 className="font-bold text-xs text-slate-800">Diana Lawson</h4>
                      <p className="text-[10px] text-slate-400">Nutrition Consultant</p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* INTUATIVE FAQ ACCORDION */}
            <section className="bg-slate-100/50 py-16 px-6 border-t border-slate-200/50">
              <div className="max-w-3xl mx-auto space-y-8 text-center">
                <div className="space-y-2">
                  <span className="text-xs font-bold text-emerald-600 uppercase tracking-widest">Help & Info</span>
                  <h2 className="text-3xl font-black text-slate-900 tracking-tight">Frequently Asked Questions</h2>
                </div>

                <div className="space-y-4 text-left">
                  <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
                    <h4 className="font-bold text-slate-800 text-sm">How accurate is the AI scanner?</h4>
                    <p className="text-slate-500 text-xs mt-2 leading-relaxed">
                      Our platform employs the state-of-the-art Gemini 3.5 Flash model. While it estimates ingredients with extreme dietetic consistency, it's designed to assist your daily tracking, not act as medical advice.
                    </p>
                  </div>
                  <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
                    <h4 className="font-bold text-slate-800 text-sm">Is my logging profile kept private?</h4>
                    <p className="text-slate-500 text-xs mt-2 leading-relaxed">
                      Yes. We support multi-user isolation. Your meal scans, logs, and targets are entirely secured to your unique email credentials.
                    </p>
                  </div>
                  <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
                    <h4 className="font-bold text-slate-800 text-sm">Can I adjust my daily macronutrient goals?</h4>
                    <p className="text-slate-500 text-xs mt-2 leading-relaxed">
                      Absolutely. Inside the "Goals & Settings" panel, you can set custom daily calorie and macronutrient targets. Your progress rings update in real-time.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* 2. ABOUT US & ARCHITECTURE */}
        {landingSection === 'about' && (
          <section className="py-16 px-6 max-w-4xl mx-auto flex-grow space-y-12 animate-fade-in text-left">
            <div className="space-y-4 border-b border-slate-200 pb-6">
              <span className="text-xs font-bold text-emerald-600 uppercase tracking-widest">About the Application</span>
              <h1 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tight">What is HealthTracker?</h1>
              <p className="text-slate-600 text-sm leading-relaxed max-w-2xl">
                HealthTracker is an intelligent, frictionless daily wellness companion designed to simplify how you monitor nutrition, macros, and hydration. We replace traditional, tedious search-and-select databases with state-of-the-art multimodal artificial intelligence, letting you log meals naturally in seconds.
              </p>
            </div>

            {/* KEY FEATURES */}
            <div className="space-y-6">
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-500" />
                Key Features
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-2">
                  <div className="bg-emerald-50 text-emerald-600 p-2 rounded-xl inline-block">
                    <Camera className="w-4 h-4" />
                  </div>
                  <h3 className="font-extrabold text-slate-800 text-sm">AI Multimodal Plate Scanner</h3>
                  <p className="text-slate-500 text-xs leading-relaxed">
                    Simply photograph your meal. The advanced vision capability identifies ingredients, estimates portions, and maps total calories, proteins, carbohydrates, and fats in real-time.
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-2">
                  <div className="bg-emerald-50 text-emerald-600 p-2 rounded-xl inline-block">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <h3 className="font-extrabold text-slate-800 text-sm">Natural Language Quick-Logger</h3>
                  <p className="text-slate-500 text-xs leading-relaxed">
                    Type or paste plain text descriptions (e.g., "100g raw chickpeas, two boiled eggs, and a medium glass of milk"). Our parser extracts nutritional quantities with high accuracy.
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-2">
                  <div className="bg-blue-50 text-blue-600 p-2 rounded-xl inline-block">
                    <Droplet className="w-4 h-4" />
                  </div>
                  <h3 className="font-extrabold text-slate-800 text-sm">Smart Hydration Companion</h3>
                  <p className="text-slate-500 text-xs leading-relaxed">
                    Log fluid intake instantly with preset values or custom entries. Keep track of your daily hydration goal with real-time progress meters.
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-2">
                  <div className="bg-amber-50 text-amber-600 p-2 rounded-xl inline-block">
                    <BarChart2 className="w-4 h-4" />
                  </div>
                  <h3 className="font-extrabold text-slate-800 text-sm">Interactive Visual Analytics</h3>
                  <p className="text-slate-500 text-xs leading-relaxed">
                    Monitor your 7-day habits through beautifully rendered charts. Compare daily calorie and water consumption directly with your defined health requirements.
                  </p>
                </div>
              </div>
            </div>

            {/* HOW IT WORKS */}
            <div className="space-y-6">
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Activity className="w-5 h-5 text-emerald-500" />
                How It Works
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 space-y-2 relative">
                  <span className="absolute top-4 right-4 text-3xl font-black text-slate-200/80">1</span>
                  <h3 className="font-extrabold text-slate-800 text-sm">Input Your Meal</h3>
                  <p className="text-slate-500 text-xs leading-relaxed">
                    Log manually, type a plain English phrase, or upload a plate snapshot from your camera or gallery.
                  </p>
                </div>

                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 space-y-2 relative">
                  <span className="absolute top-4 right-4 text-3xl font-black text-slate-200/80">2</span>
                  <h3 className="font-extrabold text-slate-800 text-sm">Instant AI Decomposition</h3>
                  <p className="text-slate-500 text-xs leading-relaxed">
                    The platform's neural parser reads ingredients, calculates estimated weights, and evaluates macronutrient constituents.
                  </p>
                </div>

                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 space-y-2 relative">
                  <span className="absolute top-4 right-4 text-3xl font-black text-slate-200/80">3</span>
                  <h3 className="font-extrabold text-slate-800 text-sm">Save & Track</h3>
                  <p className="text-slate-500 text-xs leading-relaxed">
                    The entry is indexed instantly in your authenticated historical vaults, populating your dashboards and analytics trends.
                  </p>
                </div>
              </div>
            </div>

            {/* EXPORT FUNCTIONALITY & PORTABILITY */}
            <div className="bg-slate-900 text-slate-100 p-6 rounded-3xl space-y-4 shadow-xl">
              <h2 className="text-base font-black text-white flex items-center gap-2 pb-2 border-b border-white/10">
                <Download className="w-5 h-5 text-emerald-400" />
                Full Data Portability & Export
              </h2>
              <p className="text-slate-300 text-xs leading-relaxed">
                At HealthTracker, we strongly believe that your personal health metrics belong to you. Your wellness records should never be trapped inside a closed garden. We provide seamless, integrated file extraction controls:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2">
                <div className="space-y-1">
                  <span className="font-bold text-emerald-400 block">📊 CSV Format Exports:</span>
                  <p className="text-slate-400 text-[11px] leading-relaxed">
                    Download complete spreadsheets of your logged food logs, meal periods, caloric weights, and proteins with one click.
                  </p>
                </div>
                <div className="space-y-1">
                  <span className="font-bold text-sky-400 block">🩺 Clinician & Coach Ready:</span>
                  <p className="text-slate-400 text-[11px] leading-relaxed">
                    Easily print, share, or import your data logs into popular health engines or send structured journals straight to your personal nutritionist.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-4 text-center">
              <button
                onClick={() => { setLandingSection('auth'); setIsSignUp(true); setAuthError(null); }}
                className="px-8 py-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-xs font-bold transition shadow-lg inline-block cursor-pointer"
              >
                Create your Account Now
              </button>
            </div>
          </section>
        )}

        {/* 3. AUTHENTICATION (SIGN UP & LOGIN) */}
        {landingSection === 'auth' && (
          <section className="flex-grow flex items-center justify-center py-16 px-6 animate-fade-in">
            <div className="max-w-md w-full bg-white border border-slate-200/80 rounded-3xl shadow-2xl p-8 space-y-6">
              <div className="text-center space-y-2">
                <div className="bg-emerald-50 text-emerald-500 p-2.5 rounded-2xl inline-block">
                  <Apple className="w-6 h-6" />
                </div>
                <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                  {isSignUp ? 'Create your Profile' : 'Welcome Back'}
                </h2>
                <p className="text-slate-500 text-xs">
                  {isSignUp ? 'Join HealthTracker to save your nutritional diary' : 'Log in to sync your active meals and logs'}
                </p>
              </div>

              {authError && (
                <div className="bg-rose-50 text-rose-700 p-3.5 rounded-2xl text-xs flex items-start space-x-2 border border-rose-100 text-left">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <form onSubmit={handleAuth} className="space-y-4 text-left">
                {isSignUp && (
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">First / Last Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. John Doe"
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      className="w-full text-xs border border-slate-200 rounded-xl px-3.5 py-3 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. john@example.com"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    className="w-full text-xs border border-slate-200 rounded-xl px-3.5 py-3 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">Account Password</label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="w-full text-xs border border-slate-200 rounded-xl px-3.5 py-3 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-2 cursor-pointer"
                >
                  {authLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent" />
                      <span>Securing connection...</span>
                    </>
                  ) : (
                    <span>{isSignUp ? 'Create Profile' : 'Sign In to HealthTracker'}</span>
                  )}
                </button>
              </form>

              <div className="text-center pt-2">
                <button
                  onClick={() => { setIsSignUp(!isSignUp); setAuthError(null); }}
                  className="text-xs text-emerald-600 hover:underline font-bold transition cursor-pointer"
                >
                  {isSignUp ? 'Already have an account? Sign In' : 'New to HealthTracker? Create Account'}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* LANDING FOOTER */}
        <footer className="bg-slate-900 text-slate-400 py-10 px-6 border-t border-slate-800 mt-auto">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-xs">
            <div className="flex items-center space-x-2.5">
              <Apple className="w-4 h-4 text-emerald-400" />
              <span className="font-bold text-slate-200">HealthTracker Companion</span>
            </div>
            <div>
              &copy; {new Date().getFullYear()} HealthTracker AI. Powered by Gemini 3.5 & MongoDB. All rights reserved.
            </div>
          </div>
        </footer>
      </div>
    );
  };

  if (!userSession) {
    return renderLandingPage();
  }

  if (loading && !dashboard) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-emerald-500 border-t-transparent"></div>
          <p className="text-slate-600 font-medium">Booting HealthTracker Engine...</p>
        </div>
      </div>
    );
  }

  // Derived dashboard variables
  const totals = dashboard?.totals || { calories: 0, protein: 0, carbs: 0, fat: 0, water: 0 };
  const goals = dashboard?.goals || { calories: 2000, protein: 130, carbs: 250, fat: 65, water: 2500 };
  
  const pctCal = Math.min(Math.round((totals.calories / goals.calories) * 100), 100);
  const pctProt = Math.min(Math.round((totals.protein / goals.protein) * 100), 100);
  const pctCarb = Math.min(Math.round((totals.carbs / goals.carbs) * 100), 100);
  const pctFat = Math.min(Math.round((totals.fat / goals.fat) * 100), 100);
  const pctWater = Math.min(Math.round((totals.water / goals.water) * 100), 100);

  const caloriesRemaining = Math.max(goals.calories - totals.calories, 0);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800" id="healthtracker_app">
      {/* HEADER BAR */}
      <header className="bg-white border-b border-slate-100 px-6 py-4 sticky top-0 z-40 shadow-sm" id="main_header">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="bg-emerald-500 text-white p-2.5 rounded-2xl shadow-md shadow-emerald-500/20">
              <Apple className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">HealthTracker</h1>
              <p className="text-xs text-slate-500">AI-Powered Nutrition & Hydration Companion</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Database status indicator badge */}
            <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-xs font-semibold text-slate-600 border border-slate-200">
              <Database className="w-3.5 h-3.5 text-slate-500" />
              <span>Db: {dbStatus.database === 'mongodb_atlas' ? 'MongoDB Atlas' : 'Local File Store'}</span>
              <span className={`w-2 h-2 rounded-full ${dbStatus.database === 'mongodb_atlas' ? 'bg-green-500' : 'bg-amber-400 animate-ping'}`} />
            </div>

            {/* Gemini Status badge */}
            <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-emerald-50/60 text-xs font-semibold text-emerald-700 border border-emerald-100">
              <Sparkles className="w-3.5 h-3.5 text-emerald-500 animate-spin" style={{ animationDuration: '6s' }} />
              <span>Gemini AI: {dbStatus.geminiActive ? 'Ready' : 'Not Configured'}</span>
              <span className={`w-2 h-2 rounded-full ${dbStatus.geminiActive ? 'bg-green-500' : 'bg-red-500'}`} />
            </div>

            <button
              onClick={handleRefresh}
              disabled={loading}
              className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-slate-100 rounded-xl transition duration-150"
              title="Sync Database"
            >
              <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin text-emerald-500' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* CORE FRAMEWORK GRID */}
      <main className="flex-grow max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6" id="main_content_area">
        
        {/* LEFT column sidebar navigation (large screens) */}
        <aside className="lg:col-span-3 flex flex-row lg:flex-col gap-2 overflow-x-auto lg:overflow-visible py-2 lg:py-0 border-b lg:border-b-0 lg:border-r border-slate-200/60 lg:pr-4" id="sidebar_nav">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center space-x-3 px-4 py-3 rounded-2xl font-semibold transition text-sm whitespace-nowrap w-full ${
              activeTab === 'dashboard'
                ? 'bg-emerald-50 text-emerald-700 shadow-sm shadow-emerald-100/50'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Activity className="w-4 h-4 shrink-0" />
            <span>Today's Dashboard</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('scanner');
              setScanResult(null);
            }}
            className={`flex items-center space-x-3 px-4 py-3 rounded-2xl font-semibold transition text-sm whitespace-nowrap w-full ${
              activeTab === 'scanner'
                ? 'bg-emerald-50 text-emerald-700 shadow-sm shadow-emerald-100/50'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span className="flex items-center gap-1.5">
              AI Plate Scanner
              <span className="bg-emerald-500 text-white text-[9px] px-1.5 py-0.5 rounded-full uppercase font-bold tracking-wider animate-pulse">Live</span>
            </span>
          </button>

          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center space-x-3 px-4 py-3 rounded-2xl font-semibold transition text-sm whitespace-nowrap w-full ${
              activeTab === 'analytics'
                ? 'bg-emerald-50 text-emerald-700 shadow-sm shadow-emerald-100/50'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <BarChart2 className="w-4 h-4 shrink-0" />
            <span>Nutrition Trends</span>
          </button>

          <button
            onClick={() => setActiveTab('text-analysis')}
            className={`flex items-center space-x-3 px-4 py-3 rounded-2xl font-semibold transition text-sm whitespace-nowrap w-full ${
              activeTab === 'text-analysis'
                ? 'bg-emerald-50 text-emerald-700 shadow-sm shadow-emerald-100/50'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0 text-emerald-500" />
            <span className="flex items-center gap-1.5">
              AI Natural Text Log
              <span className="bg-emerald-100 text-emerald-800 text-[9px] px-1.5 py-0.5 rounded-full font-black uppercase tracking-wider">New</span>
            </span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center space-x-3 px-4 py-3 rounded-2xl font-semibold transition text-sm whitespace-nowrap w-full ${
              activeTab === 'history'
                ? 'bg-emerald-50 text-emerald-700 shadow-sm shadow-emerald-100/50'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <History className="w-4 h-4 shrink-0" />
            <span>Meal History Log</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center space-x-3 px-4 py-3 rounded-2xl font-semibold transition text-sm whitespace-nowrap w-full ${
              activeTab === 'settings'
                ? 'bg-emerald-50 text-emerald-700 shadow-sm shadow-emerald-100/50'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>Goals & Settings</span>
          </button>

          <div className="mt-auto pt-6 border-t border-slate-200/60 hidden lg:block">
            <div className="px-4 py-3.5 bg-slate-50 rounded-2xl mb-3 border border-slate-100">
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Logged in as</div>
              <div className="font-bold text-slate-800 truncate text-sm mt-0.5" title={userSession?.email}>
                {userSession?.name || userSession?.email}
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center space-x-3 px-4 py-2.5 rounded-xl font-bold transition text-xs text-rose-600 hover:bg-rose-50 w-full text-left"
            >
              <svg className="w-4 h-4 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* RIGHT central container for panels */}
        <section className="lg:col-span-9 flex flex-col space-y-6" id="dashboard_panel">
          
          {/* 1. TODAY'S DASHBOARD & WATER LOGS */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6 animate-fade-in">
              
              {/* STREAK & WELCOME BANNER */}
              <div className="bg-slate-900 text-white rounded-3xl p-6 relative overflow-hidden shadow-xl" id="dashboard_welcome_banner">
                <div className="absolute right-0 bottom-0 opacity-10 transform translate-x-10 translate-y-10 scale-150">
                  <Apple className="w-48 h-48" />
                </div>
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div>
                    <span className="bg-emerald-500/20 text-emerald-300 text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wider">
                      Welcome back, {dashboard?.user?.name || 'Guest'}
                    </span>
                    <h2 className="text-3xl font-extrabold mt-2 tracking-tight">Fuel Your Body Intelligently</h2>
                    <p className="text-slate-300 text-sm mt-1">Upload plate pictures or log manual water to hit your goals today!</p>
                  </div>
                  <div className="bg-white/10 backdrop-blur-md rounded-2xl px-5 py-4 flex items-center space-x-4 border border-white/10 shadow-lg">
                    <span className="text-4xl">🔥</span>
                    <div>
                      <div className="text-2xl font-bold">{dashboard?.streak || 0} Days</div>
                      <div className="text-xs text-slate-300 font-semibold uppercase tracking-wider">Logging Streak</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* CALORIE HERO PROGRESS PANEL */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                
                {/* CALORIE RINGS (8 columns) */}
                <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 md:col-span-7 flex flex-col md:flex-row items-center gap-6" id="calorie_meter">
                  {/* Circular Calorie Progress Widget */}
                  <div className="relative w-40 h-40 shrink-0">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle
                        cx="80"
                        cy="80"
                        r="68"
                        className="stroke-slate-100"
                        strokeWidth="14"
                        fill="transparent"
                      />
                      <circle
                        cx="80"
                        cy="80"
                        r="68"
                        className="stroke-emerald-500 transition-all duration-700 ease-out"
                        strokeWidth="14"
                        fill="transparent"
                        strokeDasharray={427}
                        strokeDashoffset={427 - (427 * pctCal) / 100}
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <Flame className="w-6 h-6 text-orange-500 animate-bounce" />
                      <span className="text-2xl font-extrabold tracking-tight mt-1">{totals.calories}</span>
                      <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">kcal consumed</span>
                    </div>
                  </div>

                  {/* Summary labels */}
                  <div className="flex-grow space-y-3 w-full">
                    <div>
                      <h3 className="text-slate-400 text-xs font-bold uppercase tracking-wider">Daily Calorie Target</h3>
                      <p className="text-3xl font-extrabold text-slate-900 mt-1">{goals.calories} <span className="text-sm font-medium text-slate-400">kcal</span></p>
                    </div>
                    
                    <div className="h-px bg-slate-100" />

                    <div className="flex justify-between items-center text-sm">
                      <div>
                        <div className="text-slate-500 text-xs font-medium">Remaining</div>
                        <div className="text-lg font-bold text-slate-900 mt-0.5">{caloriesRemaining} kcal</div>
                      </div>
                      <div className="text-right">
                        <div className="text-slate-500 text-xs font-medium">Logged Today</div>
                        <div className="text-lg font-bold text-emerald-600 mt-0.5">{dashboard?.mealsCountToday || 0} meals</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ANIMATED WATER CUP (5 columns) */}
                <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 md:col-span-5 flex flex-col items-center justify-between" id="water_meter">
                  <div className="w-full flex justify-between items-center border-b border-slate-50 pb-3">
                    <span className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                      <Droplet className="w-4 h-4 text-blue-500" />
                      Hydration Glass
                    </span>
                    <span className="text-xs bg-blue-50 text-blue-600 font-bold px-2 py-0.5 rounded-full">
                      {totals.water} / {goals.water} ml
                    </span>
                  </div>

                  {/* CUSTOM ANIMATED WATER GLASS CONTAINER */}
                  <div className="relative w-24 h-32 my-4 border-4 border-slate-300 rounded-b-3xl rounded-t-lg overflow-hidden shadow-inner bg-slate-50/50 flex items-end">
                    {/* Water Level Fills Up with keyframes */}
                    <div 
                      className="w-full bg-gradient-to-t from-blue-500 to-sky-400 transition-all duration-1000 ease-out waves"
                      style={{ height: `${pctWater}%` }}
                    />
                    {/* Inner percentage text overlay */}
                    <div className="absolute inset-0 flex items-center justify-center font-black text-slate-600/30 text-lg">
                      {pctWater}%
                    </div>
                  </div>

                  {/* Preset Water logging buttons */}
                  <div className="w-full">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[200, 300, 500, 1000].map((vol) => (
                        <button
                          key={vol}
                          onClick={() => handleLogWater(vol)}
                          disabled={loggingWater}
                          className="py-1 px-1 bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-bold hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition duration-150"
                        >
                          +{vol}
                        </button>
                      ))}
                    </div>

                    <div className="flex mt-3 gap-2">
                      <input
                        type="number"
                        placeholder="Custom ml..."
                        value={customWaterMl}
                        onChange={(e) => setCustomWaterMl(e.target.value)}
                        className="w-full text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                      />
                      <button
                        onClick={() => {
                          const val = parseInt(customWaterMl);
                          if (val > 0) handleLogWater(val);
                        }}
                        disabled={loggingWater || !customWaterMl}
                        className="px-3 py-1.5 bg-blue-500 text-white rounded-lg text-xs font-bold hover:bg-blue-600 transition shrink-0"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* QUICK AI TEXT LOG ACTION CARD */}
              <div className="bg-gradient-to-r from-emerald-50 to-teal-50/50 border border-emerald-100 rounded-3xl p-5 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center space-x-3 text-left">
                  <div className="bg-emerald-500 text-white p-2.5 rounded-2xl shrink-0">
                    <Sparkles className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-900 text-sm">Quick Add: Try AI Natural Text Parser</h4>
                    <p className="text-xs text-slate-500 mt-0.5">Simply type or paste plain-text like "100 grams chana raw & 2 boiled eggs" to analyze and log instantly.</p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveTab('text-analysis')}
                  className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shrink-0 transition flex items-center gap-1.5 shadow-md cursor-pointer"
                >
                  <span>Open Text Log</span>
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* THREE MACRONUTRIENT PROGRESS SLIDERS */}
              <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100" id="macro_sliders">
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4 border-b border-slate-50 pb-2">Macro Breakdown Progress</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Protein */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-slate-700 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        Protein
                      </span>
                      <span className="text-slate-500 font-semibold">{totals.protein}g / {goals.protein}g ({pctProt}%)</span>
                    </div>
                    <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 transition-all duration-700" style={{ width: `${pctProt}%` }} />
                    </div>
                  </div>

                  {/* Carbs */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-slate-700 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                        Carbohydrates
                      </span>
                      <span className="text-slate-500 font-semibold">{totals.carbs}g / {goals.carbs}g ({pctCarb}%)</span>
                    </div>
                    <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-500 transition-all duration-700" style={{ width: `${pctCarb}%` }} />
                    </div>
                  </div>

                  {/* Fat */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-slate-700 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                        Fat
                      </span>
                      <span className="text-slate-500 font-semibold">{totals.fat}g / {goals.fat}g ({pctFat}%)</span>
                    </div>
                    <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-rose-500 transition-all duration-700" style={{ width: `${pctFat}%` }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* RECENT ACTIVITY & MANUAL TRIGGER */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                
                {/* Daily Meal history logged today (7 columns) */}
                <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 md:col-span-7 flex flex-col space-y-4" id="recent_today_meals">
                  <div className="flex justify-between items-center pb-2 border-b border-slate-50">
                    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Logged Meals Today</h3>
                    <button
                      onClick={() => {
                        setActiveTab('scanner');
                        setScanResult(null);
                      }}
                      className="text-xs text-emerald-600 font-bold hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Meal
                    </button>
                  </div>

                  {meals.filter(m => m.loggedAt.substring(0, 10) === new Date().toISOString().substring(0, 10)).length === 0 ? (
                    <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
                      <div className="bg-slate-50 text-slate-400 p-3 rounded-full">
                        <Apple className="w-8 h-8 opacity-40" />
                      </div>
                      <p className="text-slate-400 text-xs">No meals logged yet today. Snap a picture of your meal to start!</p>
                    </div>
                  ) : (
                    <div className="space-y-3 overflow-y-auto max-h-[300px] pr-1">
                      {meals
                        .filter(m => m.loggedAt.substring(0, 10) === new Date().toISOString().substring(0, 10))
                        .map((meal) => (
                          <div key={meal.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-100/80">
                            <div className="flex items-center space-x-3">
                              {meal.photoUrl ? (
                                <img src={meal.photoUrl} alt="meal" className="w-12 h-12 rounded-xl object-cover" />
                              ) : (
                                <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-500 flex items-center justify-center font-bold text-xs uppercase">
                                  {meal.mealType[0]}
                                </div>
                              )}
                              <div>
                                <div className="text-xs font-bold text-slate-900">{meal.mealType}</div>
                                <div className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">{meal.briefReasoning}</div>
                                <div className="text-[10px] text-slate-400 font-medium">{new Date(meal.loggedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                              </div>
                            </div>
                            <div className="flex items-center space-x-2">
                              <span className="text-xs font-bold text-slate-800 mr-1">{meal.totalMacros.calories} kcal</span>
                              {confirmDeleteMealId === meal.id ? (
                                <div className="flex items-center space-x-1 animate-fade-in">
                                  <button
                                    onClick={() => handleDeleteMeal(meal.id)}
                                    className="px-2 py-1 bg-rose-500 text-white text-[10px] font-bold rounded-lg hover:bg-rose-600 transition"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    onClick={() => setConfirmDeleteMealId(null)}
                                    className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition"
                                    title="Cancel"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => {
                                    setConfirmDeleteMealId(meal.id);
                                    setConfirmDeleteWaterId(null);
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-slate-100 transition"
                                  title="Delete"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                {/* Today's Water entries logged list (5 columns) */}
                <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 md:col-span-5 flex flex-col space-y-4" id="recent_today_water">
                  <div className="flex justify-between items-center pb-2 border-b border-slate-50">
                    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Water Log</h3>
                    <span className="text-xs text-slate-400 font-semibold">{waterLogs.filter(w => w.loggedAt.substring(0, 10) === new Date().toISOString().substring(0, 10)).length} times today</span>
                  </div>

                  {waterLogs.filter(w => w.loggedAt.substring(0, 10) === new Date().toISOString().substring(0, 10)).length === 0 ? (
                    <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
                      <div className="bg-slate-50 text-slate-400 p-3 rounded-full">
                        <Droplet className="w-8 h-8 opacity-40" />
                      </div>
                      <p className="text-slate-400 text-xs">No water logged today. Hydrate!</p>
                    </div>
                  ) : (
                    <div className="space-y-2 overflow-y-auto max-h-[300px] pr-1">
                      {waterLogs
                        .filter(w => w.loggedAt.substring(0, 10) === new Date().toISOString().substring(0, 10))
                        .map((w) => (
                          <div key={w.id} className="flex items-center justify-between px-3 py-2 bg-blue-50/40 rounded-xl border border-blue-100/50">
                            <div className="flex items-center space-x-2.5">
                              <Droplet className="w-3.5 h-3.5 text-blue-500 fill-blue-500" />
                              <span className="text-xs font-bold text-slate-800">{w.amountMl} ml</span>
                            </div>
                            <div className="flex items-center space-x-1.5">
                              <span className="text-[10px] text-slate-400 font-medium mr-1">{new Date(w.loggedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              {confirmDeleteWaterId === w.id ? (
                                <div className="flex items-center space-x-1 animate-fade-in">
                                  <button
                                    onClick={() => handleDeleteWater(w.id)}
                                    className="px-1.5 py-0.5 bg-rose-500 text-white text-[9px] font-bold rounded hover:bg-rose-600 transition"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    onClick={() => setConfirmDeleteWaterId(null)}
                                    className="p-0.5 text-slate-400 hover:text-slate-600 rounded transition"
                                    title="Cancel"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => {
                                    setConfirmDeleteWaterId(w.id);
                                    setConfirmDeleteMealId(null);
                                  }}
                                  className="p-1 text-slate-400 hover:text-rose-500 rounded-md hover:bg-slate-100 transition"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. AI MEAL SCANNER PANEL */}
          {activeTab === 'scanner' && (
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-6 animate-fade-in" id="scanner_view">
              <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <Camera className="w-5 h-5 text-emerald-500" />
                    AI Plate Nutrition Scanner
                  </h2>
                  <p className="text-xs text-slate-500">Take or upload a photo of your food. Gemini AI will identify the ingredients and estimate nutrition.</p>
                </div>
                <button
                  onClick={() => setShowManualForm(!showManualForm)}
                  className="px-3.5 py-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold rounded-xl transition"
                >
                  {showManualForm ? 'Back to Scanner' : 'Add Meal Manually'}
                </button>
              </div>

              {/* MANUAL ENTRY FORM TOGGLE */}
              {showManualForm ? (
                <form onSubmit={handleLogMealManual} className="space-y-4 max-w-xl mx-auto" id="manual_form">
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-2">Log Meal Manually</h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Meal Name</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Grilled Chicken Salad"
                        value={manualName}
                        onChange={(e) => setManualName(e.target.value)}
                        className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Meal Period</label>
                      <select
                        value={manualMealType}
                        onChange={(e) => setManualMealType(e.target.value)}
                        className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2 bg-white focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                      >
                        <option>Breakfast</option>
                        <option>Lunch</option>
                        <option>Dinner</option>
                        <option>Snack</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Calories (kcal)</label>
                      <input
                        type="number"
                        value={manualCalories}
                        onChange={(e) => setManualCalories(parseInt(e.target.value) || 0)}
                        className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Protein (g)</label>
                      <input
                        type="number"
                        value={manualProtein}
                        onChange={(e) => setManualProtein(parseInt(e.target.value) || 0)}
                        className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Carbs (g)</label>
                      <input
                        type="number"
                        value={manualCarbs}
                        onChange={(e) => setManualCarbs(parseInt(e.target.value) || 0)}
                        className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Fat (g)</label>
                      <input
                        type="number"
                        value={manualFat}
                        onChange={(e) => setManualFat(parseInt(e.target.value) || 0)}
                        className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Short Description / Notes</label>
                    <textarea
                      placeholder="Add any extra notes..."
                      value={manualNotes}
                      onChange={(e) => setManualNotes(e.target.value)}
                      className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2 h-16 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-500 text-white rounded-xl font-bold text-sm hover:bg-emerald-600 transition"
                  >
                    Log Meal
                  </button>
                </form>
              ) : (
                <div className="space-y-6">
                  {/* TWO-COLUMN GRID: DEMO MEALS vs UPLOADER */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                    
                    {/* DEMO MEAL QUICK-SCAN BUTTONS (5 columns) */}
                    <div className="md:col-span-5 space-y-4">
                      <div className="bg-emerald-50/50 rounded-2xl p-4 border border-emerald-100">
                        <h4 className="text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-emerald-500 animate-spin" style={{ animationDuration: '4s' }} />
                          Instant Scan Demo Foods
                        </h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">Click any food below. We fetch the image from Unsplash and run the actual Gemini analysis instantly!</p>
                      </div>

                      <div className="space-y-2.5">
                        {DEMO_MEALS.map((demo) => (
                          <button
                            key={demo.name}
                            type="button"
                            onClick={() => handleSelectDemoMeal(demo)}
                            disabled={scanning}
                            className="w-full text-left p-2.5 bg-white border border-slate-100 rounded-2xl hover:border-emerald-300 hover:shadow-md transition flex items-center space-x-3 group"
                          >
                            <img src={demo.url} alt={demo.name} className="w-14 h-14 rounded-xl object-cover" />
                            <div className="flex-grow">
                              <div className="text-xs font-bold text-slate-900 group-hover:text-emerald-700">{demo.name}</div>
                              <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">{demo.description}</p>
                              <span className="inline-block mt-1 text-[9px] font-bold uppercase bg-slate-100 text-slate-500 px-2 py-0.5 rounded">
                                {demo.type}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* UPLOADER / CAMERA (7 columns) */}
                    <div className="md:col-span-7 flex flex-col space-y-4">
                      {/* Photo selection input wrapper */}
                      <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-6 flex flex-col items-center justify-center text-center relative overflow-hidden group">
                        {scanImage ? (
                          <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black flex items-center justify-center">
                            <img src={`data:${scanMimeType};base64,${scanImage}`} alt="preview" className="max-h-full max-w-full object-contain" />
                            <button
                              onClick={() => setScanImage(null)}
                              className="absolute top-2 right-2 bg-black/60 text-white p-1.5 rounded-full hover:bg-black transition"
                            >
                              <X className="w-4 h-4" />
                            </button>

                            {/* SCANNING ACTIVE PULSER */}
                            {scanning && (
                              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 to-teal-500 animate-[bounce_2s_infinite] shadow-lg shadow-emerald-400" />
                            )}
                          </div>
                        ) : (
                          <div className="py-6 flex flex-col items-center">
                            <Upload className="w-10 h-10 text-slate-300 mb-2 group-hover:scale-110 transition duration-200" />
                            <p className="text-xs text-slate-500 font-bold">Drag and drop your food photo here, or click to browse</p>
                            <p className="text-[10px] text-slate-400 mt-1">Supports JPEG, PNG, WEBP</p>
                            <button
                              onClick={() => fileInputRef.current?.click()}
                              type="button"
                              className="mt-3 px-4 py-1.5 bg-emerald-500 text-white text-xs font-bold rounded-xl hover:bg-emerald-600 transition"
                            >
                              Browse Photos
                            </button>
                          </div>
                        )}

                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleFileChange}
                          className="hidden"
                        />
                      </div>

                      {/* Scan trigger button controls */}
                      {scanImage && (
                        <div className="flex flex-col md:flex-row gap-3">
                          <div className="flex-grow flex items-center space-x-2 bg-slate-100 px-3 py-1.5 rounded-xl">
                            <span className="text-xs font-bold text-slate-500 uppercase">Period:</span>
                            <select
                              value={scanMealType}
                              onChange={(e) => setScanMealType(e.target.value)}
                              className="bg-transparent text-sm font-semibold focus:outline-none"
                            >
                              <option>Breakfast</option>
                              <option>Lunch</option>
                              <option>Dinner</option>
                              <option>Snack</option>
                            </select>
                          </div>

                          <button
                            onClick={handleScanSubmit}
                            disabled={scanning}
                            className="px-6 py-2 bg-emerald-500 text-white rounded-xl text-sm font-bold hover:bg-emerald-600 disabled:bg-slate-300 transition flex items-center justify-center space-x-2 shadow-md shadow-emerald-500/10"
                          >
                            <Sparkles className="w-4 h-4" />
                            <span>{scanning ? 'Analyzing Plates...' : 'Run AI Nutrition Scan'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* ERROR DISPLAY */}
                  {scanError && (
                    <div className="bg-rose-50 text-rose-700 px-4 py-3 rounded-2xl flex items-start space-x-2 border border-rose-100">
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-bold">Scanner Error</div>
                        <p className="text-[11px] mt-0.5">{scanError}</p>
                      </div>
                    </div>
                  )}

                  {/* LOADING STATE ANIMATION DETAILS */}
                  {scanning && (
                    <div className="bg-emerald-50/40 border border-emerald-100 rounded-3xl p-6 flex flex-col items-center text-center space-y-3">
                      <div className="animate-spin rounded-full h-8 w-8 border-4 border-emerald-500 border-t-transparent"></div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900">Identifying food elements...</h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">Gemini 3.5 is calculating macros, estimating weights, and mapping macronutrient profiles.</p>
                      </div>
                    </div>
                  )}

                  {/* COMPLETED SCAN RESULTS PANEL */}
                  {scanResult && (
                    <div className="bg-slate-50 border border-slate-200/80 rounded-3xl p-6 space-y-6">
                      <div className="flex flex-col md:flex-row md:items-start justify-between border-b border-slate-200 pb-4 gap-4">
                        <div className="flex-grow space-y-3">
                          <span className="bg-amber-100 text-amber-800 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider animate-pulse">
                            AI Scan Complete — Ready to Log
                          </span>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Meal Period</label>
                              <select
                                value={scanResult.mealType}
                                onChange={(e) => setScanResult({ ...scanResult, mealType: e.target.value })}
                                className="w-full text-xs font-semibold border border-slate-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                              >
                                <option>Breakfast</option>
                                <option>Lunch</option>
                                <option>Dinner</option>
                                <option>Snack</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Meal Summary / Description</label>
                              <input
                                type="text"
                                value={scanResult.briefReasoning}
                                onChange={(e) => setScanResult({ ...scanResult, briefReasoning: e.target.value })}
                                className="w-full text-xs font-semibold border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                placeholder="e.g. Salmon Bowl with broccoli"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200 text-center shrink-0 min-w-[120px]">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">AI Confidence</span>
                          <span className="text-2xl font-black text-emerald-600">{(scanResult.items[0] as any)?.confidence || 95}%</span>
                        </div>
                      </div>

                      {/* MACRO SUMMARY BUBBLES */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-white rounded-2xl p-3 border border-slate-200/60 text-center">
                          <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Calories</span>
                          <div className="text-xl font-extrabold text-orange-500 mt-0.5">{scanResult.totalMacros.calories} kcal</div>
                        </div>
                        <div className="bg-white rounded-2xl p-3 border border-slate-200/60 text-center">
                          <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Protein</span>
                          <div className="text-xl font-extrabold text-emerald-600 mt-0.5">{scanResult.totalMacros.protein}g</div>
                        </div>
                        <div className="bg-white rounded-2xl p-3 border border-slate-200/60 text-center">
                          <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Carbs</span>
                          <div className="text-xl font-extrabold text-amber-500 mt-0.5">{scanResult.totalMacros.carbs}g</div>
                        </div>
                        <div className="bg-white rounded-2xl p-3 border border-slate-200/60 text-center">
                          <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Fat</span>
                          <div className="text-xl font-extrabold text-rose-500 mt-0.5">{scanResult.totalMacros.fat}g</div>
                        </div>
                      </div>

                      {/* DETECTED INGREDIENTS BREAKDOWN LIST */}
                      <div className="bg-white rounded-2xl p-4 border border-slate-200/60">
                        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">Ingredient Macro Breakdown</h4>
                        <div className="space-y-3">
                          {scanResult.items.map((it, idx) => (
                            <div key={idx} className="flex flex-col md:flex-row md:items-center justify-between p-3 bg-slate-50/50 rounded-xl border border-slate-100 gap-2 text-xs">
                              <div className="flex items-center space-x-2">
                                <span className="bg-emerald-500 text-white w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px]">
                                  {idx + 1}
                                </span>
                                <span className="font-bold text-slate-900">{it.name}</span>
                                <span className="text-[10px] bg-slate-100 text-slate-500 font-semibold px-2 py-0.5 rounded">
                                  {it.confidence}% confidence
                                </span>
                              </div>
                              <div className="flex space-x-3 text-slate-500 font-medium ml-7 md:ml-0">
                                <span>🔥 <strong className="text-slate-800">{it.calories}</strong> kcal</span>
                                <span>🥩 Protein: <strong className="text-slate-800">{it.protein}g</strong></span>
                                <span>🌾 Carbs: <strong className="text-slate-800">{it.carbs}g</strong></span>
                                <span>🧈 Fat: <strong className="text-slate-800">{it.fat}g</strong></span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex justify-end gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setScanResult(null);
                            setScanImage(null);
                          }}
                          className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition"
                        >
                          Cancel / Reset
                        </button>
                        
                        <button
                          type="button"
                          onClick={handleSaveScannedMeal}
                          disabled={savingScan}
                          className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold disabled:bg-slate-300 transition flex items-center gap-1.5 shadow-md shadow-emerald-500/10"
                        >
                          {savingScan ? (
                            <>
                              <span className="animate-spin rounded-full h-3.5 w-3.5 border-2 border-white border-t-transparent" />
                              Saving to Daily Log...
                            </>
                          ) : (
                            <>
                              <Check className="w-4 h-4" />
                              Save to Daily Meal Plan
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3. AI NATURAL TEXT LOGGER PANEL */}
          {activeTab === 'text-analysis' && (
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-6 animate-fade-in" id="text_analyzer_view">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-emerald-500" />
                  AI Natural Language Log
                </h2>
                <p className="text-xs text-slate-500">Simply type or paste details of what you ate. Gemini AI will analyze your description and detail its ingredients and calories before logging.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Inputs card */}
                <div className="lg:col-span-5 bg-slate-50/50 border border-slate-100 p-5 rounded-2xl space-y-4">
                  <form onSubmit={handleAnalyzeText} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">What did you eat?</label>
                      <textarea
                        required
                        rows={4}
                        placeholder='e.g., "100g raw chana, 2 boiled eggs and a glass of skim milk"'
                        value={textMealDescription}
                        onChange={(e) => setTextMealDescription(e.target.value)}
                        className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-3.5 bg-white focus:ring-1 focus:ring-emerald-500 focus:outline-none placeholder-slate-400"
                      />
                      <p className="text-[10px] text-slate-400 mt-1">Specify quantities (grams, ounces, pieces) for high accuracy.</p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Meal Period</label>
                      <select
                        value={textMealType}
                        onChange={(e) => setTextMealType(e.target.value)}
                        className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2.5 bg-white focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                      >
                        <option>Breakfast</option>
                        <option>Lunch</option>
                        <option>Dinner</option>
                        <option>Snack</option>
                      </select>
                    </div>

                    <button
                      type="submit"
                      disabled={analyzingText || !textMealDescription.trim()}
                      className="w-full py-3 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 transition flex items-center justify-center space-x-2 shadow-lg"
                    >
                      {analyzingText ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                          <span>AI Parsing...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 text-emerald-400" />
                          <span>Analyze with Gemini AI</span>
                        </>
                      )}
                    </button>
                  </form>
                </div>

                {/* Results Preview */}
                <div className="lg:col-span-7 space-y-4">
                  {textAnalysisError && (
                    <div className="bg-rose-50 text-rose-700 p-4 rounded-2xl flex items-start space-x-2 border border-rose-100">
                      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-bold">Analysis Failed</div>
                        <p className="text-[11px] mt-0.5">{textAnalysisError}</p>
                      </div>
                    </div>
                  )}

                  {!textAnalysisResult && !analyzingText && !textAnalysisError && (
                    <div className="h-full min-h-[250px] border-2 border-dashed border-slate-200 rounded-3xl flex flex-col items-center justify-center text-center p-6 bg-slate-50/20">
                      <div className="bg-emerald-50 text-emerald-500 p-3 rounded-full mb-3">
                        <Sparkles className="w-6 h-6" />
                      </div>
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Awaiting Meal Description</h4>
                      <p className="text-xs text-slate-400 mt-1 max-w-xs">Type your meal on the left, and click Analyze. Our AI will break down the precise macro components.</p>
                    </div>
                  )}

                  {analyzingText && (
                    <div className="h-full min-h-[250px] border border-slate-100 bg-emerald-50/10 rounded-3xl flex flex-col items-center justify-center text-center p-6 space-y-3">
                      <div className="animate-spin rounded-full h-8 w-8 border-4 border-emerald-500 border-t-transparent"></div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900">Consulting Gemini Dietetic Model...</h4>
                        <p className="text-[11px] text-slate-500 mt-0.5">Calculating protein ratios, mapping calories, and generating reasoning details.</p>
                      </div>
                    </div>
                  )}

                  {textAnalysisResult && (
                    <div className="bg-slate-50 border border-slate-200/60 rounded-3xl p-5 space-y-5">
                      <div className="flex justify-between items-start gap-4 flex-wrap">
                        <div>
                          <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                            Analysis Successful
                          </span>
                          <h3 className="text-sm font-extrabold text-slate-800 mt-2">
                            {textAnalysisResult.briefReasoning}
                          </h3>
                        </div>
                        <div className="bg-white px-3 py-1.5 rounded-xl border border-slate-200 text-center shrink-0">
                          <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest block">AI Confidence</span>
                          <span className="text-lg font-black text-emerald-600">{(textAnalysisResult.items?.[0]?.confidence || 95)}%</span>
                        </div>
                      </div>

                      {/* MACRO SUMMARY BUBBLES */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div className="bg-white rounded-xl p-3 border border-slate-200/50 text-center">
                          <span className="text-[9px] text-slate-400 uppercase font-semibold">Calories</span>
                          <div className="text-base font-black text-orange-500 mt-0.5">{textAnalysisResult.totalMacros.calories} kcal</div>
                        </div>
                        <div className="bg-white rounded-xl p-3 border border-slate-200/50 text-center">
                          <span className="text-[9px] text-slate-400 uppercase font-semibold">Protein</span>
                          <div className="text-base font-black text-emerald-600 mt-0.5">{textAnalysisResult.totalMacros.protein}g</div>
                        </div>
                        <div className="bg-white rounded-xl p-3 border border-slate-200/50 text-center">
                          <span className="text-[9px] text-slate-400 uppercase font-semibold">Carbs</span>
                          <div className="text-base font-black text-amber-500 mt-0.5">{textAnalysisResult.totalMacros.carbs}g</div>
                        </div>
                        <div className="bg-white rounded-xl p-3 border border-slate-200/50 text-center">
                          <span className="text-[9px] text-slate-400 uppercase font-semibold">Fat</span>
                          <div className="text-base font-black text-rose-500 mt-0.5">{textAnalysisResult.totalMacros.fat}g</div>
                        </div>
                      </div>

                      {/* DETECTED INGREDIENTS */}
                      <div className="bg-white rounded-xl p-4 border border-slate-200/50">
                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Detected Ingredients</h4>
                        <div className="space-y-2">
                          {textAnalysisResult.items?.map((it: any, idx: number) => (
                            <div key={idx} className="flex justify-between items-center p-2 bg-slate-50/50 rounded-lg text-xs gap-2">
                              <span className="font-bold text-slate-800">{it.name}</span>
                              <div className="flex space-x-2 text-slate-500">
                                <span>🔥 {it.calories} kcal</span>
                                <span>🥩 {it.protein}g P</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex justify-end gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setTextAnalysisResult(null)}
                          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-xs font-semibold transition"
                        >
                          Discard
                        </button>
                        
                        <button
                          type="button"
                          onClick={handleSaveTextMeal}
                          disabled={savingScan}
                          className="px-5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold disabled:bg-slate-300 transition flex items-center gap-1.5 shadow-md shadow-emerald-500/10"
                        >
                          {savingScan ? (
                            <>
                              <span className="animate-spin rounded-full h-3 w-3 border-2 border-white border-t-transparent" />
                              Saving...
                            </>
                          ) : (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Add Meal Plan
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 4. NUTRITION TRENDS (CUSTOM SVG CHARTS) */}
          {activeTab === 'analytics' && (
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-6 animate-fade-in" id="analytics_view">
              <div className="border-b border-slate-100 pb-3 flex justify-between items-center flex-wrap gap-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <BarChart2 className="w-5 h-5 text-emerald-500" />
                    Macro & Hydration Analytics
                  </h2>
                  <p className="text-xs text-slate-500">Your historical logging profile covering the past 7 days against target metrics.</p>
                </div>
              </div>

              {analyticsData.length === 0 ? (
                <div className="py-20 text-center text-slate-400 text-sm">
                  Insufficient data to draw trends. Please log meals or water first.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* CHART 1: CALORIES CHART */}
                  <div className="border border-slate-100 rounded-3xl p-4 space-y-4">
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">7-Day Calorie Tracker (kcal)</h3>
                    
                    {/* SVG BAR CHART */}
                    <div className="w-full h-60">
                      <svg className="w-full h-full" viewBox="0 0 400 240">
                        {/* Target Grid Line */}
                        <line x1="40" y1="50" x2="380" y2="50" stroke="#f43f5e" strokeWidth="1.5" strokeDasharray="3 3" />
                        <text x="380" y="44" fill="#f43f5e" fontSize="8" fontWeight="bold" textAnchor="end">GOAL ({goals.calories} kcal)</text>

                        {/* X/Y Axis Lines */}
                        <line x1="40" y1="200" x2="380" y2="200" stroke="#cbd5e1" strokeWidth="1" />
                        <line x1="40" y1="200" x2="40" y2="20" stroke="#cbd5e1" strokeWidth="1" />

                        {/* Vertical Grid labels */}
                        <text x="35" y="53" fill="#94a3b8" fontSize="8" textAnchor="end">2000</text>
                        <text x="35" y="125" fill="#94a3b8" fontSize="8" textAnchor="end">1000</text>
                        <text x="35" y="195" fill="#94a3b8" fontSize="8" textAnchor="end">0</text>

                        {/* Bars rendering */}
                        {analyticsData.map((day, idx) => {
                          const x = 50 + idx * 46;
                          const barHeight = Math.min((day.calories / 2500) * 180, 180); // max 180px
                          const y = 200 - barHeight;

                          return (
                            <g key={day.date} className="group cursor-pointer">
                              {/* Hover outline */}
                              <rect
                                x={x}
                                y={20}
                                width="30"
                                height="180"
                                fill="transparent"
                                className="hover:fill-slate-50/50"
                              />
                              {/* Actual calorie bar */}
                              <rect
                                x={x + 4}
                                y={y}
                                width="22"
                                height={Math.max(barHeight, 2)}
                                fill={day.calories >= goals.calories ? '#10b981' : '#10b981aa'}
                                rx="4"
                              />
                              {/* Hover data tooltip */}
                              <text
                                x={x + 15}
                                y={y - 6}
                                fill="#0f172a"
                                fontSize="9"
                                fontWeight="bold"
                                textAnchor="middle"
                                className="opacity-0 group-hover:opacity-100 transition duration-150"
                              >
                                {day.calories}
                              </text>
                              {/* X Label */}
                              <text
                                x={x + 15}
                                y="215"
                                fill="#64748b"
                                fontSize="8"
                                fontWeight="bold"
                                textAnchor="middle"
                              >
                                {day.label.split(',')[0]}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  </div>

                  {/* CHART 2: HYDRATION CHART */}
                  <div className="border border-slate-100 rounded-3xl p-4 space-y-4">
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">7-Day Hydration Tracker (ml)</h3>
                    
                    {/* SVG AREA CHART */}
                    <div className="w-full h-60">
                      <svg className="w-full h-full" viewBox="0 0 400 240">
                        {/* Target Grid Line */}
                        <line x1="40" y1="70" x2="380" y2="70" stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="3 3" />
                        <text x="380" y="64" fill="#3b82f6" fontSize="8" fontWeight="bold" textAnchor="end">GOAL ({goals.water} ml)</text>

                        {/* X/Y Axis Lines */}
                        <line x1="40" y1="200" x2="380" y2="200" stroke="#cbd5e1" strokeWidth="1" />
                        <line x1="40" y1="200" x2="40" y2="20" stroke="#cbd5e1" strokeWidth="1" />

                        {/* Labels */}
                        <text x="35" y="73" fill="#94a3b8" fontSize="8" textAnchor="end">2500</text>
                        <text x="35" y="135" fill="#94a3b8" fontSize="8" textAnchor="end">1250</text>
                        <text x="35" y="195" fill="#94a3b8" fontSize="8" textAnchor="end">0</text>

                        {/* Area Points */}
                        {(() => {
                          const points = analyticsData.map((day, idx) => {
                            const x = 65 + idx * 48;
                            const height = Math.min((day.water / 3000) * 160, 160);
                            const y = 200 - height;
                            return { x, y, value: day.water, label: day.label.split(',')[0] };
                          });

                          const pathD = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
                          const fillD = `${pathD} L ${points[points.length - 1].x} 200 L ${points[0].x} 200 Z`;

                          return (
                            <g>
                              {/* Filled background area */}
                              <path d={fillD} fill="#3b82f615" />
                              {/* Glowing line path */}
                              <path d={pathD} fill="none" stroke="#3b82f6" strokeWidth="3" strokeLinecap="round" />

                              {/* Interactive dots overlay */}
                              {points.map((p) => (
                                <g key={p.x} className="group cursor-pointer">
                                  <circle cx={p.x} cy={p.y} r="5" fill="#3b82f6" stroke="#ffffff" strokeWidth="1.5" />
                                  <circle cx={p.x} cy={p.y} r="10" fill="#3b82f6" opacity="0" className="group-hover:opacity-20 transition" />
                                  <text
                                    x={p.x}
                                    y={p.y - 10}
                                    fill="#0f172a"
                                    fontSize="8"
                                    fontWeight="extrabold"
                                    textAnchor="middle"
                                    className="opacity-0 group-hover:opacity-100 transition duration-150"
                                  >
                                    {p.value}ml
                                  </text>
                                  <text
                                    x={p.x}
                                    y="215"
                                    fill="#64748b"
                                    fontSize="8"
                                    fontWeight="bold"
                                    textAnchor="middle"
                                  >
                                    {p.label}
                                  </text>
                                </g>
                              ))}
                            </g>
                          );
                        })()}
                      </svg>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. HISTORY LOG LIST VIEW */}
          {activeTab === 'history' && (
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-6 animate-fade-in" id="history_view">
              <div className="border-b border-slate-100 pb-3 flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <History className="w-5 h-5 text-emerald-500" />
                    Meal Log History
                  </h2>
                  <p className="text-xs text-slate-500">A historical, deep chronicle of all your meals, ingredients, and confidence ratings.</p>
                </div>
              </div>

              {meals.length === 0 ? (
                <div className="py-20 text-center text-slate-400 text-sm">
                  No meals logged yet. Once you scan or manually log, they will appear in this history vault.
                </div>
              ) : (
                <div className="space-y-4">
                  {meals.map((meal) => (
                    <div key={meal.id} className="border border-slate-150 rounded-2xl p-4 hover:shadow-md transition bg-slate-50/20">
                      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
                        <div className="flex items-center space-x-4">
                          {meal.photoUrl ? (
                            <img src={meal.photoUrl} alt="meal" className="w-20 h-20 rounded-2xl object-cover shrink-0 border border-slate-100" />
                          ) : (
                            <div className="w-20 h-20 rounded-2xl bg-emerald-50 text-emerald-600 flex flex-col items-center justify-center font-bold text-lg border border-slate-100 shrink-0">
                              <Apple className="w-8 h-8" />
                              <span className="text-[10px] uppercase font-black tracking-widest mt-1">{meal.mealType[0]}</span>
                            </div>
                          )}
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="text-xs font-bold uppercase tracking-wider bg-slate-200/60 text-slate-700 px-2.5 py-0.5 rounded-full">
                                {meal.mealType}
                              </span>
                              <span className="text-[10px] text-slate-400 font-semibold flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5" />
                                {new Date(meal.loggedAt).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} at {new Date(meal.loggedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-slate-900 mt-2">{meal.briefReasoning}</h3>
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 mt-1 font-medium">
                              <span>🔥 <strong className="text-slate-800">{meal.totalMacros.calories} kcal</strong></span>
                              <span>🥩 Protein: <strong className="text-slate-800">{meal.totalMacros.protein}g</strong></span>
                              <span>🌾 Carbs: <strong className="text-slate-800">{meal.totalMacros.carbs}g</strong></span>
                              <span>🧈 Fat: <strong className="text-slate-800">{meal.totalMacros.fat}g</strong></span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center space-x-3 shrink-0 ml-auto md:ml-0">
                          {meal.items && meal.items.length > 0 && (
                            <span className="text-[10px] text-emerald-600 bg-emerald-50 font-bold px-2 py-1 rounded-md">
                              AI Confidence: {meal.items[0].confidence}%
                            </span>
                          )}
                          {confirmDeleteMealId === meal.id ? (
                            <div className="flex items-center space-x-1 animate-fade-in bg-rose-50 border border-rose-100 p-1 rounded-xl">
                              <button
                                onClick={() => handleDeleteMeal(meal.id)}
                                className="px-3 py-1 bg-rose-500 text-white text-[10px] font-bold rounded-lg hover:bg-rose-600 transition shadow-sm"
                              >
                                Confirm
                              </button>
                              <button
                                onClick={() => setConfirmDeleteMealId(null)}
                                className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition"
                                title="Cancel"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setConfirmDeleteMealId(meal.id);
                                setConfirmDeleteWaterId(null);
                              }}
                              className="p-2 text-slate-400 hover:text-rose-500 rounded-xl hover:bg-slate-100 transition"
                              title="Delete Entry"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Display individual items expander if present */}
                      {meal.items && meal.items.length > 1 && (
                        <div className="mt-3.5 pt-3.5 border-t border-slate-200/50">
                          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block mb-2">Identified Ingredients</span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {meal.items.map((it, idx) => (
                              <div key={idx} className="bg-white px-3 py-2 rounded-xl text-[11px] border border-slate-100 flex justify-between items-center">
                                <span className="font-bold text-slate-800">{it.name}</span>
                                <span className="text-slate-500 font-medium">({it.calories} kcal | {it.protein}g P)</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 5. SETTINGS & GOALS SETTING PANEL */}
          {activeTab === 'settings' && (
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-6 animate-fade-in" id="settings_view">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Settings className="w-5 h-5 text-emerald-500" />
                  Personal Nutrition targets & Export
                </h2>
                <p className="text-xs text-slate-500">Edit your daily requirements and download offline backups of your logs.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                
                {/* SETTINGS FORM (8 columns) */}
                <form onSubmit={handleSaveSettings} className="space-y-4 md:col-span-8">
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-2">Configure Daily Goals</h3>
                  
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Your Name</label>
                    <input
                      type="text"
                      required
                      value={settingsName}
                      onChange={(e) => setSettingsName(e.target.value)}
                      className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2.5 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Calories Goal (kcal)</label>
                      <input
                        type="number"
                        required
                        value={settingsGoalCal}
                        onChange={(e) => setSettingsGoalCal(parseInt(e.target.value) || 0)}
                        className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Water Goal (ml)</label>
                      <input
                        type="number"
                        required
                        value={settingsGoalWater}
                        onChange={(e) => setSettingsGoalWater(parseInt(e.target.value) || 0)}
                        className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Protein Goal (g)</label>
                      <input
                        type="number"
                        required
                        value={settingsGoalProt}
                        onChange={(e) => setSettingsGoalProt(parseInt(e.target.value) || 0)}
                        className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Carbohydrates Goal (g)</label>
                      <input
                        type="number"
                        required
                        value={settingsGoalCarb}
                        onChange={(e) => setSettingsGoalCarb(parseInt(e.target.value) || 0)}
                        className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Fat Goal (g)</label>
                      <input
                        type="number"
                        required
                        value={settingsGoalFat}
                        onChange={(e) => setSettingsGoalFat(parseInt(e.target.value) || 0)}
                        className="w-full text-sm border border-slate-200 rounded-xl px-3.5 py-2 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="w-full py-2.5 bg-emerald-500 text-white font-bold text-sm rounded-xl hover:bg-emerald-600 disabled:bg-slate-300 transition"
                  >
                    {savingSettings ? 'Saving Settings...' : 'Save target thresholds'}
                  </button>
                </form>

                {/* EXPORT DATA & DB DETAILS (4 columns) */}
                <div className="md:col-span-4 bg-slate-50 border border-slate-200 rounded-3xl p-5 space-y-4">
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">Database Engine</h3>
                    <p className="text-[10px] text-slate-500 mt-1">If you want persistent cloud-level databases, simply configure the <strong>MONGODB_URI</strong> in your Secrets panel.</p>
                  </div>

                  <div className="h-px bg-slate-200" />

                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">Data Portability</h3>
                    <p className="text-[10px] text-slate-500 mt-1">Download a completely compiled CSV copy of all logged meals, calories, macros, and hydration intakes.</p>
                    <a
                      href="/api/export"
                      download="healthtracker_data.csv"
                      className="mt-3.5 inline-flex items-center justify-center space-x-1.5 w-full py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export Logs (CSV)</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
