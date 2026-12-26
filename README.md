# VeriFix AI 🛠️
### AI-Powered Code Analysis & Incident Resolution Platform

**Analyze. Detect. Propose. Verify.**

VeriFix AI is an AI-powered software debugging platform designed to help developers analyze code issues, understand potential root causes, review proposed code changes, and organize the verification workflow.

The project combines a TypeScript-based frontend, a Node.js backend, Gemini integration, and a sandbox-oriented architecture to support a structured code analysis experience.

## 🚀 Key Modules

- **Dashboard:** Overview of incidents and project activity.
- **New Bug Report:** Interface for submitting software issues.
- **Workspace:** Dedicated workspace for code analysis.
- **Reports:** Access to analysis reports and exported results.
- **Verification Center:** Interface for reviewing verification stages.
- **Code Diff Viewer:** Displays differences between code versions.
- **Stage Tracker:** Tracks the progress of workflow stages.
- **AI Integration:** Gemini integration for AI-powered functionality.
- **Sandbox Module:** Backend module for sandbox-related operations.

## 🧰 Technology Stack

| Technology | Purpose |
|---|---|
| TypeScript | Application development |
| React | Frontend UI |
| Node.js | Backend runtime |
| Vite | Frontend development and build tooling |
| Gemini API | AI integration |
| SQLite | Database |
| HTML & CSS | Web structure and styling |

## 📁 Project Structure

```text
verifix-ai/
│
├── .vscode/
├── data/
│   └── verifix.db
│
├── public/
│
├── server/
│   ├── db.ts
│   ├── gemini.ts
│   ├── pipeline.ts
│   ├── sandbox.ts
│   └── types.ts
│
├── src/
│   ├── assets/
│   ├── components/
│   ├── data/
│   ├── pages/
│   ├── utils/
│   ├── App.tsx
│   ├── index.css
│   ├── main.tsx
│   └── types.ts
│
├── .env.example
├── index.html
├── metadata.json
├── package.json
├── package-lock.json
├── server.ts
├── tsconfig.json
├── vite.config.ts
└── README.md
```

## ⚙️ Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/LOHITHA-SRI4517/VeriFix-AI-AICUXORA-.git
```

### 2. Navigate to the Project

```bash
cd verifix-ai
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file using `.env.example` as a reference.

Configure the required Gemini API key:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Never upload actual API keys or secret credentials to GitHub.

### 5. Start the Application

Use the development scripts defined in `package.json`.

```bash
npm run dev
```

If the project uses separate frontend and backend scripts, start them according to the configured scripts.

## 🔄 Application Workflow

1. Submit a software bug report.
2. Provide the relevant code or repository information.
3. Process the issue through the analysis pipeline.
4. Review available analysis results.
5. Inspect proposed code differences.
6. Review the verification workflow.
7. Access reports and export results.

## 🏆 Hackathon Participation

**AICUXORA 2027 – AI/ML Domain**

VeriFix AI is being developed as part of AICUXORA 2027, a collaborative hackathon focused on innovation across frontier technology domains.

- **Event:** AICUXORA 2027
- **Domain:** AI / ML
- **Team:** AICUXORA Mallarapu Lohitha Sri 56C7
- **Team Size:** 5 Participants
- **Registration Status:** Confirmed
- **Institution:** Aditya University

## 👩‍💻 Team Members

| Participant | Role |
|---|---|
| Mallarapu Lohitha Sri | Team Leader |
| Atte Anuradha | Team Member |
| Bangarugari Jahnavi | Team Member |
| Maduru Gowthami | Team Member |
| Dudekula Rukshana | Team Member |

**Team Leader:** Mallarapu Lohitha Sri

## 🔮 Future Enhancements

- Improved automated bug reproduction.
- Advanced root-cause analysis.
- More reliable AI-generated patch proposals.
- Isolated sandbox-based test execution.
- Independent patch verification.
- Automated recovery after failed verification.
- Enhanced audit trails and reporting.

## 🎯 Project Objective

To make software debugging more structured, transparent, and verification-oriented by combining AI-assisted analysis, code review, and a modular incident resolution workflow.

---

### VeriFix AI
**Making Software Debugging More Structured and Verifiable.**

**Developed for AICUXORA 2027 | AI/ML Domain**
