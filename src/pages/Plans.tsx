import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Check, Clock, Database } from "lucide-react";
import { toast } from "sonner";

interface Plan {
  id: string;
  name: string;
  type: string;
  price: number;
  duration_hours: number | null;
  data_mb: number | null;
  description: string;
}

const Plans = () => {
  const navigate = useNavigate();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }
      setUserId(session.user.id);
      await loadPlans();
    };

    checkAuth();
  }, [navigate]);

  const loadPlans = async () => {
    try {
      const { data, error } = await supabase
        .from("plans")
        .select("*")
        .eq("is_active", true)
        .order("price", { ascending: true });

      if (error) throw error;
      setPlans(data || []);
    } catch (error: any) {
      toast.error(error.message || "Failed to load plans");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPlan = (planId: string) => {
    navigate(`/payment?plan=${planId}`);
  };

  const getPlanIcon = (type: string) => {
    if (type === "data") return <Database className="w-5 h-5" />;
    return <Clock className="w-5 h-5" />;
  };

  const getPlanTypeColor = (type: string) => {
    switch (type) {
      case "daily": return "bg-blue-500";
      case "weekly": return "bg-purple-500";
      case "monthly": return "bg-green-500";
      case "data": return "bg-orange-500";
      default: return "bg-gray-500";
    }
  };

  const formatPrice = (price: number) => {
    return `TZS ${price.toLocaleString()}`;
  };

  const formatDuration = (hours: number | null) => {
    if (!hours) return null;
    if (hours === 24) return "24 Hours";
    if (hours === 168) return "7 Days";
    if (hours === 720) return "30 Days";
    return `${hours} Hours`;
  };

  const formatData = (mb: number | null) => {
    if (!mb) return null;
    if (mb >= 1024) return `${(mb / 1024).toFixed(0)}GB`;
    return `${mb}MB`;
  };

  // Group plans by category
  const dataPlans = plans.filter(plan => plan.type === "data");
  const timePlans = plans.filter(plan => plan.type !== "data");

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-muted via-background to-muted flex items-center justify-center">
        <p className="text-muted-foreground">Loading plans...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-muted via-background to-muted">
      {/* Header */}
      <header className="bg-gradient-to-r from-primary to-secondary py-6 px-4 shadow-strong">
        <div className="max-w-4xl mx-auto">
          <Button
            onClick={() => navigate("/dashboard")}
            variant="ghost"
            size="sm"
            className="text-white hover:bg-white/20 mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
          <h1 className="text-2xl font-bold text-white">Choose Your Plan</h1>
          <p className="text-white/80">Select the best plan for your internet needs</p>
        </div>
      </header>

      {/* Plans Grid */}
      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Data Bundle Plans Section */}
        {dataPlans.length > 0 && (
          <div className="mb-12">
            <div className="flex items-center gap-3 mb-6">
              <Database className="w-6 h-6 text-primary" />
              <h2 className="text-2xl font-bold text-foreground">Data Bundles</h2>
            </div>
            <p className="text-muted-foreground mb-6">Pay for what you use - perfect for controlled data usage</p>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {dataPlans.map((plan) => (
                <Card 
                  key={plan.id} 
                  className="hover:shadow-strong transition-all duration-300 border-2 hover:border-primary/50 flex flex-col"
                >
                  <CardHeader>
                    <div className="flex items-start justify-between mb-3">
                      <div className="p-3 rounded-xl bg-gradient-to-br from-primary to-secondary text-white">
                        <Database className="w-5 h-5" />
                      </div>
                      <Badge className="bg-orange-500 text-white border-0">
                        {formatData(plan.data_mb)}
                      </Badge>
                    </div>
                    <CardTitle className="text-xl">{plan.name}</CardTitle>
                    <CardDescription>{plan.description}</CardDescription>
                  </CardHeader>
                  
                  <CardContent className="flex-1 flex flex-col">
                    <div className="mb-6">
                      <div className="text-3xl font-bold text-foreground mb-2">
                        {formatPrice(plan.price)}
                      </div>
                      
                      <div className="space-y-2 text-sm text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-secondary" />
                          <span>{formatData(plan.data_mb)} high-speed data</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-secondary" />
                          <span>Valid until data exhausted</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-secondary" />
                          <span>All Jamii Net hotspots</span>
                        </div>
                      </div>
                    </div>

                    <Button
                      onClick={() => handleSelectPlan(plan.id)}
                      className="w-full bg-gradient-to-r from-primary to-secondary text-white mt-auto"
                      size="lg"
                    >
                      Select Plan
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Time-Based Unlimited Plans Section */}
        {timePlans.length > 0 && (
          <div>
            <div className="flex items-center gap-3 mb-6">
              <Clock className="w-6 h-6 text-primary" />
              <h2 className="text-2xl font-bold text-foreground">Unlimited Time Plans</h2>
            </div>
            <p className="text-muted-foreground mb-6">Unlimited browsing for a fixed period - ideal for heavy users</p>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {timePlans.map((plan) => (
                <Card 
                  key={plan.id} 
                  className="hover:shadow-strong transition-all duration-300 border-2 hover:border-primary/50 flex flex-col relative overflow-hidden"
                >
                  {plan.type === 'monthly' && (
                    <div className="absolute top-4 right-4 bg-gradient-to-r from-yellow-400 to-orange-500 text-white text-xs font-bold px-3 py-1 rounded-full">
                      POPULAR
                    </div>
                  )}
                  <CardHeader>
                    <div className="flex items-start justify-between mb-3">
                      <div className="p-3 rounded-xl bg-gradient-to-br from-primary to-secondary text-white">
                        <Clock className="w-5 h-5" />
                      </div>
                      <Badge className={`${getPlanTypeColor(plan.type)} text-white border-0 capitalize`}>
                        {plan.type}
                      </Badge>
                    </div>
                    <CardTitle className="text-xl">{plan.name}</CardTitle>
                    <CardDescription>{plan.description}</CardDescription>
                  </CardHeader>
                  
                  <CardContent className="flex-1 flex flex-col">
                    <div className="mb-6">
                      <div className="text-3xl font-bold text-foreground mb-2">
                        {formatPrice(plan.price)}
                      </div>
                      
                      <div className="space-y-2 text-sm text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-secondary" />
                          <span>{formatDuration(plan.duration_hours)} validity</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-secondary" />
                          <span>Unlimited data usage</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-secondary" />
                          <span>Auto-reconnect enabled</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-secondary" />
                          <span>All Jamii Net hotspots</span>
                        </div>
                      </div>
                    </div>

                    <Button
                      onClick={() => handleSelectPlan(plan.id)}
                      className="w-full bg-gradient-to-r from-primary to-secondary text-white mt-auto"
                      size="lg"
                    >
                      Select Plan
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Payment Methods Info */}
        <Card className="mt-8 bg-gradient-to-r from-primary/5 to-secondary/5 border-2 border-primary/10">
          <CardHeader>
            <CardTitle className="text-base">Accepted Payment Methods</CardTitle>
            <CardDescription className="flex flex-wrap gap-2 mt-3">
              {["NMB Lipa Mkononi", "M-Pesa", "TigoPesa", "Airtel Money", "TTCL Pesa"].map((method) => (
                <Badge key={method} variant="secondary" className="text-xs">
                  {method}
                </Badge>
              ))}
            </CardDescription>
          </CardHeader>
        </Card>
      </main>
    </div>
  );
};

export default Plans;
