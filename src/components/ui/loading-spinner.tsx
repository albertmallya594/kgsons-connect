import kgsonsLogo from "@/assets/kgsons-logo-new.png";
import { cn } from "@/lib/utils";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  showLogo?: boolean;
  text?: string;
  className?: string;
}

const LoadingSpinner = ({ 
  size = "md", 
  showLogo = true, 
  text = "Loading...",
  className 
}: LoadingSpinnerProps) => {
  const sizeClasses = {
    sm: "w-8 h-8",
    md: "w-16 h-16",
    lg: "w-24 h-24"
  };

  const spinnerSizes = {
    sm: "w-12 h-12 border-2",
    md: "w-20 h-20 border-3",
    lg: "w-28 h-28 border-4"
  };

  const textSizes = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base"
  };

  return (
    <div className={cn("flex flex-col items-center justify-center gap-4", className)}>
      <div className="relative">
        {/* Spinning ring */}
        <div 
          className={cn(
            "rounded-full border-primary/30 border-t-primary animate-spin",
            spinnerSizes[size]
          )}
        />
        
        {/* Logo in center */}
        {showLogo && (
          <div className="absolute inset-0 flex items-center justify-center">
            <img 
              src={kgsonsLogo} 
              alt="KGSONS" 
              className={cn(
                "object-contain animate-pulse",
                sizeClasses[size]
              )}
            />
          </div>
        )}
      </div>
      
      {text && (
        <p className={cn(
          "text-muted-foreground font-medium animate-pulse",
          textSizes[size]
        )}>
          {text}
        </p>
      )}
    </div>
  );
};

export default LoadingSpinner;
