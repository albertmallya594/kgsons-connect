import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { UtensilsCrossed, ArrowRight, Sparkles, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import kgsonsLogo from "@/assets/kgsons-logo.png";

interface FoodItem {
  id: string;
  name: string;
  price: number;
  category: string;
  image_url?: string;
  description?: string;
}

const Index = () => {
  const navigate = useNavigate();
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  useEffect(() => {
    // Check if user is already authenticated and redirect
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        navigate("/food-orders");
      }
    });

    // Fetch all available food items
    const fetchFoodItems = async () => {
      const { data, error } = await supabase
        .from("food_items")
        .select("*")
        .eq("is_available", true)
        .order("category", { ascending: true });

      if (!error && data) {
        setFoodItems(data);
      }
      setLoading(false);
    };

    fetchFoodItems();
  }, [navigate]);

  // Get unique categories
  const categories = ["all", ...Array.from(new Set(foodItems.map(item => item.category)))];

  // Filter food items based on search and category
  const filteredItems = foodItems.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         item.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "all" || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-muted via-background to-muted">
      {/* Hero Section */}
      <header className="bg-gradient-to-r from-primary to-secondary py-8 px-4 shadow-strong">
        <div className="max-w-7xl mx-auto text-center">
          <img 
            src={kgsonsLogo} 
            alt="KGSONS"
            className="w-24 h-24 mx-auto mb-4 object-contain"
          />
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 flex items-center justify-center gap-3">
            <UtensilsCrossed className="w-10 h-10" />
            Welcome to KGSONS
          </h1>
          <p className="text-white/90 text-lg md:text-xl mb-6 max-w-2xl mx-auto">
            Fresh, delicious meals delivered right to you. Browse our menu and place your order today!
          </p>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-12">
        {/* Features Section */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <Card className="text-center">
            <CardHeader>
              <Sparkles className="w-12 h-12 mx-auto mb-2 text-primary" />
              <CardTitle>Fresh Ingredients</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription>
                We use only the freshest ingredients to prepare every meal
              </CardDescription>
            </CardContent>
          </Card>
          
          <Card className="text-center">
            <CardHeader>
              <UtensilsCrossed className="w-12 h-12 mx-auto mb-2 text-primary" />
              <CardTitle>Variety of Choices</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription>
                From local favorites to international cuisine, we have it all
              </CardDescription>
            </CardContent>
          </Card>
          
          <Card className="text-center">
            <CardHeader>
              <ArrowRight className="w-12 h-12 mx-auto mb-2 text-primary" />
              <CardTitle>Quick Delivery</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription>
                Fast and reliable delivery service to your location
              </CardDescription>
            </CardContent>
          </Card>
        </div>

        {/* Menu Items */}
        <section className="mb-12">
          <h2 className="text-3xl font-bold text-foreground mb-6 text-center">
            Our Menu
          </h2>
          
          {/* Search and Filter */}
          <div className="mb-8 space-y-4">
            <div className="relative max-w-md mx-auto">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-5 h-5" />
              <Input
                type="text"
                placeholder="Search for food..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            
            <Tabs value={selectedCategory} onValueChange={setSelectedCategory} className="w-full">
              <TabsList className="w-full justify-start overflow-x-auto flex-wrap h-auto">
                {categories.map((category) => (
                  <TabsTrigger key={category} value={category} className="capitalize">
                    {category}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          
          {loading ? (
            <div className="text-center py-12">
              <UtensilsCrossed className="w-12 h-12 mx-auto mb-4 animate-spin text-primary" />
              <p className="text-muted-foreground">Loading menu...</p>
            </div>
          ) : filteredItems.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredItems.map((item) => (
                <Card key={item.id} className="overflow-hidden hover:shadow-strong transition-shadow">
                  {item.image_url && (
                    <div className="aspect-video bg-muted">
                      <img 
                        src={item.image_url} 
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <CardTitle className="text-xl">{item.name}</CardTitle>
                      <Badge variant="secondary">{item.category}</Badge>
                    </div>
                    {item.description && (
                      <CardDescription>{item.description}</CardDescription>
                    )}
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold text-primary">
                      TZS {item.price.toLocaleString()}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="text-center py-12">
              <CardContent>
                <UtensilsCrossed className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">
                  {foodItems.length === 0 
                    ? "No menu items available at the moment"
                    : "No items match your search"}
                </p>
              </CardContent>
            </Card>
          )}
        </section>

        {/* CTA Section */}
        <section className="bg-gradient-to-r from-primary to-secondary rounded-lg p-8 md:p-12 text-center shadow-strong">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
            Ready to Order?
          </h2>
          <p className="text-white/90 text-lg mb-6 max-w-2xl mx-auto">
            Sign in to browse our full menu and place your order. New here? Create an account in seconds!
          </p>
          <Button 
            size="lg" 
            variant="secondary"
            onClick={() => navigate("/auth")}
            className="text-lg px-8"
          >
            Sign In / Register <ArrowRight className="ml-2 w-5 h-5" />
          </Button>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-muted py-8 px-4 mt-12">
        <div className="max-w-7xl mx-auto text-center text-muted-foreground">
          <p>&copy; 2024 KGSONS. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
