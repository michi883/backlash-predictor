# Backlash Predictor 🛡️

**Predict and prevent PR disasters before they happen.**

Backlash Predictor is an AI-powered tool that analyzes marketing campaigns, social media posts, and internal communications to identify potential backlash risks. It evaluates content against specific audience personas and flags issues related to **authenticity**, **tone**, **inclusivity**, and **overclaims**.

## ✨ Features

-   **Multi-Persona Analysis**: Simulates reactions from distinct audience segments (e.g., "The Skeptic", "The Activist").
-   **Risk Scoring**: Calculates a quantitative risk score (0-100) based on multiple dimensions.
-   **Visual Risk Fingerprint**: Radar charts and gauges to visualize risk vectors.
-   **Smart Rewrites**: AI-suggested improvements to mitigate identified risks.
-   **PDF & Image Support**: Analyze text, images, or PDF documents.

## 🚀 Getting Started

### Prerequisites

-   Node.js (v18+)
-   Google Gemini API Key

## 🚀 Features

-   **Multi-Modal Analysis**: Upload images, PDFs, or paste text for analysis.
-   **Audience Simulation**: Simulates reactions from diverse personas (e.g., *Skeptical Gen Z*, *Data-Driven Professional*, *Traditionalist*, *Social Justice Advocate*, *Budget-Conscious Parent*) to predict engagement and backlash.
-   **Risk Scoring**:
    -   **Overclaim Risk**: Exaggerated or unsubstantiated claims.
    -   **Tone Mismatch**: Inappropriate or inconsistent tone.
    -   **Authenticity Risk**: Performative or insincere messaging.
    -   **Inclusivity Sensitivity**: Content that may alienate specific groups.
-   **Real-time Feedback**: Streaming analysis results for immediate insight.
-   **Actionable Rewrites**: AI-generated suggestions to reduce risk scores.
-   **Visual Analytics**: Radar charts and gauges to visualize risk profiles.

## 🛠️ Technology Stack

### Frontend
-   **Framework**: [Vite](https://vitejs.dev/) (Vanilla JS)
-   **Styling**: CSS Variables (No frameworks, custom design system)
-   **Visualization**: Chart.js (via Canvas API)

### Backend
-   **Runtime**: [Node.js](https://nodejs.org/)
-   **Framework**: [Express.js](https://expressjs.com/)
-   **AI Model**: [Google Gemini 3 Flash](https://deepmind.google/technologies/gemini/) (via `@google/generative-ai`)
-   **File Handling**: `multer` (uploads), `pdf-parse` (PDF extraction)

### Infrastructure
-   **Frontend Hosting**: Firebase Hosting
-   **Backend Hosting**: Google Cloud Run
-   **Deployment**: Google Cloud Build

## 📂 Project Structure

```
backlash-predictor/
├── backend/                # Node.js Express API
│   ├── server.js           # Main application entry point
│   ├── personas.js         # Audience persona definitions & scoring weights
│   ├── samples.js          # Demo sample data
│   └── package.json        # Backend dependencies
├── frontend/               # Vite Frontend
│   ├── index.html          # Main HTML entry
│   ├── main.js             # Frontend logic (API calls, UI updates)
│   ├── style.css           # Global styles and variables
│   └── vite.config.js      # Vite configuration (proxy setup)
├── package.json            # Root scripts for orchestration
└── README.md               # Project documentation
```

## ⚙️ Setup & Installation

### Prerequisites
-   **Node.js** (v18+ recommended)
-   **npm**
-   **Google Cloud SDK** (for deployment)
-   **Firebase CLI** (for frontend deployment)

### 1. Clone the Repository
```bash
git clone <repository-url>
cd backlash-predictor
```

### 2. Install Dependencies
Install dependencies for both frontend and backend from the root:
```bash
npm install && npm run postinstall
```

### 3. Environment Configuration
Create a `.env` file in the `backend/` directory:
```env
PORT=3001
GEMINI_API_KEY=your_google_gemini_api_key
GEMINI_MODEL=gemini-3-flash-preview
```

## 🏃‍♂️ Running Locally

Start both the backend and frontend concurrently:
```bash
npm run dev
```
-   **Frontend**: http://localhost:5173
-   **Backend**: http://localhost:3001

> Note: The frontend uses a proxy in `vite.config.js` to forward `/api` requests to the backend.

## 🚀 Deployment

The project includes scripts for deploying to Google Cloud.

### Deploy Backend (Cloud Run)
```bash
npm run deploy:backend
```
*Builds the Docker image and deploys it to Cloud Run.*

### Deploy Frontend (Firebase Hosting)
```bash
npm run deploy:frontend
```
*Builds the static assets and deploys to Firebase.*

### Full Deployment
```bash
npm run deploy
```

## 🧠 Architecture Details

### Analysis Pipeline
1.  **Extraction (`/api/analyze`)**:
    -   uploaded files (PDF/Image) or text are sent to the backend.
    -   Gemini extracts structured data: `headline`, `claims`, `tone`, `visual_theme`.
2.  **Evaluation**:
    -   The extracted content is fed back into Gemini with a prompt containing distinct **Persona Definitions**.
    -   The model evaluates the content from the perspective of each persona.
3.  **Scoring**:
    -   Risk scores (0-100) are calculated for 4 dimensions.
    -   **Backlash Score** is a weighted average:
        -   Tone Mismatch: 30%
        -   Authenticity: 30%
        -   Inclusivity: 25%
        -   Overclaim: 15%
4.  **Streaming Response**:
    -   The backend uses NDJSON (Newline Delimited JSON) to stream progress updates (`extracting` -> `extracted` -> `evaluating` -> `complete`) to the frontend for a responsive UX.

### Personas
Personas are defined in `backend/personas.js` and include:
-   **Skeptical Gen Z**: High sensitivity to inauthenticity and "cringe".
-   **Data-Driven Professional**: Focuses on factual accuracy and claims.
-   **Traditionalist**: Values conventional norms, dislikes radical change.
-   **Social Justice Advocate**: High sensitivity to inclusivity and representation.
-   **Budget-Conscious Parent**: Focuses on value and practical claims.
