import {
  IconCar, IconCarrot, IconMoodAngry, IconMoodEmpty, IconMoodHappy, IconMoodNervous, IconMoodNeutral, IconMoodSad,
  IconMoodSmile, IconReceipt, IconShoppingBag, IconTicket, IconToolsKitchen2, IconZzz,
} from "@tabler/icons-react";
import type { Category, Feeling } from "@/lib/items";

const BASKETS = { food: IconToolsKitchen2, transport: IconCar, groceries: IconCarrot, shopping: IconShoppingBag, fun: IconTicket, bills_other: IconReceipt };
const MOODS = {
  happy: IconMoodHappy, calm: IconMoodSmile, bored: IconMoodEmpty, stressed: IconMoodNervous,
  sad: IconMoodSad, angry: IconMoodAngry, tired: IconZzz, neutral: IconMoodNeutral,
};

export function BasketIcon({ of, size }: { of: Category; size: number }) {
  const Icon = BASKETS[of];
  return <Icon size={size} stroke={1.75} aria-hidden />;
}
export function MoodIcon({ of, size = 20 }: { of: Feeling; size?: number }) {
  const Icon = MOODS[of];
  return <Icon size={size} stroke={1.75} aria-hidden />;
}
