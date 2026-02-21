const API = "http://127.0.0.1:5000";

// Eye Toggle
function togglePassword(){
  const pass = document.getElementById("password");

  if(pass.type === "password"){
    pass.type = "text";
  }else{
    pass.type = "password";
  }
}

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
// ================= TOGGLE PASSWORD (FOR BOTH) =================

function togglePassword() {

  let pass = document.getElementById("password");

  if (!pass) {
    pass = document.getElementById("regPass");
  }

  if (pass.type === "password") {
    pass.type = "text";
  } else {
    pass.type = "password";
  }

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
function uploadResume(){

  const file = document.getElementById("resume").files[0];

  if(!file){
    alert("Upload resume first");
    return;
  }

  

  // Save upload status
  localStorage.setItem("resume","yes");

  // Go to interview
  setTimeout(()=>{
    window.location.href = "interview.html";
  },1000);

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


// ===============================
// FETCH QUESTIONS FROM DB
// ===============================

async function fetchQuestions(){

  const email = localStorage.getItem("user");

  if(!email){
    alert("Login required");
    location.href = "login.html";
    return;
  }

  try{

    const res = await fetch(
      API + "/api/get-questions/" + email
    );

    const data = await res.json();

    if(!res.ok || !data.questions){
      throw new Error("No questions");
    }

    questions = data.questions;

    if(questions.length === 0){
      throw new Error("Empty");
    }

    loadQuestion();

  }catch(err){

    console.log("DB Error:", err);

    // ✅ FALLBACK QUESTIONS
    questions = [
      "Introduce yourself",
      "Explain your main skills",
      "Describe one project",
      "Why should we hire you?",
      "write a function to reverse a string in javascript",
      "What are your strengths?",

      "Where do you see yourself in 5 years?"
    ];

    loadQuestion();

    document.getElementById("status").innerText =
      "interview started";
  }
}


// ===============================
// START INTERVIEW
// ===============================

function startInterview(){

  if(!document.getElementById("questionBox")) return;

  startCamera();

  document.getElementById("status").innerText =
    "Interview Started";

  fetchQuestions();
}


// ===============================
// LOAD QUESTION
// ===============================

function loadQuestion(){

  document.getElementById("questionBox").innerText =
    questions[currentQ];
}


// ===============================
// NEXT QUESTION
// ===============================

function nextQuestion(){

  const ans =
    document.getElementById("answerBox").value.trim();

  if(ans.length < 10){
    alert("Answer should be minimum 10 characters");
    return;
  }

  if(ans.length > 40) score += 10;
  else score += 5;

  document.getElementById("answerBox").value = "";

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

  document.querySelector(".interview-card").innerHTML = `
    <h2>Interview Completed ✅</h2>

    <div class="result-box">
      Your Score: ${score} / 100
    </div>

    <p>Status:
      ${score >= 85 ? "Excellent 🎉" : score >= 65 ? "Average 🙂" : "Need Practice 💪"}
    </p>

    <button class="btn" onclick="location.href='dashboard.html'">
      Go Dashboard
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