import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { 
  MagnifyingGlass, 
  Wallet, 
  CurrencyBtc, 
  Images, 
  ArrowRight, 
  Shield,
  GoogleLogo,
  Lightning,
  Database
} from "@phosphor-icons/react";
import axios from "axios";
import { API } from "@/App";

export default function Landing() {
  const navigate = useNavigate();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    // Check if already authenticated
    const checkAuth = async () => {
      try {
        const response = await axios.get(`${API}/auth/me`, {
          withCredentials: true
        });
        if (response.data.user_id) {
          navigate("/dashboard");
        }
      } catch (error) {
        // Not authenticated, stay on landing
      } finally {
        setIsCheckingAuth(false);
      }
    };
    checkAuth();
  }, [navigate]);

  const handleGoogleLogin = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + '/dashboard';
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  const features = [
    {
      icon: <CurrencyBtc size={32} weight="duotone" className="text-[#00FF94]" />,
      title: "Bitcoin Mining",
      description: "Detect emails from NiceHash, Genesis Mining, F2Pool, and 15+ mining platforms"
    },
    {
      icon: <Images size={32} weight="duotone" className="text-[#6E56CF]" />,
      title: "NFT Marketplaces",
      description: "Find OpenSea, Rarible, Foundation, and other NFT platform emails"
    },
    {
      icon: <Wallet size={32} weight="duotone" className="text-[#FFB000]" />,
      title: "Crypto Exchanges",
      description: "Locate Coinbase, Binance, Kraken, and 20+ exchange accounts"
    },
    {
      icon: <Shield size={32} weight="duotone" className="text-[#3B82F6]" />,
      title: "Hardware Wallets",
      description: "Track Ledger, Trezor, and other wallet correspondence"
    }
  ];

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#00FF94] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] relative overflow-hidden">
      {/* Background glow */}
      <div 
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(circle at 50% 30%, rgba(0, 255, 148, 0.08) 0%, rgba(5, 5, 5, 0) 50%)'
        }}
      />
      
      {/* Hero Section */}
      <header className="relative z-10 px-6 py-8">
        <nav className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#00FF94]/10 flex items-center justify-center">
              <MagnifyingGlass size={24} weight="bold" className="text-[#00FF94]" />
            </div>
            <span className="font-mono text-xl font-semibold tracking-tight">CryptoRecovery</span>
          </div>
        </nav>
      </header>

      <main className="relative z-10 px-6">
        {/* Hero Content */}
        <section className="max-w-7xl mx-auto pt-16 pb-24">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Left Column */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="space-y-8"
            >
              <div className="space-y-4">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00FF94]/10 text-[#00FF94] text-sm font-mono">
                  <Lightning size={16} weight="fill" />
                  AI-Powered Recovery Agent
                </span>
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-mono font-light tracking-tight leading-tight">
                  Recover Your
                  <span className="block text-[#00FF94] font-semibold">Crypto Accounts</span>
                </h1>
                <p className="text-lg text-[#A1A1AA] max-w-xl leading-relaxed">
                  Scan your Gmail to find all Bitcoin mining, NFT marketplace, and crypto exchange emails. 
                  Locate your forgotten accounts and recover your earnings.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-4">
                <Button 
                  data-testid="google-login-btn"
                  onClick={handleGoogleLogin}
                  className="bg-[#00FF94] hover:bg-[#00FF94]/90 text-black font-semibold px-8 py-6 text-lg gap-3"
                >
                  <GoogleLogo size={24} weight="bold" />
                  Sign in with Google
                  <ArrowRight size={20} />
                </Button>
              </div>

              <div className="flex items-center gap-8 pt-4">
                <div className="flex items-center gap-2 text-[#A1A1AA]">
                  <Shield size={20} weight="duotone" className="text-[#00FF94]" />
                  <span className="text-sm">Read-only access</span>
                </div>
                <div className="flex items-center gap-2 text-[#A1A1AA]">
                  <Database size={20} weight="duotone" className="text-[#00FF94]" />
                  <span className="text-sm">Secure & private</span>
                </div>
              </div>
            </motion.div>

            {/* Right Column - Feature Preview */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="relative"
            >
              <div className="glass-card rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-3 pb-4 border-b border-white/10">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500" />
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                  <span className="ml-4 text-sm text-[#A1A1AA] font-mono">scanning_results.log</span>
                </div>
                
                <div className="space-y-3 font-mono text-sm">
                  <div className="flex items-center gap-3 p-3 bg-[#00FF94]/5 rounded-lg border border-[#00FF94]/20">
                    <CurrencyBtc size={20} className="text-[#00FF94]" />
                    <span className="text-[#00FF94]">NiceHash</span>
                    <span className="text-[#A1A1AA] ml-auto">3 emails found</span>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-[#6E56CF]/5 rounded-lg border border-[#6E56CF]/20">
                    <Images size={20} className="text-[#6E56CF]" />
                    <span className="text-[#6E56CF]">OpenSea</span>
                    <span className="text-[#A1A1AA] ml-auto">2 emails found</span>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-[#FFB000]/5 rounded-lg border border-[#FFB000]/20">
                    <Wallet size={20} className="text-[#FFB000]" />
                    <span className="text-[#FFB000]">Coinbase</span>
                    <span className="text-[#A1A1AA] ml-auto">5 emails found</span>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-[#3B82F6]/5 rounded-lg border border-[#3B82F6]/20">
                    <Shield size={20} className="text-[#3B82F6]" />
                    <span className="text-[#3B82F6]">Ledger</span>
                    <span className="text-[#A1A1AA] ml-auto">1 email found</span>
                  </div>
                </div>
                
                <div className="pt-4 border-t border-white/10">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-[#A1A1AA]">Total accounts detected</span>
                    <span className="text-[#00FF94] font-semibold text-xl">11</span>
                  </div>
                </div>
              </div>
              
              {/* Decorative elements */}
              <div className="absolute -top-4 -right-4 w-32 h-32 bg-[#00FF94]/10 rounded-full blur-3xl" />
              <div className="absolute -bottom-4 -left-4 w-24 h-24 bg-[#6E56CF]/10 rounded-full blur-3xl" />
            </motion.div>
          </div>
        </section>

        {/* Features Grid */}
        <section className="max-w-7xl mx-auto py-24 border-t border-white/10">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl font-mono font-semibold mb-4">What We Detect</h2>
            <p className="text-[#A1A1AA] max-w-2xl mx-auto">
              Our AI scans your Gmail for emails from major cryptocurrency platforms and extracts account information
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.5 + index * 0.1 }}
                className="glass-card rounded-xl p-6 hover:border-white/20 transition-all duration-300 group"
              >
                <div className="mb-4 p-3 rounded-lg bg-white/5 w-fit group-hover:scale-110 transition-transform duration-300">
                  {feature.icon}
                </div>
                <h3 className="font-mono font-semibold mb-2">{feature.title}</h3>
                <p className="text-sm text-[#A1A1AA] leading-relaxed">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* CTA Section */}
        <section className="max-w-4xl mx-auto py-24 text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.8 }}
            className="glass-card rounded-2xl p-12 relative overflow-hidden"
          >
            <div 
              className="absolute inset-0 pointer-events-none"
              style={{
                background: 'radial-gradient(circle at 50% 50%, rgba(0, 255, 148, 0.05) 0%, transparent 70%)'
              }}
            />
            <h2 className="text-3xl font-mono font-semibold mb-4 relative z-10">
              Ready to Recover Your Accounts?
            </h2>
            <p className="text-[#A1A1AA] mb-8 max-w-xl mx-auto relative z-10">
              Sign in with Google to start scanning your emails. We only request read-only access and never store your email content.
            </p>
            <Button 
              data-testid="cta-google-login-btn"
              onClick={handleGoogleLogin}
              className="bg-[#00FF94] hover:bg-[#00FF94]/90 text-black font-semibold px-8 py-6 text-lg gap-3 relative z-10"
            >
              <GoogleLogo size={24} weight="bold" />
              Get Started Free
              <ArrowRight size={20} />
            </Button>
          </motion.div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 px-6 py-8 border-t border-white/10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <MagnifyingGlass size={20} weight="bold" className="text-[#00FF94]" />
            <span className="font-mono text-sm text-[#A1A1AA]">CryptoRecovery Agent</span>
          </div>
          <p className="text-sm text-[#A1A1AA]">
            Secure • Private • AI-Powered
          </p>
        </div>
      </footer>
    </div>
  );
}
