import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ArrowLeft, CreditCard, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

const phoneSchema = z.object({
  phone: z.string().regex(/^(\+255|0)[67]\d{8}$/, "Enter a valid Tanzanian phone number")
});

interface Plan {
  id: string;
  name: string;
  price: number;
  description: string;
  duration_hours: number | null;
  data_mb: number | null;
}

const paymentMethods = [
  { id: "nmblipatext", name: "NMB Lipa Mkononi", logo: "🏦" },
  { id: "mpesa", name: "M-Pesa", logo: "📱" },
  { id: "tigopesa", name: "TigoPesa", logo: "🐆" },
  { id: "airtelmoney", name: "Airtel Money", logo: "📞" },
  { id: "ttclpesa", name: "TTCL Pesa", logo: "💳" },
];

const Payment = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const planId = searchParams.get("plan");
  
  const [plan, setPlan] = useState<Plan | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [selectedMethod, setSelectedMethod] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth");
        return;
      }
      setUserId(session.user.id);
      
      if (planId) {
        await loadPlan(planId);
      } else {
        navigate("/plans");
      }
    };

    checkAuth();
  }, [navigate, planId]);

  const loadPlan = async (id: string) => {
    try {
      const { data, error } = await supabase
        .from("plans")
        .select("*")
        .eq("id", id)
        .eq("is_active", true)
        .single();

      if (error) throw error;
      setPlan(data);
    } catch (error: any) {
      toast.error("Plan not found");
      navigate("/plans");
    } finally {
      setLoadingPlan(false);
    }
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedMethod) {
      toast.error("Please select a payment method");
      return;
    }

    const validation = phoneSchema.safeParse({ phone: phoneNumber });
    if (!validation.success) {
      toast.error(validation.error.errors[0].message);
      return;
    }

    if (!plan || !userId) return;

    setLoading(true);

    try {
      // Create subscription
      const { data: subscription, error: subError } = await supabase
        .from("subscriptions")
        .insert({
          user_id: userId,
          plan_id: plan.id,
          status: "pending"
        })
        .select()
        .single();

      if (subError) throw subError;

      // Create payment record
      const { data: payment, error: payError } = await supabase
        .from("payments")
        .insert([{
          user_id: userId,
          subscription_id: subscription.id,
          amount: plan.price,
          payment_method: selectedMethod as any,
          status: "pending"
        }])
        .select()
        .single();

      if (payError) throw payError;

      // Process payment through secure backend function
      toast.info("Processing payment...");
      
      const { data: paymentResult, error: processError } = await supabase.functions.invoke(
        'process-payment',
        {
          body: {
            subscriptionId: subscription.id,
            paymentId: payment.id,
            phoneNumber: phoneNumber,
            amount: plan.price,
            paymentMethod: selectedMethod,
          },
        }
      );

      if (processError || !paymentResult?.success) {
        throw new Error(paymentResult?.error || processError?.message || 'Payment processing failed');
      }

      toast.success("Payment successful! You're now connected.");
      navigate("/dashboard");

    } catch (error: any) {
      toast.error(error.message || "Payment failed");
      setLoading(false);
    }
  };

  if (loadingPlan) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-muted via-background to-muted flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  if (!plan) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-muted via-background to-muted">
      {/* Header */}
      <header className="bg-gradient-to-r from-primary to-secondary py-6 px-4 shadow-strong">
        <div className="max-w-4xl mx-auto">
          <Button
            onClick={() => navigate("/plans")}
            variant="ghost"
            size="sm"
            className="text-white hover:bg-white/20 mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Plans
          </Button>
          <h1 className="text-2xl font-bold text-white">Complete Payment</h1>
          <p className="text-white/80">Choose your payment method and confirm</p>
        </div>
      </header>

      {/* Payment Form */}
      <main className="max-w-2xl mx-auto px-4 py-8">
        <div className="space-y-6">
          {/* Plan Summary */}
          <Card className="border-2 border-primary/20">
            <CardHeader>
              <CardTitle>Plan Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex justify-between items-center p-4 bg-gradient-to-r from-primary/10 to-secondary/10 rounded-lg">
                <div>
                  <h3 className="font-bold text-lg">{plan.name}</h3>
                  <p className="text-sm text-muted-foreground">{plan.description}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-primary">TZS {plan.price.toLocaleString()}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment Form */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-primary" />
                Payment Details
              </CardTitle>
              <CardDescription>Select your preferred mobile money option</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePayment} className="space-y-6">
                {/* Payment Method Selection */}
                <div className="space-y-3">
                  <Label className="text-base font-semibold">Payment Method</Label>
                  <RadioGroup value={selectedMethod} onValueChange={setSelectedMethod}>
                    {paymentMethods.map((method) => (
                      <div key={method.id} className="flex items-center space-x-3 p-3 border-2 rounded-lg hover:border-primary/50 transition-colors">
                        <RadioGroupItem value={method.id} id={method.id} />
                        <Label htmlFor={method.id} className="flex items-center gap-3 flex-1 cursor-pointer">
                          <span className="text-2xl">{method.logo}</span>
                          <span className="font-medium">{method.name}</span>
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                </div>

                {/* Phone Number */}
                <div className="space-y-2">
                  <Label htmlFor="payment-phone" className="text-base font-semibold">
                    Mobile Money Number
                  </Label>
                  <Input
                    id="payment-phone"
                    type="tel"
                    placeholder="+255712345678 or 0712345678"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    required
                    className="text-lg"
                    disabled={loading}
                  />
                  <p className="text-xs text-muted-foreground">
                    Enter the phone number linked to your mobile money account
                  </p>
                </div>

                {/* Submit Button */}
                <Button
                  type="submit"
                  className="w-full bg-gradient-to-r from-primary to-secondary text-white"
                  size="lg"
                  disabled={loading || !selectedMethod}
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 w-4 h-4 animate-spin" />
                      Processing Payment...
                    </>
                  ) : (
                    `Pay TZS ${plan.price.toLocaleString()}`
                  )}
                </Button>

                <p className="text-xs text-center text-muted-foreground">
                  You'll receive a prompt on your phone to confirm the payment
                </p>
              </form>
            </CardContent>
          </Card>

          {/* Security Info */}
          <div className="text-center text-sm text-muted-foreground space-y-1">
            <p>🔒 Secure payment processing</p>
            <p>Your payment details are encrypted and secure</p>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Payment;
