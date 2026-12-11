import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Clock, MapPin, Phone, Receipt } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import LoadingSpinner from "@/components/ui/loading-spinner";

interface Order {
  id: string;
  total_amount: number;
  delivery_time: string;
  delivery_address: string;
  phone_number: string;
  status: string;
  payment_status: string;
  preparation_time_minutes: number;
  notes: string | null;
  created_at: string;
  restaurant: {
    name: string;
  };
  order_items: Array<{
    quantity: number;
    price: number;
    food_item: {
      name: string;
    };
  }>;
}

const OrderHistory = () => {
  const { toast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOrders();

    // Subscribe to real-time updates
    const channel = supabase
      .channel("food_orders_changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "food_orders",
        },
        () => {
          fetchOrders();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchOrders = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("food_orders")
        .select(`
          *,
          restaurant:restaurants(name),
          order_items(
            quantity,
            price,
            food_item:food_items(name)
          )
        `)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setOrders(data as any || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to load order history",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      pending: "bg-yellow-500",
      confirmed: "bg-blue-500",
      preparing: "bg-orange-500",
      ready: "bg-green-500",
      completed: "bg-emerald-500",
      cancelled: "bg-red-500",
    };
    return colors[status] || "bg-gray-500";
  };

  const getStatusLabel = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <LoadingSpinner size="lg" text="Loading your orders..." />
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="text-center">
            <Receipt className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-xl font-semibold mb-2">No orders yet</h3>
            <p className="text-muted-foreground">Your order history will appear here</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Your Orders</h2>
      {orders.map((order) => (
        <Card key={order.id}>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  {order.restaurant.name}
                  <Badge className={getStatusColor(order.status)}>
                    {getStatusLabel(order.status)}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  Ordered on {format(new Date(order.created_at), "PPp")}
                </CardDescription>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Total</p>
                <p className="text-xl font-bold text-primary">
                  TZS {order.total_amount.toLocaleString()}
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Order Items */}
            <div className="space-y-2">
              <h4 className="font-semibold text-sm">Items:</h4>
              {order.order_items.map((item, index) => (
                <div key={index} className="flex justify-between text-sm">
                  <span>
                    {item.quantity}x {item.food_item.name}
                  </span>
                  <span className="font-medium">
                    TZS {(Number(item.price) * item.quantity).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            <Separator />

            {/* Delivery Details */}
            <div className="space-y-2">
              {/* Preparation Time - Show only for active orders */}
              {order.preparation_time_minutes && order.status !== 'ready' && order.status !== 'completed' && order.status !== 'cancelled' && (
                <div className="flex items-center gap-2 p-3 bg-primary/10 rounded-lg">
                  <Clock className="w-5 h-5 text-primary" />
                  <div>
                    <p className="font-semibold text-sm">Preparation Time</p>
                    <p className="text-sm text-muted-foreground">
                      Approximately {order.preparation_time_minutes} minutes
                    </p>
                  </div>
                </div>
              )}

              {order.status === 'ready' && (
                <div className="flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/20 rounded-lg">
                  <Clock className="w-5 h-5 text-green-600" />
                  <div>
                    <p className="font-semibold text-sm text-green-700">Your order is ready!</p>
                    <p className="text-sm text-muted-foreground">
                      You can now collect your food
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2 text-sm">
                <Clock className="w-4 h-4 mt-0.5 text-muted-foreground" />
                <div>
                  <p className="font-medium">Delivery Time</p>
                  <p className="text-muted-foreground">
                    {format(new Date(order.delivery_time), "PPp")}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2 text-sm">
                <MapPin className="w-4 h-4 mt-0.5 text-muted-foreground" />
                <div>
                  <p className="font-medium">Delivery Address</p>
                  <p className="text-muted-foreground">{order.delivery_address}</p>
                </div>
              </div>

              <div className="flex items-start gap-2 text-sm">
                <Phone className="w-4 h-4 mt-0.5 text-muted-foreground" />
                <div>
                  <p className="font-medium">Contact</p>
                  <p className="text-muted-foreground">{order.phone_number}</p>
                </div>
              </div>

              {order.notes && (
                <div className="text-sm">
                  <p className="font-medium">Special Instructions</p>
                  <p className="text-muted-foreground">{order.notes}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default OrderHistory;
