import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { MapPin } from "lucide-react";

declare global {
  interface Window {
    google: typeof google;
    __mapsCallback?: () => void;
  }
}

let mapsLoaded = false;
let mapsLoading = false;
const loadCallbacks: Array<() => void> = [];

function loadGoogleMaps(apiKey: string): Promise<void> {
  return new Promise((resolve) => {
    if (mapsLoaded) { resolve(); return; }
    loadCallbacks.push(resolve);
    if (mapsLoading) return;
    mapsLoading = true;
    window.__mapsCallback = () => {
      mapsLoaded = true;
      loadCallbacks.forEach((cb) => cb());
      loadCallbacks.length = 0;
    };
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&callback=__mapsCallback`;
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  });
}

interface AddressAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onPostcodeFound?: (postcode: string) => void;
  onSuburbFound?: (suburb: string) => void;
  placeholder?: string;
  className?: string;
  "data-testid"?: string;
}

export function AddressAutocomplete({
  value,
  onChange,
  onPostcodeFound,
  onSuburbFound,
  placeholder = "123 High Street, Unit 2",
  className,
  "data-testid": testId,
}: AddressAutocompleteProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const [ready, setReady] = useState(mapsLoaded);

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  useEffect(() => {
    if (!apiKey) return;
    loadGoogleMaps(apiKey).then(() => setReady(true));
  }, [apiKey]);

  useEffect(() => {
    if (!ready || !inputRef.current) return;

    const ac = new window.google.maps.places.Autocomplete(inputRef.current, {
      componentRestrictions: { country: "au" },
      types: ["address"],
      fields: ["formatted_address", "address_components"],
    });

    autocompleteRef.current = ac;

    ac.addListener("place_changed", () => {
      const place = ac.getPlace();
      if (!place?.address_components) return;

      const formatted = place.formatted_address ?? "";
      onChange(formatted);

      if (onPostcodeFound) {
        const postcodeComp = place.address_components.find((c) =>
          c.types.includes("postal_code")
        );
        if (postcodeComp) onPostcodeFound(postcodeComp.long_name);
      }

      if (onSuburbFound) {
        const suburbComp = place.address_components.find((c) =>
          c.types.includes("locality") || c.types.includes("sublocality_level_1")
        );
        if (suburbComp) onSuburbFound(suburbComp.long_name);
      }
    });

    return () => {
      window.google.maps.event.clearInstanceListeners(ac);
    };
  }, [ready]);

  return (
    <div className="relative">
      <MapPin className="absolute left-3 top-3.5 h-5 w-5 text-muted-foreground pointer-events-none z-10" />
      <input
        ref={inputRef}
        data-testid={testId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className={[
          "flex h-12 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm ring-offset-background",
          "placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          "disabled:cursor-not-allowed disabled:opacity-50 pl-10",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      />
    </div>
  );
}
