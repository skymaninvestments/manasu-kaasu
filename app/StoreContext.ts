import { createContext } from "react";
import type { Store } from "@/lib/store";

/** For the few screens that look something up themselves, such as a question about last month. */
export const StoreContext = createContext<Store | null>(null);
