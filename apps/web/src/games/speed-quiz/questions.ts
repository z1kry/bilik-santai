export interface QuizQuestion {
  category: string;
  prompt: string;
  choices: [string, string, string, string];
  correctIndex: number;
}

const TRIVIA_BANK: QuizQuestion[] = [
  {
    category: 'Geography',
    prompt: 'Which country has the most islands in the world?',
    choices: ['Indonesia', 'Sweden', 'Philippines', 'Japan'],
    correctIndex: 1,
  },
  {
    category: 'Science',
    prompt: 'Which planet in our solar system rotates on its side?',
    choices: ['Mars', 'Saturn', 'Uranus', 'Mercury'],
    correctIndex: 2,
  },
  {
    category: 'Food',
    prompt: 'Which spice gives traditional yellow curry its bright color?',
    choices: ['Paprika', 'Turmeric', 'Cumin', 'Coriander'],
    correctIndex: 1,
  },
  {
    category: 'Tech',
    prompt: 'What does "HTTP" stand for?',
    choices: [
      'HyperText Transfer Protocol',
      'High Tech Transmission Path',
      'Hyperlink Terminal Text Process',
      'Host Transfer Tooling Protocol',
    ],
    correctIndex: 0,
  },
  {
    category: 'Nature',
    prompt: 'How many hearts does an octopus have?',
    choices: ['1', '2', '3', '4'],
    correctIndex: 2,
  },
  {
    category: 'Pop Culture',
    prompt: 'Which video game franchise features the fictional city of Hyrule?',
    choices: ['Final Fantasy', 'The Legend of Zelda', 'Pokémon', 'Metroid'],
    correctIndex: 1,
  },
  {
    category: 'Geography',
    prompt: 'What is the capital city of Australia?',
    choices: ['Sydney', 'Melbourne', 'Canberra', 'Brisbane'],
    correctIndex: 2,
  },
  {
    category: 'Science',
    prompt: 'What is the chemical symbol for Gold?',
    choices: ['Gd', 'Go', 'Ag', 'Au'],
    correctIndex: 3,
  },
  {
    category: 'Sports',
    prompt: 'In bowling, what is three strikes in a row called?',
    choices: ['Hat trick', 'Turkey', 'Eagle', 'Trifecta'],
    correctIndex: 1,
  },
  {
    category: 'Food',
    prompt: 'From which country did the croissant originally get its inspiration?',
    choices: ['France', 'Italy', 'Austria', 'Belgium'],
    correctIndex: 2,
  },
  {
    category: 'Space',
    prompt: 'Which planet has the most prominent rings, visible with a small telescope?',
    choices: ['Jupiter', 'Saturn', 'Neptune', 'Venus'],
    correctIndex: 1,
  },
  {
    category: 'Music',
    prompt: 'How many keys are on a standard full-size piano?',
    choices: ['76', '84', '88', '92'],
    correctIndex: 2,
  },
  {
    category: 'Animals',
    prompt: 'What is the fastest land animal on Earth?',
    choices: ['Cheetah', 'Pronghorn', 'Springbok', 'Greyhound'],
    correctIndex: 0,
  },
  {
    category: 'Tech',
    prompt: 'In computing, how many bits make up one byte?',
    choices: ['4', '8', '16', '32'],
    correctIndex: 1,
  },
  {
    category: 'Geography',
    prompt: 'Which ocean is the largest and deepest on Earth?',
    choices: ['Atlantic', 'Indian', 'Arctic', 'Pacific'],
    correctIndex: 3,
  },
  {
    category: 'Science',
    prompt: 'At what temperature are Celsius and Fahrenheit exactly equal?',
    choices: ['0°', '-20°', '-40°', '-32°'],
    correctIndex: 2,
  },
  {
    category: 'Food',
    prompt: 'Which nut is used to make traditional pesto sauce?',
    choices: ['Walnut', 'Cashew', 'Pine nut', 'Almond'],
    correctIndex: 2,
  },
  {
    category: 'History',
    prompt: 'In which year did humans first land on the Moon?',
    choices: ['1965', '1969', '1971', '1973'],
    correctIndex: 1,
  },
  {
    category: 'Animals',
    prompt: 'Which bird is famous for being able to fly backwards?',
    choices: ['Kingfisher', 'Hummingbird', 'Swift', 'Swallow'],
    correctIndex: 1,
  },
  {
    category: 'Pop Culture',
    prompt: 'Which movie became the first fully computer-animated feature film?',
    choices: ['Shrek', 'Toy Story', 'Finding Nemo', "A Bug's Life"],
    correctIndex: 1,
  },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateMathQuestion(): QuizQuestion {
  const kind = Math.floor(Math.random() * 4);
  let prompt = '';
  let answer = 0;

  if (kind === 0) {
    const a = 6 + Math.floor(Math.random() * 14);
    const b = 3 + Math.floor(Math.random() * 7);
    const c = 4 + Math.floor(Math.random() * 18);
    prompt = `Quick Math: ${a} × ${b} + ${c} = ?`;
    answer = a * b + c;
  } else if (kind === 1) {
    const a = 45 + Math.floor(Math.random() * 50);
    const b = 15 + Math.floor(Math.random() * 35);
    const c = 5 + Math.floor(Math.random() * 15);
    prompt = `Quick Math: ${a} + ${b} − ${c} = ?`;
    answer = a + b - c;
  } else if (kind === 2) {
    const start = 3 + Math.floor(Math.random() * 9);
    const step = 4 + Math.floor(Math.random() * 7);
    prompt = `Next number: ${start}, ${start + step}, ${start + step * 2}, ${start + step * 3}, ?`;
    answer = start + step * 4;
  } else {
    const base = (2 + Math.floor(Math.random() * 9)) * 20;
    const pct = [10, 20, 25, 50][Math.floor(Math.random() * 4)];
    prompt = `Quick Math: What is ${pct}% of ${base}?`;
    answer = Math.round((base * pct) / 100);
  }

  const wrongSet = new Set<number>();
  const offsets = [-12, -10, -6, -4, -2, -1, 1, 2, 4, 6, 10, 12];
  while (wrongSet.size < 3) {
    const candidate = answer + offsets[Math.floor(Math.random() * offsets.length)];
    if (candidate !== answer && candidate >= 0) {
      wrongSet.add(candidate);
    }
  }

  const all = shuffle([answer, ...Array.from(wrongSet)]);
  const correctIndex = all.indexOf(answer);

  return {
    category: 'Quick Math',
    prompt,
    choices: all.map(String) as [string, string, string, string],
    correctIndex,
  };
}

export function buildQuizDeck(total = 10): QuizQuestion[] {
  const mathCount = 4;
  const triviaCount = Math.max(0, total - mathCount);
  const trivia = shuffle(TRIVIA_BANK).slice(0, triviaCount);
  const maths = Array.from({ length: mathCount }, () => generateMathQuestion());
  return shuffle([...trivia, ...maths]);
}
