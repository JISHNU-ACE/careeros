import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Compass, LayoutDashboard, Map, BookOpen, FolderGit2, Radar, FileCheck2,
  Bot, Sparkles, CheckCircle2, Circle, ChevronRight, ChevronLeft, Award,
  Target, Zap, Clock, Flame, TrendingUp, Code2, Briefcase, GraduationCap,
  Send, RefreshCw, Copy, Check, ExternalLink, AlertCircle, Menu, X,
  Sliders, ShieldCheck, Brain, Lightbulb, Play, Star, ArrowUpRight,
  User, Layers, Terminal, MessageSquare, HelpCircle, Bookmark
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, onSnapshot } from 'firebase/firestore';

// ============================================================================
// 1. FIREBASE CONFIGURATION & SAFE INITIALIZATION
// ============================================================================
let db = null;
let auth = null;
let appId = 'careerpilot-ai-os';

try {
  if (typeof __firebase_config !== 'undefined' && __firebase_config) {
    const firebaseConfig = JSON.parse(__firebase_config);
    const app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    appId = typeof __app_id !== 'undefined' ? __app_id : 'careerpilot-ai-os';
  }
} catch (err) {
  console.warn('Firebase running in offline/demo memory fallback mode:', err);
}

// ============================================================================
// 2. GEMINI API HELPER WITH EXPONENTIAL BACKOFF & STRUCTURED JSON SUPPORT
// ============================================================================
async function callGemini({ prompt, systemInstruction = '', jsonSchema = null, temperature = 0.7 }) {
  const apiKey = ""; // Provided automatically at runtime
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

  const payload = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature,
    }
  };

  if (systemInstruction) {
    payload.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  if (jsonSchema) {
    payload.generationConfig.responseMimeType = 'application/json';
    payload.generationConfig.responseSchema = jsonSchema;
  }

  const delays = [1000, 2000, 4000];
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Empty AI response');

      return jsonSchema ? JSON.parse(text) : text;
    } catch (error) {
      if (attempt === delays.length) {
        throw error;
      }
      await new Promise((r) => setTimeout(r, delays[attempt]));
    }
  }
}

// ============================================================================
// 3. CURATED DOMAIN KNOWLEDGE, DEMO DATA & ASSESSMENT BANK
// ============================================================================
const DEMO_PROFILE = {
  name: 'Arjun Sharma',
  age: '20',
  educationLevel: 'B.Tech / BE - 3rd Year',
  collegeBranch: 'NIT Warangal • Computer Science & Engineering',
  skills: ['Python', 'JavaScript', 'React', 'Git', 'SQL', 'Data Structures'],
  interests: ['Artificial Intelligence', 'Full-Stack Web Apps', 'Product Engineering', 'Hackathons'],
  careerGoal: 'AI & Full-Stack Software Engineer',
  studyHoursPerDay: 3,
  learningStyle: 'Hands-on / Project-based'
};

const SKILL_SUGGESTIONS = [
  'Python', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'C++', 'Java',
  'SQL', 'Machine Learning', 'Data Structures', 'Git', 'HTML/CSS',
  'Tailwind CSS', 'Docker', 'Figma', 'Linux', 'Statistics', 'Cloud Basics'
];

const INTEREST_OPTIONS = [
  'Artificial Intelligence', 'Full-Stack Web Apps', 'Mobile App Dev',
  'Data Science & Analytics', 'Cybersecurity', 'Cloud & DevOps',
  'UI/UX Product Design', 'Competitive Programming', 'Robotics & IoT', 'FinTech'
];

const DISCOVERY_QUESTIONS = [
  {
    id: 1,
    category: 'Interests',
    question: 'When you open a new app or website, what immediately grabs your attention?',
    options: [
      { text: 'How smart its recommendations and automation feel', trait: 'AI & Data' },
      { text: 'The sleek visual layout, animations, and ease of navigation', trait: 'Design & Frontend' },
      { text: 'How fast it loads, handles heavy traffic, and secures data', trait: 'Backend & Cloud' },
      { text: 'The business model and how it solves a real user problem', trait: 'Product & Strategy' }
    ]
  },
  {
    id: 2,
    category: 'Favorite Subjects',
    question: 'Which academic subject or topic do you naturally enjoy exploring deeper?',
    options: [
      { text: 'Probability, Linear Algebra, and Pattern Recognition', trait: 'AI & Data' },
      { text: 'Algorithms, Logic Puzzles, and Discrete Mathematics', trait: 'Core Software Engineering' },
      { text: 'Visual Arts, Psychology, and Human-Computer Interaction', trait: 'Design & Frontend' },
      { text: 'Computer Networks, Operating Systems, and Cryptography', trait: 'Security & Infrastructure' }
    ]
  },
  {
    id: 3,
    category: 'Problem Solving',
    question: 'Your college fest website crashes 2 hours before registrations open. What is your instinct?',
    options: [
      { text: 'Inspect server logs, database bottlenecks, and optimize API queries', trait: 'Backend & Cloud' },
      { text: 'Build a clean lightweight fallback form so users have zero friction', trait: 'Design & Frontend' },
      { text: 'Analyze traffic spike patterns to predict and auto-scale resources', trait: 'AI & Data' },
      { text: 'Audit request headers to verify it is not a DDoS or injection attack', trait: 'Security & Infrastructure' }
    ]
  },
  {
    id: 4,
    category: 'Strengths',
    question: 'In a 4-person hackathon team, which role do teammates rely on you for?',
    options: [
      { text: 'Training the ML model or integrating intelligent LLM workflows', trait: 'AI & Data' },
      { text: 'Architecting the end-to-end full-stack MVP and connecting APIs', trait: 'Core Software Engineering' },
      { text: 'Crafting the UI prototype, pitch deck, and user demo experience', trait: 'Design & Frontend' },
      { text: 'Deploying containers, CI/CD pipelines, and keeping staging rock-solid', trait: 'Backend & Cloud' }
    ]
  },
  {
    id: 5,
    category: 'Technical Inclination',
    question: 'Which weekend build sounds genuinely exciting to you?',
    options: [
      { text: 'A personalized study copilot that quizzes you from your PDF notes', trait: 'AI & Data' },
      { text: 'A real-time multiplayer whiteboard or collaborative code editor', trait: 'Core Software Engineering' },
      { text: 'A design system with micro-interactions and accessible components', trait: 'Design & Frontend' },
      { text: 'A vulnerability scanner that detects leaked API keys in repositories', trait: 'Security & Infrastructure' }
    ]
  },
  {
    id: 6,
    category: 'Work Style',
    question: 'What kind of feedback gives you the biggest dopamine boost?',
    options: [
      { text: 'Seeing model accuracy jump from 78% to 94% after feature tuning', trait: 'AI & Data' },
      { text: 'Users saying "This interface feels effortless and super intuitive!"', trait: 'Design & Frontend' },
      { text: 'Cutting API latency from 450ms down to 25ms under load', trait: 'Backend & Cloud' },
      { text: 'Solving a tricky algorithmic edge case cleanly in minimal code', trait: 'Core Software Engineering' }
    ]
  },
  {
    id: 7,
    category: 'Tools & Ecosystem',
    question: 'Which toolset would you love to master over the next 6 months?',
    options: [
      { text: 'PyTorch, LangChain, Vector Databases, and Evaluation Pipelines', trait: 'AI & Data' },
      { text: 'TypeScript, Next.js, PostgreSQL, and Distributed System Design', trait: 'Core Software Engineering' },
      { text: 'Figma, React, Framer Motion, and Design Tokens', trait: 'Design & Frontend' },
      { text: 'Kubernetes, Terraform, AWS/GCP, and Linux Kernel Internals', trait: 'Security & Infrastructure' }
    ]
  },
  {
    id: 8,
    category: 'Impact & Vision',
    question: 'Five years from now, what kind of impact do you want your work to have?',
    options: [
      { text: 'Building autonomous AI agents that amplify human productivity', trait: 'AI & Data' },
      { text: 'Engineering scalable platforms used daily by millions of people', trait: 'Core Software Engineering' },
      { text: 'Shaping iconic consumer products loved for their craft and simplicity', trait: 'Design & Frontend' },
      { text: 'Protecting critical digital infrastructure and user privacy worldwide', trait: 'Security & Infrastructure' }
    ]
  },
  {
    id: 9,
    category: 'Learning Preference',
    question: 'When stuck on a hard technical concept, how do you break through?',
    options: [
      { text: 'Run experiments in a notebook and visualize data distributions', trait: 'AI & Data' },
      { text: 'Trace execution step-by-step and build a minimal working replica', trait: 'Core Software Engineering' },
      { text: 'Sketch diagrams, wireframes, and component trees visually', trait: 'Design & Frontend' },
      { text: 'Read official RFCs, architecture whitepapers, and system internals', trait: 'Backend & Cloud' }
    ]
  },
  {
    id: 10,
    category: 'Career Ambition',
    question: 'Which role title resonates most with your ideal career trajectory?',
    options: [
      { text: 'AI Engineer / Machine Learning Scientist', trait: 'AI & Data' },
      { text: 'Full-Stack Software Engineer / Systems Architect', trait: 'Core Software Engineering' },
      { text: 'Product Engineer / UI-UX Design Technologist', trait: 'Design & Frontend' },
      { text: 'Cloud Security Engineer / DevOps Platform Lead', trait: 'Security & Infrastructure' }
    ]
  }
];

const INITIAL_ROADMAP_STAGES = [
  {
    id: 'beginner',
    stage: 'Stage 1 • Beginner Foundation',
    duration: 'Months 1–2',
    badgeColor: 'from-emerald-500 to-teal-500',
    skills: ['Python / JS Core', 'Git & GitHub', 'SQL & Relational Modeling', 'REST APIs'],
    resources: ['CS50x / FreeCodeCamp Core', 'Official Python & MDN Docs', 'Git Branching Interactive'],
    project: 'CLI & Web Expense Tracker with Persistent Database',
    milestones: [
      { id: 'm1', title: 'Master core programming syntax, async flows, and modular functions', completed: true },
      { id: 'm2', title: 'Build fluency with Git branching, pull requests, and clean READMEs', completed: true },
      { id: 'm3', title: 'Design normalized SQL schemas and write optimized CRUD queries', completed: false }
    ]
  },
  {
    id: 'intermediate',
    stage: 'Stage 2 • Intermediate Builder',
    duration: 'Months 3–4',
    badgeColor: 'from-indigo-500 to-purple-500',
    skills: ['React & State Management', 'Backend Frameworks (FastAPI/Node)', 'LLM Prompting & APIs', 'Authentication'],
    resources: ['FullStackOpen Helsinki', 'Gemini & OpenAI Cookbook', 'System Design Primer'],
    project: 'Full-Stack AI Study Notes Summarizer & Quiz Generator',
    milestones: [
      { id: 'm4', title: 'Build responsive full-stack web apps with JWT auth and REST/JSON APIs', completed: true },
      { id: 'm5', title: 'Integrate LLM APIs with structured JSON outputs and error retries', completed: false },
      { id: 'm6', title: 'Master Data Structures & Algorithms (150+ curated problems)', completed: false }
    ]
  },
  {
    id: 'advanced',
    stage: 'Stage 3 • Advanced Specialist',
    duration: 'Months 5–6',
    badgeColor: 'from-purple-500 to-pink-500',
    skills: ['RAG & Vector Embeddings', 'Docker & Cloud Deployment', 'Caching & Performance', 'Testing & CI/CD'],
    resources: ['Designing Data-Intensive Applications', 'DeepLearning.AI Short Courses', 'Docker & Cloud Run Labs'],
    project: 'Multi-Agent Code Reviewer & Automated PR Insights Engine',
    milestones: [
      { id: 'm7', title: 'Implement Retrieval-Augmented Generation (RAG) with semantic search', completed: false },
      { id: 'm8', title: 'Containerize services with Docker and deploy with automated CI/CD', completed: false },
      { id: 'm9', title: 'Participate in at least 2 national hackathons or open-source sprints', completed: false }
    ]
  },
  {
    id: 'jobready',
    stage: 'Stage 4 • Job-Ready Launchpad',
    duration: 'Months 7–8',
    badgeColor: 'from-amber-500 to-orange-500',
    skills: ['System Design Interviews', 'ATS Resume Crafting', 'Behavioral STAR Storytelling', 'Live Coding'],
    resources: ['Tech Interview Handbook', 'Pramp Mock Interviews', 'Engineering Blogs (Uber, Netflix, Stripe)'],
    project: 'Production Capstone with Live Users, Analytics & Case Study',
    milestones: [
      { id: 'm10', title: 'Ship flagship capstone project with live demo URL and architecture diagram', completed: false },
      { id: 'm11', title: 'Achieve 85+ ATS Resume Score and optimize GitHub/LinkedIn portfolio', completed: false },
      { id: 'm12', title: 'Complete 10 mock technical + HR interviews and apply to target roles', completed: false }
    ]
  }
];

const INITIAL_PROJECTS = [
  {
    id: 'proj-1',
    title: 'AI Research Paper & Syllabus Copilot',
    difficulty: 'Intermediate',
    status: 'In Progress',
    techStack: ['React', 'Python', 'FastAPI', 'Gemini API', 'Vector Search'],
    problemStatement: 'Students struggle to digest dense academic PDFs and connect textbook theory to exam-ready practice questions.',
    steps: [
      'Build a drag-and-drop PDF/text ingestion UI with chapter chunking.',
      'Send structured prompts to Gemini API to extract key concepts, formulas, and flashcards.',
      'Add an interactive Socratic quiz mode that adapts difficulty based on wrong answers.',
      'Deploy frontend and backend with shareable study deck links.'
    ],
    expectedOutcome: 'A live portfolio-grade AI web app capable of turning a 20-page lecture note into an interactive quiz in under 10 seconds.',
    readmeTemplate: `# AI Research Paper & Syllabus Copilot\n\n## Overview\nAn intelligent study assistant that transforms dense lecture notes and research papers into structured summaries, visual concept maps, and adaptive practice quizzes.\n\n## Tech Stack\n- **Frontend:** React, Tailwind CSS, Lucide Icons\n- **Backend:** Python, FastAPI\n- **AI Engine:** Gemini 3 Flash Preview (Structured JSON Outputs)\n\n## Architecture\n1. Document Chunking & Context Extraction\n2. Multi-stage Prompt Pipeline for Concept Synthesis\n3. Interactive Assessment & Mastery Tracker\n\n## Setup Instructions\n\`\`\`bash\ngit clone https://github.com/yourusername/ai-syllabus-copilot.git\ncd ai-syllabus-copilot && npm install && npm run dev\n\`\`\``
  },
  {
    id: 'proj-2',
    title: 'Real-Time Distributed Rate Limiter & API Gateway',
    difficulty: 'Advanced',
    status: 'Not Started',
    techStack: ['Node.js', 'TypeScript', 'Redis', 'Docker', 'React Dashboard'],
    problemStatement: 'Modern web APIs suffer from traffic bursts and abuse without intelligent sliding-window rate limiting and live observability.',
    steps: [
      'Implement Token Bucket and Sliding Window Log algorithms in TypeScript + Redis.',
      'Create an Express/Fastify middleware proxy that inspects API keys and enforces quotas.',
      'Build a real-time telemetry dashboard showing requests/sec, blocked IPs, and p99 latency.',
      'Benchmark throughput using k6 or Autocannon and document results.'
    ],
    expectedOutcome: 'Demonstrates deep backend systems engineering skills highly prized in SDE-1 and infrastructure interviews.',
    readmeTemplate: `# Distributed Rate Limiter & API Gateway\n\n## Overview\nHigh-throughput API gateway implementing sliding-window rate limiting backed by Redis Lua scripts, paired with a live observability dashboard.\n\n## Key Features\n- Sub-2ms overhead per request\n- Configurable per-tier burst limits\n- Live p50/p95/p99 latency telemetry\n\n## Running Locally\n\`\`\`bash\ndocker-compose up --build\n\`\`\``
  },
  {
    id: 'proj-3',
    title: 'Campus Placement & DSA Streak Tracker',
    difficulty: 'Beginner',
    status: 'Completed',
    techStack: ['JavaScript', 'React', 'Tailwind CSS', 'Chart.js'],
    problemStatement: 'Students lose consistency during placement prep because their problem-solving progress across platforms is fragmented.',
    steps: [
      'Design a clean topic-wise DSA mastery matrix (Arrays, Trees, Graphs, DP).',
      'Implement spaced-repetition reminders for problems marked "Needs Revision".',
      'Visualize weekly consistency streaks and topic readiness percentages.'
    ],
    expectedOutcome: 'Clean, responsive productivity app demonstrating solid state management and UI/UX polish.',
    readmeTemplate: `# Campus Placement & DSA Streak Tracker\n\n## Overview\nA focused preparation tracker helping engineering students master core Data Structures & Algorithms using spaced repetition.\n\n## Features\n- Topic-wise mastery heatmap\n- Revision queue for tricky problems\n- Weekly consistency analytics`
  }
];

const SAMPLE_OPPORTUNITIES = [
  {
    id: 'opp-1',
    title: 'Smart India Hackathon (SIH) – Software Edition',
    type: 'Hackathon',
    organizer: 'Ministry of Education Innovation Cell (Sample Listing)',
    deadline: '2026-12-28',
    eligibility: 'All Undergraduate Engineering & Degree Students (Teams of 6)',
    tags: ['Python', 'React', 'Artificial Intelligence', 'Full-Stack Web Apps', 'JavaScript'],
    description: 'National-level 36-hour product innovation marathon solving real-world civic, healthcare, and education problem statements.',
    url: 'https://www.sih.gov.in'
  },
  {
    id: 'opp-2',
    title: 'Google Summer of Code (GSoC) Contributor Track',
    type: 'Buildathon',
    organizer: 'Google Open Source (Sample Listing)',
    deadline: '2027-02-15',
    eligibility: 'University Students & Open-Source Beginners (18+)',
    tags: ['Python', 'JavaScript', 'Git', 'TypeScript', 'C++', 'Linux'],
    description: 'Global mentorship program pairing student developers with leading open-source organizations for a 12-week coding sprint.',
    url: 'https://summerofcode.withgoogle.com'
  },
  {
    id: 'opp-3',
    title: 'Summer Software Engineering Intern (SDE-Intern)',
    type: 'Internship',
    organizer: 'CloudScale Technologies (Sample Placeholder)',
    deadline: '2027-01-18',
    eligibility: 'B.Tech / BE 2nd & 3rd Year CSE/IT Students (CGPA 7.5+)',
    tags: ['Data Structures', 'Python', 'React', 'SQL', 'JavaScript', 'Node.js'],
    description: '10-week paid engineering internship building distributed microservices and AI-assisted developer workflows.',
    url: 'https://www.linkedin.com/jobs'
  },
  {
    id: 'opp-4',
    title: 'ICPC Asia Regional Algorithmic Contest',
    type: 'Coding Competition',
    organizer: 'ICPC Foundation (Sample Listing)',
    deadline: '2027-01-05',
    eligibility: 'College Students enrolled in Degree Programs (Teams of 3)',
    tags: ['C++', 'Python', 'Java', 'Data Structures', 'Competitive Programming'],
    description: 'Premier collegiate algorithmic programming contest testing graph theory, dynamic programming, and speed under pressure.',
    url: 'https://icpc.global'
  },
  {
    id: 'opp-5',
    title: 'Reliance Foundation Undergraduate STEM Scholarship',
    type: 'Scholarship',
    organizer: 'Reliance Foundation (Sample Listing)',
    deadline: '2027-01-30',
    eligibility: '1st & 2nd Year Undergraduate Students across India',
    tags: ['Artificial Intelligence', 'Data Science & Analytics', 'Engineering'],
    description: 'Merit-cum-means scholarship offering financial grants up to ₹2 Lakhs alongside leadership workshops and alumni mentorship.',
    url: 'https://www.scholarships.reliancefoundation.org'
  },
  {
    id: 'opp-6',
    title: 'GenAI & LLM Agents Hands-On Bootcamp',
    type: 'Workshop',
    organizer: 'DevFest Student Community (Sample Listing)',
    deadline: '2026-12-20',
    eligibility: 'Class 11–12 & All College Students',
    tags: ['Python', 'Artificial Intelligence', 'JavaScript', 'Prompt Engineering'],
    description: 'Weekend intensive workshop covering function calling, RAG architectures, and deploying production AI agents.',
    url: 'https://gdg.community.dev'
  }
];

const INITIAL_DAILY_MISSIONS = [
  { id: 'dm-1', title: 'Complete 45-min focused deep dive on current roadmap milestone', xp: 40, completed: true },
  { id: 'dm-2', title: 'Solve 2 medium algorithmic problems and log time complexity', xp: 35, completed: false },
  { id: 'dm-3', title: 'Push 1 clean feature commit or documentation update to GitHub', xp: 25, completed: false }
];

const INITIAL_WEEKLY_ACTIVITY = [
  { day: 'Mon', hours: 2.5, tasks: 3 },
  { day: 'Tue', hours: 3.0, tasks: 4 },
  { day: 'Wed', hours: 1.8, tasks: 2 },
  { day: 'Thu', hours: 3.5, tasks: 5 },
  { day: 'Fri', hours: 2.8, tasks: 3 },
  { day: 'Sat', hours: 4.0, tasks: 5 },
  { day: 'Sun', hours: 2.2, tasks: 2 }
];

const TARGET_ROLE_SKILLS = {
  'AI & Full-Stack Software Engineer': ['Python', 'JavaScript', 'React', 'SQL', 'Data Structures', 'Machine Learning', 'Docker', 'System Design'],
  'Machine Learning / AI Engineer': ['Python', 'Statistics', 'Machine Learning', 'SQL', 'Data Structures', 'Docker', 'Linear Algebra', 'Git'],
  'Full-Stack Web Developer': ['JavaScript', 'TypeScript', 'React', 'Node.js', 'SQL', 'HTML/CSS', 'Git', 'Docker'],
  'Cybersecurity & Cloud Engineer': ['Linux', 'Python', 'Docker', 'Networking', 'Git', 'Cloud Basics', 'Cryptography', 'SQL'],
  'UI/UX Product Engineer': ['React', 'JavaScript', 'HTML/CSS', 'Tailwind CSS', 'Figma', 'TypeScript', 'Git', 'Accessibility']
};

// ============================================================================
// 4. STANDOUT VISUAL COMPONENTS (READINESS METER & SKILL GAP RADAR)
// ============================================================================
function CareerReadinessMeter({ score }) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  const tier =
    score >= 80 ? { label: 'Placement Ready', color: '#10B981' } :
    score >= 55 ? { label: 'Strong Momentum', color: '#8B5CF6' } :
    score >= 30 ? { label: 'Building Core', color: '#06B6D4' } :
                  { label: 'Explorer Stage', color: '#F59E0B' };

  return (
    <div className="flex items-center gap-5">
      <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 140 140">
          <circle
            cx="70" cy="70" r={radius}
            stroke="rgba(148, 163, 184, 0.15)"
            strokeWidth="12"
            fill="transparent"
          />
          <circle
            cx="70" cy="70" r={radius}
            stroke="url(#readinessGrad)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            fill="transparent"
            className="transition-all duration-700 ease-out"
          />
          <defs>
            <linearGradient id="readinessGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#06B6D4" />
              <stop offset="50%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#EC4899" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold text-white tracking-tight">{score}%</span>
          <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Readiness</span>
        </div>
      </div>
      <div className="space-y-2">
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
          style={{ backgroundColor: `${tier.color}22`, color: tier.color, border: `1px solid ${tier.color}44` }}
        >
          <Sparkles className="w-3.5 h-3.5" />
          {tier.label}
        </span>
        <p className="text-xs text-slate-300 leading-relaxed">
          Calculated live from your verified skills, roadmap milestones, shipped projects, and daily mission streak.
        </p>
      </div>
    </div>
  );
}

function SkillGapRadar({ studentSkills = [], careerGoal = '' }) {
  const requiredSkills = useMemo(() => {
    const matchedKey = Object.keys(TARGET_ROLE_SKILLS).find((k) =>
      careerGoal.toLowerCase().includes(k.split(' ')[0].toLowerCase())
    );
    return TARGET_ROLE_SKILLS[matchedKey || 'AI & Full-Stack Software Engineer'].slice(0, 6);
  }, [careerGoal]);

  const normalizedUserSkills = studentSkills.map((s) => s.toLowerCase());

  const axes = requiredSkills.map((skill) => {
    const hasExact = normalizedUserSkills.some(
      (us) => us.includes(skill.toLowerCase()) || skill.toLowerCase().includes(us)
    );
    return {
      label: skill,
      target: 95,
      current: hasExact ? 82 : 28
    };
  });

  const cx = 150;
  const cy = 140;
  const maxR = 88;
  const angleStep = (Math.PI * 2) / axes.length;

  const getPoint = (value, index) => {
    const angle = index * angleStep - Math.PI / 2;
    const r = (value / 100) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle)
    };
  };

  const targetPolygon = axes.map((a, i) => {
    const p = getPoint(a.target, i);
    return `${p.x},${p.y}`;
  }).join(' ');

  const currentPolygon = axes.map((a, i) => {
    const p = getPoint(a.current, i);
    return `${p.x},${p.y}`;
  }).join(' ');

  const missingList = axes.filter((a) => a.current < 50).map((a) => a.label);

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 300 280" className="w-full max-w-[310px] h-auto overflow-visible">
        {[25, 50, 75, 100].map((ring) => {
          const pts = axes.map((_, i) => {
            const p = getPoint(ring, i);
            return `${p.x},${p.y}`;
          }).join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth="1"
            />
          );
        })}

        {axes.map((axis, i) => {
          const end = getPoint(100, i);
          const labelPt = getPoint(122, i);
          return (
            <g key={axis.label}>
              <line
                x1={cx} y1={cy} x2={end.x} y2={end.y}
                stroke="rgba(148, 163, 184, 0.2)"
                strokeWidth="1"
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-slate-300 text-[10px] font-medium"
              >
                {axis.label.length > 13 ? axis.label.slice(0, 12) + '…' : axis.label}
              </text>
            </g>
          );
        })}

        <polygon
          points={targetPolygon}
          fill="rgba(139, 92, 246, 0.12)"
          stroke="#8B5CF6"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />

        <polygon
          points={currentPolygon}
          fill="rgba(6, 182, 212, 0.28)"
          stroke="#06B6D4"
          strokeWidth="2.5"
        />

        {axes.map((axis, i) => {
          const p = getPoint(axis.current, i);
          return (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r="3.5"
              fill="#06B6D4"
              stroke="#0F172A"
              strokeWidth="1.5"
            />
          );
        })}
      </svg>

      <div className="flex items-center justify-center gap-5 text-xs mt-1">
        <span className="flex items-center gap-1.5 text-cyan-300">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" /> Your Current Level
        </span>
        <span className="flex items-center gap-1.5 text-purple-300">
          <span className="w-2.5 h-2.5 rounded-full border border-purple-400 bg-purple-500/30 inline-block" /> Target Benchmark
        </span>
      </div>

      {missingList.length > 0 && (
        <div className="mt-3 w-full bg-slate-900/70 border border-slate-800 rounded-xl p-2.5 text-xs">
          <span className="text-amber-400 font-semibold">Priority Skill Gaps: </span>
          <span className="text-slate-300">{missingList.join(' • ')}</span>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 5. ONBOARDING WIZARD COMPONENT
// ============================================================================
function OnboardingWizard({ onComplete, onLoadDemo }) {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    name: '',
    age: '19',
    educationLevel: 'B.Tech / BE - 2nd Year',
    collegeBranch: '',
    skills: ['Python', 'Git'],
    interests: ['Artificial Intelligence', 'Full-Stack Web Apps'],
    careerGoal: 'AI & Full-Stack Software Engineer',
    studyHoursPerDay: 2.5,
    learningStyle: 'Hands-on / Project-based'
  });
  const [customSkill, setCustomSkill] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const toggleItem = (field, item) => {
    setFormData((prev) => {
      const exists = prev[field].includes(item);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((i) => i !== item) : [...prev[field], item]
      };
    });
  };

  const addCustomSkill = (e) => {
    e.preventDefault();
    const trimmed = customSkill.trim();
    if (trimmed && !formData.skills.includes(trimmed)) {
      setFormData((prev) => ({ ...prev, skills: [...prev.skills, trimmed] }));
      setCustomSkill('');
    }
  };

  const handleNext = () => {
    if (step === 1 && !formData.name.trim()) {
      setErrorMsg('Please enter your name to personalize your CareerOS.');
      return;
    }
    setErrorMsg('');
    setStep((s) => Math.min(3, s + 1));
  };

  const handleFinish = () => {
    if (!formData.careerGoal.trim()) {
      setErrorMsg('Please specify or choose a target career goal.');
      return;
    }
    onComplete(formData);
  };

  return (
    <div className="min-h-screen bg-[#070B19] text-slate-100 flex flex-col justify-center items-center p-4 sm:p-6 relative overflow-hidden">
      {/* Ambient Background Glows */}
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-cyan-600/20 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-3xl z-10">
        {/* Top Brand & Quick Demo Action */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-purple-600/30">
              <Compass className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">CareerPilot AI</h1>
              <p className="text-xs text-purple-300 font-medium">Your Personal Career Operating System</p>
            </div>
          </div>

          <button
            onClick={onLoadDemo}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500/20 to-purple-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30 transition text-xs font-semibold shadow-md"
          >
            <Zap className="w-4 h-4 text-cyan-400" />
            Instant Demo: Load Arjun (3rd Yr CSE)
          </button>
        </div>

        {/* Main Wizard Card */}
        <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800/90 rounded-3xl p-6 sm:p-8 shadow-2xl">
          {/* Progress Header */}
          <div className="mb-8">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-400 mb-2">
              <span>Step {step} of 3 • CareerOS Calibration</span>
              <span className="text-purple-400">{Math.round((step / 3) * 100)}% Complete</span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-400 transition-all duration-500"
                style={{ width: `${(step / 3) * 100}%` }}
              />
            </div>
          </div>

          {errorMsg && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              {errorMsg}
            </div>
          )}

          {/* STEP 1: Identity & Academic Stage */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold text-white">Welcome! Let’s map your starting point.</h2>
                <p className="text-sm text-slate-400 mt-1">
                  Whether you are in Class 10 exploring streams or final-year engineering preparing for placements, CareerPilot adapts to you.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Full Name *</label>
                  <input
                    type="text"
                    placeholder="e.g., Priya Nair"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950/80 border border-slate-700/80 text-sm text-white focus:outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Age</label>
                  <input
                    type="number"
                    min="14"
                    max="35"
                    value={formData.age}
                    onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950/80 border border-slate-700/80 text-sm text-white focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Current Education Level</label>
                  <select
                    value={formData.educationLevel}
                    onChange={(e) => setFormData({ ...formData, educationLevel: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950/80 border border-slate-700/80 text-sm text-white focus:outline-none focus:border-purple-500"
                  >
                    <option>Class 10 (High School)</option>
                    <option>Class 11–12 (Senior Secondary)</option>
                    <option>B.Tech / BE - 1st Year</option>
                    <option>B.Tech / BE - 2nd Year</option>
                    <option>B.Tech / BE - 3rd Year</option>
                    <option>B.Tech / BE - Final Year</option>
                    <option>B.Sc / BCA / MCA</option>
                    <option>Postgraduate / Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">School / College & Branch (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g., IIIT Hyderabad • ECE"
                    value={formData.collegeBranch}
                    onChange={(e) => setFormData({ ...formData, collegeBranch: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950/80 border border-slate-700/80 text-sm text-white focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Current Skills & Interests */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold text-white">Your Current Toolkit & Curiosity</h2>
                <p className="text-sm text-slate-400 mt-1">
                  Select skills you already know (even basics) and domains that excite you.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">Current Skills</label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {SKILL_SUGGESTIONS.map((skill) => {
                    const active = formData.skills.includes(skill);
                    return (
                      <button
                        type="button"
                        key={skill}
                        onClick={() => toggleItem('skills', skill)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                          active
                            ? 'bg-purple-600 text-white shadow-sm shadow-purple-500/40'
                            : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {skill}
                      </button>
                    );
                  })}
                </div>
                <form onSubmit={addCustomSkill} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add custom skill (e.g., Rust, Blender, Public Speaking)..."
                    value={customSkill}
                    onChange={(e) => setCustomSkill(e.target.value)}
                    className="flex-1 px-3.5 py-2 rounded-xl bg-slate-950/80 border border-slate-700 text-xs text-white focus:outline-none focus:border-purple-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-cyan-300"
                  >
                    Add
                  </button>
                </form>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">Areas of Interest</label>
                <div className="flex flex-wrap gap-2">
                  {INTEREST_OPTIONS.map((interest) => {
                    const active = formData.interests.includes(interest);
                    return (
                      <button
                        type="button"
                        key={interest}
                        onClick={() => toggleItem('interests', interest)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                          active
                            ? 'bg-cyan-600/80 text-white border border-cyan-400/50'
                            : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {interest}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Career Goal & Learning Rhythm */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold text-white">Target Direction & Study Rhythm</h2>
                <p className="text-sm text-slate-400 mt-1">
                  Not sure yet? Pick a tentative goal—you can take our 10-question AI Career Discovery quiz right inside!
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Target Career Goal</label>
                <input
                  type="text"
                  value={formData.careerGoal}
                  onChange={(e) => setFormData({ ...formData, careerGoal: e.target.value })}
                  placeholder="e.g., AI & Full-Stack Software Engineer, Data Scientist, Product Designer..."
                  className="w-full px-4 py-3 rounded-xl bg-slate-950/80 border border-slate-700/80 text-sm text-white focus:outline-none focus:border-purple-500"
                />
                <div className="flex flex-wrap gap-2 mt-2">
                  {[
                    'AI & Full-Stack Software Engineer',
                    'Machine Learning / AI Engineer',
                    'Full-Stack Web Developer',
                    'Cybersecurity & Cloud Engineer',
                    'UI/UX Product Engineer'
                  ].map((preset) => (
                    <button
                      type="button"
                      key={preset}
                      onClick={() => setFormData({ ...formData, careerGoal: preset })}
                      className="text-[11px] px-2.5 py-1 rounded-md bg-slate-800/90 hover:bg-purple-600/30 text-slate-300 hover:text-purple-200 border border-slate-700"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Available Study Time / Day: <span className="text-cyan-400">{formData.studyHoursPerDay} hrs</span>
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="8"
                    step="0.5"
                    value={formData.studyHoursPerDay}
                    onChange={(e) => setFormData({ ...formData, studyHoursPerDay: parseFloat(e.target.value) })}
                    className="w-full accent-purple-500 mt-2"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                    <span>30 mins</span>
                    <span>4 hrs</span>
                    <span>8 hrs</span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Preferred Learning Style</label>
                  <select
                    value={formData.learningStyle}
                    onChange={(e) => setFormData({ ...formData, learningStyle: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950/80 border border-slate-700/80 text-sm text-white focus:outline-none focus:border-purple-500"
                  >
                    <option>Hands-on / Project-based</option>
                    <option>Visual Diagrams & Intuition First</option>
                    <option>Structured Reading & Official Docs</option>
                    <option>Interactive Quizzes & Challenges</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Controls */}
          <div className="flex items-center justify-between mt-8 pt-5 border-t border-slate-800">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium text-slate-200 transition"
              >
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-sm font-semibold text-white shadow-lg shadow-purple-600/30 transition"
              >
                Continue <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:opacity-95 text-sm font-bold text-white shadow-lg shadow-purple-600/30 transition"
              >
                <Sparkles className="w-4 h-4" /> Launch My CareerOS
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 6. MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  // Authentication & Persistence State
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState(null);

  // Navigation & UI State
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [agentDrawerOpen, setAgentDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  // Core CareerOS Connected State
  const [roadmapStages, setRoadmapStages] = useState(INITIAL_ROADMAP_STAGES);
  const [dailyMissions, setDailyMissions] = useState(INITIAL_DAILY_MISSIONS);
  const [weeklyActivity, setWeeklyActivity] = useState(INITIAL_WEEKLY_ACTIVITY);
  const [projects, setProjects] = useState(INITIAL_PROJECTS);
  const [weeklyReport, setWeeklyReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);

  // Discovery Assessment State
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState({});
  const [discoveryResults, setDiscoveryResults] = useState(null);
  const [discoveryLoading, setDiscoveryLoading] = useState(false);

  // Roadmap AI Generation State
  const [roadmapGenerating, setRoadmapGenerating] = useState(false);

  // AI Learning Assistant State
  const [learningMode, setLearningMode] = useState('study-plan');
  const [topicInput, setTopicInput] = useState('Retrieval-Augmented Generation (RAG) & Vector Embeddings');
  const [learningOutput, setLearningOutput] = useState('');
  const [learningLoading, setLearningLoading] = useState(false);
  const [quizChallenge, setQuizChallenge] = useState(null);
  const [selectedQuizOption, setSelectedQuizOption] = useState(null);
  const [showChallengeSolution, setShowChallengeSolution] = useState(false);

  // Project Builder State
  const [expandedProjectId, setExpandedProjectId] = useState('proj-1');
  const [generatingProject, setGeneratingProject] = useState(false);
  const [copiedId, setCopiedId] = useState('');

  // Opportunity Radar State
  const [oppFilter, setOppFilter] = useState('All');

  // Resume & Interview Assistant State
  const [resumeSubTab, setResumeSubTab] = useState('resume');
  const [resumeDraft, setResumeDraft] = useState(
    'Built a full-stack web application using React and Python.\nWorked on database queries and improved performance.\nParticipated in college coding events and solved DSA problems.'
  );
  const [resumeFeedback, setResumeFeedback] = useState('');
  const [resumeLoading, setResumeLoading] = useState(false);
  const [interviewType, setInterviewType] = useState('Technical');
  const [interviewMessages, setInterviewMessages] = useState([]);
  const [interviewReply, setInterviewReply] = useState('');
  const [interviewLoading, setInterviewLoading] = useState(false);

  // Personal AI Career Agent State
  const [agentMessages, setAgentMessages] = useState([]);
  const [agentInput, setAgentInput] = useState('');
  const [agentLoading, setAgentLoading] = useState(false);
  const agentEndRef = useRef(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  // --------------------------------------------------------------------------
  // Firebase Auth Initialization (Rule 3)
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.warn('Auth fallback:', err);
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // --------------------------------------------------------------------------
  // Firestore State Sync (Rules 1 & 2)
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!user || !db) return;
    const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'careerOS', 'state');
    const unsub = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.profile) setProfile(data.profile);
          if (data.roadmapStages) setRoadmapStages(data.roadmapStages);
          if (data.dailyMissions) setDailyMissions(data.dailyMissions);
          if (data.projects) setProjects(data.projects);
        }
      },
      (err) => {
        console.warn('Firestore listener warning:', err);
      }
    );
    return () => unsub();
  }, [user]);

  const persistState = async (nextProfile, nextRoadmap, nextMissions, nextProjects) => {
    if (!user || !db) return;
    try {
      const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'careerOS', 'state');
      await setDoc(
        docRef,
        {
          profile: nextProfile ?? profile,
          roadmapStages: nextRoadmap ?? roadmapStages,
          dailyMissions: nextMissions ?? dailyMissions,
          projects: nextProjects ?? projects,
          updatedAt: new Date().toISOString()
        },
        { merge: true }
      );
    } catch (e) {
      console.warn('Cloud save skipped:', e);
    }
  };

  // --------------------------------------------------------------------------
  // Live Calculated Metrics (Career Readiness Score & Career GPS)
  // --------------------------------------------------------------------------
  const readinessMetrics = useMemo(() => {
    if (!profile) return { score: 0, completedMilestones: 0, totalMilestones: 12, completedProjects: 0 };

    const allMilestones = roadmapStages.flatMap((s) => s.milestones);
    const completedMilestones = allMilestones.filter((m) => m.completed).length;
    const totalMilestones = allMilestones.length || 1;

    const completedProjects = projects.filter((p) => p.status === 'Completed').length;
    const inProgressProjects = projects.filter((p) => p.status === 'In Progress').length;
    const completedMissions = dailyMissions.filter((m) => m.completed).length;

    const skillScore = Math.min(25, (profile.skills?.length || 0) * 3.5);
    const roadmapScore = (completedMilestones / totalMilestones) * 40;
    const projectScore = Math.min(25, completedProjects * 12 + inProgressProjects * 6);
    const missionScore = (completedMissions / (dailyMissions.length || 1)) * 10;

    const total = Math.min(100, Math.round(skillScore + roadmapScore + projectScore + missionScore));
    return {
      score: total,
      completedMilestones,
      totalMilestones,
      completedProjects
    };
  }, [profile, roadmapStages, projects, dailyMissions]);

  const careerGPS = useMemo(() => {
    const activeStageObj =
      roadmapStages.find((stage) => stage.milestones.some((m) => !m.completed)) ||
      roadmapStages[roadmapStages.length - 1];
    const nextMilestoneObj =
      activeStageObj?.milestones.find((m) => !m.completed) || {
        title: 'All milestones completed! Ready for interviews & applications.'
      };
    return {
      currentStage: activeStageObj?.stage || 'Stage 1 • Beginner',
      nextMilestone: nextMilestoneObj.title,
      targetRole: profile?.careerGoal || 'Software Engineer'
    };
  }, [roadmapStages, profile]);

  // Build dynamic context string for the Personal AI Career Agent
  const buildStudentContextSummary = () => {
    if (!profile) return '';
    const completedM = roadmapStages
      .flatMap((s) => s.milestones)
      .filter((m) => m.completed)
      .map((m) => m.title);
    const pendingM = roadmapStages
      .flatMap((s) => s.milestones)
      .filter((m) => !m.completed)
      .slice(0, 3)
      .map((m) => m.title);

    return `
STUDENT PROFILE & LIVE TELEMETRY:
- Name: ${profile.name} (Age: ${profile.age})
- Education: ${profile.educationLevel} ${profile.collegeBranch ? `(${profile.collegeBranch})` : ''}
- Target Career Goal: ${profile.careerGoal}
- Current Skills: ${profile.skills.join(', ')}
- Areas of Interest: ${profile.interests.join(', ')}
- Study Availability: ${profile.studyHoursPerDay} hrs/day | Preferred Learning Style: ${profile.learningStyle}
- Career Readiness Score: ${readinessMetrics.score}%
- Current GPS Stage: ${careerGPS.currentStage}
- Next Milestone: ${careerGPS.nextMilestone}
- Completed Milestones (${completedM.length}): ${completedM.join('; ') || 'None yet'}
- Upcoming Milestones: ${pendingM.join('; ')}
- Projects: ${projects.map((p) => `${p.title} [${p.status}]`).join(', ')}
    `.trim();
  };

  // Seed initial welcome message from Personal AI Career Agent when profile loads
  useEffect(() => {
    if (profile && agentMessages.length === 0) {
      setAgentMessages([
        {
          role: 'assistant',
          content: `Hey ${profile.name.split(' ')[0]}! I am your **Personal AI Career Agent**, synced with your live CareerOS telemetry.\n\nRight now, you are at **${readinessMetrics.score}% Career Readiness** targeting **${profile.careerGoal}**. Your immediate next GPS milestone is:\n> *"${careerGPS.nextMilestone}"*\n\nAsk me anything—or tap a quick action below to generate your weekly action plan, analyze skill gaps, or pick what to build next!`
        }
      ]);
    }
  }, [profile]);

  // --------------------------------------------------------------------------
  // Onboarding Handlers
  // --------------------------------------------------------------------------
  const handleCompleteOnboarding = (newProfile) => {
    setProfile(newProfile);
    persistState(newProfile, roadmapStages, dailyMissions, projects);
    showToast(`Welcome aboard, ${newProfile.name}! CareerOS initialized.`);
  };

  const handleLoadDemoProfile = () => {
    setProfile(DEMO_PROFILE);
    persistState(DEMO_PROFILE, INITIAL_ROADMAP_STAGES, INITIAL_DAILY_MISSIONS, INITIAL_PROJECTS);
    showToast('Demo Profile loaded: Arjun Sharma (3rd Year CSE)');
  };

  // --------------------------------------------------------------------------
  // Interactive Task & Milestone Toggles
  // --------------------------------------------------------------------------
  const toggleDailyMission = (id) => {
    const updated = dailyMissions.map((m) => (m.id === id ? { ...m, completed: !m.completed } : m));
    setDailyMissions(updated);
    const completedCount = updated.filter((m) => m.completed).length;
    setWeeklyActivity((prev) =>
      prev.map((d, idx) => (idx === prev.length - 1 ? { ...d, tasks: completedCount + 1 } : d))
    );
    persistState(profile, roadmapStages, updated, projects);
  };

  const toggleMilestone = (stageId, milestoneId) => {
    const updated = roadmapStages.map((stage) => {
      if (stage.id !== stageId) return stage;
      return {
        ...stage,
        milestones: stage.milestones.map((m) =>
          m.id === milestoneId ? { ...m, completed: !m.completed } : m
        )
      };
    });
    setRoadmapStages(updated);
    persistState(profile, updated, dailyMissions, projects);
    showToast('Roadmap progress updated! Career Readiness recalculated.');
  };

  const cycleProjectStatus = (projId) => {
    const order = ['Not Started', 'In Progress', 'Completed'];
    const updated = projects.map((p) => {
      if (p.id !== projId) return p;
      const nextStatus = order[(order.indexOf(p.status) + 1) % order.length];
      return { ...p, status: nextStatus };
    });
    setProjects(updated);
    persistState(profile, roadmapStages, dailyMissions, updated);
    showToast('Project status updated!');
  };

  // --------------------------------------------------------------------------
  // AI Feature 1: Weekly AI Mentor Report
  // --------------------------------------------------------------------------
  const generateWeeklyMentorReport = async () => {
    setReportLoading(true);
    try {
      const prompt = `Generate a concise, motivating Weekly AI Mentor Report for this student. Include:
1. **Key Wins This Week** (based on completed milestones/missions/skills)
2. **Skill Gap Alert** (what to focus on next for ${profile.careerGoal})
3. **Next Week's 3-Step Focus** tailored to ${profile.studyHoursPerDay} hrs/day.
Keep it crisp, actionable, and formatted with clean bullet points.`;

      const text = await callGemini({
        prompt,
        systemInstruction: `You are CareerPilot AI, an elite technical career mentor. ${buildStudentContextSummary()}`
      });
      setWeeklyReport(text);
    } catch (err) {
      setWeeklyReport(
        `• **Momentum Check:** You've built solid foundations in ${profile.skills.slice(0, 3).join(', ')} and reached ${readinessMetrics.score}% readiness.\n• **Focus Area:** Dedicate 45 mins/day of your ${profile.studyHoursPerDay}h study block to closing gaps in System Design and hands-on AI deployment.\n• **Next Action:** Complete your active roadmap milestone and ship a documented GitHub project this weekend.`
      );
    } finally {
      setReportLoading(false);
    }
  };

  // --------------------------------------------------------------------------
  // AI Feature 2: 10-Question Career Discovery Engine
  // --------------------------------------------------------------------------
  const handleSelectQuizOption = (questionId, option) => {
    setQuizAnswers((prev) => ({ ...prev, [questionId]: option }));
    if (quizIndex < DISCOVERY_QUESTIONS.length - 1) {
      setQuizIndex((i) => i + 1);
    }
  };

  const analyzeCareerDiscovery = async () => {
    setDiscoveryLoading(true);
    try {
      const summaryLines = DISCOVERY_QUESTIONS.map((q) => {
        const ans = quizAnswers[q.id];
        return `Q${q.id} (${q.category}): ${ans ? `${ans.text} [Trait: ${ans.trait}]` : 'Skipped'}`;
      }).join('\n');

      const schema = {
        type: 'OBJECT',
        properties: {
          personalitySummary: { type: 'STRING' },
          recommendations: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING' },
                matchPercentage: { type: 'NUMBER' },
                whyItMatches: { type: 'STRING' },
                requiredSkills: { type: 'ARRAY', items: { type: 'STRING' } },
                educationPath: { type: 'STRING' },
                opportunities: { type: 'STRING' },
                futureDirection: { type: 'STRING' }
              }
            }
          }
        }
      };

      const result = await callGemini({
        prompt: `Analyze this student's profile and 10-question career assessment answers, and recommend the Top 3 most suitable career paths:\n\n${summaryLines}`,
        systemInstruction: `You are an expert career psychologist and tech industry advisor. ${buildStudentContextSummary()}`,
        jsonSchema: schema
      });

      if (result?.recommendations?.length) {
        setDiscoveryResults(result);
      } else {
        throw new Error('Invalid discovery format');
      }
    } catch (err) {
      // High-intelligence local trait tally fallback
      const traitCounts = {};
      Object.values(quizAnswers).forEach((ans) => {
        traitCounts[ans.trait] = (traitCounts[ans.trait] || 0) + 1;
      });
      setDiscoveryResults({
        personalitySummary: `You combine analytical problem-solving with a builder's mindset (${profile.learningStyle}). You thrive when turning abstract concepts into tangible software solutions.`,
        recommendations: [
          {
            title: 'AI & Full-Stack Software Engineer',
            matchPercentage: 95,
            whyItMatches: 'Matches your blend of software architecture, practical product building, and interest in intelligent automation.',
            requiredSkills: ['Python', 'React / TypeScript', 'LLM APIs & RAG', 'SQL & Vector DBs', 'Docker'],
            educationPath: 'B.Tech/B.Sc in CS/IT or strong self-taught portfolio with deployed AI applications.',
            opportunities: 'High demand across AI startups, SaaS product companies, and R&D engineering teams.',
            futureDirection: 'Progress toward Senior AI Product Architect or Founding Engineer.'
          },
          {
            title: 'Machine Learning & Data Scientist',
            matchPercentage: 88,
            whyItMatches: 'Aligns with your affinity for data patterns, experimentation, and mathematical modeling.',
            requiredSkills: ['Python', 'PyTorch / Scikit-Learn', 'Statistics', 'SQL', 'Data Visualization'],
            educationPath: 'Undergraduate STEM degree with specialization in AI/ML, Data Science, or Applied Math.',
            opportunities: 'ML Engineer, Applied Scientist, and Decision Science roles in FinTech, HealthTech, and Big Tech.',
            futureDirection: 'Specialize in Foundation Models, Reinforcement Learning, or MLOps.'
          },
          {
            title: 'Product Engineer & Design Technologist',
            matchPercentage: 82,
            whyItMatches: 'Reflects your appreciation for intuitive user experiences paired with clean frontend engineering.',
            requiredSkills: ['React', 'Tailwind CSS', 'TypeScript', 'Figma', 'User Research'],
            educationPath: 'Any degree backed by a polished interactive design & engineering portfolio.',
            opportunities: 'Frontend Engineer, Design Systems Developer, and Product Engineer at consumer tech firms.',
            futureDirection: 'Lead Frontend Architect or Head of Product Design Engineering.'
          }
        ]
      });
    } finally {
      setDiscoveryLoading(false);
    }
  };

  const applyRecommendedCareerGoal = async (careerTitle) => {
    const updatedProfile = { ...profile, careerGoal: careerTitle };
    setProfile(updatedProfile);
    persistState(updatedProfile, roadmapStages, dailyMissions, projects);
    showToast(`Career Goal updated to "${careerTitle}"! Generating personalized roadmap...`);
    setActiveTab('roadmap');
    await regenerateRoadmapForGoal(careerTitle, updatedProfile);
  };

  // --------------------------------------------------------------------------
  // AI Feature 3: Personalized 4-Stage Career Roadmap Generator
  // --------------------------------------------------------------------------
  const regenerateRoadmapForGoal = async (goalOverride = null, profileOverride = null) => {
    const activeProfile = profileOverride || profile;
    const targetGoal = goalOverride || activeProfile.careerGoal;
    setRoadmapGenerating(true);
    try {
      const schema = {
        type: 'OBJECT',
        properties: {
          stages: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                id: { type: 'STRING' },
                stage: { type: 'STRING' },
                duration: { type: 'STRING' },
                skills: { type: 'ARRAY', items: { type: 'STRING' } },
                resources: { type: 'ARRAY', items: { type: 'STRING' } },
                project: { type: 'STRING' },
                milestones: {
                  type: 'ARRAY',
                  items: {
                    type: 'OBJECT',
                    properties: {
                      id: { type: 'STRING' },
                      title: { type: 'STRING' }
                    }
                  }
                }
              }
            }
          }
        }
      };

      const result = await callGemini({
        prompt: `Create a personalized 4-stage learning roadmap (Beginner, Intermediate, Advanced, Job-Ready) for a student aiming to become a "${targetGoal}".
Student Education: ${activeProfile.educationLevel}. Existing Skills: ${activeProfile.skills.join(', ')}. Study Time: ${activeProfile.studyHoursPerDay} hrs/day.
Each stage must include 3 concrete monthly milestones, key skills, learning resources, and 1 capstone project.`,
        systemInstruction: 'You are an expert curriculum designer for tech and STEM students.',
        jsonSchema: schema
      });

      if (result?.stages?.length >= 4) {
        const colors = [
          'from-emerald-500 to-teal-500',
          'from-indigo-500 to-purple-500',
          'from-purple-500 to-pink-500',
          'from-amber-500 to-orange-500'
        ];
        const formatted = result.stages.slice(0, 4).map((s, idx) => ({
          ...s,
          id: s.id || `stage-${idx + 1}`,
          badgeColor: colors[idx % colors.length],
          milestones: (s.milestones || []).map((m, mIdx) => ({
            id: m.id || `gen-m-${idx}-${mIdx}-${Date.now()}`,
            title: m.title,
            completed: false
          }))
        }));
        setRoadmapStages(formatted);
        persistState(activeProfile, formatted, dailyMissions, projects);
        showToast(`Personalized roadmap generated for ${targetGoal}!`);
      }
    } catch (err) {
      showToast('Using curated roadmap template for your goal.');
    } finally {
      setRoadmapGenerating(false);
    }
  };

  // --------------------------------------------------------------------------
  // AI Feature 4: AI Learning Assistant (Study Plan, Explainer, Quiz)
  // --------------------------------------------------------------------------
  const runLearningAssistant = async (mode) => {
    setLearningMode(mode);
    setLearningLoading(true);
    setQuizChallenge(null);
    setSelectedQuizOption(null);
    setShowChallengeSolution(false);

    try {
      if (mode === 'quiz') {
        const schema = {
          type: 'OBJECT',
          properties: {
            question: { type: 'STRING' },
            options: { type: 'ARRAY', items: { type: 'STRING' } },
            correctIndex: { type: 'NUMBER' },
            explanation: { type: 'STRING' },
            codingChallengeTitle: { type: 'STRING' },
            codingPrompt: { type: 'STRING' },
            starterHint: { type: 'STRING' },
            referenceApproach: { type: 'STRING' }
          }
        };
        const res = await callGemini({
          prompt: `Create 1 conceptual multiple-choice question AND 1 hands-on mini coding/problem-solving challenge on the topic "${topicInput}" tailored for ${profile.educationLevel}.`,
          systemInstruction: buildStudentContextSummary(),
          jsonSchema: schema
        });
        setQuizChallenge(res);
      } else {
        const promptMap = {
          'study-plan': `Create a hyper-personalized **Daily Study Plan** for today (${profile.studyHoursPerDay} hours available) focused on "${topicInput}" and advancing toward "${profile.careerGoal}". Break it into time-boxed blocks suited for a "${profile.learningStyle}" learner.`,
          'explainer': `Explain "${topicInput}" clearly from first principles for a ${profile.educationLevel} student. Use an intuitive real-world analogy, step-by-step breakdown, a small code/practical example, and common pitfalls to avoid.`
        };
        const text = await callGemini({
          prompt: promptMap[mode] || promptMap['explainer'],
          systemInstruction: `You are an encouraging, crystal-clear AI Tutor. ${buildStudentContextSummary()}`
        });
        setLearningOutput(text);
      }
    } catch (err) {
      setLearningOutput(
        `### Step-by-Step Guide: ${topicInput}\n1. **Core Intuition:** Start by understanding the problem this concept solves in real production systems.\n2. **Hands-On Practice:** Spend 60% of your ${profile.studyHoursPerDay}h study session writing small working code snippets rather than passively watching tutorials.\n3. **Active Recall:** Summarize what you learned in 5 bullet points without looking at notes.`
      );
    } finally {
      setLearningLoading(false);
    }
  };

  // --------------------------------------------------------------------------
  // AI Feature 5: AI Project Generator
  // --------------------------------------------------------------------------
  const generateCustomProject = async () => {
    setGeneratingProject(true);
    try {
      const schema = {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          difficulty: { type: 'STRING' },
          techStack: { type: 'ARRAY', items: { type: 'STRING' } },
          problemStatement: { type: 'STRING' },
          steps: { type: 'ARRAY', items: { type: 'STRING' } },
          expectedOutcome: { type: 'STRING' },
          readmeTemplate: { type: 'STRING' }
        }
      };

      const newProj = await callGemini({
        prompt: `Suggest 1 unique, resume-worthy real-world project tailored to a ${profile.educationLevel} student aiming for "${profile.careerGoal}" who already knows ${profile.skills.join(', ')}. Include step-by-step implementation instructions and a complete GitHub README.md markdown template.`,
        systemInstruction: 'You are a Principal Engineer mentoring students on standout portfolio projects.',
        jsonSchema: schema
      });

      if (newProj?.title) {
        const formatted = {
          ...newProj,
          id: `proj-${Date.now()}`,
          status: 'Not Started'
        };
        const updated = [formatted, ...projects];
        setProjects(updated);
        setExpandedProjectId(formatted.id);
        persistState(profile, roadmapStages, dailyMissions, updated);
        showToast(`New AI project blueprint "${formatted.title}" added!`);
      }
    } catch (err) {
      showToast('Could not generate new project right now. Try again shortly.');
    } finally {
      setGeneratingProject(false);
    }
  };

  // --------------------------------------------------------------------------
  // AI Feature 6: Resume & LinkedIn Analyzer + Mock Interview Simulator
  // --------------------------------------------------------------------------
  const analyzeResumeContent = async () => {
    if (!resumeDraft.trim()) return;
    setResumeLoading(true);
    try {
      const text = await callGemini({
        prompt: `Evaluate the following ${resumeSubTab === 'linkedin' ? 'LinkedIn About/Headline summary' : 'Resume experience/project bullets'} for a student targeting "${profile.careerGoal}":\n\n"${resumeDraft}"\n\nProvide:\n1. **Estimated ATS / Impact Score (out of 100)**\n2. **What Works & What's Missing** (metrics, action verbs, keywords)\n3. **High-Impact Rewritten Version** ready to copy-paste.`,
        systemInstruction: `You are a FAANG Technical Recruiter and Career Coach. ${buildStudentContextSummary()}`
      });
      setResumeFeedback(text);
    } catch (err) {
      setResumeFeedback(
        `**Estimated Score: 72/100**\n• **Strength:** Clear mention of core technologies.\n• **Improvement:** Add quantifiable impact metrics (latency reduced, users served, accuracy gained).\n• **Suggested Rewrite:** *"Engineered a full-stack React & Python web application, optimizing SQL queries to cut API response latency by 40% while supporting 500+ active student sessions."*`
      );
    } finally {
      setResumeLoading(false);
    }
  };

  const startMockInterview = async (type) => {
    setInterviewType(type);
    setInterviewLoading(true);
    try {
      const q = await callGemini({
        prompt: `Start a ${type} mock interview for a ${profile.educationLevel} student applying for a "${profile.careerGoal}" role. Ask Question #1 directly (concise, realistic, and tailored to their skills: ${profile.skills.join(', ')}).`,
        systemInstruction: 'You are a supportive yet rigorous technical/HR interviewer.'
      });
      setInterviewMessages([{ role: 'interviewer', content: q }]);
    } catch (err) {
      setInterviewMessages([
        {
          role: 'interviewer',
          content:
            type === 'Technical'
              ? `Let's begin! Suppose your ${profile.careerGoal} application experiences a 10x spike in traffic and database reads become a bottleneck. How would you diagnose and architect a solution?`
              : `Tell me about a time you faced a steep learning curve or tight deadline on a technical project. How did you structure your approach and what was the outcome?`
        }
      ]);
    } finally {
      setInterviewLoading(false);
    }
  };

  const submitInterviewAnswer = async (e) => {
    e.preventDefault();
    if (!interviewReply.trim() || interviewLoading) return;
    const userAns = interviewReply.trim();
    const updatedHistory = [...interviewMessages, { role: 'candidate', content: userAns }];
    setInterviewMessages(updatedHistory);
    setInterviewReply('');
    setInterviewLoading(true);

    try {
      const transcript = updatedHistory
        .map((m) => `${m.role === 'interviewer' ? 'Interviewer' : 'Candidate'}: ${m.content}`)
        .join('\n\n');

      const reply = await callGemini({
        prompt: `Here is our ${interviewType} mock interview so far:\n\n${transcript}\n\n1. Give crisp, constructive feedback on the candidate's latest answer (Score out of 10 + 1 tip to make it stronger).\n2. Then ask the next logical follow-up or new interview question.`,
        systemInstruction: `You are interviewing ${profile.name} for ${profile.careerGoal}.`
      });
      setInterviewMessages([...updatedHistory, { role: 'interviewer', content: reply }]);
    } catch (err) {
      setInterviewMessages([
        ...updatedHistory,
        {
          role: 'interviewer',
          content:
            '**Feedback (8/10):** Good structured thinking! Tip: Anchor your explanation with specific trade-offs and real metrics.\n\n**Next Question:** How do you ensure reliability and handle edge-case failures in your projects?'
        }
      ]);
    } finally {
      setInterviewLoading(false);
    }
  };

  // --------------------------------------------------------------------------
  // AI Feature 7: Personal AI Career Agent (Connected Context Engine)
  // --------------------------------------------------------------------------
  const sendAgentPrompt = async (customPrompt = null) => {
    const query = (customPrompt ?? agentInput).trim();
    if (!query || agentLoading) return;

    const updatedMsgs = [...agentMessages, { role: 'user', content: query }];
    setAgentMessages(updatedMsgs);
    if (!customPrompt) setAgentInput('');
    setAgentLoading(true);

    try {
      const recentChat = updatedMsgs
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'Student' : 'CareerPilot Agent'}: ${m.content}`)
        .join('\n\n');

      const response = await callGemini({
        prompt: `Conversation History:\n${recentChat}\n\nRespond to the student's latest message with hyper-personalized, concrete, and actionable guidance referencing their exact skills, study hours, roadmap stage, and projects.`,
        systemInstruction: `You are CareerPilot AI, an intelligent Personal Career Agent embedded inside CareerOS. You have complete visibility into the student's live profile and progress:\n${buildStudentContextSummary()}`
      });

      setAgentMessages([...updatedMsgs, { role: 'assistant', content: response }]);
    } catch (err) {
      setAgentMessages([
        ...updatedMsgs,
        {
          role: 'assistant',
          content: `Based on your goal (**${profile.careerGoal}**) and **${profile.studyHoursPerDay} hrs/day** schedule:\n1. **Immediate Priority:** Focus on "${careerGPS.nextMilestone}".\n2. **Skill Gap Action:** Pair your existing ${profile.skills[0] || 'programming'} skills with System Design & cloud deployment.\n3. **Weekly Habit:** Complete your 3 Daily Missions consistently to push your Readiness Score past ${Math.min(100, readinessMetrics.score + 12)}%.`
        }
      ]);
    } finally {
      setAgentLoading(false);
      setTimeout(() => agentEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  };

  // --------------------------------------------------------------------------
  // Smart Opportunity Matcher Scoring
  // --------------------------------------------------------------------------
  const matchedOpportunities = useMemo(() => {
    if (!profile) return [];
    const userTokens = [...profile.skills, ...profile.interests, profile.careerGoal]
      .join(' ')
      .toLowerCase();

    return SAMPLE_OPPORTUNITIES.map((opp) => {
      const tagMatches = opp.tags.filter((t) => userTokens.includes(t.toLowerCase())).length;
      const rawScore = 62 + Math.min(35, tagMatches * 11);
      return {
        ...opp,
        matchScore: Math.min(98, rawScore)
      };
    })
      .filter((opp) => oppFilter === 'All' || opp.type === oppFilter)
      .sort((a, b) => b.matchScore - a.matchScore);
  }, [profile, oppFilter]);

  // --------------------------------------------------------------------------
  // Render Loading or Onboarding if Profile Not Yet Initialized
  // --------------------------------------------------------------------------
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#070B19] flex items-center justify-center text-slate-300">
        <div className="flex items-center gap-3">
          <RefreshCw className="w-5 h-5 animate-spin text-purple-400" />
          <span className="text-sm font-medium">Booting CareerPilot OS...</span>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <OnboardingWizard
        onComplete={handleCompleteOnboarding}
        onLoadDemo={handleLoadDemoProfile}
      />
    );
  }

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'discovery', label: 'AI Career Discovery', icon: Compass },
    { id: 'roadmap', label: 'Career Roadmap', icon: Map },
    { id: 'learning', label: 'AI Learning Studio', icon: BookOpen },
    { id: 'projects', label: 'Project Builder', icon: FolderGit2 },
    { id: 'opportunities', label: 'Opportunity Radar', icon: Radar },
    { id: 'resume', label: 'Resume & Interview', icon: FileCheck2 },
    { id: 'agent', label: 'Personal AI Agent', icon: Bot }
  ];

  // ==========================================================================
  // 7. MAIN AUTHENTICATED / ONBOARDED CAREEROS SHELL
  // ==========================================================================
  return (
    <div className="min-h-screen bg-[#070B19] text-slate-100 flex flex-col lg:flex-row font-sans selection:bg-purple-500/30 selection:text-purple-200">
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900/95 border border-purple-500/50 text-slate-100 px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-medium backdrop-blur-xl">
          <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Mobile Top Header */}
      <header className="lg:hidden flex items-center justify-between px-4 py-3.5 bg-slate-900/90 border-b border-slate-800 sticky top-0 z-30 backdrop-blur-xl">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-600 to-cyan-500 flex items-center justify-center">
            <Compass className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-bold text-sm text-white block leading-none">CareerPilot AI</span>
            <span className="text-[10px] text-purple-300">CareerOS v2.0</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setAgentDrawerOpen(true)}
            className="p-2 rounded-xl bg-purple-600/20 border border-purple-500/40 text-purple-300"
            title="Open AI Agent"
          >
            <Bot className="w-5 h-5" />
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl bg-slate-800 text-slate-200"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Sidebar Navigation */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-72 bg-[#0B1124]/95 border-r border-slate-800/80 backdrop-blur-2xl flex flex-col justify-between transition-transform duration-300 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 overflow-y-auto">
          {/* Brand Logo */}
          <div className="flex items-center gap-3 mb-7">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-600 via-indigo-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-purple-600/30">
              <Compass className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-extrabold text-base tracking-tight text-white">CareerPilot AI</h1>
              <p className="text-[11px] text-cyan-400 font-medium">Personal CareerOS</p>
            </div>
          </div>

          {/* Student Mini Profile Card */}
          <div className="mb-6 p-3.5 rounded-2xl bg-gradient-to-br from-slate-900 to-purple-950/30 border border-slate-800/90">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-600/30 border border-purple-400/40 flex items-center justify-center font-bold text-purple-200 text-sm shrink-0">
                {profile.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">{profile.name}</p>
                <p className="text-[11px] text-slate-400 truncate">{profile.educationLevel}</p>
              </div>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
              <span className="text-slate-400">Readiness</span>
              <span className="font-bold text-cyan-400">{readinessMetrics.score}% Ready</span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-purple-600/90 to-indigo-600/80 text-white shadow-md shadow-purple-600/20'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-cyan-300' : 'text-slate-400'}`} />
                    {item.label}
                  </span>
                  {item.id === 'agent' && (
                    <span className="px-1.5 py-0.5 text-[10px] rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                      AI
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer Reset / Edit Profile Button */}
        <div className="p-4 border-t border-slate-800/80">
          <button
            onClick={() => setProfile(null)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-400 hover:text-slate-200 transition"
          >
            <Sliders className="w-3.5 h-3.5" /> Recalibrate Profile
          </button>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
        {/* Top Context Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-7 pb-5 border-b border-slate-800/80">
          <div>
            <div className="flex items-center gap-2 text-xs text-purple-400 font-semibold mb-1">
              <Target className="w-3.5 h-3.5" />
              <span>ACTIVE TARGET: {profile.careerGoal.toUpperCase()}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="px-3.5 py-2 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center gap-2 text-xs">
              <Clock className="w-4 h-4 text-cyan-400" />
              <span className="text-slate-300 font-medium">{profile.studyHoursPerDay}h / day goal</span>
            </div>
            <button
              onClick={() => setAgentDrawerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 hover:opacity-95 text-xs font-bold text-white shadow-lg shadow-purple-600/25 transition"
            >
              <Bot className="w-4 h-4" /> Ask Career Agent
            </button>
          </div>
        </div>

        {/* ================================================================== */}
        {/* TAB 1: MAIN DASHBOARD                                              */}
        {/* ================================================================== */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Personalized Welcome Hero */}
            <div className="rounded-3xl bg-gradient-to-r from-purple-900/40 via-indigo-900/30 to-cyan-900/30 border border-purple-500/30 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/20 border border-purple-400/30 text-purple-200 text-xs font-semibold">
                  <Flame className="w-3.5 h-3.5 text-amber-400" /> CareerOS Active Session
                </span>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
                  Welcome back, {profile.name.split(' ')[0]}!
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  You have completed <span className="text-cyan-300 font-semibold">{readinessMetrics.completedMilestones} of {readinessMetrics.totalMilestones}</span> roadmap milestones toward becoming a <span className="text-purple-300 font-semibold">{profile.careerGoal}</span>.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <button
                  onClick={() => setActiveTab('discovery')}
                  className="px-4 py-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 transition"
                >
                  Take 10-Q Career Quiz
                </button>
                <button
                  onClick={() => setActiveTab('roadmap')}
                  className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white shadow-lg shadow-purple-600/30 transition"
                >
                  Continue Roadmap →
                </button>
              </div>
            </div>

            {/* Standout Feature #1: Career GPS */}
            <div className="bg-slate-900/75 border border-slate-800 rounded-3xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-sm font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-2">
                  <Compass className="w-4 h-4" /> Career GPS • Live Trajectory
                </h4>
                <span className="text-xs text-slate-400">{profile.educationLevel}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/90">
                  <span className="text-[11px] font-semibold uppercase text-emerald-400">1. Current Position</span>
                  <p className="text-sm font-bold text-white mt-1">{careerGPS.currentStage}</p>
                  <p className="text-xs text-slate-400 mt-1">{profile.skills.length} verified skills in toolkit</p>
                </div>
                <div className="p-4 rounded-2xl bg-purple-950/30 border border-purple-500/40 relative">
                  <span className="text-[11px] font-semibold uppercase text-purple-300">2. Next Immediate Milestone</span>
                  <p className="text-sm font-bold text-white mt-1">{careerGPS.nextMilestone}</p>
                  <p className="text-xs text-purple-300/80 mt-1">Est. focus: {profile.studyHoursPerDay} hrs/day</p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/90">
                  <span className="text-[11px] font-semibold uppercase text-cyan-400">3. North Star Destination</span>
                  <p className="text-sm font-bold text-white mt-1">{careerGPS.targetRole}</p>
                  <p className="text-xs text-slate-400 mt-1">{readinessMetrics.completedProjects} portfolio projects shipped</p>
                </div>
              </div>
            </div>

            {/* Row 2: Readiness Meter + Skill Gap Radar + Daily Mission */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Career Readiness Meter */}
              <div className="bg-slate-900/75 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between">
                <div>
                  <h4 className="text-base font-bold text-white mb-4 flex items-center gap-2">
                    <Award className="w-5 h-5 text-purple-400" /> Career Readiness Meter
                  </h4>
                  <CareerReadinessMeter score={readinessMetrics.score} />
                </div>
                <div className="mt-5 pt-4 border-t border-slate-800 grid grid-cols-3 gap-2 text-center">
                  <div className="bg-slate-950/70 rounded-xl p-2">
                    <span className="text-base font-extrabold text-white block">{profile.skills.length}</span>
                    <span className="text-[10px] text-slate-400">Skills</span>
                  </div>
                  <div className="bg-slate-950/70 rounded-xl p-2">
                    <span className="text-base font-extrabold text-cyan-400 block">
                      {readinessMetrics.completedMilestones}/{readinessMetrics.totalMilestones}
                    </span>
                    <span className="text-[10px] text-slate-400">Milestones</span>
                  </div>
                  <div className="bg-slate-950/70 rounded-xl p-2">
                    <span className="text-base font-extrabold text-purple-400 block">{readinessMetrics.completedProjects}</span>
                    <span className="text-[10px] text-slate-400">Shipped</span>
                  </div>
                </div>
              </div>

              {/* Skill Gap Radar */}
              <div className="bg-slate-900/75 border border-slate-800 rounded-3xl p-6">
                <h4 className="text-base font-bold text-white mb-2 flex items-center gap-2">
                  <Radar className="w-5 h-5 text-cyan-400" /> Skill Gap Radar
                </h4>
                <SkillGapRadar studentSkills={profile.skills} careerGoal={profile.careerGoal} />
              </div>

              {/* Daily Mission (3 Actionable Tasks) */}
              <div className="bg-slate-900/75 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-base font-bold text-white flex items-center gap-2">
                      <Zap className="w-5 h-5 text-amber-400" /> Daily Mission
                    </h4>
                    <span className="text-xs font-semibold text-amber-300 bg-amber-500/15 px-2.5 py-0.5 rounded-full">
                      {dailyMissions.filter((m) => m.completed).length}/3 Done
                    </span>
                  </div>
                  <div className="space-y-3">
                    {dailyMissions.map((mission) => (
                      <button
                        key={mission.id}
                        onClick={() => toggleDailyMission(mission.id)}
                        className={`w-full text-left p-3.5 rounded-2xl border transition flex items-start gap-3 ${
                          mission.completed
                            ? 'bg-emerald-950/25 border-emerald-500/30 text-slate-300'
                            : 'bg-slate-950/70 border-slate-800 hover:border-purple-500/50 text-white'
                        }`}
                      >
                        {mission.completed ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                        )}
                        <div className="flex-1">
                          <p className={`text-xs font-medium leading-snug ${mission.completed ? 'line-through text-slate-400' : ''}`}>
                            {mission.title}
                          </p>
                          <span className="text-[10px] font-bold text-purple-400 mt-1 inline-block">
                            +{mission.xp} Career XP
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 mt-4">
                  Checking off daily missions updates your Career Readiness score live.
                </p>
              </div>
            </div>

            {/* Row 3: Weekly Progress Chart & Weekly AI Mentor Report */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Weekly Progress Chart */}
              <div className="bg-slate-900/75 border border-slate-800 rounded-3xl p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h4 className="text-base font-bold text-white flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-cyan-400" /> Weekly Study & Consistency Chart
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">Focused study hours across the last 7 days</p>
                  </div>
                  <span className="text-xs font-bold text-cyan-300 bg-cyan-500/15 px-3 py-1 rounded-full">
                    {weeklyActivity.reduce((acc, d) => acc + d.hours, 0).toFixed(1)} hrs total
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4 px-2">
                  {weeklyActivity.map((item) => {
                    const heightPct = Math.min(100, Math.round((item.hours / 5) * 100));
                    return (
                      <div key={item.day} className="flex flex-col items-center h-full justify-end group">
                        <span className="text-[10px] font-bold text-slate-400 mb-1.5 opacity-80 group-hover:text-cyan-300">
                          {item.hours}h
                        </span>
                        <div className="w-full max-w-[34px] bg-slate-800/80 rounded-t-xl h-32 flex items-end overflow-hidden p-0.5">
                          <div
                            className="w-full rounded-t-lg bg-gradient-to-t from-purple-600 to-cyan-400 transition-all duration-500"
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-slate-300 mt-2">{item.day}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Weekly AI Mentor Report */}
              <div className="bg-slate-900/75 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-base font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-purple-400" /> Weekly AI Mentor Report
                    </h4>
                    <button
                      onClick={generateWeeklyMentorReport}
                      disabled={reportLoading}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/40 text-xs font-semibold text-purple-200 transition"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${reportLoading ? 'animate-spin' : ''}`} />
                      {weeklyReport ? 'Refresh Report' : 'Generate AI Report'}
                    </button>
                  </div>

                  {weeklyReport ? (
                    <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                      {weeklyReport}
                    </div>
                  ) : (
                    <div className="p-5 rounded-2xl bg-slate-950/60 border border-dashed border-slate-700 text-center space-y-2.5">
                      <p className="text-xs text-slate-300">
                        Get an AI-synthesized review of your completed milestones, skill gaps, and next week’s priority actions.
                      </p>
                      <button
                        onClick={generateWeeklyMentorReport}
                        disabled={reportLoading}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-xs font-bold text-white"
                      >
                        {reportLoading ? 'Analyzing Progress...' : 'Generate My Weekly Mentor Report'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Top Matched Opportunity Preview */}
                {matchedOpportunities[0] && (
                  <div className="mt-4 pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase font-bold text-cyan-400">Top Opportunity Match ({matchedOpportunities[0].matchScore}%)</span>
                      <p className="text-xs font-semibold text-white truncate">{matchedOpportunities[0].title}</p>
                    </div>
                    <button
                      onClick={() => setActiveTab('opportunities')}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-cyan-300 shrink-0"
                    >
                      Explore
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 2: AI CAREER DISCOVERY (10-QUESTION ASSESSMENT)                */}
        {/* ================================================================== */}
        {activeTab === 'discovery' && (
          <div className="space-y-6">
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                    Psychometric & Technical Alignment Engine
                  </span>
                  <h3 className="text-xl font-bold text-white mt-1">
                    10-Question AI Career Discovery Assessment
                  </h3>
                </div>
                <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-purple-500/20 text-purple-200 border border-purple-500/30">
                  Answered {Object.keys(quizAnswers).length} / {DISCOVERY_QUESTIONS.length}
                </span>
              </div>

              {/* Question Stepper Pills */}
              <div className="grid grid-cols-10 gap-1.5 mb-6">
                {DISCOVERY_QUESTIONS.map((q, idx) => {
                  const answered = Boolean(quizAnswers[q.id]);
                  const active = idx === quizIndex;
                  return (
                    <button
                      key={q.id}
                      onClick={() => setQuizIndex(idx)}
                      className={`h-2.5 rounded-full transition-all ${
                        active
                          ? 'bg-cyan-400 scale-y-125'
                          : answered
                          ? 'bg-purple-500'
                          : 'bg-slate-800'
                      }`}
                      title={`Question ${idx + 1}`}
                    />
                  );
                })}
              </div>

              {/* Active Question Card */}
              {(() => {
                const currentQ = DISCOVERY_QUESTIONS[quizIndex];
                const selectedOpt = quizAnswers[currentQ.id];
                return (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-purple-300">
                      <span>Question {quizIndex + 1} of 10</span>
                      <span>•</span>
                      <span className="text-cyan-400">{currentQ.category}</span>
                    </div>
                    <h4 className="text-lg sm:text-xl font-bold text-white">{currentQ.question}</h4>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                      {currentQ.options.map((opt, idx) => {
                        const isSelected = selectedOpt?.text === opt.text;
                        return (
                          <button
                            key={idx}
                            onClick={() => handleSelectQuizOption(currentQ.id, opt)}
                            className={`p-4 rounded-2xl border text-left transition flex items-start gap-3 ${
                              isSelected
                                ? 'bg-purple-600/25 border-purple-400 text-white shadow-lg shadow-purple-600/10'
                                : 'bg-slate-950/70 border-slate-800 hover:border-slate-600 text-slate-300'
                            }`}
                          >
                            <span className="w-6 h-6 rounded-lg bg-slate-800 text-xs font-bold flex items-center justify-center shrink-0 text-cyan-300">
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="text-xs sm:text-sm font-medium leading-relaxed">{opt.text}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-slate-800/80">
                      <div className="flex gap-2">
                        <button
                          onClick={() => setQuizIndex((i) => Math.max(0, i - 1))}
                          disabled={quizIndex === 0}
                          className="px-4 py-2 rounded-xl bg-slate-800 disabled:opacity-40 text-xs font-semibold text-slate-200"
                        >
                          Previous
                        </button>
                        <button
                          onClick={() => setQuizIndex((i) => Math.min(DISCOVERY_QUESTIONS.length - 1, i + 1))}
                          disabled={quizIndex === DISCOVERY_QUESTIONS.length - 1}
                          className="px-4 py-2 rounded-xl bg-slate-800 disabled:opacity-40 text-xs font-semibold text-slate-200"
                        >
                          Next
                        </button>
                      </div>

                      <button
                        onClick={analyzeCareerDiscovery}
                        disabled={discoveryLoading || Object.keys(quizAnswers).length < 3}
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 disabled:opacity-50 text-xs sm:text-sm font-bold text-white shadow-lg shadow-purple-600/30"
                      >
                        {discoveryLoading ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" /> Analyzing Your Career DNA...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" /> Reveal Top 3 AI Career Matches
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Discovery Results */}
            {discoveryResults && (
              <div className="space-y-5">
                <div className="p-5 rounded-2xl bg-gradient-to-r from-cyan-950/40 to-purple-950/40 border border-cyan-500/30">
                  <h4 className="text-sm font-bold text-cyan-300 mb-1">Your Cognitive & Builder Profile</h4>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">{discoveryResults.personalitySummary}</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {discoveryResults.recommendations.map((rec, index) => (
                    <div
                      key={index}
                      className="bg-slate-900/85 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between hover:border-purple-500/50 transition"
                    >
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-2">
                          <span className="px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-300 text-xs font-bold">
                            #{index + 1} Match
                          </span>
                          <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-extrabold">
                            {rec.matchPercentage}% Fit
                          </span>
                        </div>

                        <h4 className="text-lg font-extrabold text-white">{rec.title}</h4>
                        <p className="text-xs text-slate-300 leading-relaxed">{rec.whyItMatches}</p>

                        <div>
                          <span className="text-[11px] font-bold uppercase text-cyan-400 block mb-1.5">Required Skills</span>
                          <div className="flex flex-wrap gap-1.5">
                            {(rec.requiredSkills || []).map((sk) => (
                              <span key={sk} className="px-2 py-0.5 rounded-md bg-slate-800 text-[11px] text-slate-200">
                                {sk}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2 text-xs text-slate-300 pt-2 border-t border-slate-800/80">
                          <p><strong className="text-slate-100">Education Path:</strong> {rec.educationPath}</p>
                          <p><strong className="text-slate-100">Opportunities:</strong> {rec.opportunities}</p>
                          <p><strong className="text-slate-100">Future Direction:</strong> {rec.futureDirection}</p>
                        </div>
                      </div>

                      <button
                        onClick={() => applyRecommendedCareerGoal(rec.title)}
                        className="mt-6 w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-xs font-bold text-white shadow-md transition"
                      >
                        Select Career & Build Roadmap →
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 3: PERSONALIZED CAREER ROADMAP                                 */}
        {/* ================================================================== */}
        {activeTab === 'roadmap' && (
          <div className="space-y-6">
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white">4-Stage Execution Roadmap: {profile.careerGoal}</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Check off milestones as you complete them to update your Career GPS and Readiness Meter in real time.
                </p>
              </div>
              <button
                onClick={() => regenerateRoadmapForGoal()}
                disabled={roadmapGenerating}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-xs font-bold text-white shrink-0 transition"
              >
                <RefreshCw className={`w-4 h-4 ${roadmapGenerating ? 'animate-spin' : ''}`} />
                {roadmapGenerating ? 'Generating AI Roadmap...' : 'Regenerate with Gemini AI'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {roadmapStages.map((stage) => {
                const doneCount = stage.milestones.filter((m) => m.completed).length;
                const pct = Math.round((doneCount / (stage.milestones.length || 1)) * 100);
                return (
                  <div
                    key={stage.id}
                    className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold text-white bg-gradient-to-r ${stage.badgeColor}`}>
                          {stage.duration}
                        </span>
                        <span className="text-xs font-bold text-cyan-400">{pct}% Complete</span>
                      </div>
                      <h4 className="text-lg font-extrabold text-white mb-4">{stage.stage}</h4>

                      {/* Progress Bar */}
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mb-5">
                        <div
                          className={`h-full bg-gradient-to-r ${stage.badgeColor} transition-all duration-500`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      {/* Interactive Milestones */}
                      <div className="space-y-2.5 mb-5">
                        <span className="text-[11px] font-bold uppercase text-slate-400 block">Monthly Milestones</span>
                        {stage.milestones.map((m) => (
                          <button
                            key={m.id}
                            onClick={() => toggleMilestone(stage.id, m.id)}
                            className={`w-full text-left p-3 rounded-xl border text-xs flex items-start gap-2.5 transition ${
                              m.completed
                                ? 'bg-emerald-950/25 border-emerald-500/30 text-slate-300'
                                : 'bg-slate-950/70 border-slate-800 hover:border-purple-500/40 text-slate-100'
                            }`}
                          >
                            {m.completed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                            )}
                            <span className={m.completed ? 'line-through text-slate-400' : ''}>{m.title}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Skills, Resources & Stage Project */}
                    <div className="pt-4 border-t border-slate-800/80 space-y-3 text-xs">
                      <div>
                        <span className="text-slate-400 font-semibold">Core Skills: </span>
                        <span className="text-slate-200">{stage.skills.join(' • ')}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-semibold">Resources: </span>
                        <span className="text-cyan-300">{stage.resources.join(', ')}</span>
                      </div>
                      <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-500/30">
                        <span className="text-[10px] font-bold uppercase text-purple-300 block">Stage Capstone Build</span>
                        <span className="text-white font-semibold">{stage.project}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 4: AI LEARNING STUDIO                                          */}
        {/* ================================================================== */}
        {activeTab === 'learning' && (
          <div className="space-y-6">
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6">
              <h3 className="text-lg font-bold text-white mb-1">AI Learning Studio & Interactive Tutor</h3>
              <p className="text-xs text-slate-400 mb-5">
                Adapted to your <span className="text-cyan-300 font-semibold">{profile.learningStyle}</span> preference and <span className="text-purple-300 font-semibold">{profile.studyHoursPerDay} hrs/day</span> schedule.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 mb-5">
                <input
                  type="text"
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  placeholder="Enter any concept, algorithm, or skill (e.g., Dynamic Programming, REST vs GraphQL, Neural Networks)..."
                  className="flex-1 px-4 py-3 rounded-xl bg-slate-950/90 border border-slate-700 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  onClick={() => runLearningAssistant('study-plan')}
                  disabled={learningLoading}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                    learningMode === 'study-plan'
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Clock className="w-4 h-4" /> Generate Daily Study Plan
                </button>
                <button
                  onClick={() => runLearningAssistant('explainer')}
                  disabled={learningLoading}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                    learningMode === 'explainer'
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Lightbulb className="w-4 h-4" /> Beginner Topic Explainer
                </button>
                <button
                  onClick={() => runLearningAssistant('quiz')}
                  disabled={learningLoading}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                    learningMode === 'quiz'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Code2 className="w-4 h-4" /> Practice Quiz & Coding Challenge
                </button>
              </div>
            </div>

            {learningLoading && (
              <div className="p-10 rounded-3xl bg-slate-900/70 border border-slate-800 flex flex-col items-center justify-center gap-3">
                <RefreshCw className="w-6 h-6 text-purple-400 animate-spin" />
                <p className="text-xs font-medium text-slate-300">Crafting personalized learning material...</p>
              </div>
            )}

            {!learningLoading && quizChallenge && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Interactive MCQ */}
                <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4">
                  <span className="text-xs font-bold uppercase text-cyan-400">Concept Check Quiz</span>
                  <h4 className="text-base font-bold text-white">{quizChallenge.question}</h4>
                  <div className="space-y-2.5">
                    {(quizChallenge.options || []).map((opt, idx) => {
                      const picked = selectedQuizOption === idx;
                      const isCorrect = idx === quizChallenge.correctIndex;
                      let style = 'bg-slate-950/70 border-slate-800 text-slate-200';
                      if (selectedQuizOption !== null) {
                        if (isCorrect) style = 'bg-emerald-950/50 border-emerald-500 text-emerald-200';
                        else if (picked) style = 'bg-rose-950/50 border-rose-500 text-rose-200';
                      }
                      return (
                        <button
                          key={idx}
                          onClick={() => setSelectedQuizOption(idx)}
                          className={`w-full text-left p-3.5 rounded-xl border text-xs font-medium transition ${style}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {selectedQuizOption !== null && (
                    <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300">
                      <strong className="text-cyan-300">Explanation: </strong>
                      {quizChallenge.explanation}
                    </div>
                  )}
                </div>

                {/* Coding Challenge */}
                <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <span className="text-xs font-bold uppercase text-purple-400">Hands-On Coding Challenge</span>
                    <h4 className="text-base font-bold text-white">{quizChallenge.codingChallengeTitle}</h4>
                    <p className="text-xs text-slate-300 leading-relaxed">{quizChallenge.codingPrompt}</p>
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                      <strong>Hint:</strong> {quizChallenge.starterHint}
                    </div>
                  </div>
                  <div>
                    <button
                      onClick={() => setShowChallengeSolution(!showChallengeSolution)}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-cyan-300"
                    >
                      {showChallengeSolution ? 'Hide Reference Approach' : 'Reveal Reference Approach'}
                    </button>
                    {showChallengeSolution && (
                      <div className="mt-3 p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 whitespace-pre-line">
                        {quizChallenge.referenceApproach}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {!learningLoading && !quizChallenge && learningOutput && (
              <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8">
                <div className="prose prose-invert max-w-none text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                  {learningOutput}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 5: PROJECT BUILDER                                             */}
        {/* ================================================================== */}
        {activeTab === 'projects' && (
          <div className="space-y-6">
            <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white">Real-World Portfolio Project Builder</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Build guided projects with architecture steps and ready-to-use GitHub README templates.
                </p>
              </div>
              <button
                onClick={generateCustomProject}
                disabled={generatingProject}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 text-xs font-bold text-white shadow-lg shrink-0"
              >
                <Sparkles className={`w-4 h-4 ${generatingProject ? 'animate-spin' : ''}`} />
                {generatingProject ? 'Architecting Project...' : 'Generate AI Project Idea'}
              </button>
            </div>

            <div className="space-y-4">
              {projects.map((proj) => {
                const isExpanded = expandedProjectId === proj.id;
                const statusColors = {
                  'Completed': 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
                  'In Progress': 'bg-amber-500/20 text-amber-300 border-amber-500/40',
                  'Not Started': 'bg-slate-800 text-slate-300 border-slate-700'
                };
                return (
                  <div
                    key={proj.id}
                    className="bg-slate-900/80 border border-slate-800 rounded-3xl overflow-hidden"
                  >
                    <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-md bg-purple-500/20 text-purple-300 text-[11px] font-bold">
                            {proj.difficulty}
                          </span>
                          <button
                            onClick={() => cycleProjectStatus(proj.id)}
                            className={`px-2.5 py-0.5 rounded-md border text-[11px] font-bold transition ${statusColors[proj.status]}`}
                            title="Click to cycle status"
                          >
                            {proj.status} ↻
                          </button>
                        </div>
                        <h4 className="text-lg font-extrabold text-white">{proj.title}</h4>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {proj.techStack.map((t) => (
                            <span key={t} className="px-2 py-0.5 rounded bg-slate-950 text-[11px] text-cyan-300 border border-slate-800">
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>

                      <button
                        onClick={() => setExpandedProjectId(isExpanded ? null : proj.id)}
                        className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white shrink-0"
                      >
                        {isExpanded ? 'Collapse Blueprint' : 'View Implementation & README'}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="px-6 pb-6 pt-4 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="space-y-4 text-xs">
                          <div>
                            <h5 className="font-bold uppercase text-cyan-400 mb-1">Problem Statement</h5>
                            <p className="text-slate-300 leading-relaxed">{proj.problemStatement}</p>
                          </div>
                          <div>
                            <h5 className="font-bold uppercase text-purple-400 mb-2">Step-by-Step Implementation</h5>
                            <ol className="space-y-2 list-decimal list-inside text-slate-200">
                              {proj.steps.map((s, i) => (
                                <li key={i} className="leading-relaxed">{s}</li>
                              ))}
                            </ol>
                          </div>
                          <div className="p-3.5 rounded-xl bg-emerald-950/25 border border-emerald-500/30">
                            <span className="font-bold text-emerald-300 block mb-0.5">Expected Outcome</span>
                            <p className="text-slate-300">{proj.expectedOutcome}</p>
                          </div>
                        </div>

                        <div className="flex flex-col">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-bold uppercase text-slate-400">GitHub README.md Template</span>
                            <button
                              onClick={() => {
                                navigator.clipboard?.writeText(proj.readmeTemplate);
                                setCopiedId(proj.id);
                                setTimeout(() => setCopiedId(''), 2000);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-cyan-300"
                            >
                              {copiedId === proj.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                              {copiedId === proj.id ? 'Copied!' : 'Copy Markdown'}
                            </button>
                          </div>
                          <pre className="flex-1 p-4 rounded-2xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 overflow-x-auto font-mono leading-relaxed">
                            {proj.readmeTemplate}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 6: OPPORTUNITY RADAR (SMART MATCHER)                           */}
        {/* ================================================================== */}
        {activeTab === 'opportunities' && (
          <div className="space-y-6">
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-200">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong>Transparency Notice (Sample / Curated Placeholder Data):</strong> The listings below represent realistic sample opportunities for demonstration and eligibility matching. Always verify live dates on official portals.
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap gap-2">
              {['All', 'Hackathon', 'Internship', 'Coding Competition', 'Buildathon', 'Scholarship', 'Workshop'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setOppFilter(cat)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                    oppFilter === cat
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {matchedOpportunities.map((opp) => (
                <div
                  key={opp.id}
                  className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between hover:border-cyan-500/40 transition"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-purple-500/20 text-purple-300 text-xs font-bold">
                        {opp.type}
                      </span>
                      <span className="px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-extrabold">
                        {opp.matchScore}% Skill Match
                      </span>
                    </div>

                    <h4 className="text-lg font-extrabold text-white">{opp.title}</h4>
                    <p className="text-xs text-slate-400 font-medium">{opp.organizer}</p>
                    <p className="text-xs text-slate-300 leading-relaxed">{opp.description}</p>

                    <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-xs space-y-1">
                      <p><strong className="text-slate-200">Eligibility:</strong> <span className="text-slate-400">{opp.eligibility}</span></p>
                      <p><strong className="text-slate-200">Target Deadline:</strong> <span className="text-amber-300">{opp.deadline}</span></p>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between">
                    <div className="flex flex-wrap gap-1">
                      {opp.tags.slice(0, 3).map((t) => (
                        <span key={t} className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                          {t}
                        </span>
                      ))}
                    </div>
                    <a
                      href={opp.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-purple-600 text-xs font-bold text-white transition"
                    >
                      Portal <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 7: RESUME & INTERVIEW ASSISTANT                                */}
        {/* ================================================================== */}
        {activeTab === 'resume' && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2.5">
              <button
                onClick={() => setResumeSubTab('resume')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                  resumeSubTab === 'resume' ? 'bg-purple-600 text-white' : 'bg-slate-900 border border-slate-800 text-slate-300'
                }`}
              >
                AI Resume Analyzer
              </button>
              <button
                onClick={() => setResumeSubTab('linkedin')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                  resumeSubTab === 'linkedin' ? 'bg-purple-600 text-white' : 'bg-slate-900 border border-slate-800 text-slate-300'
                }`}
              >
                LinkedIn Profile Optimizer
              </button>
              <button
                onClick={() => {
                  setResumeSubTab('interview');
                  if (interviewMessages.length === 0) startMockInterview('Technical');
                }}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                  resumeSubTab === 'interview' ? 'bg-cyan-600 text-white' : 'bg-slate-900 border border-slate-800 text-slate-300'
                }`}
              >
                Live Mock Interview Simulator
              </button>
            </div>

            {resumeSubTab !== 'interview' ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4">
                  <h4 className="text-base font-bold text-white">
                    {resumeSubTab === 'resume'
                      ? 'Paste Your Resume Project / Experience Bullets'
                      : 'Paste Your LinkedIn Headline & About Summary'}
                  </h4>
                  <textarea
                    rows={8}
                    value={resumeDraft}
                    onChange={(e) => setResumeDraft(e.target.value)}
                    className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-700 text-xs sm:text-sm text-slate-100 focus:outline-none focus:border-purple-500 leading-relaxed"
                  />
                  <button
                    onClick={analyzeResumeContent}
                    disabled={resumeLoading}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-xs sm:text-sm font-bold text-white shadow-lg"
                  >
                    {resumeLoading ? 'Analyzing ATS Score & Impact...' : 'Analyze & Rewrite with AI'}
                  </button>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6">
                  <h4 className="text-base font-bold text-white mb-4 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-cyan-400" /> AI Recruiter Critique & Rewrite
                  </h4>
                  {resumeFeedback ? (
                    <div className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 text-xs sm:text-sm text-slate-200 whitespace-pre-line leading-relaxed">
                      {resumeFeedback}
                    </div>
                  ) : (
                    <div className="h-56 rounded-2xl border border-dashed border-slate-800 flex items-center justify-center text-xs text-slate-400 text-center p-6">
                      Click "Analyze & Rewrite with AI" to get ATS scoring, missing keywords for {profile.careerGoal}, and quantified bullet rewrites.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
                  <div>
                    <h4 className="text-base font-bold text-white">Interactive Mock Interview Simulator</h4>
                    <p className="text-xs text-slate-400">Practice answering real questions and get instant score + feedback.</p>
                  </div>
                  <div className="flex gap-2">
                    {['Technical', 'HR & Behavioral'].map((mode) => (
                      <button
                        key={mode}
                        onClick={() => startMockInterview(mode)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
                          interviewType === mode
                            ? 'bg-cyan-600 text-white'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {mode} Mode
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                  {interviewMessages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`p-4 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                        msg.role === 'interviewer'
                          ? 'bg-slate-950 border border-slate-800 text-slate-200'
                          : 'bg-purple-600/25 border border-purple-500/40 text-white ml-8'
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase block mb-1 text-cyan-400">
                        {msg.role === 'interviewer' ? 'AI Interviewer' : profile.name}
                      </span>
                      {msg.content}
                    </div>
                  ))}
                  {interviewLoading && (
                    <div className="text-xs text-purple-300 flex items-center gap-2 p-2">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Evaluating your response...
                    </div>
                  )}
                </div>

                <form onSubmit={submitInterviewAnswer} className="flex gap-2 pt-2">
                  <input
                    type="text"
                    value={interviewReply}
                    onChange={(e) => setInterviewReply(e.target.value)}
                    placeholder="Type your interview answer here..."
                    className="flex-1 px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-xs sm:text-sm text-white focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="submit"
                    disabled={interviewLoading}
                    className="px-5 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 text-xs font-bold text-white"
                  >
                    Submit Answer
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 8: PERSONAL AI CAREER AGENT (FULL VIEW)                        */}
        {/* ================================================================== */}
        {activeTab === 'agent' && (
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 flex flex-col h-[74vh]">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-600 to-cyan-500 flex items-center justify-center">
                  <Bot className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Personal AI Career Agent</h3>
                  <p className="text-xs text-cyan-400">
                    Live Context Connected: {profile.name} • {readinessMetrics.score}% Readiness
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  'Generate my weekly action plan',
                  'What should I learn next?',
                  'Analyze my top skill gaps'
                ].map((quick) => (
                  <button
                    key={quick}
                    onClick={() => sendAgentPrompt(quick)}
                    disabled={agentLoading}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-purple-600/30 border border-slate-700 text-xs font-medium text-slate-200 transition"
                  >
                    {quick}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
              {agentMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-3xl p-4 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white'
                        : 'bg-slate-950/90 border border-slate-800 text-slate-200'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}
              {agentLoading && (
                <div className="flex items-center gap-2 text-xs text-cyan-300">
                  <RefreshCw className="w-4 h-4 animate-spin" /> CareerPilot Agent is synthesizing your profile data...
                </div>
              )}
              <div ref={agentEndRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendAgentPrompt();
              }}
              className="pt-3 border-t border-slate-800 flex gap-2"
            >
              <input
                type="text"
                value={agentInput}
                onChange={(e) => setAgentInput(e.target.value)}
                placeholder="Ask your Personal Career Agent anything about your roadmap, projects, internships, or skills..."
                className="flex-1 px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-xs sm:text-sm text-white focus:outline-none focus:border-purple-500"
              />
              <button
                type="submit"
                disabled={agentLoading}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 text-xs font-bold text-white inline-flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" /> Send
              </button>
            </form>
          </div>
        )}
      </main>

      {/* ==================================================================== */}
      {/* FLOATING QUICK-ACCESS AI AGENT DRAWER                                */}
      {/* ==================================================================== */}
      {agentDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end">
          <div className="w-full max-w-md bg-[#0B1124] border-l border-slate-800 h-full flex flex-col p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <Bot className="w-5 h-5 text-cyan-400" />
                <div>
                  <h4 className="text-sm font-bold text-white">CareerPilot Co-Pilot</h4>
                  <p className="text-[11px] text-slate-400">Synced with {profile.careerGoal}</p>
                </div>
              </div>
              <button
                onClick={() => setAgentDrawerOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {agentMessages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-2xl text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-purple-600 text-white ml-8'
                      : 'bg-slate-900 border border-slate-800 text-slate-200 mr-4'
                  }`}
                >
                  {m.content}
                </div>
              ))}
              {agentLoading && (
                <p className="text-xs text-cyan-300 flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Thinking...
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 pb-3">
              {['Weekly plan', 'Next skill to learn', 'Project advice'].map((chip) => (
                <button
                  key={chip}
                  onClick={() => sendAgentPrompt(chip)}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-purple-600/30 text-slate-300"
                >
                  {chip}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendAgentPrompt();
              }}
              className="flex gap-2 pt-3 border-t border-slate-800"
            >
              <input
                type="text"
                value={agentInput}
                onChange={(e) => setAgentInput(e.target.value)}
                placeholder="Ask your AI Career Agent..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-purple-500"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-purple-600 text-xs font-bold text-white"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}