import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

// One search box in the top bar filters whatever list is on screen (spec Concern 15).
// A list page registers its placeholder; pages that don't, hide the box.

interface SearchState {
  query: string;
  setQuery: (q: string) => void;
  placeholder: string | null;
  setPlaceholder: (p: string | null) => void;
}

const SearchContext = createContext<SearchState | null>(null);

export function SearchProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  const [placeholder, setPlaceholder] = useState<string | null>(null);
  return (
    <SearchContext.Provider value={{ query, setQuery, placeholder, setPlaceholder }}>{children}</SearchContext.Provider>
  );
}

export function useSearchState(): SearchState {
  const state = useContext(SearchContext);
  if (!state) throw new Error("useSearchState needs a SearchProvider");
  return state;
}

/** Show the top-bar search on this page, and get what's typed in it. */
export function useListSearch(placeholder: string): { query: string; clear: () => void } {
  const { query, setQuery, setPlaceholder } = useSearchState();
  useEffect(() => {
    setPlaceholder(placeholder);
    return () => {
      setPlaceholder(null);
      setQuery("");
    };
  }, [placeholder, setPlaceholder, setQuery]);
  return { query, clear: () => setQuery("") };
}
