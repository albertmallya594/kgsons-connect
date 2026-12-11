import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { ShoppingCart, ArrowLeft, UtensilsCrossed, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import FoodMenu from "@/components/food/FoodMenu";
import Cart from "@/components/food/Cart";
import OrderHistory from "@/components/food/OrderHistory";
import kgsonsLogo from "@/assets/kgsons-logo.png";

export interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  restaurant_id: string;
  restaurant_name: string;
  image_url?: string;
}

const FoodOrders = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        navigate("/auth");
      } else {
        setUser(user);
      }
    });
  }, [navigate]);

  const addToCart = (item: Omit<CartItem, 'quantity'>) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i => 
          i.id === item.id 
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      }
      return [...prev, { ...item, quantity: 1 }];
    });
    
    toast({
      title: "Added to cart",
      description: `${item.name} added to your order`,
    });
  };

  const updateQuantity = (id: string, quantity: number) => {
    if (quantity === 0) {
      setCart(prev => prev.filter(item => item.id !== id));
    } else {
      setCart(prev => prev.map(item => 
        item.id === id ? { ...item, quantity } : item
      ));
    }
  };

  const clearCart = () => {
    setCart([]);
  };

  const cartTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-muted via-background to-muted">
      {/* Header */}
      <header className="bg-gradient-to-r from-primary to-secondary py-6 px-4 shadow-strong sticky top-0 z-50">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/dashboard")}
              className="text-white hover:bg-white/10"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <img 
              src={kgsonsLogo} 
              alt="KGSONS"
              className="w-12 h-12 object-contain"
            />
            <div>
              <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                <UtensilsCrossed className="w-6 h-6" />
                KGSONS
              </h1>
              <p className="text-white/80 text-sm">Fresh food delivered to you</p>
            </div>
          </div>
          
          <div className="relative">
            <Button
              variant="secondary"
              className="relative"
              onClick={() => {
                const tabsList = document.querySelector('[role="tablist"]');
                const cartTab = tabsList?.querySelector('[value="cart"]') as HTMLElement;
                cartTab?.click();
              }}
            >
              <ShoppingCart className="w-5 h-5 mr-2" />
              Cart
              {cartCount > 0 && (
                <Badge className="absolute -top-2 -right-2 bg-accent text-white">
                  {cartCount}
                </Badge>
              )}
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        <Tabs defaultValue="menu" className="w-full">
          <TabsList className="grid w-full max-w-md mx-auto grid-cols-3 mb-8">
            <TabsTrigger value="menu">Menu</TabsTrigger>
            <TabsTrigger value="cart">
              Cart {cartCount > 0 && `(${cartCount})`}
            </TabsTrigger>
            <TabsTrigger value="orders">
              <Clock className="w-4 h-4 mr-2" />
              My Orders
            </TabsTrigger>
          </TabsList>

          <TabsContent value="menu">
            <FoodMenu onAddToCart={addToCart} />
          </TabsContent>

          <TabsContent value="cart">
            <Cart
              items={cart}
              onUpdateQuantity={updateQuantity}
              onClearCart={clearCart}
              total={cartTotal}
            />
          </TabsContent>

          <TabsContent value="orders">
            <OrderHistory />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default FoodOrders;
