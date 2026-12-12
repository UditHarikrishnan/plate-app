// Starter list of cheap, high-protein student meals.
// Prices are rough per-serving estimates for Irish supermarkets (Dec 2026).
// Later a nightly job will re-price these from live supermarket data.
export const RECIPES = [
  { id: 'tuna-bake', name: 'Tuna pasta bake', cost: 1.2, protein: 34, kcal: 560, mins: 25, serves: 4, tags: ['prep'],
    ingredients: ['500 g pasta', '2 tins tuna', '1 jar tomato sauce', '100 g grated cheddar'] },
  { id: 'egg-rice', name: 'Egg fried rice', cost: 0.95, protein: 22, kcal: 520, mins: 15, serves: 2, tags: ['quick'],
    ingredients: ['250 g rice', '4 eggs', '200 g frozen peas', 'soy sauce'] },
  { id: 'chicken-rice', name: 'Chicken & rice bowl', cost: 2.1, protein: 41, kcal: 610, mins: 20, serves: 2, tags: ['quick'],
    ingredients: ['2 chicken breasts', '150 g rice', 'frozen veg', 'sweet chilli sauce'] },
  { id: 'yog-oats', name: 'Greek yogurt & oats', cost: 1.05, protein: 24, kcal: 380, mins: 5, serves: 1, tags: ['quick'],
    ingredients: ['200 g Greek yogurt', '40 g oats', '1 banana', 'honey'] },
  { id: 'chilli', name: 'Chilli con carne', cost: 1.6, protein: 30, kcal: 540, mins: 35, serves: 4, tags: ['prep'],
    ingredients: ['500 g lean mince', '1 tin kidney beans', '1 tin chopped tomatoes', '1 onion', 'chilli powder'] },
  { id: 'bean-toast', name: 'Beans & eggs on toast', cost: 0.8, protein: 24, kcal: 450, mins: 10, serves: 1, tags: ['quick'],
    ingredients: ['half tin baked beans', '2 eggs', '2 slices brown bread'] },
  { id: 'chicken-wrap', name: 'Chicken wraps', cost: 1.9, protein: 35, kcal: 520, mins: 15, serves: 2, tags: ['quick'],
    ingredients: ['2 chicken breasts', '4 tortilla wraps', 'lettuce', 'light mayo'] },
  { id: 'lentil-curry', name: 'Lentil curry', cost: 0.7, protein: 18, kcal: 430, mins: 30, serves: 4, tags: ['prep'],
    ingredients: ['250 g red lentils', '1 tin coconut milk', '1 onion', 'curry paste', 'rice'] },
  { id: 'omelette', name: 'Cheese & ham omelette', cost: 1.1, protein: 29, kcal: 400, mins: 10, serves: 1, tags: ['quick'],
    ingredients: ['3 eggs', '2 slices ham', '30 g cheddar'] },
  { id: 'salmon-pasta', name: 'Salmon pesto pasta', cost: 2.6, protein: 33, kcal: 640, mins: 15, serves: 2, tags: ['quick'],
    ingredients: ['2 salmon fillets', '200 g pasta', '2 tbsp pesto', 'spinach'] },
  { id: 'turkey-bolog', name: 'Turkey bolognese', cost: 1.5, protein: 36, kcal: 580, mins: 30, serves: 4, tags: ['prep'],
    ingredients: ['500 g turkey mince', '500 g spaghetti', '1 jar sauce', '1 onion'] },
  { id: 'pb-oats', name: 'Peanut butter protein oats', cost: 0.9, protein: 26, kcal: 480, mins: 5, serves: 1, tags: ['quick'],
    ingredients: ['60 g oats', '300 ml milk', '1 tbsp peanut butter', '1 scoop whey (optional)'] },
].map((r) => ({ ...r, perEuro: Math.round(r.protein / r.cost) }));

// The "pick of the day" rotates each day among the best protein-per-euro meals.
export function pickOfTheDay(date = new Date()) {
  const top = [...RECIPES].sort((a, b) => b.perEuro - a.perEuro).slice(0, 5);
  const dayNum = Math.floor(date.getTime() / 86400000);
  return top[dayNum % top.length];
}
