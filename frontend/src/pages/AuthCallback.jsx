import { useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Auth storage helpers
const setAuthToken = (token) => localStorage.setItem('session_token', token);
const setStoredUser = (user) => localStorage.setItem('auth_user', JSON.stringify(user));

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
export default function AuthCallback() {
  const navigate = useNavigate();
  const location = useLocation();
  const hasProcessed = useRef(false);

  useEffect(() => {
    // Use useRef to prevent double processing in StrictMode
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processAuth = async () => {
      try {
        // Extract session_id from URL fragment
        const hash = window.location.hash;
        const params = new URLSearchParams(hash.substring(1));
        const sessionId = params.get("session_id");

        if (!sessionId) {
          toast.error("Authentication failed: No session ID");
          navigate("/");
          return;
        }

        // First, get user data from Emergent auth
        const sessionResponse = await axios.get(
          "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
          { headers: { "X-Session-ID": sessionId } }
        );
        
        if (!sessionResponse.data.session_token) {
          throw new Error("No session token received");
        }
        
        // Store the session token from Emergent auth
        setAuthToken(sessionResponse.data.session_token);

        // Exchange session_id for session on our backend
        const response = await axios.post(
          `${API}/auth/session`,
          { session_id: sessionId },
          { withCredentials: true }
        );

        if (response.data.user_id) {
          setStoredUser(response.data);
          
          toast.success(`Welcome, ${response.data.name}!`);
          // Clear the URL hash first
          window.history.replaceState(null, '', '/dashboard');
          // Navigate to dashboard with user data to skip auth check
          navigate("/dashboard", { 
            replace: true,
            state: { user: response.data }
          });
        } else {
          throw new Error("Invalid response");
        }
      } catch (error) {
        console.error("Auth callback error:", error);
        toast.error("Authentication failed. Please try again.");
        navigate("/");
      }
    };

    processAuth();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center">
      <div className="text-center space-y-4">
        <div className="w-12 h-12 border-2 border-[#00FF94] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-[#A1A1AA] font-mono">Completing authentication...</p>
      </div>
    </div>
  );
}
