require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const path = require('path');

const app = express();

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/resume_app';
const SESSION_SECRET = process.env.SESSION_SECRET || 'dev_only_secret_change_me';

// MongoDB Connection
mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch(err => console.error('❌ MongoDB Error:', err.message));

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, httpOnly: true, maxAge: 24 * 60 * 60 * 1000 }
}));

// Uploaded resumes: only logged-in users may view them
app.use('/uploads', (req, res, next) => {
  if (!req.session.userId) return res.status(401).send('Please login to view this file');
  next();
}, express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/student', require('./routes/student'));
app.use('/api/recruiter', require('./routes/recruiter'));

// Pages
const page = f => (req, res) => res.sendFile(path.join(__dirname, 'public', f));
app.get('/', page('index.html'));
app.get('/login', page('login.html'));
app.get('/register', page('register.html'));
app.get('/student-dashboard', page('student-dashboard.html'));
app.get('/recruiter-dashboard', page('recruiter-dashboard.html'));

// Error handler (multer errors etc.) -> JSON
app.use((err, req, res, next) => {
  res.status(400).json({ success: false, message: err.message || 'Something went wrong' });
});

app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
