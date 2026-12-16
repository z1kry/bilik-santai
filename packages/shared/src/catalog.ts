import type {
  AccessoryId,
  EmojiReaction,
  GameCategory,
  GameId,
  GameMeta,
} from './types.js';

export const AVATAR_COLORS = [
  '#FF5D5D', // Coral Red
  '#3B82F6', // Electric Blue
  '#22C55E', // Vivid Green
  '#F59E0B', // Sunny Amber
  '#A855F7', // Pop Purple
  '#EC4899', // Hot Pink
  '#06B6D4', // Bright Cyan
  '#F97316', // Tangy Orange
] as const;

export interface AccessoryOption {
  id: AccessoryId;
  label: string;
  emoji: string;
}

export const ACCESSORY_OPTIONS: AccessoryOption[] = [
  { id: 'none', label: 'Plain', emoji: '🙂' },
  { id: 'cap', label: 'Cap', emoji: '🧢' },
  { id: 'crown', label: 'Crown', emoji: '👑' },
  { id: 'glasses', label: 'Shades', emoji: '🕶️' },
  { id: 'headband', label: 'Band', emoji: '🥋' },
  { id: 'peci', label: 'Peci', emoji: '🎩' },
  { id: 'helmet', label: 'Helmet', emoji: '🪖' },
];

export const EMOJI_REACTIONS: EmojiReaction[] = ['😂', '🔥', '😱', '👏', '❤️', '💀'];

export const BOT_NAMES = [
  'RoboRico',
  'PixelPip',
  'TurboTia',
  'MochiBot',
  'ZappyZoe',
  'BouncyBen',
  'KopiKai',
  'NoodleMax',
];

export const GAME_CATEGORIES: { id: 'all' | GameCategory; label: string }[] = [
  { id: 'all', label: 'All Games' },
  { id: 'arena', label: 'Arena Brawl' },
  { id: 'sports', label: 'Sports & Arcade' },
  { id: 'party', label: 'Brain & Party' },
];

export const GAME_CATALOG: GameMeta[] = [
  {
    id: 'lumba-santai',
    category: 'sports',
    name: 'Lumba Santai',
    tagline: 'Malaysian Street Racer — TV Overview + Phone 1st-Person Cockpit (16 Circuits)',
    description:
      'Race up to 8 friends across 16 iconic Malaysian circuits—from KL Pasar Malam, SmartTAG Toll Plaza & Penang Bridge to Genting Touge, Cameron Highlands, Sepang & Langkawi! Pick from 8 local legends (The King, Retro Saga, Teksi Bermeter, Sporty Kapcai, Makan Go! Scooter, Kampung Durian Pickup, Modified Tuner & Kancil Micro) with authentic right-hand-drive phone cockpits, rearview mirrors, Durian Bombs, Teh Tarik Nitro & High-Beam Flashes!',
    minPlayers: 1,
    maxPlayers: 8,
    durationLabel: '2–4 min',
    controllerType: 'racer-cockpit',
    controllerLabel: '1st-Person Cockpit + Wheel',
    accentColor: '#FF7A1A',
    emoji: '🏎️',
    rules: {
      goal: 'Cross the finish line first, rack up the highest Drift & Stunt combo, or survive Elimination across 16 Malaysian circuits!',
      howToPlay:
        'Hold your phone in Landscape for an authentic Malaysian 1st-person cockpit! Auto-accelerate is on—steer with the glowing Virtual Wheel (or Gyro Tilt), hold DRIFT around corners to charge Teh Tarik Nitro, tap BOOST to blast ahead, and hit ITEM for Durian Bombs, High-Beam Flash, Touch \'n Go Shield, or your Horn!',
      howToWin:
        'Win Single Races, dominate a 4-Race Malaysia Cup, be Last Racer Standing in Elimination, or top the Drift & Stunt Jam leaderboard to earn Raja Jalanraya honors!',
    },
  },
  {
    id: 'lagenda-royale',
    category: 'arena',
    name: 'Lagenda Royale',
    tagline: 'Hand-Drawn Malaysian Folklore Clash — 6 Illustrated Arenas & 16 Legends',
    description:
      'Command 16 hand-drawn Malaysian legends & street heroes—Hang Tuah, Mat Rempit, Bomba, Pontianak, Gajah Perang, Durian Runtuh & Ribut Petir—across 6 illustrated arenas (Kampung Nelayan, Pasar Malam, Kota A Famosa, Hutan Belum, Gua Batu & Menara Langit)! Draft decks in Sesi Undian Pasar Malam, aim cards on your phone arena map, survive Hujan Lebat & Musim Durian, and topple the rival Istana!',
    minPlayers: 1,
    maxPlayers: 8,
    durationLabel: '3 min',
    controllerType: 'royale-deck',
    controllerLabel: 'Royale Deck',
    accentColor: '#F59E0B',
    emoji: '🏰',
    rules: {
      goal: 'Destroy more rival Balai & Istana towers than your opponent—or topple their main Istana for an instant 3-Crown victory!',
      howToPlay:
        'Choose from 6 illustrated Malaysian arenas, then draft 8 cards in Sesi Undian Pasar Malam (or toggle Quick Battle). During battle, spend regenerating Semangat by tapping a hand-drawn card and aiming on your phone arena map while a live target ring glows on the TV. Watch for Hujan Lebat (+25% Ribut Petir!) and Musim Durian!',
      howToWin:
        '3:00 classic duel (final 1:00 is 2× Semangat FRENZY, plus 60s 3× Sudden Death if tied). Spectators cheer with Kompang bursts and queue up Winner-Stays-On!',
    },
  },
  {
    id: 'santai-piano',
    category: 'party',
    name: 'Santai Piano',
    tagline: '3D Neon Concert Piano Tiles + Custom MP3 & MIDI Playlist Studio',
    description:
      'Tap falling black tiles, hold glowing sustain ribbons, and nail double-thumb chords on your phone while a Three.js 3D Neon Grand Piano Stage lights up the TV! Play 6 built-in classics & Malaysian favorites — or upload your own .MP3/.WAV/.MID songs to build custom party playlists!',
    minPlayers: 1,
    maxPlayers: 8,
    durationLabel: '2–5 min',
    controllerType: 'piano-tiles',
    controllerLabel: 'Piano Tiles',
    accentColor: '#6366F1',
    emoji: '🎹',
    rules: {
      goal: 'Hit every falling black tile & glowing hold tile in rhythm to rack up the highest Score-Attack concert score across the playlist!',
      howToPlay:
        'Host builds a setlist from built-in songs (like Rasa Sayang, Chan Mali Chan, Für Elise & Canon in D) or uploads custom .MP3/.WAV/.MID songs. On your phone, tap the 4 lanes in time with the TV music — hold long tiles until they fill, and strike paired chords together on Hard/Expert!',
      howToWin:
        'Everyone plays the full setlist with zero elimination — mistakes reset your streak multiplier, while chaining 50+ hits ignites ×4 FEVER! Highest cumulative score wins the concert!',
    },
  },
  {
    id: 'santai-donkey',
    category: 'party',
    name: 'Santai Donkey',
    tagline: '3D Vintage Animal Pairing & Poker-Face Mind Games',
    description:
      'Classic Malaysian & Singaporean childhood Donkey card chaos on a cozy Three.js 3D parlor table! Draw blindly from your neighbor, bait them by nudging cards forward, slam matching animal pairs onto the felt, and pray you aren’t the last one holding THE DONKEY!',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '2–4 min',
    controllerType: 'donkey-hand',
    controllerLabel: 'Donkey Hand',
    accentColor: '#D97706',
    emoji: '🫏',
    rules: {
      goal: 'Empty your hand by matching vintage animal pairs and escape SAFE — never get stuck holding the lone DONKEY card at the end!',
      howToPlay:
        'Opening pairs clear automatically. On your turn, slide across your neighbor’s face-down fan on your phone (everyone sees your 3D pointer hover live on TV!) and tap to pull 1 card. When someone picks from you, shuffle your hand or BAIT/NUDGE a card forward to psych them out!',
      howToWin:
        'Hit "SLAM PAIR!" whenever you draw a match to clear your cards and escape early for top points. The very last player holding THE DONKEY gets crowned with Donkey Ears!',
    },
  },
  {
    id: 'santai-bingo',
    category: 'party',
    name: 'Santai Bingo',
    tagline: '3D Brass Cage 75-Ball Bingo with live voice caller',
    description:
      'Watch the gleaming Three.js 3D Brass Bingo Cage tumble and pop numbered B-I-N-G-O balls onto the TV Master Board while everyone daubs their unique 5×5 phone card and races to shout BINGO first!',
    minPlayers: 1,
    maxPlayers: 8,
    durationLabel: '3–6 min',
    controllerType: 'bingo-card',
    controllerLabel: 'Bingo Card',
    accentColor: '#F59E0B',
    emoji: '🎱',
    rules: {
      goal: 'Be the first player to complete the target Bingo pattern (Quick Line, Double Line, or Full House) on your 5×5 phone card!',
      howToPlay:
        'Listen to the Voice Caller & watch the 3D Brass Cage on TV. Tap matching called numbers on your phone card to stamp them with your ink dauber (fast daubs earn bonus points!).',
      howToWin:
        'Once your stamped squares complete the winning pattern, smash "SHOUT BINGO!" — watch out: calling a False Bingo buzzes and locks your phone for 6 seconds!',
    },
  },
  {
    id: 'senja',
    category: 'arena',
    name: 'SENJA',
    tagline: 'Monochrome Malaysian folklore dusk puzzle-platformer',
    description:
      'A Limbo-inspired 2D silhouette journey through waktu senja across 5 eerie Malaysian realms — rubber estates, mangrove swamps, abandoned Kapal Korek, flooded colonial shophouses, and the Wayang Kulit shadow realm. Play Solo or Pass-the-Torch!',
    minPlayers: 1,
    maxPlayers: 8,
    durationLabel: '15–25 min',
    controllerType: 'senja-pad',
    controllerLabel: 'Senja Shadow Pad',
    accentColor: '#1E293B',
    emoji: '🏮',
    rules: {
      goal: 'Guide the young child in baju & sarung through all 5 monochrome acts of waktu senja to reunite with the missing younger sibling at dawn (Subuh).',
      howToPlay:
        'Move left/right, Jump over traps, Hold Crouch/Hide behind cover when Hantu Galah approaches, Hold Grab/Interact to drag crates, pole the sampan & flip levers, and press Pelita (F) to drop or retrieve your lantern.',
      howToWin:
        'Reach the younger sibling past The Dalang in Act 5 to witness Ending: Subuh. In multiplayer, every death passes the torch smoothly to the next friend!',
    },
  },
  {
    id: 'masa-kembara',
    category: 'arena',
    name: 'Masa Kembara',
    tagline: 'Godot 2.5D Stardew-style 10-chapter Malaysian folklore RPG!',
    description:
      'Play solo, duo, or trio with NPC companions across 10 legendary Malaysian chapters! Explore Kampung Hub, forge Divine Keris & Grimoires, battle Si Tanggang, Nenek Kebayan, Raja Bersiong & Naga Tasik Chini, and enter the Infinite Dungeon!',
    minPlayers: 1,
    maxPlayers: 8,
    durationLabel: '30+ min',
    controllerType: 'kembara-pad',
    controllerLabel: 'Kembara RPG Pad',
    accentColor: '#FFC83D',
    emoji: '🧭',
    rules: {
      goal: 'Conquer all 10 chapters of Nusantara folklore—from Kampung Hub to Naga Tasik Chini, Ragnarok & Infinite Dungeon!',
      howToPlay:
        'P1 leads as Swordsman, P2 as Mage, P3 as Tank/Support (NPC companions fill empty slots at Guild Hall!). Use your phone to move, fight, forge Lv 5 weapons, buy potions & solve Pak Pandir’s quizzes.',
      howToWin:
        'Survive through Chapter 9 Ragnarok and climb as deep as possible in Chapter 10’s Infinite Dungeon before party lives run out!',
    },
  },
  {
    id: 'santai-quest',
    category: 'arena',
    name: 'Santai Quest',
    tagline: '4-Chapter 3D Malaysian folklore co-op adventure for 2–8 heroes!',
    description:
      'Team up across Kampung Santai, Taman Negara, Kota Melaka & Tasik Chini! Pick from 4 Nusantara Hero Classes, revive friends, battle Harimau Jadian & Naga Tasik Chini, and compete for Pendekar Agung MVP!',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '15–20 min',
    controllerType: 'quest-pad',
    controllerLabel: 'Hero Action Pad',
    accentColor: '#10B981',
    emoji: '🗡️',
    rules: {
      goal: 'Clear all 4 Malaysian realms together and slay Naga Tasik Chini while earning MVP points!',
      howToPlay:
        'Pick your Hero Class on your phone. Move with the joystick, tap ATTACK, DODGE crimson danger zones, trigger SPECIAL skills, and stand inside golden rings to revive downed friends!',
      howToWin:
        'Share 3 Team Continues to finish the quest! Earn MVP points for Relics, Boss Damage & Revives to claim the Pendekar Agung crown.',
    },
  },
  {
    id: 'santai-words',
    category: 'party',
    name: 'Santai Words',
    tagline: '3D 15×15 tabletop crossword duel — Bahasa Melayu & English modes!',
    description:
      'Play Malaysia’s classic 8-tile Bahasa Melayu word game or 7-tile English crossword on a 3D wooden board! Built-in EN/BM dictionary, 8s Rival Challenge bluffs, and smart zoom tile rack on your phone.',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '10–20 min',
    controllerType: 'word-rack',
    controllerLabel: 'Tile Rack',
    accentColor: '#FF7A1A',
    emoji: '🔤',
    rules: {
      goal: 'Score the highest points by building interlocking words across premium 3D bonus squares!',
      howToPlay:
        'Tap a starting square on your phone grid (tap again to switch → / ↓), tap tiles from your private rack to spell, and hit PLAY! Unlisted words open an 8s Rival Challenge window.',
      howToWin:
        'Highest score when the tile bag empties (or everyone passes) wins! Clear your full rack in one turn for a +40 (BM) or +50 (EN) bonus.',
    },
  },
  {
    id: 'santai-jutaria',
    category: 'party',
    name: 'Santai Jutaria',
    tagline: 'Classic 40-tile 3D Malaysian property board game in RM!',
    description:
      'Roll 3D dice across Malaysia from Alor Setar to KLCC Twin Towers! Buy streets, build houses & hotels, scoop Free Parking jackpots, and become the richest Jutawan from your phone wallet.',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '20–45 min',
    controllerType: 'jutaria-pad',
    controllerLabel: 'Tycoon Wallet',
    accentColor: '#FFC83D',
    emoji: '🏙️',
    rules: {
      goal: 'Bankrupt your rivals or finish with the highest Net Worth in RM!',
      howToPlay:
        'Complete 1 full lap past GO to unlock buying Malaysian properties & stations! Land directly on your own property to upgrade it with Houses & Hotels (1 upgrade per landing), and draw Chance & Community Chest cards.',
      howToWin:
        'Last Tycoon standing wins immediately—or richest Net Worth (Cash + Deeds + Houses/Hotels) after 60 rounds takes the crown!',
    },
  },
  {
    id: 'santai-brawl',
    category: 'arena',
    name: 'Santai Brawl',
    tagline: 'Brawlhalla-style sky-island platform fighter for up to 8 players!',
    description:
      'Rack up Damage %, triple-jump & wall-recover, grab falling Swords, Hammers, Rocket Lances & Bombs, and blast up to 7 friends off the floating island in 3-Stock chaos!',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '3 Stocks',
    controllerType: 'brawl-pad',
    controllerLabel: 'Brawl Gamepad',
    accentColor: '#00D4FF',
    emoji: '⚔️',
    rules: {
      goal: 'Knock every rival off the floating sky island into the blast zone!',
      howToPlay:
        'Move with the stick, triple-jump & wall-jump to recover, tap Light/Heavy to smash, Up+Heavy for Recovery, and Dodge to evade or grab Weapon Drops!',
      howToWin: 'Last brawler with remaining stocks (3 stocks each) wins!',
    },
  },
  {
    id: 'santai-fight',
    category: 'arena',
    name: 'Santai Fight',
    tagline: '3D Three.js rooftop dojo fighting duel—Best of 3 KOs wins!',
    description:
      'Step into a 60fps 3D rooftop cyber-dojo! Turn your phone into a landscape arcade fightpad with Punch, Kick, Block, Jump & glowing Super moves while friends cheer live.',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: 'Best of 3',
    controllerType: 'fight-pad',
    controllerLabel: 'Arcade Fightpad',
    accentColor: '#FF7A1A',
    emoji: '🥊',
    rules: {
      goal: 'Knock out your rival in a Best-of-3 3D arcade showdown!',
      howToPlay:
        'Use Left/Right & Jump to space, tap Punch & Kick to combo, hold Block for a shield, and hit ⚡ SUPER at 100%!',
      howToWin: 'First fighter to win 2 rounds takes the match trophy!',
    },
  },
  {
    id: 'santai-soccer',
    category: 'sports',
    name: 'Santai Soccer',
    tagline: 'Plato-style 3D flick table soccer—first to 5 goals wins!',
    description:
      'Touch any of your 5 pucks on your phone, pull back like a slingshot, and blast the 3D soccer ball into your rival’s net—while extra friends watch and cheer!',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: 'First to 5',
    controllerType: 'soccer-flick',
    controllerLabel: 'Flick Pitch',
    accentColor: '#22C55E',
    emoji: '⚽',
    rules: {
      goal: 'Be the first player to score 5 goals in your opponent’s net.',
      howToPlay:
        'On your turn, touch and drag backward directly on any of your 5 numbered pucks to aim & set power, then release to flick!',
      howToWin:
        'Score 5 goals! Knock rival defenders away, line up bank shots off the boards, and watch the 3D stadium erupt.',
    },
  },
  {
    id: 'santai-pool',
    category: 'sports',
    name: 'Santai Pool',
    tagline: 'Full 15-ball 3D 8-Ball Pool on emerald felt with live spectators!',
    description:
      'Aim your 3D cue stick from your phone, pull back to set power, and sink Solids or Stripes before calling the black 8-Ball—while extra friends watch and cheer!',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '3–8 min',
    controllerType: 'pool-cue',
    controllerLabel: '3D Cue Stick',
    accentColor: '#22C55E',
    emoji: '🎱',
    rules: {
      goal: 'Clear all 7 balls of your group (Solids or Stripes), then sink the black 8-Ball!',
      howToPlay:
        'Swipe the Aim Pad (or use Fine ±1° arrows) to line up your 3D cue on TV, then drag down the Power Handle and release to strike!',
      howToWin:
        'Pot your balls to keep shooting. Scratching gives your rival Ball-in-Hand—and sinking the 8-Ball early loses the rack!',
    },
  },
  {
    id: 'happy-family',
    category: 'party',
    name: 'Happy Family',
    tagline: 'Classic 3D card memory game—collect Mr. Bun, Mr. Pots & more!',
    description:
      'The nostalgic childhood classic in 3D! Ask rivals for missing family members (Mr., Mrs., Master, Miss), steal cards across the 3D table, and complete all 10 classic job families.',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '3–7 min',
    controllerType: 'family-hand',
    controllerLabel: 'Family Hand',
    accentColor: '#F59E0B',
    emoji: '🏡',
    rules: {
      goal: 'Collect the most complete 4-card classic families (Mr., Mrs., Master & Miss).',
      howToPlay:
        'On your turn, pick a family you hold, choose a missing member, and tap a rival to ask! If they have it, you steal it and go again!',
      howToWin:
        'Pay attention to who asks for what on TV! Once all 10 families are completed, the biggest collector wins.',
    },
  },
  {
    id: 'santai-bs',
    category: 'party',
    name: 'Santai BS',
    tagline: 'Bluff face-down on a 3D table—slam CALL BS! to flip liars!',
    description:
      'Play 1–4 cards face-down in A → K order—tell the truth or lie with a straight face! Smash CALL BS! to flip the 3D cards and force the loser to take the whole pile.',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '3–6 min',
    controllerType: 'bluff-hand',
    controllerLabel: 'Bluff Hand',
    accentColor: '#A855F7',
    emoji: '🤥',
    rules: {
      goal: 'Be the first player to get rid of every card in your hand.',
      howToPlay:
        'Ranks cycle A → 2 → … → K automatically. On your turn, pick 1–4 cards to play face-down as that rank—truth or bluff!',
      howToWin:
        'Hit CALL BS! during the 5-second challenge window if someone smells fishy. Liar takes the pile—wrong accuser takes it instead!',
    },
  },
  {
    id: 'santai-chess',
    category: 'party',
    name: 'Santai Chess',
    tagline: '3D blitz chess duel (5+3) with live spectator cheering!',
    description:
      'Two players clash on a live 3D Three.js chessboard using their phones as personal boards—while extra friends watch live and send cheering reactions!',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '5m + 3s',
    controllerType: 'chess-board',
    controllerLabel: 'Chess Board',
    accentColor: '#FFD84D',
    emoji: '♟️',
    rules: {
      goal: 'Checkmate your rival’s King—or outlast them on the 5+3 blitz clock.',
      howToPlay:
        'Tap a piece on your phone to see legal moves, then tap a highlighted square to glide your 3D piece on TV.',
      howToWin:
        'Deliver checkmate or win on time! Extra players in the room spectate live and fire emoji reactions to the TV.',
    },
  },
  {
    id: 'santai-uno',
    category: 'party',
    name: 'Santai UNO',
    tagline: '3D tabletop UNO with secret phone hands & +2/+4 stacking!',
    description:
      'Play on a live 3D card table while your phone holds your secret hand! Stack +2s and +4s, flip turn direction, and shout UNO before getting caught.',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '3–6 min',
    controllerType: 'card-hand',
    controllerLabel: 'Private Hand',
    accentColor: '#FF5D5D',
    emoji: '🃏',
    rules: {
      goal: 'Be the first player to empty your hand of all cards.',
      howToPlay:
        'Match the top card’s color or symbol on your turn—or play a Wild! Stack +2 and +4 cards to pass the pain.',
      howToWin:
        'Empty your hand first! Don’t forget to tap SHOUT UNO! when down to 1 card or rivals can catch you for +2!',
    },
  },
  {
    id: 'hexa-fall',
    category: 'arena',
    name: 'Hexa Fall 3D',
    tagline: 'Outlast everyone across 3 crumbling 3D hexagon floors!',
    description:
      'Fall Guys-style 3D survival! Every hexagon tile cracks and drops away right after you step on it. Jump gaps, cut off rivals, and stay above the void.',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '75s',
    controllerType: 'joystick-dash',
    controllerLabel: 'Joystick + Jump',
    accentColor: '#38BDF8',
    emoji: '🔷',
    rules: {
      goal: 'Be the last player standing across 3 stacked 3D hexagon floors.',
      howToPlay:
        'Steer with the joystick. Tap JUMP to leap across gaps, or HOLD for a higher power-leap!',
      howToWin:
        'Stepping on a tile starts its collapse—trap rivals on isolated islands and fall last to win!',
    },
  },
  {
    id: 'bump-island',
    category: 'arena',
    name: 'Bump Island',
    tagline: 'Shove your friends off a shrinking floating island!',
    description:
      'Steer around a crumbling sky island, charge up your dash, grab power-ups, and send rivals flying into the clouds.',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '75s',
    controllerType: 'joystick-dash',
    controllerLabel: 'Joystick + Dash',
    accentColor: '#B8F83B',
    emoji: '🏝️',
    rules: {
      goal: 'Stay on the floating island while knocking everyone else off the edge.',
      howToPlay:
        'Move with the virtual joystick. Tap DASH for a quick shove, or HOLD and release for a mega ram!',
      howToWin:
        'Last player standing takes the crown. Watch out—the outer ring crumbles every 15 seconds!',
    },
  },
  {
    id: 'coin-frenzy',
    category: 'arena',
    name: 'Coin Frenzy',
    tagline: 'Hoard raining coins and dash into rivals to steal theirs!',
    description:
      'Coins and golden chests drop nonstop in a tight arena. Ram into rich rivals to spill their stash—just dodge ticking bombs!',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '45s',
    controllerType: 'joystick-dash',
    controllerLabel: 'Joystick + Dash',
    accentColor: '#FFD84D',
    emoji: '🪙',
    rules: {
      goal: 'Hold the biggest stack of coins when the 45-second timer runs out.',
      howToPlay:
        'Steer over coins & 5× chests. Tap or hold DASH to ram opponents and knock coins loose!',
      howToWin:
        'Richest player wins. Don’t get caught near red bombs—they blast coins out of your pockets!',
    },
  },
  {
    id: 'paint-riot',
    category: 'arena',
    name: 'Paint Riot',
    tagline: 'Cover the arena floor in your color before the buzzer!',
    description:
      'A 45-second Splatoon-style turf battle! Run to leave paint trails and charge your Dash for a massive color splash.',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '45s',
    controllerType: 'joystick-dash',
    controllerLabel: 'Joystick + Dash',
    accentColor: '#EC4899',
    emoji: '🎨',
    rules: {
      goal: 'Claim the highest percentage of the arena floor in your color.',
      howToPlay:
        'Move around to paint tiles under you. Tap or hold DASH to unleash a giant ink splash!',
      howToWin:
        'Whoever owns the most floor turf when time expires takes the crown—steal rival tiles late!',
    },
  },
  {
    id: 'cup-pong',
    category: 'sports',
    name: 'Cup Pong',
    tagline: 'Pull back, aim your slingshot, and sink moving cups!',
    description:
      'Pull back on your phone screen to aim angle and power, launching bouncing ping-pong shots across the table into moving cups.',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '60s',
    controllerType: 'slingshot',
    controllerLabel: 'Slingshot',
    accentColor: '#F97316',
    emoji: '🏓',
    rules: {
      goal: 'Sink as many cups as possible in 60 seconds.',
      howToPlay:
        'Drag back on your phone’s slingshot pad to aim left/right and set power, then release to lob!',
      howToWin:
        'Standard cups = 100 pts, moving Golden Cups = 250 pts, and consecutive sinks build streak bonuses!',
    },
  },
  {
    id: 'tap-sprint',
    category: 'sports',
    name: 'Tap Sprint',
    tagline: 'Alternate Left & Right fast to win the 100m dash!',
    description:
      'Pure frantic track-and-field energy! Alternate Left and Right taps smoothly to reach turbo speed and cross the finish line first.',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '45s',
    controllerType: 'dual-tap',
    controllerLabel: 'L / R Sprint',
    accentColor: '#22C55E',
    emoji: '🏃',
    rules: {
      goal: 'Be the first runner to cross the 100-meter finish line.',
      howToPlay:
        'Rapidly alternate tapping LEFT and RIGHT on your phone. Tapping the same foot twice causes a stumble!',
      howToWin:
        'Clean alternating rhythm builds a glowing turbo streak. First across the line grabs top points!',
    },
  },
  {
    id: 'dont-flinch',
    category: 'sports',
    name: "Don't Flinch!",
    tagline: 'Hold your nerve, ignore fake-outs, tap fastest on GO!',
    description:
      'Five tense standoff rounds where the TV tries to bait you with fake cues. Tap fastest on the real signal—tap early and you are out!',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '5 rounds',
    controllerType: 'reaction-button',
    controllerLabel: 'Tap Button',
    accentColor: '#FF5D5D',
    emoji: '⚡',
    rules: {
      goal: 'Be the quickest draw when the real GO! signal lights up.',
      howToPlay:
        'Watch the big screen closely and hover your thumb over the button. Ignore decoy flashes and fake words!',
      howToWin:
        'Fastest clean reactions earn the most points across 5 rounds. False starts score zero for that round.',
    },
  },
  {
    id: 'speed-quiz',
    category: 'party',
    name: 'Speed Quiz',
    tagline: 'Trivia + rapid mental math with speed & streak bonuses!',
    description:
      'Ten rapid-fire rounds mixing bite-sized trivia and auto-generated brain teasers. Faster answers and hot streaks multiply your score.',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '10 questions',
    controllerType: 'quiz-pad',
    controllerLabel: '4-Choice Pad',
    accentColor: '#38BDF8',
    emoji: '🧠',
    rules: {
      goal: 'Rack up the highest score across 10 mixed trivia and quick-math questions.',
      howToPlay:
        'Read the question on the TV and tap one of the 4 colored answer buttons on your phone before time runs out.',
      howToWin:
        'Every right answer earns base points + a speed bonus + streak multipliers for consecutive hits!',
    },
  },
  {
    id: 'most-likely',
    category: 'party',
    name: 'Most Likely To',
    tagline: 'Vote for the friend who fits the prompt—match the crowd!',
    description:
      'Six hilarious living-room prompts appear on the TV. Secretly vote for a player in the room on your phone and see who the group roasts!',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '6 rounds',
    controllerType: 'player-picker',
    controllerLabel: 'Player Vote',
    accentColor: '#A855F7',
    emoji: '🗣️',
    rules: {
      goal: 'Predict who the group will vote for on each funny prompt.',
      howToPlay:
        'Read the prompt on the big screen and tap a player’s name on your phone to cast your secret vote.',
      howToWin:
        'Match the crowd’s top pick to earn +120 pts each round (plus bonus bragging rights for the chosen superstar)!',
    },
  },
];

export const GAMES_BY_ID: Record<GameId, GameMeta> = Object.fromEntries(
  GAME_CATALOG.map((g) => [g.id, g]),
) as Record<GameId, GameMeta>;

export const MAX_PLAYERS_PER_ROOM = 8;
export const COUNTDOWN_MS = 3200;
export const VOTING_DURATION_MS = 15000;
export const HOST_GRACE_MS = 25000;
export const ROOM_IDLE_TTL_MS = 1000 * 60 * 30;
