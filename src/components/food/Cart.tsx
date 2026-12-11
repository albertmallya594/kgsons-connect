import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Minus, Plus, Trash2, ShoppingBag, CreditCard, Clock, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { CartItem } from "@/pages/FoodOrders";

const deliveryFormSchema = z.object({
  deliveryAddress: z.string()
    .trim()
    .min(5, { message: "Delivery address must be at least 5 characters" })
    .max(500, { message: "Delivery address must be less than 500 characters" }),
  phoneNumber: z.string()
    .trim()
    .regex(/^(\+255|0)[67]\d{8}$/, { 
      message: "Please enter a valid Tanzanian phone number (e.g., +255712345678 or 0712345678)" 
    }),
  deliveryTime: z.string()
    .min(1, { message: "Please select a delivery time" }),
  notes: z.string()
    .max(1000, { message: "Notes must be less than 1000 characters" })
    .optional()
    .transform(val => val?.trim() || ""),
});

interface CartProps {
  items: CartItem[];
  onUpdateQuantity: (id: string, quantity: number) => void;
  onClearCart: () => void;
  total: number;
}

const Cart = ({ items, onUpdateQuantity, onClearCart, total }: CartProps) => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [showPaymentStep, setShowPaymentStep] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("mobile_money");

  const form = useForm<z.infer<typeof deliveryFormSchema>>({
    resolver: zodResolver(deliveryFormSchema),
    defaultValues: {
      deliveryAddress: "",
      phoneNumber: "",
      deliveryTime: "",
      notes: "",
    },
  });

  const handleProceedToPayment = async () => {
    const isValid = await form.trigger();
    if (!isValid) {
      toast({
        title: "Invalid information",
        description: "Please check all fields and correct any errors",
        variant: "destructive",
      });
      return;
    }

    setShowPaymentStep(true);
  };

  const handleCheckout = async () => {
    const isValid = await form.trigger();
    if (!isValid) {
      toast({
        title: "Invalid information",
        description: "Please check all fields and correct any errors",
        variant: "destructive",
      });
      setShowPaymentStep(false);
      return;
    }

    setSubmitting(true);

    try {
      const formValues = form.getValues();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Create payment record
      const { data: payment, error: paymentError } = await supabase
        .from("payments")
        .insert({
          user_id: user.id,
          amount: total,
          payment_method: paymentMethod === "mobile_money" ? "mpesa" : "mpesa",
          status: "pending",
        })
        .select()
        .single();

      if (paymentError) throw paymentError;

      // Simulate payment processing
      toast({
        title: "Processing payment...",
        description: `Processing ${paymentMethod === "mobile_money" ? "mobile money" : "cash"} payment of TZS ${total.toLocaleString()}`,
      });

      // Update payment status
      const { error: paymentUpdateError } = await supabase
        .from("payments")
        .update({ status: "completed" })
        .eq("id", payment.id);

      if (paymentUpdateError) throw paymentUpdateError;

      // Group items by restaurant
      const itemsByRestaurant = items.reduce((acc, item) => {
        if (!acc[item.restaurant_id]) {
          acc[item.restaurant_id] = [];
        }
        acc[item.restaurant_id].push(item);
        return acc;
      }, {} as Record<string, CartItem[]>);

      // Create orders for each restaurant
      for (const [restaurantId, restaurantItems] of Object.entries(itemsByRestaurant)) {
        const orderTotal = restaurantItems.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0
        );

        const preparationTime = 15; // Default 15 minutes

        // Create order
        const { data: order, error: orderError } = await supabase
          .from("food_orders")
          .insert({
            user_id: user.id,
            restaurant_id: restaurantId,
            total_amount: orderTotal,
            delivery_time: new Date(formValues.deliveryTime).toISOString(),
            delivery_address: formValues.deliveryAddress,
            phone_number: formValues.phoneNumber,
            status: "confirmed",
            payment_status: "paid",
            preparation_time_minutes: preparationTime,
            notes: formValues.notes || null,
          })
          .select()
          .single();

        if (orderError) throw orderError;

        // Create order items
        const orderItems = restaurantItems.map((item) => ({
          order_id: order.id,
          food_item_id: item.id,
          quantity: item.quantity,
          price: item.price,
        }));

        const { error: itemsError } = await supabase
          .from("order_items")
          .insert(orderItems);

        if (itemsError) throw itemsError;
      }

      toast({
        title: "Payment successful!",
        description: "Your order has been confirmed. Estimated preparation time: 15 minutes. You'll receive a notification when ready.",
        duration: 6000,
      });

      onClearCart();
      form.reset();
      setShowPaymentStep(false);

      // Switch to orders tab
      const tabsList = document.querySelector('[role="tablist"]');
      const ordersTab = tabsList?.querySelector('[value="orders"]') as HTMLElement;
      ordersTab?.click();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to place order",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Show payment step
  if (showPaymentStep) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowPaymentStep(false)}
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            Payment
          </CardTitle>
          <CardDescription>Complete payment to confirm your order</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Order Total */}
          <div className="p-6 bg-gradient-to-br from-primary/10 to-secondary/10 rounded-lg">
            <div className="flex justify-between items-center mb-2">
              <span className="font-semibold text-lg">Order Total</span>
              <span className="text-3xl font-bold text-primary">TZS {total.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="w-4 h-4" />
              <span>Estimated preparation: 15 minutes</span>
            </div>
          </div>

          {/* Payment Method */}
          <div className="space-y-3">
            <Label className="text-base">Select Payment Method</Label>
            <RadioGroup value={paymentMethod} onValueChange={setPaymentMethod}>
              <div className="flex items-center space-x-3 p-4 border-2 rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                <RadioGroupItem value="mobile_money" id="mobile_money" />
                <Label htmlFor="mobile_money" className="flex-1 cursor-pointer">
                  <div>
                    <p className="font-semibold">Mobile Money</p>
                    <p className="text-sm text-muted-foreground">M-Pesa, Tigo Pesa, Airtel Money</p>
                  </div>
                </Label>
              </div>
              <div className="flex items-center space-x-3 p-4 border-2 rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                <RadioGroupItem value="cash" id="cash" />
                <Label htmlFor="cash" className="flex-1 cursor-pointer">
                  <div>
                    <p className="font-semibold">Cash on Delivery</p>
                    <p className="text-sm text-muted-foreground">Pay when you receive your order</p>
                  </div>
                </Label>
              </div>
            </RadioGroup>
          </div>

          {paymentMethod === "mobile_money" && (
            <div className="p-4 bg-accent/10 border-2 border-accent/30 rounded-lg">
              <p className="text-sm font-medium">You will receive a payment prompt on your phone. Please complete the payment to confirm your order.</p>
            </div>
          )}

          {/* Confirm Button */}
          <Button
            size="lg"
            className="w-full"
            onClick={handleCheckout}
            disabled={submitting}
          >
            <CreditCard className="w-5 h-5 mr-2" />
            {submitting ? "Processing Payment..." : `Pay TZS ${total.toLocaleString()} & Confirm Order`}
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="text-center">
            <ShoppingBag className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-xl font-semibold mb-2">Your cart is empty</h3>
            <p className="text-muted-foreground">Add items from the menu to get started</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Get minimum delivery time (30 minutes from now)
  const minDeliveryTime = new Date();
  minDeliveryTime.setMinutes(minDeliveryTime.getMinutes() + 30);
  const minTimeString = minDeliveryTime.toISOString().slice(0, 16);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Cart Items */}
      <div className="lg:col-span-2 space-y-4">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Your Order</CardTitle>
                <CardDescription>SOATECO CANTEEN - College Campus</CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={onClearCart}
                className="text-destructive"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Clear Cart
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 p-4 bg-muted rounded-lg"
              >
                <div className="flex-1">
                  <h4 className="font-semibold">{item.name}</h4>
                  <p className="text-sm font-semibold text-primary mt-1">
                    TZS {item.price.toLocaleString()} each
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 bg-background rounded-lg p-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
                    >
                      <Minus className="w-4 h-4" />
                    </Button>
                    <span className="w-8 text-center font-semibold">
                      {item.quantity}
                    </span>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>

                  <div className="text-right min-w-[100px]">
                    <p className="font-bold">
                      TZS {(item.price * item.quantity).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Checkout Form */}
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Delivery Details</CardTitle>
            <CardDescription>Enter your delivery information</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form className="space-y-4">
                <FormField
                  control={form.control}
                  name="deliveryAddress"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Delivery Address *</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="e.g., Room 101, Hostel A"
                          rows={3}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="phoneNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number *</FormLabel>
                      <FormControl>
                        <Input
                          type="tel"
                          placeholder="+255712345678 or 0712345678"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="deliveryTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Delivery Time *</FormLabel>
                      <FormControl>
                        <Input
                          type="datetime-local"
                          min={minTimeString}
                          {...field}
                        />
                      </FormControl>
                      <p className="text-xs text-muted-foreground">
                        Minimum 30 minutes from now
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Special Instructions (Optional)</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Any special requests or dietary requirements"
                          rows={2}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </form>
            </Form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Order Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Subtotal</span>
                <span>TZS {total.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Delivery Fee</span>
                <span className="text-green-600 font-medium">FREE</span>
              </div>
              <div className="border-t pt-2 flex justify-between font-bold text-lg">
                <span>Total</span>
                <span className="text-primary">TZS {total.toLocaleString()}</span>
              </div>
            </div>

            <Button
              className="w-full"
              size="lg"
              onClick={handleProceedToPayment}
              disabled={submitting}
            >
              <CreditCard className="w-5 h-5 mr-2" />
              Proceed to Payment
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Cart;