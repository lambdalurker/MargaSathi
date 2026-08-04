import { useState, useCallback, useEffect } from 'react';
import { MapPin, Navigation, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { searchPlaces, type GeocodingResult } from '@/services/mapbox';
import { KATHMANDU_CENTER, isWithinKathmandu } from '@/utils/geofence';

interface SearchInputProps {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSelect: (result: GeocodingResult) => void;
  icon?: 'start' | 'end';
  onUseCurrentLocation?: () => void;
}

export function SearchInput({
  placeholder,
  value,
  onChange,
  onSelect,
  icon = 'end',
  onUseCurrentLocation,
}: SearchInputProps) {
  const [results, setResults] = useState<GeocodingResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);

  // Filter results to only show Kathmandu locations
  const filterKathmanduResults = (results: GeocodingResult[]): GeocodingResult[] => {
    return results.filter((result) => {
      const [lng, lat] = result.center;
      const isKathmandu = result.place_name.toLowerCase().includes('kathmandu') ||
                          result.place_name.toLowerCase().includes('morang');
      return isWithinKathmandu(lng, lat) || isKathmandu;
    }).slice(0, 5);
  };

  const handleSearch = useCallback(async (query: string) => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    setIsSearching(true);
    
    // Search with Kathmandu bias
    const searchResults = await searchPlaces(query + ' Kathmandu', KATHMANDU_CENTER);
    const filteredResults = filterKathmanduResults(searchResults);
    setResults(filteredResults);
    setIsSearching(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      handleSearch(value);
    }, 300);

    return () => clearTimeout(timer);
  }, [value, handleSearch]);

  return (
    <div className="relative">
      <div className="flex items-center gap-3 px-4 py-3 bg-card/95 backdrop-blur-sm rounded-2xl border border-border/50 shadow-sm">
        <div className={`p-1.5 rounded-full ${icon === 'start' ? 'bg-green-500' : 'bg-primary'}`}>
          {icon === 'start' ? (
            <Navigation className="w-3 h-3 text-primary-foreground" />
          ) : (
            <MapPin className="w-3 h-3 text-primary-foreground" />
          )}
        </div>
        <input
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setShowResults(true);
          }}
          onFocus={() => setShowResults(true)}
          placeholder={placeholder}
          className="flex-1 bg-transparent text-foreground placeholder:text-muted-foreground outline-none text-sm font-medium"
        />
        {value && (
          <button
            onClick={() => {
              onChange('');
              setResults([]);
            }}
            className="p-1.5 rounded-full hover:bg-muted transition-colors"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        )}
        {isSearching && (
          <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        )}
      </div>

      {/* Results dropdown */}
      <AnimatePresence>
        {showResults && (results.length > 0 || onUseCurrentLocation) && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-full left-0 right-0 mt-2 bg-card/95 backdrop-blur-sm rounded-2xl border border-border/50 shadow-lg overflow-hidden z-50 max-h-80 overflow-y-auto"
          >
            {/* Current location option */}
            {icon === 'start' && onUseCurrentLocation && (
              <button
                onClick={() => {
                  onUseCurrentLocation();
                  setShowResults(false);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/50 transition-colors text-left"
              >
                <div className="p-2 bg-primary/10 rounded-full">
                  <Navigation className="w-4 h-4 text-primary" />
                </div>
                <span className="text-sm font-medium text-foreground">Use current location</span>
              </button>
            )}

            {/* Mapbox search results */}
            {results.map((result, index) => (
              <button
                key={index}
                onClick={() => {
                  onSelect(result);
                  onChange(result.place_name.split(',')[0]);
                  setShowResults(false);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-muted/50 transition-colors text-left"
              >
                <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-sm text-foreground line-clamp-1">{result.place_name}</span>
              </button>
            ))}

            {/* No results message */}
            {results.length === 0 && value.length > 2 && !isSearching && (
              <div className="px-4 py-6 text-center">
                <p className="text-sm text-muted-foreground">No locations found in Kathmandu</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Click outside to close */}
      {showResults && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowResults(false)}
        />
      )}
    </div>
  );
}
