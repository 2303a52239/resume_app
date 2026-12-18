const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const User = require('../models/User');
const Resume = require('../models/Resume');
const Project = require('../models/Project');

// Auth middleware
const isStudent = (req, res, next) => {
  if (!req.session.userId || req.session.role !== 'student')
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  next();
};

// Multer setup for resume PDF
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../uploads/resumes');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `resume_${req.session.userId}_${Date.now()}${path.extname(file.originalname)}`);
  }
});
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Only PDF files allowed'));
  },
  limits: { fileSize: 5 * 1024 * 1024 }
});

// Get student dashboard data
router.get('/dashboard', isStudent, async (req, res) => {
  try {
    const user = await User.findById(req.session.userId).select('-password');
    const resume = await Resume.findOne({ userId: req.session.userId });
    const projects = await Project.find({ userId: req.session.userId }).sort({ createdAt: -1 });
    res.json({ success: true, user, resume, projects });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

// Save/Update resume details
router.post('/resume', isStudent, async (req, res) => {
  try {
    const { phone, dob, address, linkedin, github, portfolio,
            degree, branch, college, graduationYear, cgpa,
            skills, experience, certifications } = req.body;

    // Save DOB to User model
    if (dob) {
      await User.findByIdAndUpdate(req.session.userId, { dob: new Date(dob) });
    }

    let resume = await Resume.findOne({ userId: req.session.userId });
    const data = {
      phone, address, linkedin, github, portfolio,
      degree, branch, college, graduationYear, cgpa,
      skills: Array.isArray(skills) ? skills : (skills ? skills.split(',').map(s => s.trim()) : []),
      experience: experience || [],
      certifications: certifications || [],
      updatedAt: new Date()
    };

    if (resume) {
      Object.assign(resume, data);
      await resume.save();
    } else {
      resume = await Resume.create({ userId: req.session.userId, ...data });
    }

    // Return updated user with dob
    const user = await User.findById(req.session.userId).select('-password');
    res.json({ success: true, message: 'Resume details saved!', resume, user });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

// Upload resume PDF
router.post('/resume/upload', isStudent, (req, res, next) => {
  upload.single('resumeFile')(req, res, err => {
    if (err) return res.json({ success: false, message: err.code === 'LIMIT_FILE_SIZE' ? 'File too large (max 5MB)' : err.message });
    next();
  });
}, async (req, res) => {
  try {
    if (!req.file) return res.json({ success: false, message: 'No file uploaded' });

    let resume = await Resume.findOne({ userId: req.session.userId });
    if (resume) {
      if (resume.resumeFile) fs.unlink(path.join(__dirname, '../uploads/resumes', path.basename(resume.resumeFile)), () => {});
      resume.resumeFile = req.file.filename;
      resume.resumeFileName = req.file.originalname;
      await resume.save();
    } else {
      resume = await Resume.create({
        userId: req.session.userId,
        resumeFile: req.file.filename,
        resumeFileName: req.file.originalname
      });
    }

    res.json({ success: true, message: 'Resume uploaded!', filename: req.file.filename, originalName: req.file.originalname });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

// Add project
router.post('/project', isStudent, async (req, res) => {
  try {
    const { title, description, techStack, githubLink, liveLink } = req.body;
    const project = await Project.create({
      userId: req.session.userId,
      title,
      description,
      techStack: Array.isArray(techStack) ? techStack : (techStack ? techStack.split(',').map(s => s.trim()) : []),
      githubLink,
      liveLink
    });
    res.json({ success: true, message: 'Project added!', project });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

// Update project
router.put('/project/:id', isStudent, async (req, res) => {
  try {
    const { title, description, techStack, githubLink, liveLink } = req.body;
    const project = await Project.findOneAndUpdate(
      { _id: req.params.id, userId: req.session.userId },
      {
        title, description, githubLink, liveLink,
        techStack: Array.isArray(techStack) ? techStack : (techStack ? techStack.split(',').map(s => s.trim()) : [])
      },
      { new: true }
    );
    if (!project) return res.json({ success: false, message: 'Project not found' });
    res.json({ success: true, message: 'Project updated!', project });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

// Delete project
router.delete('/project/:id', isStudent, async (req, res) => {
  try {
    await Project.findOneAndDelete({ _id: req.params.id, userId: req.session.userId });
    res.json({ success: true, message: 'Project deleted!' });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

// ---------- Resume parsing (AI if ANTHROPIC_API_KEY is set, otherwise basic parser) ----------
function basicParse(text) {
  const out = { phone:'', linkedin:'', github:'', portfolio:'', degree:'', branch:'', college:'', graduationYear:'', cgpa:'', skills:[], experience:[], certifications:[] };
  const m = (re) => (text.match(re) || [])[0] || '';
  out.phone = m(/(\+?\d{1,3}[\s-]?)?\d{5}[\s-]?\d{5}/);
  out.linkedin = m(/(https?:\/\/)?(www\.)?linkedin\.com\/in\/[\w-]+/i);
  out.github = m(/(https?:\/\/)?(www\.)?github\.com\/[\w-]+/i);
  if (out.linkedin && !/^http/.test(out.linkedin)) out.linkedin = 'https://' + out.linkedin;
  if (out.github && !/^http/.test(out.github)) out.github = 'https://' + out.github;
  out.degree = m(/B\.?\s?Tech|M\.?\s?Tech|BCA|MCA|B\.?E\b|B\.?Sc|M\.?Sc|MBA/i);
  out.cgpa = (text.match(/(?:CGPA|GPA)\s*[:\-]?\s*(\d+(?:\.\d+)?)/i) || [])[1] || '';
  const years = text.match(/20\d{2}/g);
  if (years) out.graduationYear = String(Math.max(...years.map(Number)));
  const col = text.match(/([A-Z][\w&.' -]{2,60}(University|Institute|College))/);
  if (col) out.college = col[1].trim();
  const sk = text.match(/skills?\s*[:\-]?\s*([^\n]{10,400})/i);
  if (sk) out.skills = sk[1].split(/[,|•·;]/).map(x => x.trim()).filter(x => x && x.length < 30).slice(0, 25);
  return out;
}

async function aiParse(text) {
  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
      max_tokens: 1500,
      system: 'You are a resume parser. Return ONLY a valid JSON object, no markdown. Keys (empty string/array if missing): phone, linkedin, github, portfolio, degree, branch, college, graduationYear, cgpa, skills (array of strings), experience (array of {company, role, duration, description}), certifications (array of {name, issuer, year}).',
      messages: [{ role: 'user', content: 'Parse this resume:\n\n' + text.substring(0, 8000) }]
    })
  });
  if (!resp.ok) throw new Error('AI API error ' + resp.status);
  const data = await resp.json();
  const raw = (data.content && data.content[0] && data.content[0].text) || '';
  return JSON.parse(raw.replace(/```json|```/g, '').trim());
}

router.post('/resume/parse', isStudent, async (req, res) => {
  try {
    const resume = await Resume.findOne({ userId: req.session.userId });
    if (!resume || !resume.resumeFile) return res.json({ success: false, message: 'Upload a resume PDF first' });
    const file = path.join(__dirname, '../uploads/resumes', path.basename(resume.resumeFile));
    if (!fs.existsSync(file)) return res.json({ success: false, message: 'Uploaded file not found, please upload again' });

    const pdfParse = require('pdf-parse');
    const { text } = await pdfParse(fs.readFileSync(file));
    if (!text || text.trim().length < 50) return res.json({ success: false, message: 'Could not read text from this PDF (is it a scanned image?)' });

    let parsed, method = 'ai';
    if (process.env.ANTHROPIC_API_KEY) {
      try { parsed = await aiParse(text); }
      catch (e) { console.error('AI parse failed, using basic parser:', e.message); }
    }
    if (!parsed) { parsed = basicParse(text); method = 'basic'; }
    res.json({ success: true, method, parsed });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

module.exports = router;
