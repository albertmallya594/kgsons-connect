import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Store } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import LoadingSpinner from "@/components/ui/loading-spinner";
import type { CartItem } from "@/pages/FoodOrders";

interface Restaurant {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
}

interface FoodItem {
  id: string;
  restaurant_id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  category: string;
}

interface FoodMenuProps {
  onAddToCart: (item: Omit<CartItem, 'quantity'>) => void;
}

const FoodMenu = ({ onAddToCart }: FoodMenuProps) => {
  const { toast } = useToast();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [selectedRestaurant, setSelectedRestaurant] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => {
    fetchRestaurants();
  }, []);

  useEffect(() => {
    if (selectedRestaurant) {
      fetchFoodItems(selectedRestaurant);
    }
  }, [selectedRestaurant]);

  const fetchRestaurants = async () => {
    try {
      const { data, error } = await supabase
        .from("restaurants")
        .select("*")
        .eq("is_active", true)
        .order("name");

      if (error) throw error;
      setRestaurants(data || []);
      if (data && data.length > 0) {
        setSelectedRestaurant(data[0].id);
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to load restaurants",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchFoodItems = async (restaurantId: string) => {
    try {
      const { data, error } = await supabase
        .from("food_items")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .eq("is_available", true)
        .order("category")
        .order("name");

      if (error) throw error;
      setFoodItems(data || []);
      
      const uniqueCategories = [...new Set(data?.map(item => item.category) || [])];
      setCategories(uniqueCategories);
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to load menu items",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <LoadingSpinner size="lg" text="Loading menu..." />
      </div>
    );
  }

  if (restaurants.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="text-center">
            <Store className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-xl font-semibold mb-2">No restaurants available</h3>
            <p className="text-muted-foreground">Check back later for food options</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const selectedRestaurantData = restaurants.find(r => r.id === selectedRestaurant);

  return (
    <div className="space-y-6">
      {/* Restaurant Selection */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {restaurants.map((restaurant) => (
          <Card
            key={restaurant.id}
            className={`cursor-pointer transition-all hover:shadow-medium ${
              selectedRestaurant === restaurant.id
                ? "border-primary border-2 shadow-medium"
                : ""
            }`}
            onClick={() => setSelectedRestaurant(restaurant.id)}
          >
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Store className="w-5 h-5" />
                    {restaurant.name}
                  </CardTitle>
                  {restaurant.description && (
                    <CardDescription className="mt-2">
                      {restaurant.description}
                    </CardDescription>
                  )}
                </div>
                {selectedRestaurant === restaurant.id && (
                  <Badge>Selected</Badge>
                )}
              </div>
            </CardHeader>
          </Card>
        ))}
      </div>

      {/* Menu Items */}
      {foodItems.length > 0 ? (
        <div>
          <h2 className="text-2xl font-bold mb-4">
            {selectedRestaurantData?.name} Menu
          </h2>
          
          <Tabs defaultValue={categories[0]} className="w-full">
            <TabsList className="w-full justify-start overflow-x-auto flex-wrap h-auto">
              {categories.map((category) => (
                <TabsTrigger key={category} value={category}>
                  {category}
                </TabsTrigger>
              ))}
            </TabsList>

            {categories.map((category) => (
              <TabsContent key={category} value={category}>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {foodItems
                    .filter((item) => item.category === category)
                    .map((item) => (
                      <Card key={item.id} className="hover:shadow-medium transition-shadow">
                        <CardHeader>
                          <CardTitle className="text-lg">{item.name}</CardTitle>
                          {item.description && (
                            <CardDescription>{item.description}</CardDescription>
                          )}
                        </CardHeader>
                        <CardContent>
                          <div className="flex items-center justify-between">
                            <span className="text-xl font-bold text-primary">
                              TZS {item.price.toLocaleString()}
                            </span>
                            <Button
                              size="sm"
                              onClick={() =>
                                onAddToCart({
                                  id: item.id,
                                  name: item.name,
                                  price: Number(item.price),
                                  restaurant_id: item.restaurant_id,
                                  restaurant_name: selectedRestaurantData?.name || "",
                                  image_url: item.image_url || undefined,
                                })
                              }
                            >
                              <Plus className="w-4 h-4 mr-1" />
                              Add
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </div>
      ) : (
        <Card>
          <CardContent className="py-12">
            <div className="text-center">
              <p className="text-muted-foreground">No menu items available</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default FoodMenu;
