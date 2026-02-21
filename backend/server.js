
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");

const app = express();

app.use(cors());
app.use(express.json());

// MongoDB
mongoose.connect("mongodb://127.0.0.1:27017/interviewAI")
.then(()=>console.log("MongoDB Connected"))
.catch(err=>console.log(err));

// User Model
const User = mongoose.model("User", new mongoose.Schema({
  email: String,
  password: String
}));

// Test
app.get("/", (req, res) => {
  res.send("Backend Running");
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

// Server
app.listen(5000, "127.0.0.1", ()=>{
  console.log("Server running on 5000");
});
