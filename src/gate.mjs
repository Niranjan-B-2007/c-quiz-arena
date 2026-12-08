export const GATE_TTL_MS = 5 * 60 * 1000;

export const GATE_QUESTIONS = [
  {
    prompt: "Who created the C programming language at Bell Labs?",
    options: ["Dennis Ritchie", "Bjarne Stroustrup", "James Gosling", "Guido van Rossum"],
    correctIndex: 0,
    hint: "He co-authored 'The C Programming Language' with Brian Kernighan.",
  },
  {
    prompt: "Who is widely called the \"Father of the Computer\" for designing the Analytical Engine?",
    options: ["Alan Turing", "Charles Babbage", "John von Neumann", "Blaise Pascal"],
    correctIndex: 1,
    hint: "He designed the mechanical Difference Engine and Analytical Engine in the 1800s.",
  },
  {
    prompt: "Who is recognized as the world's first computer programmer for her notes on the Analytical Engine?",
    options: ["Grace Hopper", "Margaret Hamilton", "Ada Lovelace", "Kathleen Booth"],
    correctIndex: 2,
    hint: "She wrote the first published algorithm intended for Babbage's Analytical Engine.",
  },
  {
    prompt: "In which year was the C programming language first developed at Bell Labs?",
    options: ["1958", "1972", "1985", "1995"],
    correctIndex: 1,
    hint: "It emerged in the early 1970s alongside Unix.",
  },
  {
    prompt: "At which research laboratory was the C language created?",
    options: ["Xerox PARC", "CERN", "Bell Labs", "IBM Almaden"],
    correctIndex: 2,
    hint: "AT&T's Murray Hill research lab.",
  },
  {
    prompt: "Which classic book by Brian Kernighan and Dennis Ritchie defined early C (K&R C)?",
    options: [
      "The C Programming Language",
      "The Art of Computer Programming",
      "Compilers: Principles and Tools",
      "Code Complete",
    ],
    correctIndex: 0,
    hint: "Often referred to simply as K&R.",
  },
  {
    prompt: "Which operating system was rewritten in C in 1973, proving C's portability?",
    options: ["MS-DOS", "Unix", "CP/M", "Solaris"],
    correctIndex: 1,
    hint: "Developed at Bell Labs by Ken Thompson and Dennis Ritchie.",
  },
  {
    prompt: "What does CPU stand for in computer architecture?",
    options: [
      "Core Program Utility",
      "Central Processing Unit",
      "Control Peripheral Unit",
      "Compiled Process Unit",
    ],
    correctIndex: 1,
    hint: "It is the primary processor executing instructions.",
  },
  {
    prompt: "Which base-2 number system represents data using only 0 and 1?",
    options: ["Octal", "Hexadecimal", "Binary", "Decimal"],
    correctIndex: 2,
    hint: "Two digits: bit 0 and bit 1.",
  },
  {
    prompt: "What is the standard file extension for a C source file?",
    options: [".c", ".cpp", ".py", ".cs"],
    correctIndex: 0,
    hint: "Single-letter extension matching the language name.",
  },
];

export function pickRandomGateIndex() {
  return Math.floor(Math.random() * GATE_QUESTIONS.length);
}

export function getPublicGateQuestion(index) {
  const q = GATE_QUESTIONS[index];
  if (!q) return null;
  return {
    prompt: q.prompt,
    options: q.options,
  };
}

export function checkGateAnswer(questionIndex, selectedIndex) {
  const q = GATE_QUESTIONS[questionIndex];
  if (!q) return { valid: false, hint: "Invalid gate question." };
  if (selectedIndex === q.correctIndex) {
    return { valid: true, hint: null };
  }
  return { valid: false, hint: q.hint };
}
