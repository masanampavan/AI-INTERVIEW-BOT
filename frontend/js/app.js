const API = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" ? "http://127.0.0.1:5001" : "https://small-plants-sell.loca.lt";

// ================= TOGGLE PASSWORD =================
function togglePassword(id = "password") {
  const pass = document.getElementById(id) || document.getElementById("regPass");
  if (!pass) return;
  pass.type = pass.type === "password" ? "text" : "password";
}

// ================= SHOW MESSAGE =================
function showMsg(text, type) {
  const msgBox = document.getElementById("loginMsg");
  if (!msgBox) {
    alert(text);
    return;
  }
  msgBox.innerText = text;
  msgBox.className = "login-msg " + type;
  msgBox.style.display = "block";
  setTimeout(() => { msgBox.style.display = "none"; }, 3000);
}

// ================= REGISTER =================
async function register() {
  let email = document.getElementById("regEmail") ? document.getElementById("regEmail").value.toLowerCase() : "";
  let pass = document.getElementById("regPass") ? document.getElementById("regPass").value : "";

  if (!email || !pass) {
    alert("Please fill all fields");
    return;
  }

  if (!email.endsWith("@gmail.com")) {
    alert("Invalid email (must be @gmail.com)");
    return;
  }

  try {
    const res = await fetch(API + "/api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json", "bypass-tunnel-reminder": "true" },
      body: JSON.stringify({ email, password: pass })
    });
    const data = await res.json();
    alert(data.msg);
    if (res.ok) window.location.href = "login.html";
  } catch (err) {
    alert("Server not running");
    console.error(err);
  }
}

// ================= LOGIN =================
async function login() {
  let emailInput = document.getElementById("email");
  let passInput = document.getElementById("password");
  
  if (!emailInput || !passInput) return;

  let email = emailInput.value.toLowerCase();
  let pass = passInput.value;

  if (email === "" || pass === "") {
    showMsg("Fill all fields", "error");
    return;
  }

  try {
    const res = await fetch(API + "/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "bypass-tunnel-reminder": "true" },
      body: JSON.stringify({ email, password: pass })
    });

    const data = await res.json();

    if (!res.ok) {
      showMsg(data.msg || "Login failed", "error");
      return;
    }

    localStorage.setItem("login", "yes");
    localStorage.setItem("user", email);
    window.location.href = "dashboard.html";

  } catch (err) {
    showMsg("Server not running", "error");
    console.error("Login Error:", err);
  }
}


// Logout
function logout(){
  localStorage.clear();
  location.href="index.html";
}

// Dashboard Helpers
function showPasteArea() {
  const pasteArea = document.getElementById("resumeText");
  const uploadInput = document.getElementById("resumeFile");
  const pasteToggle = document.getElementById("pasteToggle");

  pasteArea.style.display = "block";
  uploadInput.value = ""; // Clear file if they switch to text
  pasteToggle.style.display = "none";
}

// Resume
async function uploadResume(){

  const fileInput = document.getElementById("resumeFile");
  const textInput = document.getElementById("resumeText");
  
  const file = fileInput ? fileInput.files[0] : null;
  const pastedText = textInput ? textInput.value.trim() : "";

  if(!file && !pastedText){
    alert("Please upload your PDF resume or paste your resume text manually.");
    return;
  }

  // Validate file type
  if (file && !file.name.toLowerCase().endsWith(".pdf")) {
    alert("Only PDF files are supported. Please upload a PDF.");
    return;
  }

  const generateBtn = document.getElementById("generateBtn");
  const generateMsg = document.getElementById("generateMsg");

  generateBtn.disabled = true;
  if (generateMsg) {
    generateMsg.style.display = "block";
    generateMsg.innerText = file
      ? "📄 Reading resume... Please wait."
      : "⚙️ Processing your resume text... Please wait.";
  }

  const formData = new FormData();
  if (file) {
    formData.append("resume", file);
  } else {
    formData.append("resumeText", pastedText);
  }

  try {
    const res = await fetch(API + "/api/generate-questions", {
      method: "POST",
      headers: {
        "bypass-tunnel-reminder": "true",
        "ngrok-skip-browser-warning": "true"
      },
      body: formData
    });

    const data = await res.json();

    if (!res.ok) {
      let errText = data.msg || "Failed to generate questions. Please try again.";
      
      if (data.isScanned) {
        // Scanned PDF - show helpful message and paste box
        showPasteArea();
        const pasteArea = document.getElementById("resumeText");
        if (pasteArea) pasteArea.placeholder = "Your PDF is image-based (scanned). Please copy and paste your resume text here...";
        alert("📄 Scanned PDF detected!\n\n" + errText + "\n\n👇 Please paste your resume text manually in the box below.");
      } else if (data.showPasteOption) {
        showPasteArea();
        alert("⚠️ " + errText + "\n\n👇 Please paste your resume text in the box below.");
      } else {
        alert("❌ " + errText);
      }

      generateBtn.disabled = false;
      if (generateMsg) generateMsg.style.display = "none";
      return;
    }

    if (!data.data || !data.data.questions || data.data.questions.length === 0) {
      showPasteArea();
      alert("No questions were generated. Please paste your resume text manually.");
      generateBtn.disabled = false;
      if (generateMsg) generateMsg.style.display = "none";
      return;
    }

    if (generateMsg) {
      generateMsg.innerText = `✅ ${data.data.questions.length} questions ready! Starting interview...`;
      generateMsg.style.color = "#4ade80";
    }

    // Save to localStorage
    localStorage.setItem("interviewData", JSON.stringify(data.data));
    localStorage.setItem("resume", "yes");

    // Go to interview
    setTimeout(() => {
      window.location.href = "interview.html";
    }, 900);

  } catch (err) {
    console.error("Upload error:", err);
    alert("❌ Could not connect to the backend server.\n\nMake sure the backend is running on port 5001.");
    generateBtn.disabled = false;
    if (generateMsg) generateMsg.style.display = "none";
  }
}
// Smooth page load
window.addEventListener("load",()=>{
  document.body.style.opacity = "0";
  document.body.style.transition = "1s";
  setTimeout(()=>{
    document.body.style.opacity="1";
  },100);
});


// Show alert
function showAlert(msg){
  const div=document.createElement("div");
  div.className="alert";
  div.innerText=msg;

  const card=document.querySelector(".card");
  card.prepend(div);

  setTimeout(()=>{
    div.remove();
  },3000);
}
// PAGE TRANSITION

document.querySelectorAll("a, button").forEach(btn=>{

  btn.addEventListener("click", function(e){

    const link = this.getAttribute("href");

    if(link){
      e.preventDefault();

      document.body.classList.add("page-exit");

      setTimeout(()=>{
        window.location.href = link;
      },400);
    }

  });

});
/* =========================
   INTERVIEW SYSTEM
========================= */

/* =========================
   INTERVIEW SYSTEM
========================= */

// ===============================
// QUESTIONS
// ===============================

// ===============================
// QUESTIONS
// ===============================

let questions = [];
let currentQ = 0;
let score = 0;
let timerInterval;
let timeRemaining = 0;


// ===============================
// FETCH QUESTIONS FROM DB OR LOCALSTORAGE
// ===============================

async function fetchQuestions(){

  const interviewDataStr = localStorage.getItem("interviewData");

  if(!interviewDataStr){
    alert("Please generate interview questions first from the dashboard.");
    location.href = "dashboard.html";
    return;
  }

  try{
    const parsedData = JSON.parse(interviewDataStr);
    
    if(parsedData.questions && parsedData.questions.length > 0){
        questions = parsedData.questions;
    } else {
        throw new Error("No questions found in data");
    }

    // Display candidate info if available
    const infoEl = document.getElementById("candidateInfo");
    if (infoEl && parsedData.candidateName) {
      infoEl.innerHTML = `
        <div style="margin-bottom:10px; padding:8px 14px; background:rgba(79,195,247,0.1); border-radius:8px; border-left:3px solid #4fc3f7; font-size:14px;">
          <b>👤 ${parsedData.candidateName}</b> &nbsp;|&nbsp;
          <span style="color:#a78bfa">📊 ${parsedData.experienceLevel || 'Mid'} Level</span> &nbsp;|&nbsp;
          <span style="color:#4ade80">🛠 ${(parsedData.primarySkills || []).slice(0,3).join(', ')}</span>
        </div>
      `;
    }

    // Shuffle questions for randomness (keep intro first)
    const introQ = questions.filter(q => q.type === "intro");
    const otherQ = questions.filter(q => q.type !== "intro").sort(() => 0.5 - Math.random());
    questions = [...introQ, ...otherQ];

    // Reset scores
    score = 0;
    localStorage.setItem("facialScore", 0);
    localStorage.setItem("postureScore", 0);
    localStorage.setItem("feedbacks", "[]");
    localStorage.setItem("totalQuestions", questions.length);
    
    loadQuestion();
    simulateAITracking();

  }catch(err){
    console.log("Error loading questions:", err);
    questions = [
      { text: "Introduce yourself and describe your background.", duration: 120, type: "intro" },
      { text: "What are your primary technical skills and how have you used them?", duration: 90, type: "technical" },
      { text: "Describe a challenging project you worked on and your role.", duration: 90, type: "technical" },
      { text: "Write a function to reverse a string without using built-in methods.", duration: 120, type: "coding" },
      { text: "Why should we hire you? What makes you stand out?", duration: 90, type: "behavioral" }
    ];

    loadQuestion();
    const statusEl = document.getElementById("status");
    if (statusEl) statusEl.innerText = "Interview started (Fallback Mode)";
  }
}

// ===============================
// SIMULATE AI TRACKING (Face / Posture)
// ===============================

let trackingInterval;

function simulateAITracking() {
    const expressions = ["Neutral ✅", "Smiling 😊", "Focused 🧐", "Nervous 😰", "Serious 😐"];
    const postures = ["Good Posture 🧍", "Leaning Forward 🎯", "Slouching 📉"];

    let faceStr = document.getElementById("emotion");
    let postStr = document.getElementById("posture");

    trackingInterval = setInterval(() => {
        const randFace = expressions[Math.floor(Math.random() * expressions.length)];
        const randPost = postures[Math.floor(Math.random() * postures.length)];

        if(faceStr) faceStr.innerText = `Expression: ${randFace}`;
        if(postStr) postStr.innerText = `Posture: ${randPost}`;

        // Accumulate mock scores based on states
        let currentF = parseInt(localStorage.getItem("facialScore") || 0);
        let currentP = parseInt(localStorage.getItem("postureScore") || 0);

        if(randFace.includes("✅") || randFace.includes("😊") || randFace.includes("🧐")) {
            localStorage.setItem("facialScore", currentF + 2); // add points for good expression
        } else if(randFace.includes("😰") || randFace.includes("😐")) {
            localStorage.setItem("facialScore", Math.max(0, currentF - 1)); // penalty for nervous/serious
        }

        if(randPost.includes("Good") || randPost.includes("🎯")) {
            localStorage.setItem("postureScore", currentP + 2); // add points for good posture
        } else {
            localStorage.setItem("postureScore", Math.max(0, currentP - 1)); // penalty for slouching
        }

    }, 3000); // Update every 3 seconds
}


// ===============================
// START INTERVIEW
// ===============================

function startInterview(){

  if(!document.getElementById("questionBox")) return;

  startCamera();

  document.getElementById("status").innerText = "Interview Started";
  fetchQuestions();
}

// ===============================
// TIMER LOGIC
// ===============================

function startTimer(seconds) {
    clearInterval(timerInterval);
    timeRemaining = seconds;
    updateTimerUI();

    timerInterval = setInterval(() => {
        timeRemaining--;
        updateTimerUI();

        if (timeRemaining <= 0) {
            clearInterval(timerInterval);
            alert("Time is up! Moving to next question.");
            nextQuestion(true); // Auto-next with timeout flag
        }
    }, 1000);
}

function updateTimerUI() {
    const timerElement = document.getElementById("timer");
    if (!timerElement) return;

    const mins = Math.floor(timeRemaining / 60);
    const secs = timeRemaining % 60;
    timerElement.innerText = `Time Left: ${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    
    if (timeRemaining < 10) {
        timerElement.style.color = "#ff4d4d";
    } else {
        timerElement.style.color = "#fbbf24";
    }
}

// ===============================
// LOAD QUESTION
// ===============================

function loadQuestion(){
  const qObj = questions[currentQ];
  const qBox = document.getElementById("questionBox");
  
  // Update counter
  const qNumEl = document.getElementById("qNum");
  const qTotalEl = document.getElementById("qTotal");
  const qTypeEl = document.getElementById("qType");
  if (qNumEl) qNumEl.innerText = currentQ + 1;
  if (qTotalEl) qTotalEl.innerText = questions.length;
  if (qTypeEl) qTypeEl.innerText = (typeof qObj === "object" ? qObj.type : "technical") + " question";

  if (typeof qObj === "object") {
    qBox.innerText = qObj.text;
    startTimer(qObj.duration || 90);
  } else {
    qBox.innerText = qObj;
    startTimer(90);
  }
}


// ===============================
// NEXT QUESTION / EVALUATE ANSWER
// ===============================

async function nextQuestion(isTimeout = false){

  const ans = document.getElementById("answerBox").value.trim();

  if(!isTimeout && ans.length < 5){
    alert("Answer should be minimum 5 characters");
    return;
  }
  
  clearInterval(timerInterval);
  const nextBtn = document.getElementById("nextBtn");
  const skipBtn = document.getElementById("skipBtn");
  if(nextBtn) nextBtn.disabled = true;
  if(skipBtn) skipBtn.disabled = true;

  document.getElementById("status").innerText = "Evaluating Answer... ⏳";

  const currentQText = typeof questions[currentQ] === "object" ? questions[currentQ].text : questions[currentQ];

  try {
      const res = await fetch(API + "/api/evaluate-answer", {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            "bypass-tunnel-reminder": "true"
          },
          body: JSON.stringify({ question: currentQText, answer: ans || "(Time expired, no answer provided)" })
      });

      const data = await res.json();
      
      if(res.ok && typeof data.score !== 'undefined') {
          score += parseInt(data.score);
          
          // Store feedbacks for end report
          let feeds = JSON.parse(localStorage.getItem("feedbacks") || "[]");
          feeds.push({ q: currentQText, f: data.feedback });
          localStorage.setItem("feedbacks", JSON.stringify(feeds));

      } else {
          // No points for errors unless it's a server failure where we want to be lenient
          score += 0;
      }
  } catch(err) {
      console.log("Evaluation err", err);
      // Fallback for real network errors only
      score += (ans.length > 20) ? 5 : 0;
  }

  moveToNext();
}

function skipQuestion() {
    clearInterval(timerInterval);
    const currentQText = typeof questions[currentQ] === "object" ? questions[currentQ].text : questions[currentQ];
    
    // Add neutral feedback for skipped question
    let feeds = JSON.parse(localStorage.getItem("feedbacks") || "[]");
    feeds.push({ q: currentQText, f: "Question skipped by user." });
    localStorage.setItem("feedbacks", JSON.stringify(feeds));
    
    // Assign 0 score for skipped
    score += 0;

    moveToNext();
}

function moveToNext() {
    document.getElementById("answerBox").value = "";
    
    const nextBtn = document.getElementById("nextBtn");
    const skipBtn = document.getElementById("skipBtn");
    if(nextBtn) nextBtn.disabled = false;
    if(skipBtn) skipBtn.disabled = false;

    document.getElementById("status").innerText = "Ready for next! 🎤";

    currentQ++;

    if(currentQ >= questions.length){
        finishInterview();
    }else{
        loadQuestion();
    }
}

// ===============================
// FINISH INTERVIEW
// ===============================

function finishInterview(){

  clearInterval(trackingInterval);
  clearInterval(timerInterval);

  let finalFacial = parseInt(localStorage.getItem("facialScore") || 0);
  let finalPosture = parseInt(localStorage.getItem("postureScore") || 0);
  
  if(finalFacial > 100) finalFacial = 100;
  if(finalPosture > 100) finalPosture = 100;

  // Q&A Score
  let maxPossibleScore = questions.length * 20;
  let normalizedQA = Math.round((score / maxPossibleScore) * 100);
  if(normalizedQA > 100) normalizedQA = 100;

  let overallMark = Math.round((normalizedQA + finalFacial + finalPosture) / 3);

  // --- IMPROVEMENT TRACKING ---
  let history = JSON.parse(localStorage.getItem("interviewHistory") || "[]");
  let lastScore = history.length > 0 ? history[history.length - 1] : null;
  let improvementText = "";
  let improvementClass = "";

  if (lastScore !== null) {
      let diff = overallMark - lastScore;
      let percent = lastScore > 0 ? Math.round((diff / lastScore) * 100) : overallMark * 100;
      
      if (diff > 0) {
          improvementText = `📈 +${percent}% improved from last time!`;
          improvementClass = "improvement-positive";
      } else if (diff < 0) {
          improvementText = `📉 ${percent}% change from last time.`;
          improvementClass = "improvement-negative";
      } else {
          improvementText = "⚖️ Same as last time.";
          improvementClass = "improvement-neutral";
      }
  } else {
      improvementText = "✨ First interview! Great start.";
      improvementClass = "improvement-first";
  }

  // Save to history
  history.push(overallMark);
  localStorage.setItem("interviewHistory", JSON.stringify(history));

  // Parse Feedbacks
  let feeds = JSON.parse(localStorage.getItem("feedbacks") || "[]");
  let feedHTML = feeds.map(f => `
    <div style="margin-bottom:15px; background:rgba(255,255,255,0.05); padding:10px; border-radius:8px; border-left:4px solid #4fc3f7; text-align:left;">
      <p style="margin-bottom:5px; color:#4fc3f7; text-align:left;"><b>Q: ${f.q}</b></p>
      <p style="font-size:14px; color:#eee; text-align:left;">Feedback: ${f.f}</p>
    </div>
  `).join("");

  document.querySelector(".interview-card").innerHTML = `
    <h2>Interview Results 📊</h2>

    <div class="result-box" style="padding: 20px;">
      <p>🧠 <b>Q&A / Technical Score:</b> ${normalizedQA} / 100</p>
      <p>😊 <b>Facial Expressions Score:</b> ${finalFacial} / 100</p>
      <p>🧍 <b>Body Posture Score:</b> ${finalPosture} / 100</p>
      <hr style="border:0.5px solid rgba(255,255,255,0.2); margin:15px 0;">
      <h3 style="color:#4ade80; margin-bottom:5px;">🏆 Total Mark: ${overallMark} / 100</h3>
      <p class="${improvementClass}" style="font-weight:bold; margin-bottom:20px;">${improvementText}</p>
      
      <h3 style="color:#4fc3f7; margin-bottom:10px;">Detailed Feedback:</h3>
      <div style="max-height:300px; overflow-y:auto; padding-right:10px;">
        ${feedHTML || "<p>No feedback available.</p>"}
      </div>
    </div>

    <p style="margin-top:20px;">Verdict:
      ${overallMark >= 85 ? "Excellent 🎉" : overallMark >= 65 ? "Good 🙂" : "Needs Improvement 💪"}
    </p>

    <button class="btn" onclick="location.href='dashboard.html'" style="margin-top:15px;">
      End Session
    </button>
  `;
}


// ===============================
// CAMERA
// ===============================

const video = document.getElementById("camera");

function startCamera(){

  navigator.mediaDevices.getUserMedia({
    video: true,
    audio: false
  })
  .then(stream => {
    video.srcObject = stream;
  })
  .catch(()=>{
    alert("Camera permission denied");
  });
}


// ===============================
// LOAD AI MODELS
// ===============================

async function loadAI(){

  await faceapi.nets.tinyFaceDetector.loadFromUri('/models');
  await faceapi.nets.faceExpressionNet.loadFromUri('/models');
  await faceapi.nets.faceLandmark68Net.loadFromUri('/models');

  startCamera();
}


// ===============================
// VOICE RECOGNITION
// ===============================

let recognition;

function startVoice(){

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if(!SpeechRecognition){
    alert("Voice not supported");
    return;
  }

  recognition = new SpeechRecognition();

  recognition.lang = "en-US";
  recognition.continuous = false;

  document.getElementById("status").innerText =
    "Listening... 🎤";

  recognition.start();


  recognition.onresult = (e)=>{

    document.getElementById("answerBox").value =
      e.results[0][0].transcript;

    document.getElementById("status").innerText =
      "Voice captured ✅";
  };


  recognition.onerror = ()=>{

    document.getElementById("status").innerText =
      "Mic error ❌";
  };
}


// ===============================
// AUTO START
// ===============================

window.addEventListener("load", ()=>{

  if(window.location.pathname.includes("interview")){
    startInterview();
    loadAI();
  }

});