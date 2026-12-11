import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Wifi, LogOut, Clock, Database, Calendar, ChevronRight, UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";

interface Profile {
  phone_number: string;
}

interface ActiveSubscription {
  id: string;
  status: string;
  expires_at: string;
  data_used_mb: number;
  plan: {
    name: string;
    type: string;
    duration_hours: number | null;
    data_mb: number | null;
  };
}

const Dashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activeSubscription, setActiveSubscription] = useState<ActiveSubscription | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }

      setUserId(session.user.id);
      await loadUserData(session.user.id);
    };

    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        navigate("/auth");
      } else {
        setUserId(session.user.id);
        loadUserData(session.user.id);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const loadUserData = async (uid: string) => {
    try {
      // Load profile
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", uid)
        .single();

      if (profileError) throw profileError;
      setProfile(profileData);

      // Load active subscription
      const { data: subData, error: subError } = await supabase
        .from("subscriptions")
        .select(`
          *,
          plan:plans(*)
        `)
        .eq("user_id", uid)
        .eq("status", "completed")
        .gte("expires_at", new Date().toISOString())
        .order("expires_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (subError && subError.code !== "PGRST116") throw subError;
      setActiveSubscription(subData);
    } catch (error: any) {
      toast.error(error.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("Logged out successfully");
    navigate("/auth");
  };

  const formatTimeRemaining = (expiresAt: string) => {
    const now = new Date();
    const expiry = new Date(expiresAt);
    const diff = expiry.getTime() - now.getTime();
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    
    if (days > 0) return `${days} day${days > 1 ? 's' : ''} remaining`;
    if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} remaining`;
    return "Expiring soon";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-muted via-background to-muted flex items-center justify-center">
        <div className="text-center">
          <Wifi className="w-12 h-12 text-primary animate-pulse mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-muted via-background to-muted">
      {/* Header */}
      <header className="bg-gradient-to-r from-primary to-secondary py-6 px-4 shadow-strong">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-white/10 backdrop-blur-sm p-3 rounded-xl">
              <Wifi className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Jamii Net</h1>
              <p className="text-sm text-white/80">{profile?.phone_number}</p>
            </div>
          </div>
          <Button
            onClick={handleLogout}
            variant="ghost"
            size="sm"
            className="text-white hover:bg-white/20"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        {/* Connection Status */}
        <Card className="border-2 border-secondary/20 shadow-medium">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Wifi className="w-5 h-5 text-secondary" />
                  Connection Status
                </CardTitle>
                <CardDescription>Your current internet access</CardDescription>
              </div>
              {activeSubscription ? (
                <Badge className="bg-gradient-to-r from-secondary to-green-500 text-white border-0">
                  Active
                </Badge>
              ) : (
                <Badge variant="destructive">No Active Plan</Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeSubscription ? (
              <>
                <div className="p-4 bg-gradient-to-r from-secondary/10 to-primary/10 rounded-lg border-2 border-secondary/20">
                  <h3 className="font-bold text-lg mb-2">{activeSubscription.plan.name}</h3>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-muted-foreground" />
                      <span>{formatTimeRemaining(activeSubscription.expires_at)}</span>
                    </div>
                    {activeSubscription.plan.data_mb && (
                      <div className="flex items-center gap-2">
                        <Database className="w-4 h-4 text-muted-foreground" />
                        <span>
                          {activeSubscription.data_used_mb} / {activeSubscription.plan.data_mb} MB used
                        </span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-muted-foreground" />
                      <span>Expires: {new Date(activeSubscription.expires_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
                
                <div className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg">
                  ✓ Auto-reconnect enabled on all Jamii Net hotspots
                </div>
              </>
            ) : (
              <div className="text-center py-8">
                <p className="text-muted-foreground mb-4">You don't have an active plan</p>
                <Button
                  onClick={() => navigate("/plans")}
                  className="bg-gradient-to-r from-primary to-secondary text-white"
                >
                  Choose a Plan
                  <ChevronRight className="ml-2 w-4 h-4" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="grid md:grid-cols-2 gap-4">
          <Card className="hover:shadow-medium transition-shadow cursor-pointer" onClick={() => navigate("/plans")}>
            <CardHeader>
              <CardTitle className="text-lg">Browse Plans</CardTitle>
              <CardDescription>View all available data and time plans</CardDescription>
            </CardHeader>
          </Card>
          
          <Card className="hover:shadow-medium transition-shadow cursor-pointer border-2 border-accent/30 bg-gradient-to-br from-accent/5 to-secondary/5" onClick={() => navigate("/food-orders")}>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <UtensilsCrossed className="w-5 h-5 text-accent" />
                Order Food
              </CardTitle>
              <CardDescription>Browse menus and order food for delivery</CardDescription>
            </CardHeader>
          </Card>
          
          <Card className="hover:shadow-medium transition-shadow cursor-pointer">
            <CardHeader>
              <CardTitle className="text-lg">Payment History</CardTitle>
              <CardDescription>View your past transactions</CardDescription>
            </CardHeader>
          </Card>
        </div>

        {/* Support Info */}
        <Card className="bg-gradient-to-r from-primary/5 to-secondary/5 border-2 border-primary/10">
          <CardHeader>
            <CardTitle className="text-base">Need Help?</CardTitle>
            <CardDescription>
              Contact support: +255 XXX XXX XXX<br />
              Email: support@jamii-net.co.tz
            </CardDescription>
          </CardHeader>
        </Card>
      </main>
    </div>
  );
};

export default Dashboard;
