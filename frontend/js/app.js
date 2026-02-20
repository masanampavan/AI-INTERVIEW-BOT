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

  alert(data.msg);

  if(res.ok){
    location.href = "login.html";
  }
}


// ================= LOGIN =================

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
      alert(data.msg);
      return;
    }

    localStorage.setItem("login","yes");
    localStorage.setItem("user",email);

    alert("Login Success");

    window.location.href = "dashboard.html";

  }catch(err){

    alert("Server not running");
    console.log(err);

  }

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

    alert("Login Success");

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

  let f = document.getElementById("resume");

  if(!f.files[0]){
    alert("Upload file");
    return;
  }

  alert("Resume Uploaded (AI coming soon)");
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
