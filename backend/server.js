const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const multer = require("multer");
const { GoogleGenerativeAI } = require("@google/generative-ai");
require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json({ limit: "20mb" }));

// =====================
// FILE UPLOAD SETUP
// =====================
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") cb(null, true);
    else cb(new Error("Only PDF files are accepted"), false);
  }
});

// =====================
// AI APIS SETUP (GEMINI & OPENAI)
// =====================
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || "").trim();
const HAS_GEMINI = GEMINI_API_KEY.length > 10;

const OPENAI_API_KEY = (process.env.OPENAI_API_KEY || "").trim();
const HAS_OPENAI = OPENAI_API_KEY.length > 10;

let genAI = null;
let geminiModel = null;
if (HAS_GEMINI) {
  genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
  // Using gemini-flash-latest to dynamically resolve to the latest stable flash model
  geminiModel = genAI.getGenerativeModel({ model: "gemini-flash-latest" });
  console.log("✅ Gemini AI Mode: ACTIVE (supports all PDF types including scanned)");
}

let openai = null;
if (HAS_OPENAI) {
  const { OpenAI } = require("openai");
  openai = new OpenAI({ apiKey: OPENAI_API_KEY });
  console.log("✅ OpenAI Mode: ACTIVE");
}

if (!HAS_GEMINI && !HAS_OPENAI) {
  console.log("⚠️  MOCK MODE: No Gemini or OpenAI API keys found. Add them to backend/.env for real AI support.");
}

// =====================
// MONGODB
// =====================
mongoose
  .connect("mongodb://127.0.0.1:27017/interviewAI")
  .then(() => console.log("✅ MongoDB Connected"))
  .catch((err) => console.log("⚠️ MongoDB:", err.message));

const User = mongoose.model(
  "User",
  new mongoose.Schema({ email: String, password: String })
);

// =====================
// HEALTH CHECK
// =====================
app.get("/", (req, res) => res.send("✅ AI Interview Bot Backend Running"));

// =====================================================================
// PDF TEXT EXTRACTION
// Tries multiple strategies to get text from any PDF
// =====================================================================
async function extractTextFromPDF(buffer) {
  const errors = [];

  // --- Strategy 1: pdf-parse ---
  try {
    const pdfParse = require("pdf-parse");
    const data = await pdfParse(buffer);
    const raw = (data.text || "").trim();
    // Clean up excessive whitespace
    const cleaned = raw.replace(/\s{4,}/g, "   ").replace(/\n{4,}/g, "\n\n").trim();
    console.log(`📄 pdf-parse extracted ${cleaned.length} chars`);
    if (cleaned.length >= 50) return cleaned; // Good extraction
    errors.push(`pdf-parse: only ${cleaned.length} chars`);
  } catch (e) {
    errors.push(`pdf-parse: ${e.message}`);
    console.warn("pdf-parse failed:", e.message);
  }

  // --- Strategy 2: pdfjs-dist ---
  try {
    // Dynamic import to support modern ES module build in commonjs
    const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
    const pdf = await loadingTask.promise;
    let fullText = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items.map((item) => item.str);
      fullText += strings.join(" ") + "\n";
    }
    const cleaned = fullText.replace(/\s{4,}/g, "   ").replace(/\n{4,}/g, "\n\n").trim();
    console.log(`📄 pdfjs extracted ${cleaned.length} chars`);
    if (cleaned.length >= 50) return cleaned;
    errors.push(`pdfjs: only ${cleaned.length} chars`);
  } catch (e) {
    errors.push(`pdfjs: ${e.message}`);
    console.warn("pdfjs-dist failed:", e.message);
  }

  // All text-based strategies failed
  console.warn("All PDF text extraction strategies failed:", errors.join(" | "));
  return null; // Signal that this needs OCR / Gemini vision
}

// =====================================================================
// GEMINI: Read PDF directly (works on scanned/image PDFs via OCR)
// =====================================================================
async function generateQuestionsFromPDFWithGemini(buffer) {
  const base64PDF = buffer.toString("base64");

  const prompt = `You are an expert technical interviewer. This is a candidate's resume PDF.

TASK: Read the entire resume and generate exactly 10 interview questions tailored to this specific candidate.

QUESTION RULES:
1. Question 1: "Tell me about yourself and your background." (type: intro, duration: 180)
2. Questions 2-7: Deep technical questions about the EXACT technologies, frameworks, and projects in THIS resume. Use the candidate's actual skills.
3. Questions 8-9: Coding/problem-solving questions based on their tech stack.
4. Question 10: A behavioral question referencing their actual work experience.

Make every question SPECIFIC to what's in this resume. Do not ask generic questions.

Return ONLY this JSON (no markdown, no explanation):
{
  "candidateName": "Name from resume or Unknown",
  "experienceLevel": "Junior or Mid or Senior",
  "primarySkills": ["skill1", "skill2", "skill3", "skill4", "skill5"],
  "questions": [
    {"text": "question here", "duration": 180, "type": "intro"},
    {"text": "question here", "duration": 90, "type": "technical"},
    {"text": "question here", "duration": 90, "type": "technical"},
    {"text": "question here", "duration": 90, "type": "technical"},
    {"text": "question here", "duration": 90, "type": "technical"},
    {"text": "question here", "duration": 90, "type": "technical"},
    {"text": "question here", "duration": 90, "type": "technical"},
    {"text": "question here", "duration": 120, "type": "coding"},
    {"text": "question here", "duration": 120, "type": "coding"},
    {"text": "question here", "duration": 90, "type": "behavioral"}
  ],
  "communicationCode": "8/10",
  "suggestedExams": ["exam1", "exam2", "exam3"]
}`;

  const result = await geminiModel.generateContent([
    {
      inlineData: {
        data: base64PDF,
        mimeType: "application/pdf",
      },
    },
    prompt,
  ]);

  const text = result.response.text();
  const cleaned = text.replace(/```json\s*/gi, "").replace(/```\s*/gi, "").trim();
  return JSON.parse(cleaned);
}

// =====================================================================
// GEMINI: Generate questions from extracted text
// =====================================================================
async function generateQuestionsFromTextWithGemini(resumeText) {
  const prompt = `You are an expert technical interviewer. Analyze this resume and generate exactly 10 interview questions.

RESUME TEXT:
"""
${resumeText.substring(0, 5000)}
"""

RULES:
1. Question 1: "Tell me about yourself and your background." (type: intro, duration: 180)
2. Questions 2-7: Technical questions specifically about technologies/skills/projects IN this resume.
3. Questions 8-9: Coding/logic questions based on their stack.
4. Question 10: Behavioral question based on their experience.

Return ONLY this JSON (no markdown):
{
  "candidateName": "Name or Unknown",
  "experienceLevel": "Junior or Mid or Senior",
  "primarySkills": ["skill1", "skill2", "skill3"],
  "questions": [
    {"text": "...", "duration": 180, "type": "intro"},
    {"text": "...", "duration": 90, "type": "technical"},
    {"text": "...", "duration": 90, "type": "technical"},
    {"text": "...", "duration": 90, "type": "technical"},
    {"text": "...", "duration": 90, "type": "technical"},
    {"text": "...", "duration": 90, "type": "technical"},
    {"text": "...", "duration": 90, "type": "technical"},
    {"text": "...", "duration": 120, "type": "coding"},
    {"text": "...", "duration": 120, "type": "coding"},
    {"text": "...", "duration": 90, "type": "behavioral"}
  ],
  "communicationCode": "8/10",
  "suggestedExams": ["exam1", "exam2", "exam3"]
}`;

  const result = await geminiModel.generateContent(prompt);
  const text = result.response.text();
  const cleaned = text.replace(/```json\s*/gi, "").replace(/```\s*/gi, "").trim();
  return JSON.parse(cleaned);
}

// =====================================================================
// OPENAI: Generate questions from extracted text
// =====================================================================
async function generateQuestionsFromTextWithOpenAI(resumeText) {
  const prompt = `You are an expert technical interviewer. Analyze this resume and generate exactly 10 interview questions.

RESUME TEXT:
"""
${resumeText.substring(0, 5000)}
"""

RULES:
1. Question 1: "Tell me about yourself and your background." (type: intro, duration: 180)
2. Questions 2-7: Technical questions specifically about technologies/skills/projects IN this resume.
3. Questions 8-9: Coding/logic questions based on their stack.
4. Question 10: Behavioral question based on their experience.

Return ONLY this JSON (no markdown):
{
  "candidateName": "Name or Unknown",
  "experienceLevel": "Junior or Mid or Senior",
  "primarySkills": ["skill1", "skill2", "skill3"],
  "questions": [
    {"text": "...", "duration": 180, "type": "intro"},
    {"text": "...", "duration": 90, "type": "technical"},
    {"text": "...", "duration": 90, "type": "technical"},
    {"text": "...", "duration": 90, "type": "technical"},
    {"text": "...", "duration": 90, "type": "technical"},
    {"text": "...", "duration": 90, "type": "technical"},
    {"text": "...", "duration": 90, "type": "technical"},
    {"text": "...", "duration": 120, "type": "coding"},
    {"text": "...", "duration": 120, "type": "coding"},
    {"text": "...", "duration": 90, "type": "behavioral"}
  ],
  "communicationCode": "8/10",
  "suggestedExams": ["exam1", "exam2", "exam3"]
}`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: "You are a helpful assistant that outputs only raw JSON." },
      { role: "user", content: prompt }
    ],
    response_format: { type: "json_object" }
  });

  const text = response.choices[0].message.content;
  return JSON.parse(text);
}

// ============================
// OPENAI EVALUATE ANSWER
// ============================
async function evaluateWithOpenAI(question, answer) {
  const prompt = `You are a strict but fair technical interviewer.

Question: "${question}"
Candidate's Answer: "${answer}"

Score out of 20:
- 0: gibberish, irrelevant, empty
- 1-7: very poor, missing key points
- 8-12: partial understanding, some gaps
- 13-16: good answer, mostly correct
- 17-20: excellent, technically accurate, well-explained

Return ONLY JSON: {"score": 15, "feedback": "Specific, constructive feedback mentioning what was good and what was missing."}`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: "You are a helpful assistant that outputs only raw JSON." },
      { role: "user", content: prompt }
    ],
    response_format: { type: "json_object" }
  });

  const text = response.choices[0].message.content;
  return JSON.parse(text);
}

// =====================================================================
// MOCK: Smart question generator (no API key needed)
// =====================================================================
function generateMockQuestions(resumeText) {
  const lower = (resumeText || "").toLowerCase();

  const skillMap = {
    javascript: ["What is the JavaScript event loop and how does it handle async code?", "Explain closures in JavaScript with a real example.", "What are the differences between var, let, and const?", "How does prototypal inheritance work in JavaScript?", "Explain Promises and async/await."],
    typescript: ["What are the benefits of TypeScript over JavaScript?", "Explain generics in TypeScript.", "What is the difference between interface and type in TypeScript?", "How do you handle null/undefined in TypeScript?", "What are TypeScript decorators?"],
    react: ["How does React's Virtual DOM work?", "Explain the difference between useEffect and useLayoutEffect.", "How do you manage complex state in React?", "What are React hooks and which ones have you used?", "Explain React's reconciliation algorithm."],
    "next.js": ["What are the differences between getStaticProps and getServerSideProps?", "How does Next.js handle routing?", "Explain ISR (Incremental Static Regeneration) in Next.js.", "How does Next.js optimize images?", "What is the App Router in Next.js 13+?"],
    node: ["How does Node.js handle concurrent requests despite being single-threaded?", "Explain middleware in Express.js.", "How do you handle errors in async Node.js code?", "What is clustering in Node.js?", "Explain streams in Node.js."],
    python: ["Explain Python decorators with a real example.", "What is the difference between list and generator?", "How does Python manage memory?", "Explain Python's GIL.", "What are context managers in Python?"],
    django: ["Explain Django's MVT architecture.", "How do Django signals work?", "What is the difference between select_related and prefetch_related?", "How do you optimize slow Django queries?", "Explain Django REST Framework's serializers."],
    java: ["What is the difference between JDK, JRE, and JVM?", "Explain Java's garbage collection.", "What are Java Streams and how do you use them?", "Explain SOLID principles with Java examples.", "What is the difference between interface and abstract class in Java?"],
    spring: ["Explain Spring's dependency injection.", "What is the difference between @Component, @Service, and @Repository?", "How does Spring Security work?", "Explain Spring Boot auto-configuration.", "What is Spring AOP?"],
    sql: ["Explain INNER JOIN vs LEFT JOIN vs FULL OUTER JOIN.", "What is database indexing and when should you avoid it?", "Explain ACID properties.", "What is the N+1 query problem?", "Explain database normalization up to 3NF."],
    mongodb: ["Explain the difference between SQL and NoSQL databases.", "How does MongoDB indexing work?", "What is the aggregation pipeline in MongoDB?", "Explain MongoDB's replica sets.", "When would you use MongoDB vs a relational database?"],
    aws: ["What are the main AWS services you've worked with?", "Explain the difference between EC2, ECS, and Lambda.", "How does AWS S3 versioning work?", "Explain AWS IAM roles and policies.", "What is auto-scaling in AWS?"],
    docker: ["Explain the difference between a Docker image and container.", "How does Docker networking work?", "What is Docker Compose used for?", "Explain multi-stage Docker builds.", "How do you optimize Docker image size?"],
    kubernetes: ["Explain Kubernetes Pods, Deployments, and Services.", "What is the difference between ConfigMap and Secret?", "How does Kubernetes handle auto-scaling?", "Explain Kubernetes namespaces.", "What is a Helm chart?"],
    flutter: ["Explain the widget tree in Flutter.", "What is the difference between StatefulWidget and StatelessWidget?", "How does state management work in Flutter?", "Explain Flutter's build method.", "What are Flutter's main navigation approaches?"],
    git: ["Explain the difference between git merge and git rebase.", "What is a git cherry-pick?", "Explain git stash.", "How do you resolve merge conflicts?", "What is git bisect?"],
    general: ["Describe the most complex technical problem you've solved.", "How do you ensure code quality in your projects?", "Explain microservices vs monolithic architecture.", "How do you approach debugging a production issue?", "What is your development workflow?"]
  };

  const codingPool = [
    "Write a function to find all duplicate elements in an array. Explain your approach.",
    "Implement a debounce function from scratch. When would you use it?",
    "Write code to find the longest common substring between two strings.",
    "Implement a function to flatten a deeply nested array/object.",
    "Write a function to check if a string is a valid palindrome, ignoring spaces and punctuation.",
    "Implement a simple LRU cache with O(1) get and set.",
    "Write a function to find the kth largest element in an unsorted array.",
    "Implement a function that groups anagrams together from an array of strings."
  ];

  const behavioralPool = [
    "Describe a time you had to learn a new technology quickly. What was your approach?",
    "Tell me about a challenging project deadline you met. How did you manage it?",
    "Describe a disagreement with a teammate about a technical decision. How did you handle it?",
    "Tell me about your most impactful contribution to a team project.",
    "Describe a time you identified and fixed a critical bug in production."
  ];

  // Detect skills
  const foundSkills = Object.keys(skillMap).filter(s => lower.includes(s) && s !== "general");
  const skills = foundSkills.length > 0 ? foundSkills : ["general"];

  // Detect level
  let level = "Mid";
  if (lower.includes("senior") || lower.includes("lead") || lower.includes("principal") || lower.includes("architect")) level = "Senior";
  else if (lower.includes("junior") || lower.includes("intern") || lower.includes("fresher") || lower.includes("graduate")) level = "Junior";

  const pickRandom = (arr, n) => [...arr].sort(() => 0.5 - Math.random()).slice(0, Math.min(n, arr.length));

  // Build tech questions pool from detected skills
  let techPool = [];
  skills.slice(0, 4).forEach(skill => {
    if (skillMap[skill]) techPool.push(...skillMap[skill].map(q => ({ q, skill })));
  });
  if (techPool.length === 0) {
    skillMap.general.forEach(q => techPool.push({ q, skill: "general" }));
  }

  const selectedTech = pickRandom(techPool, 6).map(item => ({
    text: item.q,
    duration: 90,
    type: "technical"
  }));

  const selectedCoding = pickRandom(codingPool, 2).map(q => ({
    text: q,
    duration: 120,
    type: "coding"
  }));

  const selectedBehavioral = pickRandom(behavioralPool, 1).map(q => ({
    text: q,
    duration: 90,
    type: "behavioral"
  }));

  const questions = [
    { text: "Tell me about yourself, your background, and what brought you to apply for this role.", duration: 180, type: "intro" },
    ...selectedTech,
    ...selectedCoding,
    ...selectedBehavioral,
  ].slice(0, 10);

  // Pad to 10 if needed
  while (questions.length < 10) {
    const extra = pickRandom(skillMap.general, 1)[0];
    questions.push({ text: extra, duration: 90, type: "technical" });
  }

  return {
    candidateName: "Candidate",
    experienceLevel: level,
    primarySkills: skills.slice(0, 5),
    questions: questions.slice(0, 10),
    communicationCode: "8/10",
    suggestedExams: [
      `${(skills[0] || "javascript").charAt(0).toUpperCase() + (skills[0] || "javascript").slice(1)} Advanced Certification`,
      "System Design Interview Mastery",
      "Data Structures & Algorithms",
    ],
  };
}

// =====================================================================
// MOCK EVALUATOR
// =====================================================================
function mockEvaluate(answer) {
  if (!answer || answer.trim().length < 3) {
    return { score: 0, feedback: "No answer provided. Please write a complete response." };
  }
  const words = answer.trim().split(/\s+/).filter(w => w.length > 0);
  const isGibberish = words.some(w => w.length > 25) ||
    ((answer.match(/[bcdfghjklmnpqrstvwxyz]/gi) || []).length > (answer.match(/[aeiou]/gi) || []).length * 5 && answer.length > 10);

  if (isGibberish) {
    return { score: 0, feedback: "Your answer appears to be gibberish or random characters. Please provide a meaningful response." };
  }

  let score, feedback;
  if (words.length < 8) {
    score = Math.floor(Math.random() * 3) + 3;
    feedback = "Too brief. Elaborate with examples and explain your reasoning in more detail.";
  } else if (words.length < 25) {
    score = Math.floor(Math.random() * 3) + 9;
    feedback = "Good start! You covered the basics. Add specific examples from your experience to score higher.";
  } else if (words.length < 60) {
    score = Math.floor(Math.random() * 3) + 13;
    feedback = "Solid answer with good detail. Mentioning edge cases or best practices would make it even stronger.";
  } else {
    score = Math.floor(Math.random() * 3) + 16;
    feedback = "Excellent! Comprehensive, well-structured answer showing strong depth of knowledge.";
  }
  return { score, feedback };
}

// ============================
// GEMINI EVALUATE ANSWER
// ============================
async function evaluateWithGemini(question, answer) {
  const prompt = `You are a strict but fair technical interviewer.

Question: "${question}"
Candidate's Answer: "${answer}"

Score out of 20:
- 0: gibberish, irrelevant, empty
- 1-7: very poor, missing key points
- 8-12: partial understanding, some gaps
- 13-16: good answer, mostly correct
- 17-20: excellent, technically accurate, well-explained

Return ONLY JSON: {"score": 15, "feedback": "Specific, constructive feedback mentioning what was good and what was missing."}`;

  const result = await geminiModel.generateContent(prompt);
  const text = result.response.text().replace(/```json\s*/gi, "").replace(/```\s*/gi, "").trim();
  return JSON.parse(text);
}

// ============================
// API: GENERATE QUESTIONS
// ============================
app.post("/api/generate-questions", upload.single("resume"), async (req, res) => {
  try {
    const pastedText = (req.body.resumeText || "").trim();
    const hasFile = !!req.file;

    console.log(`\n📥 Request: file=${hasFile}, pastedText=${pastedText.length} chars, Gemini=${HAS_GEMINI}, OpenAI=${HAS_OPENAI}`);

    // ── PATH 1: File uploaded + Gemini available → Send PDF directly to Gemini (handles scanned PDFs via OCR)
    if (hasFile && HAS_GEMINI) {
      console.log(`📄 Sending PDF directly to Gemini (${(req.file.size / 1024).toFixed(1)} KB)...`);
      try {
        const result = await generateQuestionsFromPDFWithGemini(req.file.buffer);
        console.log("✅ Gemini read PDF successfully");
        return res.json({
          msg: `✅ AI Interview ready! (${result.experienceLevel} level, ${result.questions.length} personalized questions)`,
          data: result
        });
      } catch (geminiPDFErr) {
        console.warn("Gemini PDF read failed, trying text extraction:", geminiPDFErr.message);
        // Fall through to text extraction
      }
    }

    // ── PATH 2: Pasted text + Gemini/OpenAI
    if (pastedText.length > 30) {
      if (HAS_GEMINI) {
        console.log("📝 Generating from pasted text with Gemini...");
        try {
          const result = await generateQuestionsFromTextWithGemini(pastedText);
          return res.json({ msg: "✅ AI Interview ready!", data: result });
        } catch (e) {
          console.warn("Gemini text generation failed, trying OpenAI or Mock:", e.message);
        }
      }
      
      if (HAS_OPENAI) {
        console.log("📝 Generating from pasted text with OpenAI...");
        try {
          const result = await generateQuestionsFromTextWithOpenAI(pastedText);
          return res.json({ msg: "✅ AI Interview ready!", data: result });
        } catch (e) {
          console.warn("OpenAI text generation failed:", e.message);
        }
      }
    }

    // ── PATH 3: File uploaded, no Gemini or Gemini failed → Try text extraction
    if (hasFile) {
      console.log("📄 Extracting text from PDF...");
      const extractedText = await extractTextFromPDF(req.file.buffer);

      if (extractedText && extractedText.length >= 30) {
        if (HAS_GEMINI) {
          console.log(`✅ Extracted ${extractedText.length} chars, generating with Gemini...`);
          try {
            const result = await generateQuestionsFromTextWithGemini(extractedText);
            return res.json({ msg: "✅ AI Interview ready!", data: result });
          } catch (e) {
            console.warn("Gemini text generation failed, trying OpenAI or Mock:", e.message);
          }
        }
        
        if (HAS_OPENAI) {
          console.log(`✅ Extracted ${extractedText.length} chars, generating with OpenAI...`);
          try {
            const result = await generateQuestionsFromTextWithOpenAI(extractedText);
            return res.json({ msg: "✅ AI Interview ready!", data: result });
          } catch (e) {
            console.warn("OpenAI text generation failed, trying Mock:", e.message);
          }
        }

        console.log(`✅ Extracted ${extractedText.length} chars, generating mock questions...`);
        const result = generateMockQuestions(extractedText);
        return res.json({
          msg: `✅ Interview ready! (Smart Mode - ${result.experienceLevel} level)\n💡 Add GEMINI_API_KEY or OPENAI_API_KEY to .env for AI-powered questions`,
          data: result
        });
      }

      // PDF has no extractable text (scanned/image PDF)
      console.log("⚠️ PDF has no extractable text — scanned/image PDF");
      return res.status(400).json({
        msg: "Your PDF appears to be a scanned or image-based resume — text cannot be extracted directly.",
        detail: "Add a GEMINI_API_KEY to your backend/.env file to enable OCR support for scanned PDFs, OR paste your resume text manually.",
        showPasteOption: true,
        isScanned: true
      });
    }

    // ── PATH 4: Pasted text, no API key → Mock
    if (pastedText.length > 0) {
      if (pastedText.length < 20) {
        return res.status(400).json({
          msg: "Resume text is too short. Please paste more of your resume content.",
          showPasteOption: true
        });
      }
      console.log("📝 Generating mock questions from pasted text...");
      const result = generateMockQuestions(pastedText);
      return res.json({
        msg: `✅ Interview ready! (Smart Mode - ${result.experienceLevel} level)`,
        data: result
      });
    }

    // ── PATH 5: Nothing provided
    return res.status(400).json({
      msg: "Please upload a PDF resume or paste your resume text.",
      showPasteOption: true
    });

  } catch (err) {
    console.error("❌ generate-questions error:", err);
    res.status(500).json({ msg: "Server error. Please try again.", error: err.message });
  }
});

// ============================
// API: EVALUATE ANSWER
// ============================
app.post("/api/evaluate-answer", async (req, res) => {
  try {
    const { question, answer } = req.body;
    if (!question) return res.status(400).json({ msg: "Question is required." });

    let result = null;
    if (answer && answer.trim().length > 3) {
      if (HAS_GEMINI) {
        try {
          result = await evaluateWithGemini(question, answer);
        } catch (e) {
          console.warn("Gemini eval failed, trying OpenAI:", e.message);
        }
      }
      if (!result && HAS_OPENAI) {
        try {
          result = await evaluateWithOpenAI(question, answer);
        } catch (e) {
          console.warn("OpenAI eval failed:", e.message);
        }
      }
    }

    if (!result) {
      result = mockEvaluate(answer || "");
    }
    res.json(result);
  } catch (err) {
    console.error("Eval error:", err);
    res.status(500).json({ msg: "Evaluation error", error: err.message });
  }
});

// ============================
// API: REGISTER
// ============================
app.post("/api/register", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ msg: "Fill all fields" });
    const exist = await User.findOne({ email });
    if (exist) return res.status(400).json({ msg: "User already exists" });
    const hash = await bcrypt.hash(password, 10);
    await User.create({ email, password: hash });
    res.json({ msg: "Registration successful 🚀" });
  } catch (err) {
    res.status(500).json({ msg: "Registration error", error: err.message });
  }
});

// ============================
// API: LOGIN
// ============================
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ msg: "Invalid Email" });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(400).json({ msg: "Wrong Password" });
    res.json({ msg: "Login successful 🚀" });
  } catch (err) {
    res.status(500).json({ msg: "Login error", error: err.message });
  }
});

// ============================
// ERROR HANDLER (multer)
// ============================
app.use((err, req, res, next) => {
  if (err.message === "Only PDF files are accepted") {
    return res.status(400).json({ msg: "Only PDF files are supported. Please upload a PDF.", showPasteOption: true });
  }
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ msg: "File too large. Maximum size is 15MB." });
  }
  next(err);
});

// ============================
// START SERVER
// ============================
const PORT = 5001;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`\n🚀 Server running on port ${PORT}`);
  console.log(`   Gemini AI: ${HAS_GEMINI ? "✅ Active" : "❌ Inactive"}`);
  console.log(`   OpenAI:    ${HAS_OPENAI ? "✅ Active" : "❌ Inactive"}`);
  if (!HAS_GEMINI && !HAS_OPENAI) {
    console.log(`   💡 Mock Mode active. Add API keys to backend/.env for real AI support.\n`);
  }
});
