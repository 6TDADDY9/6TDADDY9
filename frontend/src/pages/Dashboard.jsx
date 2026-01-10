import { useState, useEffect } from "react";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  MagnifyingGlass,
  CurrencyBtc,
  Images,
  Wallet,
  Shield,
  SignOut,
  Scan,
  ChartLine,
  Clock,
  Funnel,
  CaretDown,
  Envelope,
  Robot,
  Spinner,
  Warning,
  CheckCircle,
  List,
  SquaresFour,
  CalendarBlank,
  Export,
  Check,
  X,
  NotePencil,
  Trophy
} from "@phosphor-icons/react";
import { Textarea } from "@/components/ui/textarea";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Helper to get auth token from localStorage
const getAuthToken = () => localStorage.getItem('session_token');
const setAuthToken = (token) => localStorage.setItem('session_token', token);
const clearAuthToken = () => localStorage.removeItem('session_token');
const getStoredUser = () => {
  const user = localStorage.getItem('auth_user');
  return user ? JSON.parse(user) : null;
};
const setStoredUser = (user) => localStorage.setItem('auth_user', JSON.stringify(user));
const clearStoredUser = () => localStorage.removeItem('auth_user');

// Create axios instance with auth header
const apiClient = axios.create({
  baseURL: API,
});

apiClient.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const CATEGORY_CONFIG = {
  mining: { 
    icon: CurrencyBtc, 
    color: "#00FF94", 
    label: "Mining",
    bgClass: "bg-category-mining",
    textClass: "category-mining"
  },
  nft: { 
    icon: Images, 
    color: "#6E56CF", 
    label: "NFT",
    bgClass: "bg-category-nft",
    textClass: "category-nft"
  },
  exchange: { 
    icon: Wallet, 
    color: "#FFB000", 
    label: "Exchange",
    bgClass: "bg-category-exchange",
    textClass: "category-exchange"
  },
  wallet: { 
    icon: Shield, 
    color: "#3B82F6", 
    label: "Wallet",
    bgClass: "bg-category-wallet",
    textClass: "category-wallet"
  },
  other: { 
    icon: Envelope, 
    color: "#A1A1AA", 
    label: "Other",
    bgClass: "bg-category-other",
    textClass: "category-other"
  }
};

export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { view } = useParams();
  
  const [user, setUser] = useState(location.state?.user || null);
  const [isAuthenticated, setIsAuthenticated] = useState(location.state?.user ? true : null);
  const [emails, setEmails] = useState([]);
  const [stats, setStats] = useState(null);
  const [platforms, setPlatforms] = useState([]);
  const [timeline, setTimeline] = useState({});
  const [scanStatus, setScanStatus] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedPlatform, setSelectedPlatform] = useState(null);
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [currentView, setCurrentView] = useState(view || "overview");

  // Check authentication
  useEffect(() => {
    // If user passed via state (from auth callback), use it immediately
    if (location.state?.user) {
      setUser(location.state.user);
      setIsAuthenticated(true);
      return;
    }

    // Check for stored user first - trust localStorage for initial render
    const storedUser = getStoredUser();
    const token = getAuthToken();
    
    if (storedUser && token) {
      // Trust localStorage and verify in background
      setUser(storedUser);
      setIsAuthenticated(true);
      
      // Verify token in background (don't redirect on failure - just log out gracefully)
      apiClient.get('/auth/me')
        .then(response => {
          if (response.data.user_id) {
            setStoredUser(response.data);
            setUser(response.data);
          }
        })
        .catch(error => {
          console.log("Background auth verification failed, keeping session");
        });
      return;
    }

    // No stored auth, redirect to login
    setIsAuthenticated(false);
    navigate("/", { replace: true });
  }, [navigate, location.state]);

  // Load data after authentication
  useEffect(() => {
    if (isAuthenticated) {
      loadData();
    }
  }, [isAuthenticated]);

  // Update current view from URL
  useEffect(() => {
    if (view) {
      setCurrentView(view);
      if (["mining", "nft", "exchange", "wallet"].includes(view)) {
        setSelectedCategory(view);
      }
    }
  }, [view]);

  const loadData = async () => {
    try {
      const [emailsRes, statsRes, platformsRes, timelineRes, scanRes] = await Promise.all([
        apiClient.get('/emails'),
        apiClient.get('/stats'),
        apiClient.get('/platforms'),
        apiClient.get('/timeline'),
        apiClient.get('/scan/latest')
      ]);
      
      setEmails(emailsRes.data);
      setStats(statsRes.data);
      setPlatforms(platformsRes.data);
      setTimeline(timelineRes.data);
      setScanStatus(scanRes.data);
    } catch (error) {
      console.error("Error loading data:", error);
    }
  };

  const handleStartScan = async () => {
    try {
      setIsScanning(true);
      const response = await apiClient.post('/scan/start');
      toast.success("Scan started! This may take a few moments...");
      
      // Poll for scan status
      const pollScan = async () => {
        const statusRes = await apiClient.get(`/scan/status/${response.data.scan_id}`);
        setScanStatus(statusRes.data);
        
        if (statusRes.data.status === "scanning") {
          setTimeout(pollScan, 1000);
        } else {
          setIsScanning(false);
          if (statusRes.data.status === "completed") {
            toast.success(`Scan complete! Found ${statusRes.data.crypto_emails_found} crypto-related emails.`);
            loadData();
          } else {
            toast.error("Scan failed. Please try again.");
          }
        }
      };
      pollScan();
    } catch (error) {
      setIsScanning(false);
      toast.error("Failed to start scan");
    }
  };

  const handleLogout = async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch (error) {
      // Ignore errors
    }
    clearAuthToken();
    clearStoredUser();
    navigate("/");
  };

  const handleViewEmail = async (email) => {
    setSelectedEmail(email);
    
    // Generate AI summary if not already present
    if (!email.ai_summary) {
      setIsLoadingSummary(true);
      try {
        const response = await apiClient.post(`/emails/${email.email_id}/summarize`);
        setSelectedEmail({ ...email, ai_summary: response.data.summary });
        // Update in emails list
        setEmails(prev => prev.map(e => 
          e.email_id === email.email_id ? { ...e, ai_summary: response.data.summary } : e
        ));
      } catch (error) {
        console.error("Summary error:", error);
      } finally {
        setIsLoadingSummary(false);
      }
    }
  };

  const handleToggleRecovered = async (email, e) => {
    e?.stopPropagation();
    try {
      const endpoint = email.is_recovered 
        ? `/emails/${email.email_id}/unmark-recover`
        : `/emails/${email.email_id}/recover`;
      
      await apiClient.post(endpoint);
      
      // Update local state
      const updatedEmail = { ...email, is_recovered: !email.is_recovered };
      setEmails(prev => prev.map(e => 
        e.email_id === email.email_id ? updatedEmail : e
      ));
      if (selectedEmail?.email_id === email.email_id) {
        setSelectedEmail(updatedEmail);
      }
      
      toast.success(email.is_recovered ? "Unmarked as recovered" : "Marked as recovered! 🎉");
      loadData(); // Refresh stats
    } catch (error) {
      toast.error("Failed to update recovery status");
    }
  };

  const handleExport = async (format) => {
    try {
      const token = getAuthToken();
      window.open(`${API}/export/${format}?token=${token}`, '_blank');
      toast.success(`Exporting as ${format.toUpperCase()}...`);
    } catch (error) {
      toast.error("Export failed");
    }
  };

  const filteredEmails = emails.filter(email => {
    if (selectedCategory !== "all" && email.category !== selectedCategory) return false;
    if (selectedPlatform && email.platform !== selectedPlatform) return false;
    return true;
  });

  if (isAuthenticated === null) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#00FF94] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] flex">
      {/* Sidebar */}
      <aside className="w-64 border-r border-white/10 bg-[#0A0A0A] flex flex-col">
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#00FF94]/10 flex items-center justify-center">
              <MagnifyingGlass size={24} weight="bold" className="text-[#00FF94]" />
            </div>
            <span className="font-mono text-lg font-semibold">CryptoRecovery</span>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <NavItem 
            icon={<ChartLine size={20} weight="duotone" />}
            label="Overview"
            active={currentView === "overview"}
            onClick={() => { setCurrentView("overview"); setSelectedCategory("all"); navigate("/dashboard"); }}
            data-testid="nav-overview"
          />
          <NavItem 
            icon={<CurrencyBtc size={20} weight="duotone" />}
            label="Mining"
            active={currentView === "mining"}
            onClick={() => { setCurrentView("mining"); setSelectedCategory("mining"); navigate("/dashboard/mining"); }}
            count={stats?.categories?.mining}
            color="#00FF94"
            data-testid="nav-mining"
          />
          <NavItem 
            icon={<Images size={20} weight="duotone" />}
            label="NFTs"
            active={currentView === "nft"}
            onClick={() => { setCurrentView("nft"); setSelectedCategory("nft"); navigate("/dashboard/nft"); }}
            count={stats?.categories?.nft}
            color="#6E56CF"
            data-testid="nav-nft"
          />
          <NavItem 
            icon={<Wallet size={20} weight="duotone" />}
            label="Exchanges"
            active={currentView === "exchange"}
            onClick={() => { setCurrentView("exchange"); setSelectedCategory("exchange"); navigate("/dashboard/exchange"); }}
            count={stats?.categories?.exchange}
            color="#FFB000"
            data-testid="nav-exchange"
          />
          <NavItem 
            icon={<Shield size={20} weight="duotone" />}
            label="Wallets"
            active={currentView === "wallet"}
            onClick={() => { setCurrentView("wallet"); setSelectedCategory("wallet"); navigate("/dashboard/wallet"); }}
            count={stats?.categories?.wallet}
            color="#3B82F6"
            data-testid="nav-wallet"
          />
          <NavItem 
            icon={<Clock size={20} weight="duotone" />}
            label="Timeline"
            active={currentView === "timeline"}
            onClick={() => { setCurrentView("timeline"); setSelectedCategory("all"); navigate("/dashboard/timeline"); }}
            data-testid="nav-timeline"
          />
        </nav>

        {/* User section */}
        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3 mb-4">
            {user?.picture ? (
              <img src={user.picture} alt="" className="w-10 h-10 rounded-full" />
            ) : (
              <div className="w-10 h-10 rounded-full bg-[#27272A] flex items-center justify-center">
                <span className="text-sm font-mono">{user?.name?.[0]}</span>
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.name}</p>
              <p className="text-xs text-[#A1A1AA] truncate">{user?.email}</p>
            </div>
          </div>
          <Button
            data-testid="logout-btn"
            variant="ghost"
            className="w-full justify-start text-[#A1A1AA] hover:text-white hover:bg-white/5"
            onClick={handleLogout}
          >
            <SignOut size={18} className="mr-2" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-hidden">
        {/* Top bar */}
        <header className="h-16 border-b border-white/10 bg-[#0A0A0A] flex items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <h1 className="font-mono text-xl font-semibold capitalize">
              {currentView === "overview" ? "Dashboard" : currentView}
            </h1>
            {stats && (
              <Badge variant="outline" className="border-[#00FF94]/30 text-[#00FF94]">
                {stats.total_emails} emails found
              </Badge>
            )}
          </div>
          
          <div className="flex items-center gap-3">
            {/* Export dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2 border-white/10 bg-transparent" data-testid="export-btn">
                  <Export size={18} />
                  Export
                  <CaretDown size={14} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="bg-[#0A0A0A] border-white/10">
                <DropdownMenuItem onClick={() => handleExport('csv')}>
                  Export as CSV
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport('json')}>
                  Export as JSON
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Platform filter */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2 border-white/10 bg-transparent">
                  <Funnel size={18} />
                  {selectedPlatform || "All Platforms"}
                  <CaretDown size={14} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="bg-[#0A0A0A] border-white/10">
                <DropdownMenuItem onClick={() => setSelectedPlatform(null)}>
                  All Platforms
                </DropdownMenuItem>
                {platforms.map(platform => (
                  <DropdownMenuItem key={platform} onClick={() => setSelectedPlatform(platform)}>
                    {platform}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Scan button */}
            <Button
              data-testid="scan-btn"
              onClick={handleStartScan}
              disabled={isScanning}
              className="bg-[#00FF94] hover:bg-[#00FF94]/90 text-black font-semibold gap-2"
            >
              {isScanning ? (
                <>
                  <Spinner size={18} className="animate-spin" />
                  Scanning...
                </>
              ) : (
                <>
                  <Scan size={18} />
                  Scan Gmail
                </>
              )}
            </Button>
          </div>
        </header>

        {/* Content area */}
        <ScrollArea className="h-[calc(100vh-64px)]">
          <div className="p-6">
            {/* Scan progress */}
            {isScanning && scanStatus && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card rounded-xl p-4 mb-6"
              >
                <div className="flex items-center gap-4">
                  <Spinner size={24} className="text-[#00FF94] animate-spin" />
                  <div className="flex-1">
                    <p className="font-mono text-sm">Scanning emails...</p>
                    <div className="mt-2 h-2 bg-white/10 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-[#00FF94] transition-all duration-300"
                        style={{ width: `${(scanStatus.processed_emails / scanStatus.total_emails) * 100}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-[#A1A1AA]">
                      {scanStatus.processed_emails} / {scanStatus.total_emails} processed • {scanStatus.crypto_emails_found} crypto emails found
                    </p>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Overview stats */}
            {currentView === "overview" && stats && (
              <>
                {/* Recovery Progress Card */}
                {stats.total_emails > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="glass-card rounded-xl p-6 mb-6"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="p-3 rounded-lg bg-[#FFB000]/15">
                          <Trophy size={24} weight="duotone" className="text-[#FFB000]" />
                        </div>
                        <div>
                          <h3 className="font-mono font-semibold">Recovery Progress</h3>
                          <p className="text-sm text-[#A1A1AA]">Track your account recovery journey</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-3xl font-mono font-bold text-[#00FF94]">{stats.recovery_percentage}%</p>
                        <p className="text-sm text-[#A1A1AA]">{stats.recovered_count} of {stats.total_emails} recovered</p>
                      </div>
                    </div>
                    <div className="h-3 bg-white/10 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${stats.recovery_percentage}%` }}
                        transition={{ duration: 0.5, ease: "easeOut" }}
                        className="h-full bg-gradient-to-r from-[#00FF94] to-[#FFB000] rounded-full"
                      />
                    </div>
                  </motion.div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                  <StatCard
                    icon={<CurrencyBtc size={24} weight="duotone" />}
                    label="Mining"
                    value={stats.categories.mining}
                    color="#00FF94"
                  />
                  <StatCard
                    icon={<Images size={24} weight="duotone" />}
                    label="NFTs"
                    value={stats.categories.nft}
                    color="#6E56CF"
                  />
                  <StatCard
                    icon={<Wallet size={24} weight="duotone" />}
                    label="Exchanges"
                    value={stats.categories.exchange}
                    color="#FFB000"
                  />
                  <StatCard
                    icon={<Shield size={24} weight="duotone" />}
                    label="Wallets"
                    value={stats.categories.wallet}
                    color="#3B82F6"
                  />
                </div>
              </>
            )}

            {/* Platform summary */}
            {currentView === "overview" && stats && Object.keys(stats.by_platform).length > 0 && (
              <div className="mb-8">
                <h2 className="font-mono text-lg font-semibold mb-4">Platforms Detected</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                  {Object.entries(stats.by_platform).map(([platform, count]) => (
                    <motion.div
                      key={platform}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="glass-card rounded-lg p-4 cursor-pointer hover:border-white/20 transition-all"
                      onClick={() => setSelectedPlatform(platform)}
                    >
                      <p className="font-mono text-sm text-[#A1A1AA]">{platform}</p>
                      <p className="text-2xl font-mono font-semibold mt-1">{count}</p>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* Timeline view */}
            {currentView === "timeline" && (
              <TimelineView timeline={timeline} onEmailClick={handleViewEmail} />
            )}

            {/* Email list */}
            {currentView !== "timeline" && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-mono text-lg font-semibold">
                    {selectedCategory === "all" ? "All Emails" : `${CATEGORY_CONFIG[selectedCategory]?.label} Emails`}
                  </h2>
                  <span className="text-sm text-[#A1A1AA]">{filteredEmails.length} results</span>
                </div>

                {filteredEmails.length === 0 ? (
                  <div className="glass-card rounded-xl p-12 text-center">
                    <Envelope size={48} weight="duotone" className="mx-auto text-[#A1A1AA] mb-4" />
                    <p className="text-[#A1A1AA]">No crypto emails found yet.</p>
                    <p className="text-sm text-[#A1A1AA] mt-2">Click "Scan Gmail" to search your inbox.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredEmails.map((email, index) => (
                      <EmailCard 
                        key={email.email_id} 
                        email={email} 
                        index={index}
                        onClick={() => handleViewEmail(email)}
                        onToggleRecovered={(e) => handleToggleRecovered(email, e)}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </ScrollArea>
      </main>

      {/* Email detail modal */}
      <Dialog open={!!selectedEmail} onOpenChange={() => setSelectedEmail(null)}>
        <DialogContent className="bg-[#0A0A0A] border-white/10 max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-mono text-lg pr-8">
              {selectedEmail?.subject}
            </DialogTitle>
          </DialogHeader>
          
          {selectedEmail && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <CategoryBadge category={selectedEmail.category} />
                {selectedEmail.platform && (
                  <Badge variant="outline" className="border-white/20">
                    {selectedEmail.platform}
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-[#A1A1AA]">From</p>
                  <p className="font-mono">{selectedEmail.sender}</p>
                  <p className="text-xs text-[#A1A1AA]">{selectedEmail.sender_email}</p>
                </div>
                <div>
                  <p className="text-[#A1A1AA]">Date</p>
                  <p className="font-mono">
                    {new Date(selectedEmail.date).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </p>
                </div>
              </div>

              <div className="bg-[#050505] rounded-lg p-4 border border-white/10">
                <p className="text-sm">{selectedEmail.snippet}</p>
              </div>

              {/* AI Summary */}
              <div className="bg-[#00FF94]/5 rounded-lg p-4 border border-[#00FF94]/20">
                <div className="flex items-center gap-2 mb-3">
                  <Robot size={20} weight="duotone" className="text-[#00FF94]" />
                  <span className="font-mono text-sm text-[#00FF94]">AI Analysis</span>
                </div>
                
                {isLoadingSummary ? (
                  <div className="flex items-center gap-2 text-[#A1A1AA]">
                    <Spinner size={16} className="animate-spin" />
                    <span className="text-sm">Generating summary...</span>
                  </div>
                ) : selectedEmail.ai_summary ? (
                  <p className="text-sm whitespace-pre-wrap font-mono leading-relaxed">
                    {selectedEmail.ai_summary}
                  </p>
                ) : (
                  <p className="text-sm text-[#A1A1AA]">
                    Summary will be generated automatically...
                  </p>
                )}
              </div>

              {/* Recovery Actions */}
              <div className="flex items-center gap-3 pt-2">
                <Button
                  data-testid="toggle-recovered-btn"
                  onClick={() => handleToggleRecovered(selectedEmail)}
                  className={selectedEmail.is_recovered 
                    ? "bg-[#00FF94]/20 text-[#00FF94] hover:bg-[#00FF94]/30 border border-[#00FF94]/30" 
                    : "bg-white/10 hover:bg-white/20 border border-white/20"
                  }
                >
                  {selectedEmail.is_recovered ? (
                    <>
                      <CheckCircle size={18} weight="fill" className="mr-2" />
                      Recovered!
                    </>
                  ) : (
                    <>
                      <Check size={18} className="mr-2" />
                      Mark as Recovered
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Sub-components
function NavItem({ icon, label, active, onClick, count, color, ...props }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
        active 
          ? "bg-white/10 text-white" 
          : "text-[#A1A1AA] hover:text-white hover:bg-white/5"
      }`}
      {...props}
    >
      <span style={{ color: active && color ? color : undefined }}>{icon}</span>
      <span className="flex-1 text-left text-sm">{label}</span>
      {count !== undefined && count > 0 && (
        <span 
          className="text-xs px-2 py-0.5 rounded-full"
          style={{ backgroundColor: `${color}20`, color }}
        >
          {count}
        </span>
      )}
    </button>
  );
}

function StatCard({ icon, label, value, color }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-card rounded-xl p-5"
    >
      <div className="flex items-center gap-3">
        <div 
          className="p-3 rounded-lg"
          style={{ backgroundColor: `${color}15` }}
        >
          <span style={{ color }}>{icon}</span>
        </div>
        <div>
          <p className="text-sm text-[#A1A1AA]">{label}</p>
          <p className="text-2xl font-mono font-semibold" style={{ color }}>
            {value}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

function EmailCard({ email, index, onClick, onToggleRecovered }) {
  const config = CATEGORY_CONFIG[email.category] || CATEGORY_CONFIG.other;
  const Icon = config.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      onClick={onClick}
      className={`glass-card rounded-lg p-4 cursor-pointer hover:border-white/20 transition-all group ${
        email.is_recovered ? 'border-[#00FF94]/30 bg-[#00FF94]/5' : ''
      }`}
      data-testid={`email-card-${email.email_id}`}
    >
      <div className="flex items-start gap-4">
        <div 
          className="p-2.5 rounded-lg shrink-0 relative"
          style={{ backgroundColor: `${config.color}15` }}
        >
          <Icon size={20} weight="duotone" style={{ color: config.color }} />
          {email.is_recovered && (
            <div className="absolute -top-1 -right-1 w-4 h-4 bg-[#00FF94] rounded-full flex items-center justify-center">
              <Check size={10} weight="bold" className="text-black" />
            </div>
          )}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-sm font-medium truncate">
              {email.platform || email.sender}
            </span>
            <CategoryBadge category={email.category} small />
            {email.is_recovered && (
              <span className="text-xs px-2 py-0.5 rounded bg-[#00FF94]/20 text-[#00FF94]">
                Recovered
              </span>
            )}
          </div>
          <p className="text-sm text-white/90 truncate mb-1">{email.subject}</p>
          <p className="text-xs text-[#A1A1AA] truncate">{email.snippet}</p>
        </div>

        <div className="text-right shrink-0 flex flex-col items-end gap-2">
          <p className="text-xs text-[#A1A1AA] font-mono">
            {new Date(email.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })}
          </p>
          <div className="flex items-center gap-2">
            {email.ai_summary && (
              <Robot size={14} className="text-[#00FF94]" />
            )}
            <button
              onClick={onToggleRecovered}
              className={`p-1.5 rounded transition-all opacity-0 group-hover:opacity-100 ${
                email.is_recovered 
                  ? 'bg-[#00FF94]/20 text-[#00FF94]' 
                  : 'bg-white/10 text-white/60 hover:text-white'
              }`}
              title={email.is_recovered ? "Unmark as recovered" : "Mark as recovered"}
            >
              {email.is_recovered ? <CheckCircle size={16} weight="fill" /> : <Check size={16} />}
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function CategoryBadge({ category, small }) {
  const config = CATEGORY_CONFIG[category] || CATEGORY_CONFIG.other;
  
  return (
    <span 
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono ${config.bgClass} ${config.textClass}`}
    >
      {config.label}
    </span>
  );
}

function TimelineView({ timeline, onEmailClick }) {
  const sortedMonths = Object.keys(timeline).sort().reverse();

  if (sortedMonths.length === 0) {
    return (
      <div className="glass-card rounded-xl p-12 text-center">
        <CalendarBlank size={48} weight="duotone" className="mx-auto text-[#A1A1AA] mb-4" />
        <p className="text-[#A1A1AA]">No timeline data available.</p>
        <p className="text-sm text-[#A1A1AA] mt-2">Scan your Gmail to see your crypto email history.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {sortedMonths.map(month => {
        const [year, monthNum] = month.split('-');
        const monthName = new Date(parseInt(year), parseInt(monthNum) - 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        
        return (
          <div key={month}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-3 h-3 rounded-full bg-[#00FF94]" />
              <h3 className="font-mono text-lg font-semibold">{monthName}</h3>
              <span className="text-sm text-[#A1A1AA]">{timeline[month].length} emails</span>
            </div>
            
            <div className="ml-6 pl-6 border-l border-white/10 space-y-3">
              {timeline[month].map(email => (
                <EmailCard 
                  key={email.email_id} 
                  email={email}
                  index={0}
                  onClick={() => onEmailClick(email)}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
