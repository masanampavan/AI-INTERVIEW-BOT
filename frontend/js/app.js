const API = ["localhost", "127.0.0.1"].includes(window.location.hostname)
  ? "http://127.0.0.1:5001"
  : window.location.origin;

// Register
// ================= REGISTER =================

async function register(){

  let email = regEmail.value.toLowerCase();
  let pass = regPass.value;

  if(!email.endsWith("@gmail.com")){
    alert("Invalid email (must be @gmail.com)");
    return;
  }

  if(pass.length < 6){
    alert("Min 6 characters");
    return;
  }

  const res = await fetch(API + "/api/register",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({
      email: email,
      password: pass
    })
  });

  const data = await res.json();

  // Create popup
  const popup = document.createElement("div");
  popup.innerText = data.msg;

  popup.style.position = "fixed";
  popup.style.center = "20px";
  popup.style.bottom = "180px";
  popup.style.background = "#333";
  popup.style.color = "#fff";
  popup.style.padding = "12px 20px";
  popup.style.borderRadius = "5px";
  popup.style.zIndex = "9999";
  popup.style.fontSize = "14px";

  document.body.appendChild(popup);

  // Remove popup after 1 sec
  setTimeout(() => {
    popup.remove();

    // Redirect if success
    if(res.ok){
      window.location.href = "login.html";
    }

  }, 1000);

}
// ================= LOGIN =================

async function login() {
  let email = document.getElementById("email").value.toLowerCase();
  let pass = document.getElementById("password").value;
  const msgBox = document.getElementById("loginMsg");

  // Reset message box state
  msgBox.style.display = "none";
  msgBox.className = "login-msg";

  if (email === "" || pass === "") {
    showMsg("Fill all fields", "error");
    return;
  }

  try {
    const res = await fetch(API + "/api/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email: email,
        password: pass
      })
    });

    const data = await res.json();

    if (!res.ok) {
      showMsg(data.msg || "Login failed", "error");
      return;
    }

    // Save session data
    localStorage.setItem("login", "yes");
    localStorage.setItem("user", email);

    // 1. Show Success Message

  } catch (err) {
    showMsg("Server not running", "error");
    console.error("Login Error:", err);
  }
}


// ===============================
// SHOW MESSAGE FUNCTION
// ===============================

function showMsg(text, type){

  const msgBox = document.getElementById("loginMsg");

  msgBox.innerText = text;
  msgBox.classList.add(type);
  msgBox.style.display = "block";

  // Hide after 2 seconds
  setTimeout(()=>{
    msgBox.style.display = "none";
  },2000);
}
// ================= PASSWORD VISIBILITY =================

function togglePassword(inputId, toggleButton) {
  const pass = document.getElementById(inputId);
  if (!pass || !toggleButton) return;

  const isVisible = pass.type === "password";
  pass.type = isVisible ? "text" : "password";
  toggleButton.setAttribute("aria-pressed", String(isVisible));
  toggleButton.setAttribute(
    "aria-label",
    isVisible ? "Hide password" : "Show password"
  );
  toggleButton.textContent = isVisible ? "\u{1F648}" : "\u{1F441}";
}

 // Backend URL

async function login(){

  let email = document.getElementById("email").value.toLowerCase();
  let pass  = document.getElementById("password").value;

  if(email === "" || pass === ""){
    alert("Fill all fields");
    return;
  }

  try{

    const res = await fetch(API + "/api/login",{
      method:"POST",
      headers:{
        "Content-Type":"application/json"
      },
      body:JSON.stringify({
        email: email,
        password: pass
      })
    });

    const data = await res.json();

    if(!res.ok){
      alert(data.msg); // Wrong email/password
      return;
    }

    // Save login session
    localStorage.setItem("login","yes");
    localStorage.setItem("user",email);

    window.location.href = "dashboard.html";

  }catch(err){

    alert("Server not running");
    console.log(err);

  }

}
function togglePassword1() {
  const pass = document.getElementById("password");

  if (pass.type === "password") {
    pass.type = "text";
  } else {
    pass.type = "password";
  }
}


// Logout
function logout(){
  localStorage.clear();
  location.href="index.html";
}

// Resume
async function uploadResume() {
  const file = document.getElementById("resume").files[0];
  const status = document.getElementById("resumeStatus");
  const button = document.getElementById("uploadResumeButton");

  if (!file) {
    status.innerText = "Choose your resume before continuing.";
    return;
  }

  const formData = new FormData();
  formData.append("resume", file);
  button.disabled = true;
  status.innerText = "Reading your resume and preparing tailored questions...";

  try {
    const response = await fetch(`${API}/api/interview/questions`, {
      method: "POST",
      body: formData
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.msg || "Could not generate interview questions.");
    }
    if (!Array.isArray(data.questions) || data.questions.length !== 8) {
      throw new Error("The question service returned an invalid question list. Please retry.");
    }

    sessionStorage.setItem("interviewQuestions", JSON.stringify(data.questions));
    localStorage.setItem("resume", "yes");
    status.innerText = "Questions are ready. Starting your interview...";
    window.location.href = "interview.html";
  } catch (error) {
    console.error("Resume upload failed:", error);
    status.innerText = error.message.includes("Failed to fetch")
      ? "Could not reach the local interview app. Make sure the backend is running."
      : error.message;
    button.disabled = false;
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

let questions = [];
let currentQ = 0;
let score = 0;
let skippedQuestions = 0;
let interviewFinished = false;
let visualFeedback = createVisualFeedback();

function createVisualFeedback() {
  return {
    facialSamples: 0,
    smileCueSamples: 0,
    frownCueSamples: 0,
    neutralCueSamples: 0,
    postureSamples: 0,
    alignedPostureSamples: 0,
    tiltedShoulderSamples: 0,
    offCenterHeadSamples: 0
  };
}

function percentage(part, whole) {
  return whole ? Math.round(part / whole * 100) : 0;
}

function createFeedbackMetric(title, value, detail, tone) {
  const metric = document.createElement("section");
  metric.className = "feedback-metric";

  const heading = document.createElement("h4");
  heading.textContent = title;
  metric.appendChild(heading);

  const mark = document.createElement("p");
  mark.className = `feedback-mark ${tone}`;
  mark.textContent = value;
  metric.appendChild(mark);

  const explanation = document.createElement("p");
  explanation.textContent = detail;
  metric.appendChild(explanation);
  return metric;
}

function createFeedbackSuggestion(text) {
  const item = document.createElement("li");
  item.textContent = text;
  return item;
}

function buildVisualFeedbackReport() {
  const report = document.createElement("section");
  report.className = "visual-feedback";

  const title = document.createElement("h3");
  title.textContent = "Face & posture feedback";
  report.appendChild(title);

  const disclaimer = document.createElement("p");
  disclaimer.className = "feedback-note";
  disclaimer.textContent =
    "These are approximate visual cues sampled during the interview, not a measure of your emotions, confidence, or interview performance.";
  report.appendChild(disclaimer);

  const metrics = document.createElement("div");
  metrics.className = "feedback-metrics";
  report.appendChild(metrics);

  const suggestions = document.createElement("ul");
  suggestions.className = "feedback-suggestions";
  const suggestionsTitle = document.createElement("h4");
  suggestionsTitle.textContent = "Suggestions to improve";
  report.appendChild(suggestionsTitle);
  report.appendChild(suggestions);

  const {
    facialSamples,
    smileCueSamples,
    frownCueSamples,
    neutralCueSamples,
    postureSamples,
    alignedPostureSamples,
    tiltedShoulderSamples,
    offCenterHeadSamples
  } = visualFeedback;

  if (!facialSamples) {
    metrics.appendChild(createFeedbackMetric(
      "Facial cues",
      "Not enough data",
      "No face was tracked reliably. Next time, allow camera access and keep your face clearly visible.",
      "feedback-mark-muted"
    ));
    suggestions.appendChild(createFeedbackSuggestion(
      "Position your camera at eye level, use even lighting, and keep your face inside the frame."
    ));
  } else {
    const smilePercent = percentage(smileCueSamples, facialSamples);
    const frownPercent = percentage(frownCueSamples, facialSamples);
    const neutralPercent = percentage(neutralCueSamples, facialSamples);
    const expressionMark = frownPercent >= 30
      ? "Practice relaxing your face"
      : smilePercent >= 15
        ? "Natural positive cues observed"
        : "Mostly neutral expression";
    metrics.appendChild(createFeedbackMetric(
      "Facial expression cues",
      expressionMark,
      `Smile-like cues: ${smilePercent}% · Frown-like cues: ${frownPercent}% · No strong cue: ${neutralPercent}% (${facialSamples} samples)`,
      frownPercent >= 30 ? "feedback-mark-practice" : "feedback-mark-good"
    ));
    if (frownPercent >= 30) {
      suggestions.appendChild(createFeedbackSuggestion(
        "A frown-like expression appeared often. Try relaxing your brow and jaw between answers; aim for a natural expression rather than forcing a smile."
      ));
    } else if (smilePercent < 10) {
      suggestions.appendChild(createFeedbackSuggestion(
        "Your expression was mostly neutral. Practice a relaxed, friendly expression when greeting the interviewer and when discussing achievements."
      ));
    } else {
      suggestions.appendChild(createFeedbackSuggestion(
        "Keep your expression relaxed and natural. Small, genuine smiles can help you appear approachable without needing to smile continuously."
      ));
    }
  }

  if (!postureSamples) {
    metrics.appendChild(createFeedbackMetric(
      "Posture",
      "Not enough data",
      "Head and shoulder landmarks were not tracked reliably.",
      "feedback-mark-muted"
    ));
    suggestions.appendChild(createFeedbackSuggestion(
      "Sit far enough from the camera to show your head and both shoulders, and check that lighting does not hide your outline."
    ));
  } else {
    const alignmentPercent = percentage(alignedPostureSamples, postureSamples);
    const shoulderTiltPercent = percentage(tiltedShoulderSamples, postureSamples);
    const offCenterPercent = percentage(offCenterHeadSamples, postureSamples);
    metrics.appendChild(createFeedbackMetric(
      "Posture alignment",
      alignmentPercent >= 75 ? "Steady alignment" : "Practice steady alignment",
      `Well-aligned samples: ${alignmentPercent}% · Uneven shoulders: ${shoulderTiltPercent}% · Head off-center: ${offCenterPercent}% (${postureSamples} samples)`,
      alignmentPercent >= 75 ? "feedback-mark-good" : "feedback-mark-practice"
    ));
    if (shoulderTiltPercent >= 20) {
      suggestions.appendChild(createFeedbackSuggestion(
        "Your shoulders appeared uneven in some samples. Check that your camera is level and keep both shoulders relaxed and level."
      ));
    }
    if (offCenterPercent >= 20) {
      suggestions.appendChild(createFeedbackSuggestion(
        "Your head was off-center in some samples. Sit upright and comfortably center your head over your shoulders."
      ));
    }
    if (alignmentPercent >= 75) {
      suggestions.appendChild(createFeedbackSuggestion(
        "Your head and shoulders were generally aligned. Keep the camera near eye level and maintain this comfortable posture."
      ));
    } else if (shoulderTiltPercent < 20 && offCenterPercent < 20) {
      suggestions.appendChild(createFeedbackSuggestion(
        "Practice sitting comfortably upright, with your shoulders relaxed and your head centered in the camera frame."
      ));
    }
  }

  return report;
}


// ===============================
// FETCH QUESTIONS FROM DB
// ===============================

async function fetchQuestions(){
  let storedQuestions;
  try {
    storedQuestions = JSON.parse(sessionStorage.getItem("interviewQuestions") || "null");
  } catch (error) {
    console.error("Saved interview questions are invalid:", error);
  }

  if (!Array.isArray(storedQuestions) || storedQuestions.length !== 8) {
    document.getElementById("status").innerText =
      "Resume-based questions are missing. Return to your dashboard and upload your resume again.";
    document.querySelectorAll("#nextQuestionButton, #skipQuestionButton")
      .forEach((button) => {
        button.disabled = true;
      });
    return;
  }

  questions = storedQuestions;
  currentQ = 0;
  skippedQuestions = 0;
  loadQuestion();
  document.getElementById("status").innerText =
    "Interview questions generated from your resume.";
}


// ===============================
// START INTERVIEW
// ===============================

function startInterview(){

  if(!document.getElementById("questionBox")) return;

  interviewFinished = false;
  visualFeedback = createVisualFeedback();
  skippedQuestions = 0;
  startCamera();

  document.getElementById("status").innerText =
    "Interview Started";

  fetchQuestions();
}


// ===============================
// LOAD QUESTION
// ===============================

function loadQuestion(){
  if (interviewFinished || currentQ >= questions.length) return;
  document.getElementById("questionBox").innerText =
    questions[currentQ];
  document.getElementById("questionProgress").innerText =
    `Question ${currentQ + 1} of ${questions.length} · ${skippedQuestions} skipped`;
}


// ===============================
// NEXT QUESTION
// ===============================

const answerStopWords = new Set([
  "a", "an", "and", "are", "as", "at", "be", "because", "by", "do",
  "for", "from", "had", "has", "have", "i", "if", "in", "into", "is",
  "it", "its", "me", "my", "of", "on", "or", "our", "so", "that",
  "the", "their", "them", "then", "there", "these", "they", "this",
  "to", "was", "we", "were", "which", "with", "you", "your"
]);

function validateAnswer(answer) {
  const normalized = answer.trim().replace(/([a-z])([A-Z])/g, "$1 $2");
  const letters = normalized.match(/\p{L}/gu) || [];
  const words = normalized.toLocaleLowerCase().match(/\p{L}+/gu) || [];
  const distinctWords = new Set(words);
  const feedback = document.getElementById("answerFeedback");

  if (letters.length < 15 || words.length < 3 || distinctWords.size < 3) {
    return {
      valid: false,
      message: "Please give a complete answer with at least 3 different words and 15 letters."
    };
  }

  const contentWords = words.filter((word) => !answerStopWords.has(word));

  if (contentWords.length < 2) {
    return {
      valid: false,
      message: "Please add more detail about what you did, how you did it, or the result."
    };
  }

  const codeLike = /[{}]|=>|^\s*(const|let|var|function|class|return)\b/m.test(answer);
  if (!codeLike) {
    const vowelWords = words.filter((word) => /[aeiouy]/i.test(word));
    const longUnpronounceableWords = words.filter((word) =>
      word.length >= 8 &&
      (!/[aeiouy]/i.test(word) || /[^aeiouy]{6,}/i.test(word))
    );
    const repeatedCharacters = /(.)\1{4,}/i.test(answer);

    if (
      vowelWords.length / words.length < 0.7 ||
      longUnpronounceableWords.length ||
      repeatedCharacters
    ) {
      return {
        valid: false,
        message: "That answer looks unclear. Please use complete, relevant words and try again."
      };
    }
  }

  return { valid: true, message: "" };
}

function nextQuestion(){

  const ans =
    document.getElementById("answerBox").value.trim();

  const validation = validateAnswer(ans);
  const answerFeedback = document.getElementById("answerFeedback");
  if (!validation.valid) {
    answerFeedback.innerText = validation.message;
    return;
  }
  answerFeedback.innerText = "";

  if (ans.length > 40) score += 10;
  else score += 5;

  advanceQuestion();
}

function skipQuestion() {
  if (interviewFinished || !questions.length || currentQ >= questions.length) return;
  const voiceStopError = stopVoiceRecording(true);
  document.getElementById("answerFeedback").innerText = "";
  skippedQuestions++;
  document.getElementById("status").innerText =
    voiceStopError
      ? `Skipped question ${currentQ + 1}. Voice input could not be stopped cleanly.`
      : `Skipped question ${currentQ + 1}. Moving to the next question.`;
  advanceQuestion();
}

function advanceQuestion() {
  if (interviewFinished || !questions.length || currentQ >= questions.length) return;
  const answerBox = document.getElementById("answerBox");
  answerBox.value = "";
  answerBox.dataset.beforeSpeech = "";
  liveSpeechTranscript = "";
  document.getElementById("micStatus").innerText =
    "Voice input uses your browser's speech recognition and appears here as you speak.";

  currentQ++;

  if (currentQ >= questions.length) {
    finishInterview();
  } else {
    loadQuestion();
  }
}


// ===============================
// FINISH INTERVIEW
// ===============================

function finishInterview(){
  if (isCapturingAudio) stopVoiceRecording();
  interviewFinished = true;
  document.querySelector(".interview-actions").hidden = true;
  if (visionFrameRequest) cancelAnimationFrame(visionFrameRequest);
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
    cameraStream = undefined;
  }
  video.srcObject = null;
  faceLandmarker?.close();
  poseLandmarker?.close();

  const card = document.querySelector(".interview-card");
  const title = document.createElement("h2");
  title.textContent = "Interview Completed ✅";

  const scoreResult = document.createElement("div");
  scoreResult.className = "result-box";
  scoreResult.textContent = `Your Score: ${score} / 100`;

  const performance = document.createElement("p");
  performance.textContent = `Status: ${
    score >= 85 ? "Excellent 🎉" : score >= 65 ? "Average 🙂" : "Need Practice 💪"
  }`;

  const skippedResult = document.createElement("p");
  skippedResult.textContent = `Questions skipped: ${skippedQuestions}`;

  const dashboardButton = document.createElement("button");
  dashboardButton.className = "btn";
  dashboardButton.textContent = "Go Dashboard";
  dashboardButton.addEventListener("click", () => {
    window.location.href = "dashboard.html";
  });

  card.replaceChildren(
    title,
    scoreResult,
    performance,
    skippedResult,
    buildVisualFeedbackReport(),
    dashboardButton
  );
}


// ===============================
// CAMERA
// ===============================

const video = document.getElementById("camera");
let cameraStream;
let cameraRequest;
let faceLandmarker;
let poseLandmarker;
let visionFrameRequest;
let lastVisionFrameTime = 0;
let smileCueScore = 0;
let frownCueScore = 0;
let pendingFacialCue = "";
let pendingFacialCueFrames = 0;
let stableFacialCue = "No clear expression cue";

function setVisionStatus(message) {
  const status = document.getElementById("visionStatus");
  if (status) status.innerText = message;
}

function startCamera() {
  if (cameraStream) return Promise.resolve(cameraStream);
  if (cameraRequest) return cameraRequest;

  if (!navigator.mediaDevices?.getUserMedia) {
    const message = "Camera access is not available in this browser.";
    setVisionStatus(message);
    return Promise.reject(new Error(message));
  }

  setVisionStatus("Requesting camera access...");
  cameraRequest = navigator.mediaDevices.getUserMedia({
    video: { facingMode: "user" },
    audio: false
  }).then(async (stream) => {
    cameraStream = stream;
    video.srcObject = stream;
    await video.play();
    return stream;
  }).catch((error) => {
    const message = error.name === "NotAllowedError"
      ? "Camera access is blocked. Allow camera access in browser settings and reload."
      : error.name === "NotFoundError"
        ? "No camera was found. Connect or enable a camera and reload."
        : `Camera could not start: ${error.message}`;
    setVisionStatus(message);
    throw error;
  }).finally(() => {
    cameraRequest = undefined;
  });

  return cameraRequest;
}

// ===============================
// FACE EXPRESSION AND POSTURE
// ===============================

async function loadAI() {
  const emotion = document.getElementById("emotion");
  const posture = document.getElementById("posture");

  try {
    await startCamera();
    setVisionStatus("Loading face and posture models...");

    const visionModule = await import(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs"
    );
    const vision = await visionModule.FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
    );
    [faceLandmarker, poseLandmarker] = await Promise.all([
      visionModule.FaceLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: "models/face_landmarker.task" },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFaceBlendshapes: true
      }),
      visionModule.PoseLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: "models/pose_landmarker_lite.task" },
        runningMode: "VIDEO",
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5
      })
    ]);

    setVisionStatus("Face expression and posture feedback are active.");
    detectVisionFrame();
  } catch (error) {
    console.error("Face and posture model initialization failed:", error);
    emotion.innerText = "Expression: unavailable";
    posture.innerText = "Posture: unavailable";
    setVisionStatus(
      "Visual feedback could not start. Check camera access and your network, then reload."
    );
  }
}

function detectExpression(result) {
  const emotion = document.getElementById("emotion");
  const categories = result.faceBlendshapes?.[0]?.categories;
  if (!categories?.length) {
    emotion.innerText = "Facial cues: no face detected";
    smileCueScore = 0;
    frownCueScore = 0;
    pendingFacialCue = "";
    pendingFacialCueFrames = 0;
    stableFacialCue = "No clear expression cue";
    return;
  }

  const scores = Object.fromEntries(
    categories.map(({ categoryName, score }) => [categoryName, score])
  );
  const smile = Math.max(
    scores.mouthSmileLeft || 0,
    scores.mouthSmileRight || 0
  );
  const frown = Math.max(
    scores.mouthFrownLeft || 0,
    scores.mouthFrownRight || 0
  );
  smileCueScore = smileCueScore * 0.75 + smile * 0.25;
  frownCueScore = frownCueScore * 0.75 + frown * 0.25;

  const cue = smileCueScore >= 0.55 && smileCueScore > frownCueScore * 1.3
    ? "Smile-like facial cue"
    : frownCueScore >= 0.65 && frownCueScore > smileCueScore * 1.3
      ? "Frown-like facial cue"
      : "No clear expression cue";

  if (cue === pendingFacialCue) {
    pendingFacialCueFrames++;
  } else {
    pendingFacialCue = cue;
    pendingFacialCueFrames = 1;
  }
  if (pendingFacialCueFrames >= 3) stableFacialCue = cue;

  emotion.innerText = `Facial cues: ${stableFacialCue}`;
  if (!interviewFinished) {
    visualFeedback.facialSamples++;
    if (stableFacialCue === "Smile-like facial cue") {
      visualFeedback.smileCueSamples++;
    } else if (stableFacialCue === "Frown-like facial cue") {
      visualFeedback.frownCueSamples++;
    } else {
      visualFeedback.neutralCueSamples++;
    }
  }
}

function detectPosture(result) {
  const posture = document.getElementById("posture");
  const points = result.landmarks?.[0];
  if (!points) {
    posture.innerText = "Posture: step into camera view";
    return;
  }

  const requiredPoints = [0, 11, 12].map((index) => points[index]);
  if (requiredPoints.some((point) => !point || (point.visibility ?? 0) < 0.5)) {
    posture.innerText = "Posture: face the camera and keep your head and shoulders in view";
    return;
  }

  const [nose, leftShoulder, rightShoulder] = requiredPoints;
  const shoulderWidth = Math.abs(leftShoulder.x - rightShoulder.x);
  if (shoulderWidth < 0.05) {
    posture.innerText = "Posture: face the camera";
    return;
  }

  const shoulderTilt = Math.abs(leftShoulder.y - rightShoulder.y);
  const headOffset = Math.abs(nose.x - (leftShoulder.x + rightShoulder.x) / 2) /
    shoulderWidth;
  const shouldersTilted = shoulderTilt / shoulderWidth > 0.2;
  const headOffCenter = headOffset > 0.35;

  if (shouldersTilted) {
    posture.innerText = "Posture: level your shoulders";
  } else if (headOffCenter) {
    posture.innerText = "Posture: center your head over your shoulders";
  } else {
    posture.innerText = "Posture: good alignment";
  }
  if (!interviewFinished) {
    visualFeedback.postureSamples++;
    if (shouldersTilted) visualFeedback.tiltedShoulderSamples++;
    if (headOffCenter) visualFeedback.offCenterHeadSamples++;
    if (!shouldersTilted && !headOffCenter) {
      visualFeedback.alignedPostureSamples++;
    }
  }
}

function detectVisionFrame() {
  if (interviewFinished) return;
  if (!faceLandmarker || !poseLandmarker || video.readyState < 2) {
    visionFrameRequest = requestAnimationFrame(detectVisionFrame);
    return;
  }

  const now = performance.now();
  if (now - lastVisionFrameTime >= 250) {
    lastVisionFrameTime = now;
    try {
      detectExpression(faceLandmarker.detectForVideo(video, now));
      detectPosture(poseLandmarker.detectForVideo(video, now));
    } catch (error) {
      console.error("Face and posture detection failed:", error);
      setVisionStatus("Visual tracking stopped. Reload the interview to retry.");
      return;
    }
  }
  visionFrameRequest = requestAnimationFrame(detectVisionFrame);
}


// ===============================
// BROWSER SPEECH RECOGNITION
// ===============================

let speechRecognition;
let speechPreparing = false;
let isCapturingAudio = false;
let audioLimitTimer;
let liveSpeechTranscript = "";

function setMicStatus(message) {
  const status = document.getElementById("micStatus");
  if (status) status.innerText = message;
}

function updateMicButton(state) {
  const micButton = document.querySelector(".mic-btn");
  if (!micButton) return;

  const labels = {
    idle: ["🎤", "Start voice input", false, false],
    loading: ["…", "Starting speech recognition", true, false],
    listening: ["⏹", "Stop voice input", false, true]
  };
  const [icon, label, disabled, pressed] = labels[state];
  micButton.textContent = icon;
  micButton.disabled = disabled;
  micButton.setAttribute("aria-label", label);
  micButton.setAttribute("aria-pressed", String(pressed));
}

function showLiveTranscript(results) {
  const answerBox = document.getElementById("answerBox");
  const finalParts = [];
  const interimParts = [];

  for (const result of results) {
    const transcript = result[0]?.transcript.trim();
    if (!transcript) continue;
    (result.isFinal ? finalParts : interimParts).push(transcript);
  }

  liveSpeechTranscript = finalParts.join(" ");
  const transcript = [liveSpeechTranscript, interimParts.join(" ")]
    .filter(Boolean)
    .join(" ");
  answerBox.value = [answerBox.dataset.beforeSpeech, transcript]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
}

function stopVoiceRecording(discardResults = false) {
  if (!isCapturingAudio && !speechPreparing) return;
  isCapturingAudio = false;
  speechPreparing = false;
  clearTimeout(audioLimitTimer);
  let stopError;
  if (discardResults && speechRecognition) {
    speechRecognition.onstart = null;
    speechRecognition.onresult = null;
    speechRecognition.onerror = null;
    speechRecognition.onend = null;
    try {
      speechRecognition.abort();
    } catch (error) {
      stopError = error;
      console.error("Browser speech recognition could not be aborted:", error);
    }
  } else {
    speechRecognition?.stop();
  }
  updateMicButton("idle");
  if (stopError) return stopError;
  if (!discardResults) setMicStatus(liveSpeechTranscript
    ? "Voice input stopped. Review and edit your answer before continuing."
    : "No speech was recognized. Check the microphone and try again.");
}

function startVoice() {
  if (isCapturingAudio) {
    stopVoiceRecording();
    return;
  }
  if (speechPreparing) return;

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    setMicStatus("Speech recognition is not supported by this browser. Type your answer or try current Chrome or Edge.");
    return;
  }

  speechPreparing = true;
  updateMicButton("loading");
  setMicStatus("Starting browser speech recognition...");

  try {
    const recognition = new Recognition();
    speechRecognition = recognition;
    recognition.lang = navigator.language || "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    if ("processLocally" in recognition) recognition.processLocally = false;

    const answerBox = document.getElementById("answerBox");
    answerBox.dataset.beforeSpeech = answerBox.value.trim();
    liveSpeechTranscript = "";

    recognition.onstart = () => {
      isCapturingAudio = true;
      speechPreparing = false;
      updateMicButton("listening");
      setMicStatus("Listening... words will appear as you speak. Your browser may need an internet connection for recognition.");
    };
    recognition.onresult = (event) => {
      showLiveTranscript(event.results);
    };
    recognition.onerror = (event) => {
      if (event.error === "aborted") return;
      const messages = {
        "audio-capture": "No microphone was found. Connect or enable a microphone and try again.",
        "not-allowed": "Microphone access is blocked. Allow it in your browser settings and try again.",
        "service-not-allowed": "The browser blocked speech recognition. Check your browser's microphone and speech settings.",
        network: "The browser speech service could not connect. Check your internet connection or type your answer.",
        "no-speech": "No speech was detected yet. Speak clearly and try again."
      };
      setMicStatus(messages[event.error] || `Speech recognition failed: ${event.error}.`);
      if (!["no-speech"].includes(event.error)) {
        isCapturingAudio = false;
        speechPreparing = false;
        clearTimeout(audioLimitTimer);
        updateMicButton("idle");
      }
    };
    recognition.onend = () => {
      if (isCapturingAudio) {
        try {
          recognition.start();
        } catch (error) {
          console.error("Browser speech recognition could not resume:", error);
          isCapturingAudio = false;
          clearTimeout(audioLimitTimer);
          updateMicButton("idle");
          setMicStatus(`Speech recognition stopped: ${error.message}`);
        }
        return;
      }
      speechPreparing = false;
      updateMicButton("idle");
    };

    recognition.start();
    audioLimitTimer = setTimeout(stopVoiceRecording, 90000);
  } catch (error) {
    console.error("Browser speech recognition could not start:", error);
    speechPreparing = false;
    isCapturingAudio = false;
    updateMicButton("idle");
    setMicStatus(error.name === "NotAllowedError"
      ? "Microphone access is blocked. Allow it in your browser settings and try again."
      : `Could not start speech recognition: ${error.message}`);
  }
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