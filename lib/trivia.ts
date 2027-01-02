// The daily five questions, from Open Trivia DB, or our own when it is away.

import { isDeck, type Question } from './os.ts';

export const triviaUrl =
  'https://opentdb.com/api.php?amount=5&type=multiple&encode=url3986';

const offline = [
  [
    'Space',
    'Which planet has the shortest day?',
    'Jupiter',
    'Earth',
    'Mars',
    'Venus',
  ],
  [
    'Music',
    'How many strings does a standard bass guitar have?',
    '4',
    '5',
    '6',
    '8',
  ],
  [
    'Nature',
    'Which of these animals is a mammal?',
    'Porpoise',
    'Manta ray',
    'Tuna',
    'Sea turtle',
  ],
  [
    'Computing',
    'What does the G in GPU stand for?',
    'Graphics',
    'General',
    'Grid',
    'Global',
  ],
  [
    'Sports',
    'What is a score of zero called in tennis?',
    'Love',
    'Ace',
    'Break',
    'Fault',
  ],
  [
    'Geography',
    'What is the capital of the Philippines?',
    'Manila',
    'Davao City',
    'Cebu City',
    'Baguio',
  ],
  [
    'Space',
    'Which planet has a moon named Titan?',
    'Saturn',
    'Mars',
    'Neptune',
    'Earth',
  ],
  [
    'Technology',
    'Which language styles a webpage?',
    'CSS',
    'SQL',
    'HTML',
    'Python',
  ],
  [
    'Art',
    'What color comes from mixing red and blue light?',
    'Magenta',
    'Yellow',
    'Cyan',
    'White',
  ],
  ['Nature', 'How many hearts does an octopus have?', '3', '1', '2', '4'],
  [
    'Sports',
    'How many points is a successful basketball free throw worth?',
    '1',
    '2',
    '3',
    '4',
  ],
  ['Science', 'What is the chemical symbol for gold?', 'Au', 'Ag', 'Go', 'Gd'],
  [
    'Games',
    'Which chess piece can jump over other pieces?',
    'Knight',
    'King',
    'Bishop',
    'Rook',
  ],
  [
    'Music',
    'How many keys does a standard full-size piano have?',
    '88',
    '76',
    '61',
    '96',
  ],
  [
    'Geography',
    'Which ocean lies between Africa and Australia?',
    'Indian',
    'Arctic',
    'Pacific',
    'Atlantic',
  ],
];

function shuffle<T>(items: T[]) {
  const mixed = [...items];
  for (let at = mixed.length - 1; at > 0; at -= 1) {
    const other = Math.floor(Math.random() * (at + 1));
    [mixed[at], mixed[other]] = [mixed[other], mixed[at]];
  }
  return mixed;
}

function question([category, prompt, right, ...wrong]: string[]): Question {
  const options = shuffle([right, ...wrong]);
  return { category, prompt, options, answer: options.indexOf(right) };
}

/** Null when the answer isn't five good questions. */
export function readQuestions(data: unknown): Question[] | null {
  const { results } = (data ?? {}) as {
    results?: {
      category: string;
      question: string;
      correct_answer: string;
      incorrect_answers: string[];
    }[];
  };
  if (!Array.isArray(results)) return null;
  try {
    const deck = results.map((one) =>
      question(
        [
          one.category,
          one.question,
          one.correct_answer,
          ...one.incorrect_answers,
        ].map(decodeURIComponent),
      ),
    );
    return isDeck(deck) ? deck : null;
  } catch {
    return null;
  }
}

export const offlineQuestions = () =>
  shuffle(offline).slice(0, 5).map(question);
