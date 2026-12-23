
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const multer = require("multer");
const path = require("path");
const { PDFParse } = require("pdf-parse");

const app = express();
const frontendPath = path.join(__dirname, "../frontend");
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    const isPdf = file.mimetype === "application/pdf" &&
      path.extname(file.originalname).toLowerCase() === ".pdf";
    const isText = ["text/plain", "application/octet-stream"].includes(file.mimetype) &&
      path.extname(file.originalname).toLowerCase() === ".txt";

    if (!isPdf && !isText) {
      callback(new Error("Upload a PDF or plain-text (.txt) resume."));
      return;
    }
    callback(null, true);
  }
});
app.use(cors());
app.use(express.json());

function generateResumeQuestions(resumeText) {
  const facts = [...new Set(
    resumeText
      .split(/[\r\n•●▪]+|(?<=[.!?])\s+/u)
      .map((fact) => fact.replace(/^[\s\-*]+|[\s\-*]+$/g, "").trim().replace(/[.!?]+$/g, ""))
      .filter((fact) => fact.length >= 20)
  )];
  const experienceFacts = facts.filter((fact) =>
    /\b(built|created|designed|developed|implemented|improved|increased|launched|led|managed|migrated|optimized|reduced|delivered|project)\b/i.test(fact)
  );
  const outcomeFact = facts.find((fact) =>
    /\b\d+(?:\.\d+)?\s*(?:%|percent|years?|months?|users?|customers?|employees?|hours?|minutes?|days?|teams?|reports?)\b/i.test(fact)
  );
  const details = experienceFacts.length ? experienceFacts : facts;
  const factAt = (index) => details[index % details.length].slice(0, 180);
  const skills = facts
    .join(" ")
    .match(/\b(?:JavaScript|TypeScript|Python|Java|C\+\+|C#|Go|Ruby|PHP|SQL|MongoDB|PostgreSQL|MySQL|React(?:\.js)?|Node\.js|Express(?:\.js)?|Angular|Vue(?:\.js)?|AWS|Azure|GCP|Docker|Kubernetes|Git|TensorFlow|PyTorch|HTML|CSS|REST(?:ful)? APIs?)\b/gi) || [];
  const uniqueSkills = skills.filter((skill, index) =>
    skills.findIndex((candidate) => candidate.toLowerCase() === skill.toLowerCase()) === index
  );
  const skillSummary = uniqueSkills.length
    ? uniqueSkills.slice(0, 6).join(", ")
    : "the skills and experience listed in your resume";
  const outcome = outcomeFact || factAt(Math.min(1, details.length - 1));

  return [
    `Your resume mentions: "${factAt(0)}." What was your specific contribution?`,
    `What was the most challenging part of this work: "${factAt(Math.min(1, details.length - 1))}", and how did you handle it?`,
    `How have you used ${skillSummary} to solve a problem described in your resume?`,
    `Describe a technical or work decision you made while doing this: "${factAt(0)}". What alternatives did you consider?`,
    `Your resume highlights: "${outcome}." How did you measure the result?`,
    `What would you improve if you revisited this work: "${factAt(Math.min(2, details.length - 1))}"?`,
    `How did you collaborate with others on work described in your resume, such as "${factAt(Math.min(1, details.length - 1))}"?`,
    `Which part of this experience best prepares you for this role: "${factAt(0)}", and why?`
  ];
}

// MongoDB
const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/interviewAI";

// User Model
const User = mongoose.model("User", new mongoose.Schema({
  email: String,
  password: String
}));

app.get("/health", (req, res) => {
  res.json({ status: "ok", database: mongoose.connection.readyState === 1 ? "connected" : "disconnected" });
});

app.post("/api/interview/questions", upload.single("resume"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ msg: "Choose a PDF or text resume first." });
  }

  let resumeText;
  if (req.file.mimetype === "application/pdf") {
    if (req.file.buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return res.status(400).json({ msg: "The uploaded file is not a valid PDF." });
    }

    const parser = new PDFParse({ data: req.file.buffer });
    try {
      const result = await parser.getText();
      resumeText = result.text;
    } catch (error) {
      console.error("Resume PDF parsing failed:", error);
      return res.status(400).json({ msg: "Could not read this PDF. Try a text-based PDF or .txt resume." });
    } finally {
      await parser.destroy();
    }
  } else {
    resumeText = req.file.buffer.toString("utf8");
  }

  resumeText = resumeText
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, 20000);
  if (resumeText.length < 100) {
    return res.status(422).json({
      msg: "Could not read enough text from this resume. Use a text-based PDF or .txt file."
    });
  }

  res.json({ questions: generateResumeQuestions(resumeText) });
});


// Register
app.post("/api/register", async (req,res)=>{

  const { email, password } = req.body;

  if(!email || !password){
    return res.status(400).json({msg:"Fill all fields"});
  }

  const exist = await User.findOne({email});
  if(exist){
    return res.status(400).json({msg:"User exists"});
  }

  const hash = await bcrypt.hash(password,10);

  await User.create({
    email,
    password: hash
  });

  res.json({msg:"Registration successful 🚀"});
});

// Login
app.post("/api/login", async (req,res)=>{

  const { email, password } = req.body;

  const user = await User.findOne({email});
  if(!user){
    return res.status(400).json({msg:"Invalid Email"});
  }

  const ok = await bcrypt.compare(password,user.password);

  if(!ok){
    return res.status(400).json({msg:"Wrong Password"});
  }

  res.json({msg:"Login successful 🚀"});
});

app.use(express.static(frontendPath));

// Server
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    return res.status(status).json({
      msg: status === 413 ? "The uploaded file exceeds the 5 MB size limit." : error.message
    });
  }
  if (error.message === "Upload a PDF or plain-text (.txt) resume.") {
    return res.status(415).json({ msg: error.message });
  }
  console.error("Unhandled API error:", error);
  res.status(500).json({ msg: "The request could not be completed." });
});

const port = Number(process.env.PORT) || 5001;
mongoose.connect(mongoUri)
  .then(() => {
    console.log("MongoDB Connected");
    app.listen(port, () => {
      console.log(`Server running on ${port}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error);
    process.exitCode = 1;
  });
