export type StickerPackId =
  | "celebration"
  | "love"
  | "cozy"
  | "holiday"
  | "pokemon"
  | "acnh"
  | "sanrio"
  | "peanuts"
  | "custom";

export interface StickerPackInfo {
  id: StickerPackId;
  label: string;
  description: string;
}

export const STICKER_PACKS: StickerPackInfo[] = [
  { id: "celebration", label: "Celebration", description: "Birthdays, parties & milestones" },
  { id: "love", label: "Love", description: "Hearts, florals & sweet notes" },
  { id: "cozy", label: "Cozy", description: "Treats, critters & good vibes" },
  { id: "holiday", label: "Seasonal", description: "Stationery & seasonal die-cuts" },
  { id: "pokemon", label: "Pokémon", description: "Official artwork & live search" },
  { id: "acnh", label: "Animal Crossing", description: "Island icons & villagers" },
  { id: "sanrio", label: "Sanrio", description: "Hello Kitty & friends" },
  { id: "peanuts", label: "Peanuts", description: "Snoopy, Woodstock & gang" },
  { id: "custom", label: "Custom", description: "Upload or paste your own" },
];

export const DIE_CUT_FILTER =
  "drop-shadow(0 0 2px #FFFFFF) drop-shadow(0 0 2px #FFFFFF) drop-shadow(0 3px 6px rgba(0,0,0,0.22))";

export interface StickerCatalogItem {
  id: string;
  label: string;
  pack: Exclude<StickerPackId, "custom">;
  pokemonId?: number;
  twemojiHex?: string;
  keywords?: string[];
  privateImageUrl?: string;
}

export function getPokemonArtworkUrl(pokemonId: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemonId}.png`;
}

export function getTwemojiUrl(hex: string): string {
  return `https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/svg/${hex}.svg`;
}

export function getPrivateStickerImageUrl(
  item: StickerCatalogItem | undefined,
): string | null {
  if (
    process.env.NEXT_PUBLIC_ENABLE_PRIVATE_THEMES === "true" &&
    item?.privateImageUrl
  ) {
    return item.privateImageUrl;
  }
  return null;
}

export const STICKER_CATALOG: StickerCatalogItem[] = [
  // ── Celebration Pack (28 Twemoji Vector Die-Cuts) ───────────────────────────
  { id: "cel-cake", label: "Birthday Cake", pack: "celebration", twemojiHex: "1f382", keywords: ["birthday", "party", "dessert"] },
  { id: "cel-cupcake", label: "Cupcake", pack: "celebration", twemojiHex: "1f9c1", keywords: ["birthday", "sweet", "frosting"] },
  { id: "cel-popper", label: "Party Popper", pack: "celebration", twemojiHex: "1f389", keywords: ["congrats", "confetti", "tada"] },
  { id: "cel-confetti", label: "Confetti Ball", pack: "celebration", twemojiHex: "1f38a", keywords: ["party", "celebrate"] },
  { id: "cel-balloon", label: "Balloon", pack: "celebration", twemojiHex: "1f388", keywords: ["birthday", "float"] },
  { id: "cel-gift", label: "Gift Box", pack: "celebration", twemojiHex: "1f381", keywords: ["present", "birthday"] },
  { id: "cel-sparkles", label: "Sparkles", pack: "celebration", twemojiHex: "2728", keywords: ["magic", "shine", "glitter"] },
  { id: "cel-champagne", label: "Champagne", pack: "celebration", twemojiHex: "1f37e", keywords: ["toast", "cheers", "milestone"] },
  { id: "cel-fireworks", label: "Fireworks", pack: "celebration", twemojiHex: "1f386", keywords: ["new year", "celebrate"] },
  { id: "cel-crown", label: "Crown", pack: "celebration", twemojiHex: "1f451", keywords: ["king", "queen", "birthday"] },
  { id: "cel-trophy", label: "Trophy", pack: "celebration", twemojiHex: "1f3c6", keywords: ["win", "award", "congrats"] },
  { id: "cel-bow", label: "Ribbon Bow", pack: "celebration", twemojiHex: "1f380", keywords: ["pink", "cute", "gift"] },
  { id: "cel-candle", label: "Candle", pack: "celebration", twemojiHex: "1f56f", keywords: ["wish", "warm"] },
  { id: "cel-star", label: "Gold Star", pack: "celebration", twemojiHex: "2b50", keywords: ["favorite", "awesome"] },
  { id: "cel-glowstar", label: "Glowing Star", pack: "celebration", twemojiHex: "1f31f", keywords: ["shine", "bright"] },
  { id: "cel-shootingstar", label: "Shooting Star", pack: "celebration", twemojiHex: "1f320", keywords: ["wish", "night"] },
  { id: "cel-dizzy", label: "Dizzy Star", pack: "celebration", twemojiHex: "1f4ab", keywords: ["spark", "magic"] },
  { id: "cel-bouquet", label: "Bouquet", pack: "celebration", twemojiHex: "1f490", keywords: ["flowers", "congrats", "thanks"] },
  { id: "cel-cheers", label: "Clinking Glasses", pack: "celebration", twemojiHex: "1f942", keywords: ["toast", "cheers", "wedding"] },
  { id: "cel-music", label: "Music Notes", pack: "celebration", twemojiHex: "1f3b6", keywords: ["song", "melody", "dance"] },
  { id: "cel-disco", label: "Disco Ball", pack: "celebration", twemojiHex: "1faa9", keywords: ["party", "dance", "sparkle"] },
  { id: "cel-wand", label: "Magic Wand", pack: "celebration", twemojiHex: "1fa84", keywords: ["magic", "wish"] },
  { id: "cel-pinata", label: "Pinata", pack: "celebration", twemojiHex: "1fa85", keywords: ["fiesta", "party"] },
  { id: "cel-medal", label: "Gold Medal", pack: "celebration", twemojiHex: "1f3c5", keywords: ["proud", "graduate", "win"] },
  { id: "cel-rainbow", label: "Rainbow", pack: "celebration", twemojiHex: "1f308", keywords: ["happy", "bright", "pride"] },
  { id: "cel-firecracker", label: "Firecracker", pack: "celebration", twemojiHex: "1f9e8", keywords: ["lunar", "boom", "celebrate"] },
  { id: "cel-sparkler", label: "Sparkler", pack: "celebration", twemojiHex: "1f387", keywords: ["firework", "night"] },
  { id: "cel-partyface", label: "Party Face", pack: "celebration", twemojiHex: "1f973", keywords: ["happy", "birthday", "woohoo"] },

  // ── Love & Florals Pack (28 Twemoji Vector Die-Cuts) ────────────────────────
  { id: "love-sparkheart", label: "Sparkling Heart", pack: "love", twemojiHex: "1f496", keywords: ["love", "pink", "glitter"] },
  { id: "love-growheart", label: "Growing Heart", pack: "love", twemojiHex: "1f497", keywords: ["love", "pink", "pulse"] },
  { id: "love-twohearts", label: "Two Hearts", pack: "love", twemojiHex: "1f495", keywords: ["romance", "sweet"] },
  { id: "love-revolve", label: "Revolving Hearts", pack: "love", twemojiHex: "1f49e", keywords: ["love", "cute"] },
  { id: "love-giftheart", label: "Gift Heart", pack: "love", twemojiHex: "1f49d", keywords: ["valentine", "ribbon"] },
  { id: "love-letter", label: "Love Letter", pack: "love", twemojiHex: "1f48c", keywords: ["card", "mail", "kiss"] },
  { id: "love-cupid", label: "Cupid Heart", pack: "love", twemojiHex: "1f498", keywords: ["arrow", "crush"] },
  { id: "love-kiss", label: "Kiss Mark", pack: "love", twemojiHex: "1f48b", keywords: ["lips", "xo"] },
  { id: "love-redheart", label: "Red Heart", pack: "love", twemojiHex: "2764", keywords: ["classic", "love"] },
  { id: "love-pinkheart", label: "Pink Heart", pack: "love", twemojiHex: "1fa77", keywords: ["pastel", "cute"] },
  { id: "love-blueheart", label: "Sky Heart", pack: "love", twemojiHex: "1fa75", keywords: ["pastel", "blue"] },
  { id: "love-purpleheart", label: "Violet Heart", pack: "love", twemojiHex: "1f49c", keywords: ["purple", "love"] },
  { id: "love-yellowheart", label: "Sunny Heart", pack: "love", twemojiHex: "1f49b", keywords: ["friend", "gold"] },
  { id: "love-whiteheart", label: "Pearl Heart", pack: "love", twemojiHex: "1f90d", keywords: ["pure", "wedding"] },
  { id: "love-exclaim", label: "Heart Stamp", pack: "love", twemojiHex: "2763", keywords: ["love", "note"] },
  { id: "love-smilehearts", label: "Adore Face", pack: "love", twemojiHex: "1f970", keywords: ["blush", "sweet"] },
  { id: "love-hug", label: "Warm Hug", pack: "love", twemojiHex: "1f917", keywords: ["care", "miss you"] },
  { id: "love-rose", label: "Red Rose", pack: "love", twemojiHex: "1f339", keywords: ["flower", "romance"] },
  { id: "love-hibiscus", label: "Hibiscus", pack: "love", twemojiHex: "1f33a", keywords: ["flower", "pink"] },
  { id: "love-sakura", label: "Cherry Blossom", pack: "love", twemojiHex: "1f338", keywords: ["spring", "sakura", "flower"] },
  { id: "love-tulip", label: "Tulip", pack: "love", twemojiHex: "1f337", keywords: ["flower", "spring"] },
  { id: "love-sunflower", label: "Sunflower", pack: "love", twemojiHex: "1f33b", keywords: ["flower", "bright"] },
  { id: "love-ring", label: "Diamond Ring", pack: "love", twemojiHex: "1f48d", keywords: ["engaged", "wedding"] },
  { id: "love-hands", label: "Heart Hands", pack: "love", twemojiHex: "1faf6", keywords: ["thanks", "care"] },
  { id: "love-teddy", label: "Teddy Bear", pack: "love", twemojiHex: "1f9f8", keywords: ["plush", "cute"] },
  { id: "love-dove", label: "Peace Dove", pack: "love", twemojiHex: "1f54a", keywords: ["grace", "wedding"] },
  { id: "love-butterfly", label: "Butterfly", pack: "love", twemojiHex: "1f98b", keywords: ["spring", "blue"] },
  { id: "love-blossom", label: "Daisy Blossom", pack: "love", twemojiHex: "1f33c", keywords: ["flower", "yellow"] },

  // ── Cozy & Critters Pack (28 Twemoji Vector Die-Cuts) ───────────────────────
  { id: "cozy-coffee", label: "Hot Coffee", pack: "cozy", twemojiHex: "2615", keywords: ["cafe", "latte", "morning"] },
  { id: "cozy-tea", label: "Matcha Tea", pack: "cozy", twemojiHex: "1f375", keywords: ["warm", "zen"] },
  { id: "cozy-boba", label: "Boba Tea", pack: "cozy", twemojiHex: "1f9cb", keywords: ["bubble", "drink"] },
  { id: "cozy-croissant", label: "Croissant", pack: "cozy", twemojiHex: "1f950", keywords: ["bakery", "breakfast"] },
  { id: "cozy-strawberry", label: "Strawberry", pack: "cozy", twemojiHex: "1f353", keywords: ["berry", "sweet", "fruit"] },
  { id: "cozy-shortcake", label: "Shortcake", pack: "cozy", twemojiHex: "1f370", keywords: ["cake", "dessert"] },
  { id: "cozy-donut", label: "Pink Donut", pack: "cozy", twemojiHex: "1f369", keywords: ["treat", "sweet"] },
  { id: "cozy-cookie", label: "Cookie", pack: "cozy", twemojiHex: "1f36a", keywords: ["bake", "chocolate"] },
  { id: "cozy-pancakes", label: "Pancakes", pack: "cozy", twemojiHex: "1f95e", keywords: ["brunch", "syrup"] },
  { id: "cozy-icecream", label: "Soft Serve", pack: "cozy", twemojiHex: "1f366", keywords: ["summer", "treat"] },
  { id: "cozy-dango", label: "Dango", pack: "cozy", twemojiHex: "1f361", keywords: ["mochi", "pastel"] },
  { id: "cozy-honey", label: "Honey Pot", pack: "cozy", twemojiHex: "1f36f", keywords: ["sweet", "bear"] },
  { id: "cozy-cat", label: "Cute Cat", pack: "cozy", twemojiHex: "1f431", keywords: ["kitty", "pet", "animal"] },
  { id: "cozy-dog", label: "Happy Puppy", pack: "cozy", twemojiHex: "1f436", keywords: ["dog", "pet", "animal"] },
  { id: "cozy-bunny", label: "Bunny", pack: "cozy", twemojiHex: "1f430", keywords: ["rabbit", "cute"] },
  { id: "cozy-bear", label: "Cozy Bear", pack: "cozy", twemojiHex: "1f43b", keywords: ["cub", "animal"] },
  { id: "cozy-panda", label: "Panda", pack: "cozy", twemojiHex: "1f43c", keywords: ["cute", "animal"] },
  { id: "cozy-fox", label: "Little Fox", pack: "cozy", twemojiHex: "1f98a", keywords: ["autumn", "animal"] },
  { id: "cozy-koala", label: "Koala", pack: "cozy", twemojiHex: "1f428", keywords: ["animal", "cute"] },
  { id: "cozy-chick", label: "Baby Chick", pack: "cozy", twemojiHex: "1f425", keywords: ["yellow", "bird"] },
  { id: "cozy-penguin", label: "Penguin", pack: "cozy", twemojiHex: "1f427", keywords: ["winter", "bird"] },
  { id: "cozy-frog", label: "Happy Frog", pack: "cozy", twemojiHex: "1f438", keywords: ["green", "cute"] },
  { id: "cozy-cloud", label: "Fluffy Cloud", pack: "cozy", twemojiHex: "2601", keywords: ["sky", "dream"] },
  { id: "cozy-moon", label: "Crescent Moon", pack: "cozy", twemojiHex: "1f319", keywords: ["night", "sleep"] },
  { id: "cozy-sun", label: "Bright Sun", pack: "cozy", twemojiHex: "2600", keywords: ["warm", "day"] },
  { id: "cozy-mushroom", label: "Mushroom", pack: "cozy", twemojiHex: "1f344", keywords: ["cottage", "forest"] },
  { id: "cozy-clover", label: "Four-Leaf Clover", pack: "cozy", twemojiHex: "1f340", keywords: ["luck", "green"] },
  { id: "cozy-plant", label: "Potted Plant", pack: "cozy", twemojiHex: "1fab4", keywords: ["houseplant", "cozy"] },

  // ── Pokémon Pack (32 Official Artwork Presets + Live Search) ─────────────────
  { id: "pkmn-25", label: "Pikachu", pack: "pokemon", pokemonId: 25 },
  { id: "pkmn-133", label: "Eevee", pack: "pokemon", pokemonId: 133 },
  { id: "pkmn-393", label: "Piplup", pack: "pokemon", pokemonId: 393 },
  { id: "pkmn-363", label: "Spheal", pack: "pokemon", pokemonId: 363 },
  { id: "pkmn-471", label: "Glaceon", pack: "pokemon", pokemonId: 471 },
  { id: "pkmn-10103", label: "Alolan Vulpix", pack: "pokemon", pokemonId: 10103 },
  { id: "pkmn-143", label: "Snorlax", pack: "pokemon", pokemonId: 143 },
  { id: "pkmn-131", label: "Lapras", pack: "pokemon", pokemonId: 131 },
  { id: "pkmn-39", label: "Jigglypuff", pack: "pokemon", pokemonId: 39 },
  { id: "pkmn-175", label: "Togepi", pack: "pokemon", pokemonId: 175 },
  { id: "pkmn-151", label: "Mew", pack: "pokemon", pokemonId: 151 },
  { id: "pkmn-778", label: "Mimikyu", pack: "pokemon", pokemonId: 778 },
  { id: "pkmn-94", label: "Gengar", pack: "pokemon", pokemonId: 94 },
  { id: "pkmn-54", label: "Psyduck", pack: "pokemon", pokemonId: 54 },
  { id: "pkmn-7", label: "Squirtle", pack: "pokemon", pokemonId: 7 },
  { id: "pkmn-722", label: "Rowlet", pack: "pokemon", pokemonId: 722 },
  { id: "pkmn-1", label: "Bulbasaur", pack: "pokemon", pokemonId: 1 },
  { id: "pkmn-4", label: "Charmander", pack: "pokemon", pokemonId: 4 },
  { id: "pkmn-52", label: "Meowth", pack: "pokemon", pokemonId: 52 },
  { id: "pkmn-58", label: "Growlithe", pack: "pokemon", pokemonId: 58 },
  { id: "pkmn-149", label: "Dragonite", pack: "pokemon", pokemonId: 149 },
  { id: "pkmn-152", label: "Chikorita", pack: "pokemon", pokemonId: 152 },
  { id: "pkmn-155", label: "Cyndaquil", pack: "pokemon", pokemonId: 155 },
  { id: "pkmn-158", label: "Totodile", pack: "pokemon", pokemonId: 158 },
  { id: "pkmn-172", label: "Pichu", pack: "pokemon", pokemonId: 172 },
  { id: "pkmn-197", label: "Umbreon", pack: "pokemon", pokemonId: 197 },
  { id: "pkmn-258", label: "Mudkip", pack: "pokemon", pokemonId: 258 },
  { id: "pkmn-282", label: "Gardevoir", pack: "pokemon", pokemonId: 282 },
  { id: "pkmn-448", label: "Lucario", pack: "pokemon", pokemonId: 448 },
  { id: "pkmn-700", label: "Sylveon", pack: "pokemon", pokemonId: 700 },
  { id: "pkmn-906", label: "Sprigatito", pack: "pokemon", pokemonId: 906 },
  { id: "pkmn-909", label: "Fuecoco", pack: "pokemon", pokemonId: 909 },

  // ── Animal Crossing Pack (8 Island Die-Cuts + 26 Live Villagers) ───────────
  { id: "ac-leaf", label: "Nook Leaf", pack: "acnh" },
  { id: "ac-bells", label: "Bell Bag", pack: "acnh" },
  { id: "ac-fossil", label: "Fossil Star", pack: "acnh" },
  { id: "ac-coffee", label: "Roost Coffee", pack: "acnh" },
  { id: "ac-balloon", label: "Balloon Present", pack: "acnh" },
  { id: "ac-turnip", label: "Turnip Bundle", pack: "acnh" },
  { id: "ac-starfrag", label: "Star Fragment", pack: "acnh" },
  { id: "ac-peach", label: "Juicy Peach", pack: "acnh" },

  // ── Sanrio Pack (8 Pastel Kawaii Die-Cuts + Live Wiki Characters) ──────────
  { id: "sr-kitty", label: "Hello Kitty", pack: "sanrio" },
  { id: "sr-melody", label: "My Melody", pack: "sanrio" },
  { id: "sr-cinna", label: "Cinnamoroll", pack: "sanrio" },
  { id: "sr-pom", label: "Pompompurin", pack: "sanrio" },
  { id: "sr-kuromi", label: "Kuromi", pack: "sanrio" },
  { id: "sr-milk", label: "Strawberry Milk", pack: "sanrio" },
  { id: "sr-mail", label: "Love Letter", pack: "sanrio" },
  { id: "sr-ribbon", label: "Pink Ribbon", pack: "sanrio" },

  // ── Seasonal & Stationery Pack (8 Bespoke Die-Cuts + 20 Seasonal Stickers) ─
  { id: "holiday-wreath", label: "Pine Wreath", pack: "holiday", keywords: ["christmas", "winter"] },
  { id: "holiday-snowglobe", label: "Cabin Snowglobe", pack: "holiday", keywords: ["winter", "snow"] },
  { id: "holiday-stamp", label: "North Pole Stamp", pack: "holiday", keywords: ["mail", "post"] },
  { id: "holiday-gift", label: "Holiday Gift", pack: "holiday", keywords: ["present", "christmas"] },
  { id: "holiday-cocoa", label: "Hot Cocoa Mug", pack: "holiday", keywords: ["winter", "warm"] },
  { id: "holiday-wax", label: "Crimson Wax Seal", pack: "holiday", keywords: ["letter", "envelope"] },
  { id: "holiday-stars", label: "Sparkle Stars", pack: "holiday", keywords: ["gold", "shine"] },
  { id: "holiday-bubble", label: "Warm & Cozy!", pack: "holiday", keywords: ["text", "speech"] },
  { id: "hol-tree", label: "Evergreen Tree", pack: "holiday", twemojiHex: "1f384", keywords: ["christmas", "winter"] },
  { id: "hol-santa", label: "Santa Claus", pack: "holiday", twemojiHex: "1f385", keywords: ["christmas", "winter"] },
  { id: "hol-snowman", label: "Snowman", pack: "holiday", twemojiHex: "2603", keywords: ["winter", "snow"] },
  { id: "hol-snowflake", label: "Snowflake", pack: "holiday", twemojiHex: "2744", keywords: ["winter", "ice"] },
  { id: "hol-bell", label: "Golden Bell", pack: "holiday", twemojiHex: "1f514", keywords: ["jingle", "christmas"] },
  { id: "hol-candy", label: "Wrapped Candy", pack: "holiday", twemojiHex: "1f36c", keywords: ["halloween", "sweet"] },
  { id: "hol-lollipop", label: "Swirl Lollipop", pack: "holiday", twemojiHex: "1f36d", keywords: ["sweet", "treat"] },
  { id: "hol-pumpkin", label: "Pumpkin", pack: "holiday", twemojiHex: "1f383", keywords: ["autumn", "fall", "halloween"] },
  { id: "hol-leaves", label: "Autumn Leaves", pack: "holiday", twemojiHex: "1f342", keywords: ["fall", "thanksgiving"] },
  { id: "hol-maple", label: "Maple Leaf", pack: "holiday", twemojiHex: "1f341", keywords: ["autumn", "fall"] },
  { id: "hol-beach", label: "Sunny Beach", pack: "holiday", twemojiHex: "1f3d6", keywords: ["summer", "vacation"] },
  { id: "hol-umbrella", label: "Beach Umbrella", pack: "holiday", twemojiHex: "26f1", keywords: ["summer", "sun"] },
  { id: "hol-airmail", label: "Air Mail", pack: "holiday", twemojiHex: "1f4e8", keywords: ["letter", "post"] },
  { id: "hol-pen", label: "Fountain Pen", pack: "holiday", twemojiHex: "1f58b", keywords: ["write", "stationery"] },
  { id: "hol-parcel", label: "Parcel Box", pack: "holiday", twemojiHex: "1f4e6", keywords: ["package", "delivery"] },
  { id: "hol-scroll", label: "Parchment Scroll", pack: "holiday", twemojiHex: "1f4dc", keywords: ["note", "letter"] },
  { id: "hol-camera", label: "Instant Camera", pack: "holiday", twemojiHex: "1f4f8", keywords: ["photo", "memory"] },
  { id: "hol-ribbon", label: "Keepsake Ribbon", pack: "holiday", twemojiHex: "1f397", keywords: ["bow", "memory"] },
  { id: "hol-lantern", label: "Glow Lantern", pack: "holiday", twemojiHex: "1f3ee", keywords: ["festival", "warm"] },
  { id: "hol-moonface", label: "Cozy Moon", pack: "holiday", twemojiHex: "1f31b", keywords: ["night", "dream"] },
];

export function getStickerById(id: string): StickerCatalogItem | undefined {
  return STICKER_CATALOG.find((s) => s.id === id);
}

export function searchLocalStickers(query: string): StickerCatalogItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return STICKER_CATALOG.filter((item) => {
    if (item.label.toLowerCase().includes(q)) return true;
    if (item.pack.toLowerCase().includes(q)) return true;
    if (item.id.toLowerCase().includes(q)) return true;
    return Boolean(item.keywords?.some((k) => k.toLowerCase().includes(q)));
  });
}

const VECTOR_STICKER_SVGS: Record<string, string> = {
  // ── Animal Crossing ─────────────────────────────────────────────────────────
  "ac-leaf": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <path d="M 88 26 C 48 22, 24 48, 28 84 C 64 88, 94 64, 88 26 Z" fill="#4ADE80" stroke="#15803D" stroke-width="3"/>
    <path d="M 28 84 L 18 98" stroke="#15803D" stroke-width="5" stroke-linecap="round"/>
    <path d="M 38 74 L 74 38" stroke="#166534" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="62" cy="48" r="10" fill="#BBF7D0"/>
    <circle cx="44" cy="64" r="7" fill="#DCFCE7"/>
  </svg>`,
  "ac-bells": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <path d="M 42 26 L 78 26 L 70 40 L 50 40 Z" fill="#FDE047" stroke="#92400E" stroke-width="2.5"/>
    <path d="M 46 40 C 20 56, 20 100, 60 100 C 100 100, 100 56, 74 40 Z" fill="#FACC15" stroke="#92400E" stroke-width="3"/>
    <rect x="44" y="36" width="32" height="7" rx="3.5" fill="#DC2626" stroke="#7F1D1D" stroke-width="1.5"/>
    <path d="M 60 56 L 64 66 L 74 66 L 66 72 L 69 82 L 60 76 L 51 82 L 54 72 L 46 66 L 56 66 Z" fill="#EA580C"/>
  </svg>`,
  "ac-fossil": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <circle cx="60" cy="60" r="42" fill="#38BDF8" stroke="#1E40AF" stroke-width="3"/>
    <path d="M 52 38 C 68 38, 78 48, 76 62 C 74 74, 62 80, 50 76 C 42 74, 40 62, 46 54 C 52 46, 62 48, 62 56" fill="none" stroke="#F8FAFC" stroke-width="7" stroke-linecap="round"/>
    <circle cx="38" cy="36" r="4" fill="#BAE6FD"/>
  </svg>`,
  "ac-coffee": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="60" cy="94" rx="34" ry="8" fill="#E2E8F0" stroke="#475569" stroke-width="2"/>
    <path d="M 80 56 C 98 56, 98 78, 80 80" fill="none" stroke="#166534" stroke-width="6" stroke-linecap="round"/>
    <path d="M 36 46 L 84 46 L 78 90 C 76 94, 44 94, 42 90 Z" fill="#FFFFFF" stroke="#166534" stroke-width="3"/>
    <ellipse cx="60" cy="46" rx="24" ry="6" fill="#78350F"/>
    <path d="M 52 28 Q 58 20 52 12 M 66 28 Q 72 20 66 12" fill="none" stroke="#CBD5E1" stroke-width="3" stroke-linecap="round"/>
    <circle cx="60" cy="68" r="10" fill="#166534"/>
  </svg>`,
  "ac-balloon": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="60" cy="36" rx="22" ry="25" fill="#EF4444" stroke="#991B1B" stroke-width="2.5"/>
    <ellipse cx="52" cy="28" rx="6" ry="9" fill="#FCA5A5" opacity="0.7"/>
    <line x1="60" y1="61" x2="60" y2="74" stroke="#94A3B8" stroke-width="2.2"/>
    <rect x="42" y="74" width="36" height="30" rx="5" fill="#FACC15" stroke="#B45309" stroke-width="2.5"/>
    <rect x="56" y="74" width="8" height="30" fill="#DC2626"/>
    <rect x="42" y="85" width="36" height="8" fill="#DC2626"/>
  </svg>`,
  "ac-turnip": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <path d="M 58 46 Q 42 20 28 30 Q 38 46 54 50 Z" fill="#22C55E" stroke="#15803D" stroke-width="2"/>
    <path d="M 62 46 Q 78 20 92 30 Q 82 46 66 50 Z" fill="#4ADE80" stroke="#15803D" stroke-width="2"/>
    <ellipse cx="48" cy="76" rx="22" ry="20" fill="#FFFBEB" stroke="#A8A29E" stroke-width="2.5"/>
    <ellipse cx="72" cy="78" rx="22" ry="20" fill="#FFFFFF" stroke="#A8A29E" stroke-width="2.5"/>
    <path d="M 42 92 L 38 100 M 72 95 L 72 103" stroke="#D6D3D1" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
  "ac-starfrag": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <path d="M 60 16 L 73 42 L 102 46 L 81 66 L 86 95 L 60 81 L 34 95 L 39 66 L 18 46 L 47 42 Z" fill="#FEF08A" stroke="#D97706" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="53" cy="57" r="2.8" fill="#78350F"/><circle cx="67" cy="57" r="2.8" fill="#78350F"/>
    <circle cx="48" cy="63" r="3.5" fill="#FDA4AF" opacity="0.75"/><circle cx="72" cy="63" r="3.5" fill="#FDA4AF" opacity="0.75"/>
  </svg>`,
  "ac-peach": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <path d="M 60 32 Q 76 16 90 26 Q 78 40 60 34 Z" fill="#4ADE80" stroke="#15803D" stroke-width="2"/>
    <path d="M 60 40 C 32 30, 18 58, 30 82 C 40 98, 60 104, 60 104 C 60 104, 80 98, 90 82 C 102 58, 88 30, 60 40 Z" fill="#FDA4AF" stroke="#E11D48" stroke-width="2.8"/>
    <path d="M 60 40 Q 64 62 60 84" fill="none" stroke="#FB7185" stroke-width="2.5" stroke-linecap="round"/>
    <ellipse cx="44" cy="56" rx="8" ry="12" transform="rotate(-18 44 56)" fill="#FFF1F2" opacity="0.7"/>
  </svg>`,

  // ── Hello Kitty & Friends ───────────────────────────────────────────────────
  "sr-kitty": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="hk-face" cx="45%" cy="35%" r="65%">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="80%" stop-color="#FFFDF9"/>
        <stop offset="100%" stop-color="#F6EFE6"/>
      </radialGradient>
      <linearGradient id="hk-bow" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FF5C77"/>
        <stop offset="100%" stop-color="#DC2626"/>
      </linearGradient>
    </defs>
    <!-- Smooth unified cat head + rounded ears silhouettes -->
    <path d="M 33 44 C 24 27, 30 16, 48 31 Q 60 28 72 31 C 90 16, 96 27, 87 44 C 98 54, 100 72, 91 84 C 82 95, 38 95, 29 84 C 20 72, 22 54, 33 44 Z" fill="url(#hk-face)" stroke="#3D2622" stroke-width="3.2" stroke-linejoin="round"/>
    <!-- Inner ear shading -->
    <path d="M 34 39 C 31 30, 35 24, 44 33" fill="none" stroke="#FCE7F3" stroke-width="3" stroke-linecap="round"/>
    <!-- Rosy cheeks -->
    <ellipse cx="36" cy="73" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.55"/>
    <ellipse cx="84" cy="73" rx="6" ry="3.5" fill="#FDA4AF" opacity="0.55"/>
    <!-- Classic oval button eyes with soft catchlight -->
    <ellipse cx="42" cy="65" rx="3.4" ry="4.7" fill="#3D2622"/>
    <circle cx="40.8" cy="63.3" r="1.2" fill="#FFFFFF"/>
    <ellipse cx="78" cy="65" rx="3.4" ry="4.7" fill="#3D2622"/>
    <circle cx="76.8" cy="63.3" r="1.2" fill="#FFFFFF"/>
    <!-- Warm golden nose -->
    <ellipse cx="60" cy="73" rx="5.2" ry="3.6" fill="#FBBF24" stroke="#B45309" stroke-width="1.6"/>
    <!-- Rounded whiskers -->
    <g stroke="#3D2622" stroke-width="2.4" stroke-linecap="round">
      <line x1="15" y1="60" x2="26" y2="62"/>
      <line x1="13" y1="69" x2="25" y2="69"/>
      <line x1="16" y1="78" x2="27" y2="76"/>
      <line x1="105" y1="60" x2="94" y2="62"/>
      <line x1="107" y1="69" x2="95" y2="69"/>
      <line x1="104" y1="78" x2="93" y2="76"/>
    </g>
    <!-- Signature tilted twin-loop bow -->
    <g transform="translate(82 35) rotate(22)">
      <path d="M -3 0 C -17 -13, -21 11, -3 4 Z" fill="url(#hk-bow)" stroke="#7F1D1D" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M 3 0 C 17 -13, 21 11, 3 4 Z" fill="url(#hk-bow)" stroke="#7F1D1D" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="-10" cy="-2" r="2.2" fill="#FFE4E6" opacity="0.65"/>
      <circle cx="10" cy="-2" r="2.2" fill="#FFE4E6" opacity="0.65"/>
      <circle cx="0" cy="1.5" r="5.2" fill="url(#hk-bow)" stroke="#7F1D1D" stroke-width="2.2"/>
    </g>
  </svg>`,
  "sr-melody": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="mel-hood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FDA4AF"/>
        <stop offset="100%" stop-color="#F472B6"/>
      </linearGradient>
    </defs>
    <!-- Long upright ear & cute floppy bent ear -->
    <path d="M 41 48 C 34 22, 41 12, 50 18 C 56 22, 54 44, 52 50 Z" fill="url(#mel-hood)" stroke="#701A43" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M 68 46 C 72 22, 86 15, 92 27 C 96 36, 86 50, 76 52 Z" fill="url(#mel-hood)" stroke="#701A43" stroke-width="2.8" stroke-linejoin="round"/>
    <!-- Plush round hood -->
    <path d="M 24 72 C 22 44, 98 44, 96 72 C 95 92, 78 98, 60 98 C 42 98, 25 92, 24 72 Z" fill="url(#mel-hood)" stroke="#701A43" stroke-width="3"/>
    <!-- Soft cream face opening -->
    <ellipse cx="60" cy="76" rx="25" ry="18" fill="#FFFDF9" stroke="#701A43" stroke-width="2"/>
    <ellipse cx="44" cy="78" rx="4.5" ry="2.6" fill="#FECDD3"/>
    <ellipse cx="76" cy="78" rx="4.5" ry="2.6" fill="#FECDD3"/>
    <ellipse cx="48" cy="72" rx="2.9" ry="4" fill="#3D2622"/><circle cx="47" cy="70.6" r="1" fill="#FFFFFF"/>
    <ellipse cx="72" cy="72" rx="2.9" ry="4" fill="#3D2622"/><circle cx="71" cy="70.6" r="1" fill="#FFFFFF"/>
    <ellipse cx="60" cy="77" rx="3.4" ry="2.3" fill="#FBBF24" stroke="#B45309" stroke-width="1"/>
    <!-- 5-petal white daisy on hood -->
    <g transform="translate(38 52)">
      <circle cx="0" cy="-6" r="4.2" fill="#FFFFFF" stroke="#9D174D" stroke-width="1.4"/>
      <circle cx="5.7" cy="-1.8" r="4.2" fill="#FFFFFF" stroke="#9D174D" stroke-width="1.4"/>
      <circle cx="3.5" cy="4.8" r="4.2" fill="#FFFFFF" stroke="#9D174D" stroke-width="1.4"/>
      <circle cx="-3.5" cy="4.8" r="4.2" fill="#FFFFFF" stroke="#9D174D" stroke-width="1.4"/>
      <circle cx="-5.7" cy="-1.8" r="4.2" fill="#FFFFFF" stroke="#9D174D" stroke-width="1.4"/>
      <circle cx="0" cy="0" r="3.2" fill="#FACC15"/>
    </g>
  </svg>`,
  "sr-cinna": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="cin-body" cx="45%" cy="35%" r="70%">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="100%" stop-color="#F0F9FF"/>
      </radialGradient>
    </defs>
    <!-- Fluffy cloud-like floppy ears -->
    <path d="M 35 60 C 18 50, 8 66, 15 80 C 20 90, 32 82, 37 72 Z" fill="url(#cin-body)" stroke="#38BDF8" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M 85 60 C 102 50, 112 66, 105 80 C 100 90, 88 82, 83 72 Z" fill="url(#cin-body)" stroke="#38BDF8" stroke-width="2.8" stroke-linejoin="round"/>
    <!-- Plump wide puppy head -->
    <ellipse cx="60" cy="64" rx="30" ry="23" fill="url(#cin-body)" stroke="#38BDF8" stroke-width="3"/>
    <!-- Sky-blue eyes & rosy pink cheeks -->
    <ellipse cx="45" cy="63" rx="3.4" ry="4.4" fill="#0284C7"/><circle cx="43.8" cy="61.5" r="1.2" fill="#FFFFFF"/>
    <ellipse cx="75" cy="63" rx="3.4" ry="4.4" fill="#0284C7"/><circle cx="73.8" cy="61.5" r="1.2" fill="#FFFFFF"/>
    <ellipse cx="38" cy="70" rx="5.2" ry="3.2" fill="#FBCFE8"/>
    <ellipse cx="82" cy="70" rx="5.2" ry="3.2" fill="#FBCFE8"/>
    <!-- Sweet 'w' smile -->
    <path d="M 53 68 Q 56.5 72 60 68 Q 63.5 72 67 68" fill="none" stroke="#0284C7" stroke-width="2.2" stroke-linecap="round"/>
    <!-- Little star accent -->
    <path d="M 88 34 L 90.5 40 L 96 42 L 90.5 44 L 88 50 L 85.5 44 L 80 42 L 85.5 40 Z" fill="#FDE047" stroke="#F59E0B" stroke-width="1"/>
  </svg>`,
  "sr-pom": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="pom-gold" cx="45%" cy="35%" r="70%">
        <stop offset="0%" stop-color="#FEF9C3"/>
        <stop offset="100%" stop-color="#FDE047"/>
      </radialGradient>
    </defs>
    <!-- Soft floppy custard ears -->
    <path d="M 33 52 C 18 58, 16 84, 30 88 C 38 90, 41 72, 41 62 Z" fill="url(#pom-gold)" stroke="#78350F" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M 87 52 C 102 58, 104 84, 90 88 C 82 90, 79 72, 79 62 Z" fill="url(#pom-gold)" stroke="#78350F" stroke-width="2.6" stroke-linejoin="round"/>
    <!-- Cozy round puppy head -->
    <path d="M 30 70 C 30 46, 90 46, 90 70 C 90 92, 74 96, 60 96 C 46 96, 30 92, 30 70 Z" fill="url(#pom-gold)" stroke="#78350F" stroke-width="2.8"/>
    <!-- Espresso brown beret -->
    <ellipse cx="60" cy="43" rx="22" ry="8.5" fill="#78350F" stroke="#451A03" stroke-width="2.2"/>
    <rect x="57.5" y="32" width="5" height="8" rx="2.5" fill="#78350F" stroke="#451A03" stroke-width="1.6"/>
    <!-- Rosy cheeks & gentle expression -->
    <ellipse cx="41" cy="74" rx="4.6" ry="2.8" fill="#FDBA74" opacity="0.65"/>
    <ellipse cx="79" cy="74" rx="4.6" ry="2.8" fill="#FDBA74" opacity="0.65"/>
    <circle cx="48" cy="67" r="2.8" fill="#451A03"/><circle cx="47.2" cy="66" r="0.9" fill="#FFFFFF"/>
    <circle cx="72" cy="67" r="2.8" fill="#451A03"/><circle cx="71.2" cy="66" r="0.9" fill="#FFFFFF"/>
    <ellipse cx="60" cy="71" rx="2.4" ry="1.8" fill="#451A03"/>
    <path d="M 54 75 Q 57 79 60 74 Q 63 79 66 75" fill="none" stroke="#451A03" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  "sr-kuromi": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="kur-hood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#334155"/>
        <stop offset="100%" stop-color="#1E1B2E"/>
      </linearGradient>
    </defs>
    <!-- Pointed jester ears with pink pom-poms -->
    <path d="M 35 50 C 26 32, 22 20, 29 18 C 36 17, 45 33, 49 44 Z" fill="url(#kur-hood)" stroke="#0F172A" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M 85 50 C 94 32, 98 20, 91 18 C 84 17, 75 33, 71 44 Z" fill="url(#kur-hood)" stroke="#0F172A" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="28" cy="18" r="4.5" fill="#F472B6" stroke="#9D174D" stroke-width="1.5"/>
    <circle cx="92" cy="18" r="4.5" fill="#F472B6" stroke="#9D174D" stroke-width="1.5"/>
    <!-- Rounded jester hood + white face -->
    <ellipse cx="60" cy="70" rx="33" ry="26" fill="url(#kur-hood)" stroke="#0F172A" stroke-width="2.8"/>
    <path d="M 38 74 C 38 61, 52 57, 60 63 C 68 57, 82 61, 82 74 C 82 88, 70 92, 60 92 C 50 92, 38 88, 38 74 Z" fill="#FFFDF9"/>
    <!-- Pastel pink skull medallion on forehead -->
    <circle cx="60" cy="51" r="6" fill="#F472B6"/>
    <circle cx="58" cy="50.5" r="1.2" fill="#1E1B2E"/><circle cx="62" cy="50.5" r="1.2" fill="#1E1B2E"/>
    <!-- Sassy tilted eyes & pink nose -->
    <ellipse cx="49" cy="72" rx="2.8" ry="3.8" fill="#1E1B2E"/><circle cx="48.2" cy="70.6" r="1" fill="#FFFFFF"/>
    <ellipse cx="71" cy="72" rx="2.8" ry="3.8" fill="#1E1B2E"/><circle cx="70.2" cy="70.6" r="1" fill="#FFFFFF"/>
    <path d="M 44 66 L 53 69" stroke="#1E1B2E" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M 76 66 L 67 69" stroke="#1E1B2E" stroke-width="1.6" stroke-linecap="round"/>
    <ellipse cx="60" cy="77" rx="2.8" ry="2" fill="#F472B6"/>
    <path d="M 55 81 Q 60 85 65 81" fill="none" stroke="#1E1B2E" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,
  "sr-milk": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="milk-top" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FCE7F3"/>
        <stop offset="100%" stop-color="#F9A8D4"/>
      </linearGradient>
    </defs>
    <!-- Cute straw -->
    <path d="M 72 28 L 76 14 L 88 12" fill="none" stroke="#FB7185" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- Pastel milk carton body -->
    <rect x="42" y="18" width="36" height="8" rx="3" fill="#F9A8D4" stroke="#9D174D" stroke-width="2.2"/>
    <polygon points="40,26 80,26 89,44 31,44" fill="url(#milk-top)" stroke="#9D174D" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="31" y="44" width="58" height="58" rx="8" fill="#FFFFFF" stroke="#9D174D" stroke-width="2.6"/>
    <rect x="31" y="56" width="58" height="34" fill="#FCE7F3"/>
    <!-- Glossy strawberry center badge -->
    <path d="M 60 61 C 50 61, 47 71, 60 83 C 73 71, 70 61, 60 61 Z" fill="#F43F5E" stroke="#881337" stroke-width="1.6"/>
    <path d="M 53 60 L 60 64 L 67 60 L 60 58 Z" fill="#4ADE80" stroke="#166534" stroke-width="1.2"/>
    <circle cx="57" cy="68" r="1.2" fill="#FFF1F2"/><circle cx="63" cy="70" r="1.2" fill="#FFF1F2"/><circle cx="60" cy="75" r="1.2" fill="#FFF1F2"/>
    <line x1="39" y1="51" x2="81" y2="51" stroke="#F472B6" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  "sr-mail": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="mail-env" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FFF5F7"/>
        <stop offset="100%" stop-color="#FCE7F3"/>
      </linearGradient>
    </defs>
    <rect x="14" y="28" width="92" height="64" rx="14" fill="url(#mail-env)" stroke="#DB2777" stroke-width="3"/>
    <path d="M 18 33 L 60 65 L 102 33" fill="none" stroke="#EC4899" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M 20 86 L 44 64 M 100 86 L 76 64" stroke="#F9A8D4" stroke-width="2.2" stroke-linecap="round"/>
    <!-- Glossy heart sticker seal -->
    <path d="M 60 76 C 43 62, 43 45, 60 54 C 77 45, 77 62, 60 76 Z" fill="#F43F5E" stroke="#9F1239" stroke-width="2"/>
    <ellipse cx="53" cy="56" rx="2.6" ry="1.6" transform="rotate(-24 53 56)" fill="#FFE4E6" opacity="0.8"/>
    <circle cx="96" cy="24" r="3" fill="#FDE047"/>
  </svg>`,
  "sr-ribbon": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="rib-pink" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FBCFE8"/>
        <stop offset="50%" stop-color="#F472B6"/>
        <stop offset="100%" stop-color="#EC4899"/>
      </linearGradient>
    </defs>
    <!-- Flowing ribbon tails -->
    <path d="M 55 58 L 32 95 L 44 89 L 49 97 L 60 65 Z" fill="#EC4899" stroke="#9D174D" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M 65 58 L 88 95 L 76 89 L 71 97 L 60 65 Z" fill="#EC4899" stroke="#9D174D" stroke-width="2.4" stroke-linejoin="round"/>
    <!-- Soft curved bow loops -->
    <path d="M 56 48 C 24 22, 10 42, 18 62 C 26 78, 48 64, 56 54 Z" fill="url(#rib-pink)" stroke="#9D174D" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M 64 48 C 96 22, 110 42, 102 62 C 94 78, 72 64, 64 54 Z" fill="url(#rib-pink)" stroke="#9D174D" stroke-width="2.6" stroke-linejoin="round"/>
    <ellipse cx="32" cy="46" rx="7" ry="4" transform="rotate(-18 32 46)" fill="#FFF1F2" opacity="0.55"/>
    <ellipse cx="88" cy="46" rx="7" ry="4" transform="rotate(18 88 46)" fill="#FFF1F2" opacity="0.55"/>
    <!-- Knot with tiny pearl highlight -->
    <rect x="51" y="41" width="18" height="20" rx="8" fill="#F472B6" stroke="#9D174D" stroke-width="2.6"/>
    <circle cx="57" cy="47" r="2.2" fill="#FFF1F2" opacity="0.7"/>
  </svg>`,

  // ── Seasonal & Stationery ───────────────────────────────────────────────────
  "holiday-wreath": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <circle cx="60" cy="62" r="36" fill="none" stroke="#166534" stroke-width="18"/>
    <circle cx="60" cy="62" r="36" fill="none" stroke="#22C55E" stroke-width="8" stroke-dasharray="10 8"/>
    <circle cx="38" cy="44" r="4" fill="#DC2626"/><circle cx="84" cy="48" r="4" fill="#DC2626"/>
    <circle cx="44" cy="84" r="4" fill="#DC2626"/><circle cx="78" cy="82" r="4" fill="#DC2626"/>
    <polygon points="60,26 42,16 48,34" fill="#DC2626"/><polygon points="60,26 78,16 72,34" fill="#DC2626"/>
    <circle cx="60" cy="26" r="6" fill="#B91C1C"/>
  </svg>`,
  "holiday-snowglobe": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <circle cx="60" cy="54" r="38" fill="#1E3A5F" stroke="#BAE6FD" stroke-width="3"/>
    <path d="M 28 70 Q 60 60 92 70 A 38 38 0 0 1 28 70 Z" fill="#FFFFFF"/>
    <polygon points="60,34 48,60 72,60" fill="#166534"/>
    <circle cx="44" cy="42" r="2" fill="#FFFFFF"/><circle cx="76" cy="38" r="2.2" fill="#FFFFFF"/>
    <circle cx="66" cy="26" r="1.8" fill="#FDE68A"/>
    <rect x="36" y="86" width="48" height="20" rx="6" fill="#92400E" stroke="#F59E0B" stroke-width="2"/>
  </svg>`,
  "holiday-stamp": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <rect x="14" y="18" width="92" height="84" rx="6" fill="#FAF4E6" stroke="#B91C1C" stroke-width="3" stroke-dasharray="5 3"/>
    <circle cx="60" cy="54" r="18" fill="none" stroke="#B91C1C" stroke-width="2"/>
    <path d="M 60 40 L 63 50 L 73 50 L 65 56 L 68 66 L 60 60 L 52 66 L 55 56 L 47 50 L 57 50 Z" fill="#B91C1C"/>
    <text x="60" y="90" text-anchor="middle" font-family="Georgia, serif" font-size="11" font-weight="bold" fill="#7F1D1D">AIR MAIL</text>
  </svg>`,
  "holiday-gift": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <rect x="24" y="44" width="72" height="58" rx="8" fill="#DC2626" stroke="#7F1D1D" stroke-width="2"/>
    <rect x="20" y="34" width="80" height="18" rx="5" fill="#EF4444" stroke="#7F1D1D" stroke-width="2"/>
    <rect x="54" y="34" width="12" height="68" fill="#FACC15"/>
    <path d="M 60 34 C 42 14, 34 32, 60 34 C 86 32, 78 14, 60 34 Z" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
  </svg>`,
  "holiday-cocoa": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <path d="M 84 58 C 102 58, 102 86, 84 86" fill="none" stroke="#B91C1C" stroke-width="7" stroke-linecap="round"/>
    <rect x="28" y="46" width="56" height="52" rx="12" fill="#B91C1C" stroke="#7F1D1D" stroke-width="2.5"/>
    <ellipse cx="56" cy="46" rx="28" ry="8" fill="#451A03"/>
    <rect x="40" y="39" width="12" height="9" rx="3" fill="#FFFFFF"/>
    <rect x="55" y="37" width="12" height="9" rx="3" fill="#FFF7ED"/>
    <path d="M 42 26 Q 48 18 42 10 M 62 24 Q 68 16 62 8" fill="none" stroke="#E2E8F0" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
  "holiday-wax": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <circle cx="60" cy="60" r="42" fill="#B91C1C" stroke="#7F1D1D" stroke-width="3"/>
    <circle cx="60" cy="60" r="30" fill="none" stroke="#FDE68A" stroke-width="2"/>
    <path d="M 60 40 L 64 53 L 77 53 L 66 61 L 70 74 L 60 66 L 50 74 L 54 61 L 43 53 L 56 53 Z" fill="#FEF08A"/>
  </svg>`,
  "holiday-stars": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <path d="M 52 16 L 60 44 L 88 52 L 60 60 L 52 88 L 44 60 L 16 52 L 44 44 Z" fill="#FACC15" stroke="#B45309" stroke-width="2"/>
    <path d="M 90 66 L 94 78 L 106 82 L 94 86 L 90 98 L 86 86 L 74 82 L 86 78 Z" fill="#FEF08A" stroke="#D97706" stroke-width="1.5"/>
  </svg>`,
  "holiday-bubble": `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
    <rect x="12" y="24" width="96" height="58" rx="18" fill="#FFFFFF" stroke="#1E293B" stroke-width="3"/>
    <polygon points="36,80 48,80 34,98" fill="#FFFFFF" stroke="#1E293B" stroke-width="3"/>
    <text x="60" y="50" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="900" fill="#B91C1C">WARM &amp;</text>
    <text x="60" y="67" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="900" fill="#1E293B">COZY!</text>
  </svg>`,
};

export function renderStickerSvgMarkup(stickerId: string): string | null {
  return VECTOR_STICKER_SVGS[stickerId] ?? null;
}
